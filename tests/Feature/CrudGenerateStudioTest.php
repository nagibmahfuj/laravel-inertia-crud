<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;
use NagibMahfuj\Crud\Commands\CrudGenerateCommand;
use NagibMahfuj\Crud\Contracts\RoleResolver;
use NagibMahfuj\Crud\Support\Generator\CrudConfigPatcher;
use NagibMahfuj\Crud\Support\Generator\CrudInspector;
use NagibMahfuj\Crud\Support\Generator\ModelScaffolder;
use NagibMahfuj\Crud\Support\SpatieRoleResolver;

afterEach(function () {
    File::deleteDirectory(base_path('app/Http/Controllers/Dashboard'));
    File::deleteDirectory(base_path('app/Http/Middleware'));
    File::deleteDirectory(base_path('app/Policies'));
    File::deleteDirectory(base_path('app/Models'));
    File::deleteDirectory(base_path('resources/js/pages/Dashboard'));
    File::deleteDirectory(base_path('resources/js/Pages/Dashboard'));
    File::delete(config_path('crud.php'));
    File::delete(base_path('routes/web.php'));

    foreach (File::glob(database_path('migrations/*_create_studio_*.php')) as $mig) {
        File::delete($mig);
    }

    Schema::dropIfExists('studio_widgets');
    Schema::dropIfExists('studio_projects');
});

it('generates full Phase 1 feature options cleanly and omits defaults when not requested', function () {
    File::ensureDirectoryExists(config_path());
    File::copy(__DIR__ . '/../../config/crud.php', config_path('crud.php'));
    File::ensureDirectoryExists(base_path('resources/js/pages'));
    File::ensureDirectoryExists(base_path('routes'));
    File::put(base_path('routes/web.php'), "<?php\n\nuse Illuminate\\Support\\Facades\\Route;\n");
    File::ensureDirectoryExists(app_path('Http/Middleware'));
    File::put(app_path('Http/Middleware/HandleInertiaRequests.php'), <<<'PHP'
<?php
namespace App\Http\Middleware;
use NagibMahfuj\Crud\Support\NavBuilder;
class HandleInertiaRequests {
    public function share($request): array {
        return [
            'navGroups' => fn () => NavBuilder::filter([
                [
                    'title' => 'Management',
                    'items' => [
                        ['title' => 'Users', 'href' => '/dashboard/users', 'icon' => 'Users'],
                    ],
                ],
            ], $request->user()),
        ];
    }
}
PHP);

    // 1. Minimal default generation omits non-default Phase 1 keys
    $this->artisan('crud:generate', [
        '--model' => 'MinimalItem',
        '--force' => true,
    ])->assertSuccessful();

    $minimalPath = base_path('app/Http/Controllers/Dashboard/MinimalItemController.php');
    $minimalCode = File::get($minimalPath);
    $patcher     = new CrudConfigPatcher();

    expect($patcher->isValidPhp($minimalCode))->toBeTrue()
        ->and($minimalCode)->not->toContain('bulk_actions_style')
        ->and($minimalCode)->not->toContain('row_actions_style')
        ->and($minimalCode)->not->toContain('sticky_actions')
        ->and($minimalCode)->not->toContain('delete_confirm');

    // 2. Full customized generation with all Phase 1 options + route & nav auto-wiring
    $this->artisan('crud:generate', [
        '--model'          => 'Order',
        '--actions'        => 'create,edit,duplicate,delete,show,export,import',
        '--per-page'       => '25',
        '--form-mode'      => 'drawer',
        '--form-columns'   => '2',
        '--row-selection'  => 'true',
        '--bulk-style'     => 'floating',
        '--row-style'      => 'dropdown',
        '--header-menu'    => 'false',
        '--sticky-column'  => 'name',
        '--sticky-actions' => true,
        '--delete-confirm' => 'field:name',
        '--stats'          => true,
        '--with-filters'   => true,
        '--with-import'    => true,
        '--register-route' => true,
        '--register-nav'   => true,
        '--all'            => true,
        '--force'          => true,
    ])->assertSuccessful();

    $orderPath = base_path('app/Http/Controllers/Dashboard/OrderController.php');
    $orderCode = File::get($orderPath);

    expect($patcher->isValidPhp($orderCode))->toBeTrue()
        ->and($orderCode)->toContain("'per_page'      => 25")
        ->and($orderCode)->toContain("'actions'       => ['create', 'edit', 'duplicate', 'delete', 'show', 'export', 'import']")
        ->and($orderCode)->toContain("'row_selection'      => true")
        ->and($orderCode)->toContain("'bulk_actions_style' => 'floating'")
        ->and($orderCode)->toContain("'row_actions_style'  => 'dropdown'")
        ->and($orderCode)->toContain("'column_header_menu' => false")
        ->and($orderCode)->toContain("'sticky_actions'     => true")
        ->and($orderCode)->toContain("'form_mode'          => 'drawer'")
        ->and($orderCode)->toContain("'form_columns'       => 2")
        ->and($orderCode)->toContain("'delete_confirm'")
        ->and($orderCode)->toContain("'field' => 'name'")
        ->and($orderCode)->toContain("'sticky' => 'left'")
        ->and($orderCode)->toContain("'stats' => fn (\$query) => [")
        ->and($orderCode)->toContain("'import' => [")
        ->and(File::get(base_path('routes/web.php')))->toContain("Route::crudResource('orders', \\App\\Http\\Controllers\\Dashboard\\OrderController::class);")
        ->and(File::get(app_path('Http/Middleware/HandleInertiaRequests.php')))->toContain("'/dashboard/orders'")
        ->and(File::exists(base_path('resources/js/pages/Dashboard/Orders/Show.tsx')))->toBeTrue();
});

