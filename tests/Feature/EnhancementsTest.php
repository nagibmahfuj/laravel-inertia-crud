<?php

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use NagibMahfuj\Crud\Contracts\SettingsStore;
use NagibMahfuj\Crud\CrudController;
use NagibMahfuj\Crud\CrudService;
use NagibMahfuj\Crud\Services\SettingsService;
use NagibMahfuj\Crud\Support\Generator\CrudInspector;
use NagibMahfuj\Crud\Tests\Fixtures\Product;
use NagibMahfuj\Crud\Tests\Fixtures\ProductPolicy;
use NagibMahfuj\Crud\Tests\Fixtures\SoftArticle;
use NagibMahfuj\Crud\Tests\Fixtures\SoftArticlePolicy;

afterEach(function () {
    if (app()->bound(SettingsStore::class)) {
        app(SettingsStore::class)->forgetAll();
    }
});

// ── 1. display_format with Eloquent date/datetime casts ──────

it('preserves custom display_format strings on Eloquent date/datetime cast attributes without throwing or mutating', function () {
    $controller = new class(app(CrudService::class)) extends CrudController
    {
        protected function resourceConfig(): array
        {
            return [
                'model'         => Product::class,
                'resource_name' => 'Product',
                'route_prefix'  => 'cast-format-products',
                'page_prefix'   => 'Dashboard/Products',
                'actions'       => ['show', 'edit', 'delete'],
                'columns'       => [
                    ['key' => 'name', 'label' => 'Name', 'type' => 'text'],
                    [
                        'key'            => 'created_at',
                        'label'          => 'Birthday Label',
                        'type'           => 'text',
                        'display_format' => static fn (Product $record): string => $record->created_at->format('d F'),
                    ],
                    [
                        'key'            => 'created_year',
                        'label'          => 'Year',
                        'type'           => 'text',
                        // Verifies original Carbon attribute on $record was NOT mutated by the previous display_format
                        'display_format' => static fn (Product $record): string => $record->created_at->format('Y'),
                    ],
                ],
            ];
        }
    };

    Route::middleware(['web', 'auth'])->get('/dashboard/cast-format-products', fn (\Illuminate\Http\Request $req) => $controller->index($req));

    $user    = $this->createUser('super_admin');
    $product = Product::create(['name' => 'Birthday Coke', 'sku' => 'BDAY-1']);
    $product->forceFill(['created_at' => '2026-01-27 10:00:00'])->save();

    $res = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/cast-format-products');

    $res->assertOk();
    $row = $res->json('props.data.data.0');

    expect($row['created_at'])->toBe('27 January')
        ->and($row['created_year'])->toBe('2026')
        ->and($row['_can']['update'])->toBeTrue()
        ->and($row['_record_title'])->toBe('Birthday Coke');
});

// ── 2. Server-resolved crudAuth.logoutUrl shared Inertia prop ─

it('shares crudAuth.logoutUrl resolving default /logout or prefixed Fortify logout route automatically', function () {
    $user = $this->createUser('super_admin');
    Product::create(['name' => 'Test', 'sku' => 'AUTH-1']);

    // Without a named `logout` route, falls back to `/logout`
    $defaultRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/products');

    $defaultRes->assertOk();
    expect($defaultRes->json('props.crudAuth.logoutUrl'))->toBe('/logout');

    // Register a custom prefixed Fortify-style logout route
    Route::post('/dashboard/logout', static fn () => redirect('/'))->name('logout');
    app('router')->getRoutes()->refreshNameLookups();

    $prefixedRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/products');

    $prefixedRes->assertOk();
    expect($prefixedRes->json('props.crudAuth.logoutUrl'))->toBe('/dashboard/logout');
});

// ── 3. sticky_first_column & show_actions_max_visible ────────