it('discovers existing CRUD controllers and updates features in-place without disturbing custom hooks or closures', function () {
    File::ensureDirectoryExists(app_path('Models'));
    File::ensureDirectoryExists(app_path('Http/Controllers/Dashboard'));
    File::ensureDirectoryExists(base_path('resources/js/pages/Dashboard/StudioWidgets'));

    Schema::create('studio_widgets', function (Blueprint $table) {
        $table->id();
        $table->string('title');
        $table->string('sku');
        $table->boolean('is_featured')->default(false);
        $table->timestamps();
    });

    $modelPath = app_path('Models/StudioWidget.php');
    File::put($modelPath, <<<'PHP'
<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class StudioWidget extends Model {
    protected $table = 'studio_widgets';
    protected $fillable = ['title', 'sku', 'is_featured'];
}
PHP);
    require_once $modelPath;

    $unimplementedPath = app_path('Models/StudioPending.php');
    File::put($unimplementedPath, <<<'PHP'
<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class StudioPending extends Model {}
PHP);
    require_once $unimplementedPath;

    $controllerPath = app_path('Http/Controllers/Dashboard/StudioWidgetController.php');
    File::put($controllerPath, <<<'PHP'
<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\StudioWidget;
use Illuminate\Http\Request;
use NagibMahfuj\Crud\CrudController;

class StudioWidgetController extends CrudController
{
    protected function resourceConfig(): array
    {
        return [
            'model'         => StudioWidget::class,
            'resource_name' => 'Studio Widget',
            'route_prefix'  => 'studio-widgets',
            'page_prefix'   => 'Dashboard/StudioWidgets',
            'per_page'      => 10,
            'actions'       => ['create', 'edit', 'delete'],
            'columns'       => [
                [
                    'key'            => 'title',
                    'label'          => 'Title',
                    'sortable'       => true,
                    'display_format' => fn ($r) => strtoupper((string) $r->title),
                ],
            ],
            'fields' => [
                ['key' => 'title', 'label' => 'Title', 'type' => 'text', 'rules' => 'required|string'],
            ],
            'custom_actions' => [
                [
                    'key'     => 'ping',
                    'label'   => 'Ping',
                    'handler' => fn ($record, Request $request) => back()->with('success', 'Custom closure intact!'),
                ],
            ],
        ];
    }

    // Custom hook must survive in-place updates untouched
    protected function beforeSave($model, array $data, string $action): void
    {
        $model->title = trim((string) $model->title);
    }
}
PHP);

    // 1. CrudInspector accurately distinguishes implemented vs pending models without executing closures
    $patcher   = new CrudConfigPatcher();
    $inspector = new CrudInspector(new Filesystem(), $patcher);
    $models    = collect($inspector->inspectModels())->keyBy('model_ref');

    expect($models['StudioWidget']['has_crud'])->toBeTrue()
        ->and($models['StudioWidget']['controller']['config']['actions'])->toEqual(['create', 'edit', 'delete'])
        ->and($models['StudioWidget']['controller']['config']['has_custom_actions'])->toBeTrue()
        ->and($models['StudioPending']['has_crud'])->toBeFalse();

    // 2. Run --update to enable floating bulk bar, dropdown rows, sticky multi-line title, sticky_actions,
    //    tiered delete_confirm, duplicate + show actions (auto-creating Show.tsx), and sync new DB columns
    $this->artisan('crud:generate', [
        '--model'          => 'StudioWidget',
        '--update'         => true,
        '--actions'        => 'create,edit,duplicate,delete,show,export',
        '--row-selection'  => 'true',
        '--bulk-style'     => 'floating',
        '--row-style'      => 'dropdown',
        '--sticky-column'  => 'title',
        '--sticky-actions' => true,
        '--form-mode'      => 'modal',
        '--form-columns'   => '2',
        '--delete-confirm' => 'DELETE',
        '--sync-columns'   => true,
    ])->assertSuccessful();

    $updatedCode = File::get($controllerPath);
    $extracted   = $patcher->extractConfig($updatedCode);

    expect($patcher->isValidPhp($updatedCode))->toBeTrue()
        ->and($extracted['actions'])->toEqual(['create', 'edit', 'duplicate', 'delete', 'show', 'export'])
        ->and($extracted['row_selection'])->toBeTrue()
        ->and($extracted['bulk_actions_style'])->toBe('floating')
        ->and($extracted['row_actions_style'])->toBe('dropdown')
        ->and($extracted['sticky_actions'])->toBeTrue()
        ->and($extracted['form_mode'])->toBe('modal')
        ->and($extracted['form_columns'])->toBe(2)
        ->and($extracted['delete_confirm'])->toEqual(['confirm_text' => 'DELETE'])
        ->and(collect($extracted['columns'])->firstWhere('key', 'title')['sticky'])->toBe('left')
        ->and(array_column($extracted['columns'], 'key'))->toContain('sku', 'is_featured')
        ->and($extracted['field_keys'])->toContain('sku', 'is_featured')
        // Custom closures, comments, and hooks preserved 100% intact!
        ->and($updatedCode)->toContain('Custom closure intact!')
        ->and($updatedCode)->toContain('strtoupper((string) $r->title)')
        ->and($updatedCode)->toContain('Custom hook must survive in-place updates untouched')
        ->and($updatedCode)->toContain('protected function beforeSave')
        // Show.tsx automatically created when 'show' was newly enabled
        ->and(File::exists(base_path('resources/js/pages/Dashboard/StudioWidgets/Show.tsx')))->toBeTrue();

    // 3. Revert back to inline defaults & disable delete_confirm cleanly
    $this->artisan('crud:generate', [
        '--model'          => 'StudioWidget',
        '--update'         => true,
        '--bulk-style'     => 'inline',
        '--row-style'      => 'inline',
        '--sticky-column'  => 'none',
        '--delete-confirm' => 'false',
    ])->assertSuccessful();

    $revertedCode = File::get($controllerPath);
    $revertedCfg  = $patcher->extractConfig($revertedCode);

    expect($patcher->isValidPhp($revertedCode))->toBeTrue()
        ->and($revertedCfg)->not->toHaveKey('bulk_actions_style')
        ->and($revertedCfg)->not->toHaveKey('row_actions_style')
        ->and($revertedCfg)->not->toHaveKey('delete_confirm')
        ->and(collect($revertedCfg['columns'])->firstWhere('key', 'title')['sticky'])->toBeFalse()
        ->and($revertedCode)->toContain('protected function beforeSave');
});

it('scaffolds a valid new Model and Migration with SoftDeletes, casts, and belongsTo relations and migrates cleanly', function () {
    $scaffolder = new ModelScaffolder(new Filesystem());
    $patcher    = new CrudConfigPatcher();

    $columns = [
        ['name' => 'title', 'type' => 'string', 'nullable' => false, 'unique' => false, 'index' => true, 'default' => null],
        ['name' => 'budget', 'type' => 'decimal', 'precision' => 12, 'scale' => 2, 'nullable' => false, 'unique' => false, 'index' => false, 'default' => '0'],
        ['name' => 'is_active', 'type' => 'boolean', 'nullable' => false, 'unique' => false, 'index' => false, 'default' => 'true'],
        ['name' => 'tags', 'type' => 'json', 'nullable' => true, 'unique' => false, 'index' => false, 'default' => null],
        ['name' => 'category_id', 'type' => 'foreignId', 'foreign_table' => 'categories', 'foreign_model' => 'App\\Models\\Category', 'nullable' => true, 'unique' => false, 'index' => false, 'default' => null],
    ];

    $modelRes = $scaffolder->writeModel('studio_project', $columns, softDeletes: true, hasFactory: true, force: true);
    $migRes   = $scaffolder->writeMigration('studio_project', $columns, softDeletes: true, force: true);

    $modelCode = File::get($modelRes['path']);
    $migCode   = File::get($migRes['path']);

    expect($modelRes['status'])->toBe('CREATED')
        ->and($modelRes['fqcn'])->toBe('App\\Models\\StudioProject')
        ->and($patcher->isValidPhp($modelCode))->toBeTrue()
        ->and($modelCode)->toContain('use Illuminate\\Database\\Eloquent\\SoftDeletes;')
        ->and($modelCode)->toContain('use HasFactory, SoftDeletes;')
        ->and($modelCode)->toContain("'budget' => 'decimal:2'")
        ->and($modelCode)->toContain("'is_active' => 'boolean'")
        ->and($modelCode)->toContain("'tags' => 'array'")
        ->and($modelCode)->toContain('public function category(): BelongsTo')
        ->and($migRes['status'])->toBe('CREATED')
        ->and($patcher->isValidPhp($migCode))->toBeTrue()
        ->and($migCode)->toContain("\$table->decimal('budget', 12, 2)->default(0);")
        ->and($migCode)->toContain("\$table->boolean('is_active')->default(true);")
        ->and($migCode)->toContain("\$table->foreignId('category_id')->nullable()->constrained('categories')->nullOnDelete();")
        ->and($migCode)->toContain('$table->softDeletes();');

    // Execute generated migration against SQLite in-memory and verify schema + CRUD generation
    $migration = require $migRes['path'];
    $migration->up();

    expect(Schema::hasTable('studio_projects'))->toBeTrue()
        ->and(Schema::hasColumns('studio_projects', ['id', 'title', 'budget', 'is_active', 'tags', 'category_id', 'deleted_at']))->toBeTrue();

    // Verify in-memory column conversion matches CrudGenerateCommand schema
    $crudCols = $scaffolder->toCrudColumns($columns, softDeletes: true);
    expect(array_column($crudCols, 'name'))->toContain('id', 'title', 'budget', 'is_active', 'tags', 'category_id', 'deleted_at', 'created_at');

    // Generate CRUD immediately from the newly migrated model
    require_once $modelRes['path'];
    $this->artisan('crud:generate', [
        '--model'        => 'StudioProject',
        '--with-filters' => true,
        '--all'          => true,
        '--force'        => true,
    ])->assertSuccessful();

    $ctrlCode = File::get(base_path('app/Http/Controllers/Dashboard/StudioProjectController.php'));
    expect($patcher->isValidPhp($ctrlCode))->toBeTrue()
        ->and($ctrlCode)->toContain("'key' => 'is_active', 'label' => 'Is Active', 'type' => 'boolean'")
        ->and($ctrlCode)->toContain("'key' => 'budget'");
});