it('resolves sticky_first_column and show_actions_max_visible with 3-tier precedence across config, App Settings Hub, and controller', function () {
    $user = $this->createUser('super_admin');
    config()->set('crud.settings.enabled', true);

    $service = app(CrudService::class);
    $settings = app(SettingsService::class);

    // 1. Default values
    $defaultMeta = $service->buildMeta(['model' => Product::class, 'route_prefix' => 'products']);
    expect($defaultMeta['sticky_first_column'])->toBeFalse()
        ->and($defaultMeta['show_actions_max_visible'])->toBe(2);

    // 2. Static config/crud.php overrides
    config()->set('crud.sticky_first_column', true);
    config()->set('crud.show_actions_max_visible', 1);

    $configMeta = $service->buildMeta(['model' => Product::class, 'route_prefix' => 'products']);
    expect($configMeta['sticky_first_column'])->toBeTrue()
        ->and($configMeta['show_actions_max_visible'])->toBe(1);

    // 3. App Settings Hub overrides static config (including null = show all inline)
    $settings->saveGroup('crud_defaults', [
        'sticky_first_column'      => true,
        'show_actions_max_visible' => null,
    ]);

    $shared = $settings->sharedProps($user);
    expect($shared['crudDefaults']['stickyFirstColumn'])->toBeTrue()
        ->and($shared['crudDefaults']['showActionsMaxVisible'])->toBeNull();

    $settingsMeta = $service->buildMeta(['model' => Product::class, 'route_prefix' => 'products']);
    expect($settingsMeta['sticky_first_column'])->toBeTrue()
        ->and($settingsMeta['show_actions_max_visible'])->toBeNull();

    // 4. Per-controller overrides always win (even explicit false / 0 / null)
    $controllerMeta = $service->buildMeta([
        'model'                    => Product::class,
        'route_prefix'             => 'products',
        'sticky_first_column'      => false,
        'show_actions_max_visible' => 0,
    ]);
    expect($controllerMeta['sticky_first_column'])->toBeFalse()
        ->and($controllerMeta['show_actions_max_visible'])->toBe(0);

    // 5. CrudInspector feature summary recognizes sticky_first_column
    $summary = app(CrudInspector::class)->buildFeatureSummary([
        'sticky_first_column' => true,
        'actions'             => ['show'],
    ]);
    expect($summary)->toContain('sticky');
});

it('persists sticky_first_column and show_actions_max_visible via App Settings Hub controller while staying backwards-compatible', function () {
    config()->set('crud.settings.enabled', true);

    // Register settings routes dynamically since crud.settings.enabled starts false during TestCase boot
    Route::middleware(['web', 'auth'])->group(function () {
        Route::post('/dashboard/settings/crud-defaults', [\NagibMahfuj\Crud\Http\Controllers\CrudSettingsController::class, 'updateCrudDefaults']);
    });

    $admin = $this->createUser('super_admin');

    // Full payload with new options
    $res = $this->actingAs($admin)
        ->postJson('/dashboard/settings/crud-defaults', [
            'per_page'                 => 25,
            'max_per_page'             => 100,
            'import_format'            => 'csv',
            'export_format'            => 'csv',
            'bulk_actions_style'       => 'floating',
            'row_actions_style'        => 'dropdown',
            'column_header_menu'       => true,
            'sticky_first_column'      => true,
            'sticky_actions'           => true,
            'show_actions_max_visible' => 3,
            'pagination_position'      => 'inline',
            'toggle_style'             => 'switch',
            'date_field_picker'        => true,
            'toast_position'           => 'top-center',
            'toast_duration'           => 4000,
        ]);

    $res->assertOk()
        ->assertJsonPath('values.sticky_first_column', true)
        ->assertJsonPath('values.show_actions_max_visible', 3)
        ->assertJsonPath('crudSettings.crudDefaults.stickyFirstColumn', true)
        ->assertJsonPath('crudSettings.crudDefaults.showActionsMaxVisible', 3);

    // Setting show_actions_max_visible to null ("Show all inline") succeeds
    $allInline = $this->actingAs($admin)
        ->postJson('/dashboard/settings/crud-defaults', [
            'per_page'                 => 25,
            'max_per_page'             => 100,
            'import_format'            => 'csv',
            'export_format'            => 'csv',
            'bulk_actions_style'       => 'floating',
            'row_actions_style'        => 'dropdown',
            'column_header_menu'       => true,
            'sticky_first_column'      => false,
            'sticky_actions'           => true,
            'show_actions_max_visible' => null,
            'pagination_position'      => 'inline',
            'toggle_style'             => 'switch',
            'date_field_picker'        => true,
            'toast_position'           => 'top-center',
            'toast_duration'           => 4000,
        ]);

    $allInline->assertOk()
        ->assertJsonPath('values.sticky_first_column', false)
        ->assertJsonPath('values.show_actions_max_visible', null);
});