it('maps MySQL unsigned types cleanly and emits valid table column types', function () {
    $cmd = new CrudGenerateCommand();

    $map = new ReflectionMethod($cmd, 'mapColumnType');
    $map->setAccessible(true);

    $formatCol = new ReflectionMethod($cmd, 'formatColumnLine');
    $formatCol->setAccessible(true);

    expect($map->invoke($cmd, 'bigint unsigned', 'id'))->toBe('number')
        ->and($map->invoke($cmd, 'int(10) unsigned', 'sort_order'))->toBe('number')
        ->and($map->invoke($cmd, 'decimal(12,2) unsigned', 'price'))->toBe('number')
        ->and($map->invoke($cmd, 'tinyint(1) unsigned', 'is_active'))->toBe('toggle')
        ->and($map->invoke($cmd, 'character varying', 'title'))->toBe('text')
        ->and($map->invoke($cmd, 'varchar(255)', 'email'))->toBe('email');

    // Field-only types map to valid DataTable column types
    expect($formatCol->invoke($cmd, ['name' => 'id', 'crud_type' => 'number']))->toContain("'type' => 'number'")
        ->and($formatCol->invoke($cmd, ['name' => 'email', 'crud_type' => 'email']))->toContain("'type' => 'text'")
        ->and($formatCol->invoke($cmd, ['name' => 'is_active', 'crud_type' => 'toggle']))->toContain("'type' => 'boolean'")
        ->and($formatCol->invoke($cmd, ['name' => 'bio', 'crud_type' => 'textarea']))->toContain("'type' => 'text'");
});

it('creates a Management nav group after General and appends subsequent items in order', function () {
    File::ensureDirectoryExists(config_path());
    File::copy(__DIR__ . '/../../config/crud.php', config_path('crud.php'));
    File::ensureDirectoryExists(app_path('Http/Middleware'));

    $mwPath = app_path('Http/Middleware/HandleInertiaRequests.php');
    File::put($mwPath, <<<'PHP'
<?php
namespace App\Http\Middleware;
use NagibMahfuj\Crud\Support\NavBuilder;
class HandleInertiaRequests {
    public function share($request): array {
        return [
            'navGroups' => fn () => NavBuilder::filter([
                [
                    'title' => 'General',
                    'items' => [
                        ['title' => 'Dashboard', 'href' => '/dashboard', 'icon' => 'LayoutGrid'],
                    ],
                ],
            ], $request->user()),
        ];
    }
}
PHP);

    // 1. First resource creates a dedicated Management group after General (never above Dashboard)
    $this->artisan('crud:generate', [
        '--model'        => 'User',
        '--register-nav' => true,
        '--force'        => true,
    ])->assertSuccessful();

    $afterFirst = File::get($mwPath);
    $patcher    = new CrudConfigPatcher();

    expect($patcher->isValidPhp($afterFirst))->toBeTrue()
        ->and($afterFirst)->toContain("'title' => 'Management'")
        ->and($afterFirst)->toContain("'icon' => 'Users'")
        ->and(strpos($afterFirst, "'Dashboard'"))->toBeLessThan(strpos($afterFirst, "'Management'"))
        ->and(strpos($afterFirst, "'Management'"))->toBeLessThan(strpos($afterFirst, "'/dashboard/users'"));

    // 2. Second resource appends inside Management after Users
    $this->artisan('crud:generate', [
        '--model'        => 'Post',
        '--register-nav' => true,
        '--force'        => true,
    ])->assertSuccessful();

    $afterSecond = File::get($mwPath);
    expect($patcher->isValidPhp($afterSecond))->toBeTrue()
        ->and(substr_count($afterSecond, "'title' => 'Management'"))->toBe(1)
        ->and(strpos($afterSecond, "'/dashboard/users'"))->toBeLessThan(strpos($afterSecond, "'/dashboard/posts'"));
});

it('warns in crud:doctor when SpatieRoleResolver is active without HasRoles on User model', function () {
    $previousResolver = app(RoleResolver::class);
    app()->instance(RoleResolver::class, new SpatieRoleResolver());

    try {
        config(['auth.providers.users.model' => \Illuminate\Foundation\Auth\User::class]);

        $this->artisan('crud:doctor')
            ->assertSuccessful()
            ->expectsOutputToContain('User missing Spatie HasRoles trait (policies will return 403)');
    } finally {
        app()->instance(RoleResolver::class, $previousResolver);
    }
});

it('maps an already-existing database table cleanly into ModelScaffolder descriptors', function () {
    Schema::create('studio_projects', function (Blueprint $table) {
        $table->id();
        $table->string('title');
        $table->text('body')->nullable();
        $table->boolean('is_featured')->default(false);
        $table->json('tags')->nullable();
        $table->timestamp('published_at')->nullable();
        $table->timestamps();
        $table->softDeletes();
    });

    $cmd     = new CrudGenerateCommand();
    $inspect = new ReflectionMethod($cmd, 'inspectExistingTableColumns');
    $inspect->setAccessible(true);

    $result     = $inspect->invoke($cmd, 'studio_projects');
    $scaffolder = new ModelScaffolder(new Filesystem());
    $patcher    = new CrudConfigPatcher();

    $hasSoftDeletes = collect($result['raw'])->contains(fn ($c) => $c['name'] === 'deleted_at');
    $modelRes       = $scaffolder->writeModel('StudioProject', $result['model_columns'], softDeletes: $hasSoftDeletes, hasFactory: true, force: true);
    $modelCode      = File::get($modelRes['path']);

    expect($hasSoftDeletes)->toBeTrue()
        ->and(array_column($result['model_columns'], 'name'))->toEqual(['title', 'body', 'is_featured', 'tags', 'published_at'])
        ->and($patcher->isValidPhp($modelCode))->toBeTrue()
        ->and($modelCode)->toContain('SoftDeletes')
        ->and($modelCode)->toContain("'is_featured' => 'boolean'")
        ->and($modelCode)->toContain("'published_at' => 'datetime'");
});