// ── 4. html-preview, show media fields & action pinning ──────

it('evaluates html-preview closures, strips closures, resolves subject_value, and forwards gallery/file/action metadata', function () {
    $service = app(CrudService::class);
    $record  = Product::create([
        'name' => 'Winner Email',
        'sku'  => 'Congratulations :nominee_name!',
    ]);

    $fields = $service->prepareFieldsForFrontend([
        [
            'key'                => 'body',
            'label'              => 'Email HTML',
            'type'               => 'html-preview',
            'col_span'           => 2,
            'subject_field'      => 'sku',
            'placeholders_field' => 'placeholders',
            'placeholders'       => static fn (?Model $r): array => ['nominee_name', 'birthday_date'],
            'sample_data'        => static fn (?Model $r): array => ['nominee_name' => 'Ayesha', 'birthday_date' => '27 January'],
            'wrapper_html'       => static fn (?Model $r): string => '<div>{{subject}} - {{content}}</div>',
            'preview_headers'    => static fn (?Model $r): array => [['label' => 'To', 'value' => ':nominee_name']],
            'preview_height'     => 520,
            'default_view'       => 'split',
            'sandbox'            => '',
        ],
    ], 'edit', $record);

    expect($fields)->toHaveCount(1)
        ->and($fields[0]['subject_field'])->toBe('sku')
        ->and($fields[0]['placeholders'])->toEqual(['nominee_name', 'birthday_date'])
        ->and($fields[0]['sample_data'])->toEqual(['nominee_name' => 'Ayesha', 'birthday_date' => '27 January'])
        ->and($fields[0]['wrapper_html'])->toBe('<div>{{subject}} - {{content}}</div>')
        ->and($fields[0]['preview_headers'])->toEqual([['label' => 'To', 'value' => ':nominee_name']])
        ->and($fields[0]['preview_height'])->toBe(520)
        ->and($fields[0]['default_view'])->toBe('split')
        ->and($fields[0]['sandbox'])->toBe('')
        ->and(json_encode($fields))->not->toBeFalse();

    $showFields = $service->prepareShowFields([
        'show_fields' => [
            [
                'key'             => 'name',
                'label'           => 'Rendered Email',
                'type'            => 'html-preview',
                'col_span'        => 2,
                'hide_label'      => true,
                'subject_field'   => 'sku',
                'sample_data'     => static fn () => ['nominee_name' => 'Ayesha'],
                'wrapper_html'    => static fn () => '<main>{{content}}</main>',
                'preview_headers' => [['label' => 'To', 'value' => ':nominee_name']],
                'preview_height'  => 600,
                'show_source'     => true,
            ],
            [
                'key'          => 'photos',
                'label'        => 'Uploaded Photos',
                'type'         => 'images',
                'section'      => 'Uploaded Photos',
                'col_span'     => 2,
                'hide_label'   => true,
                'grid_columns' => 4,
                'previewable'  => true,
                'downloadable' => true,
                'display_format' => static fn () => ['photos/1.jpg', 'photos/2.jpg'],
            ],
            [
                'key'          => 'attachments',
                'label'        => 'Documents',
                'type'         => 'files',
                'previewable'  => true,
                'downloadable' => false,
                'display_format' => static fn () => [
                    ['path' => 'docs/spec.pdf', 'name' => 'Spec.pdf', 'size' => 2048],
                ],
            ],
        ],
    ], $record);

    expect($showFields)->toHaveCount(3)
        ->and($showFields[0]['hide_label'])->toBeTrue()
        ->and($showFields[0]['subject_value'])->toBe('Congratulations :nominee_name!')
        ->and($showFields[0]['wrapper_html'])->toBe('<main>{{content}}</main>')
        ->and($showFields[0]['preview_height'])->toBe(600)
        ->and($showFields[0]['show_source'])->toBeTrue()
        ->and($showFields[1]['type'])->toBe('images')
        ->and($showFields[1]['grid_columns'])->toBe(4)
        ->and($showFields[1]['hide_label'])->toBeTrue()
        ->and($showFields[1]['value'])->toEqual(['photos/1.jpg', 'photos/2.jpg'])
        ->and($showFields[2]['type'])->toBe('files')
        ->and($showFields[2]['downloadable'])->toBeFalse()
        ->and(json_encode($showFields))->not->toBeFalse();

    // Custom action show_pinned & show_in_more forwarding
    $meta = $service->buildMeta([
        'model'          => Product::class,
        'route_prefix'   => 'products',
        'custom_actions' => [
            [
                'key'         => 'pin_me',
                'label'       => 'Pin Me',
                'scope'       => 'row',
                'show_pinned' => true,
                'handler'     => static fn () => null,
            ],
            [
                'key'          => 'hide_me',
                'label'        => 'More Only',
                'scope'        => 'row',
                'show_in_more' => true,
                'handler'      => static fn () => null,
            ],
        ],
    ], 'show', $record);

    expect($meta['custom_actions'][0]['show_pinned'])->toBeTrue()
        ->and($meta['custom_actions'][1]['show_in_more'])->toBeTrue();
});

it('renders valid PHP syntax for all controller, policy, and model stubs with PHPStan Level 7 PHPDocs', function () {
    $stubs = [
        __DIR__ . '/../../stubs/CrudController.stub'                => ['{{ namespace }}' => 'App\\Http\\Controllers\\Dashboard', '{{ class }}' => 'DemoController', '{{ modelFqcn }}' => 'App\\Models\\Demo', '{{ resourceName }}' => 'Demo', '{{ routePrefix }}' => 'demos', '{{ pagePrefix }}' => 'Dashboard/Demos', '{{ perPage }}' => '15', '{{ searchable }}' => "'name'", '{{ actions }}' => "'show'", '{{ extraConfig }}' => '', '{{ columns }}' => '', '{{ filters }}' => '', '{{ fields }}' => ''],
        __DIR__ . '/../../stubs/CrudPolicy.stub'                    => ['{{ namespace }}' => 'App\\Policies', '{{ class }}' => 'DemoPolicy', '{{ resourceKey }}' => 'demos'],
        __DIR__ . '/../../stubs/starter/UserControllerColumn.stub'  => ['{{ namespace }}' => 'App\\Http\\Controllers\\Dashboard', '{{ pagePrefix }}' => 'Dashboard/Users'],
        __DIR__ . '/../../stubs/starter/UserControllerSpatie.stub'  => ['{{ namespace }}' => 'App\\Http\\Controllers\\Dashboard', '{{ pagePrefix }}' => 'Dashboard/Users'],
        __DIR__ . '/../../stubs/starter/UserPolicy.stub'            => ['{{ namespace }}' => 'App\\Policies'],
        __DIR__ . '/../../stubs/starter/PostController.stub'        => ['{{ namespace }}' => 'App\\Http\\Controllers\\Dashboard', '{{ pagePrefix }}' => 'Dashboard/Posts'],
        __DIR__ . '/../../stubs/starter/PostPolicy.stub'            => ['{{ namespace }}' => 'App\\Policies'],
        __DIR__ . '/../../stubs/starter/PostModel.stub'             => [],
    ];

    $patcher = app(\NagibMahfuj\Crud\Support\Generator\CrudConfigPatcher::class);

    foreach ($stubs as $path => $replacements) {
        $rendered = str_replace(array_keys($replacements), array_values($replacements), file_get_contents($path));
        expect($patcher->isValidPhp($rendered))->toBeTrue("Stub failed syntax check: {$path}");
    }
});
