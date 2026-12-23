<?php

namespace NagibMahfuj\Crud\Commands;

use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use NagibMahfuj\Crud\Contracts\RoleResolver;
use NagibMahfuj\Crud\Support\Console\CrudBanner;
use NagibMahfuj\Crud\Support\Generator\CrudConfigPatcher;
use NagibMahfuj\Crud\Support\Generator\CrudInspector;
use NagibMahfuj\Crud\Support\Generator\ModelScaffolder;
use NagibMahfuj\Crud\Support\StarterBootstrapper;

use function Laravel\Prompts\confirm;
use function Laravel\Prompts\info;
use function Laravel\Prompts\multiselect;
use function Laravel\Prompts\search;
use function Laravel\Prompts\select;
use function Laravel\Prompts\table;
use function Laravel\Prompts\text;
use function Laravel\Prompts\warning;

class CrudGenerateCommand extends Command
{
    protected $signature = 'crud:generate
        {--M|model= : Model class name (e.g., Product or Billing/Invoice)}
        {--update : Update features on an existing CRUD controller in-place (preserves custom code)}
        {--new-model : Create a new Model (+ migration/factory/seeder) before generating CRUD}
        {--route-prefix= : Route prefix (e.g., products)}
        {--page-prefix= : Inertia page prefix (e.g., Dashboard/Products)}
        {--controller-namespace= : Controller namespace}
        {--actions= : Comma-separated actions (create,edit,duplicate,delete,show,export,import)}
        {--per-page= : Default rows per page (e.g., 15)}
        {--form-mode= : Form UX mode (page, modal, drawer)}
        {--form-columns= : Form grid column count (1 or 2)}
        {--row-selection= : Enable row selection checkboxes & bulk actions (true or false)}
        {--bulk-style= : Bulk toolbar style (inline or floating)}
        {--row-style= : Row actions style (inline or dropdown)}
        {--header-menu= : Sortable column header Asc/Desc/Hide dropdown menu (true or false)}
        {--sticky-column= : Column key to pin on the left during horizontal scroll}
        {--sticky-actions : Pin the trailing Actions column on the right edge}
        {--pagination-position= : Pagination bar placement (inline or sticky)}
        {--delete-confirm= : Tiered delete confirmation (literal like DELETE or field:email)}
        {--stats : Scaffold a starter KPI stats row}
        {--with-filters : Auto-generate starter filters from detected column types}
        {--with-import : Scaffold a starter CSV import schema when import action is enabled}
        {--sync-columns : With --update, append newly migrated database columns to columns & fields}
        {--register-route : Auto-register Route::crudResource() in routes/web.php}
        {--register-nav : Auto-add sidebar nav link to HandleInertiaRequests.php}
        {--policy : Also generate a policy}
        {--pages : Also generate Inertia TSX pages}
        {--permissions : Also add entry to config/crud.php permissions}
        {--all : Generate controller + policy + pages + config entry}
        {--force : Overwrite existing files}';

    protected $description = 'Interactive CRUD studio: inspect models, generate or update CRUD features, and create new models/migrations';

    protected Filesystem $files;

    protected CrudConfigPatcher $patcher;

    protected CrudInspector $inspector;

    protected ModelScaffolder $modelScaffolder;

    /**
     * Track generated artifact outcomes for the final summary table.
     *
     * @var array<int, array{0: string, 1: string, 2: string}>
     */
    protected array $results = [];

    /**
     * Track whether migrations still need to be executed by the user.
     */
    protected bool $pendingMigrationHint = false;

    /**
     * Column type mapping from DB to CRUD field types.
     */
    protected array $typeMap = [
        'varchar'    => 'text',
        'character'  => 'text',
        'char'       => 'text',
        'string'     => 'text',
        'text'       => 'textarea',
        'longtext'   => 'textarea',
        'mediumtext' => 'textarea',
        'int'        => 'number',
        'integer'    => 'number',
        'bigint'     => 'number',
        'smallint'   => 'number',
        'tinyint'    => 'number',
        'float'      => 'number',
        'double'     => 'number',
        'decimal'    => 'number',
        'boolean'    => 'toggle',
        'bool'       => 'toggle',
        'date'       => 'date',
        'datetime'   => 'datetime',
        'timestamp'  => 'datetime',
        'json'       => 'tags',
        'enum'       => 'select',
    ];

    /**
     * Columns to auto-exclude from index display.
     */
    protected array $hiddenColumns = [
        'password',
        'remember_token',
        'email_verified_at',
        'updated_at',
        'deleted_at',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'two_factor_confirmed_at',
    ];

    /**
     * Columns to exclude from form fields entirely.
     */
    protected array $excludeFromFields = [
        'id',
        'created_at',
        'updated_at',
        'deleted_at',
        'remember_token',
        'email_verified_at',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'two_factor_confirmed_at',
        'created_by',
        'updated_by',
    ];

    public function __construct()
    {
        parent::__construct();
        $this->files           = new Filesystem();
        $this->patcher         = new CrudConfigPatcher();
        $this->inspector       = new CrudInspector($this->files, $this->patcher);
        $this->modelScaffolder = new ModelScaffolder($this->files);
    }

    public function handle(): int
    {
        $this->results              = [];
        $this->pendingMigrationHint = false;
        $this->renderBanner();

        if ($this->option('new-model')) {
            $this->runInteractivePreflightCheck();
            return $this->handleInteractiveNewModel();
        }

        if ($this->option('model')) {
            if ($this->option('update')) {
                return $this->handleNonInteractiveUpdate();
            }

            return $this->handleNonInteractive();
        }

        $this->runInteractivePreflightCheck();

        return $this->handleInteractive();
    }

    /**
     * Detect an un-installed host app before starting interactive scaffolding
     * so users do not hit skipped config/nav entries or missing frontend imports.
     */
    protected function runInteractivePreflightCheck(): void
    {
        if (!$this->input->isInteractive()) {
            return;
        }

        $missingConfig     = !$this->files->exists(config_path('crud.php'));
        $missingComponents = !$this->files->exists(resource_path('js/components/crud/ResourceIndex.tsx'));
        $inertiaPath       = app_path('Http/Middleware/HandleInertiaRequests.php');
        $missingWiring     = $this->files->exists($inertiaPath)
            && !str_contains($this->files->get($inertiaPath), 'NavBuilder::filter');

        if (!$missingConfig && !$missingComponents && !$missingWiring) {
            return;
        }

        $missingItems = [];
        if ($missingConfig) {
            $missingItems[] = 'config/crud.php (required so BaseCrudPolicy allows access)';
        }
        if ($missingComponents) {
            $missingItems[] = 'resources/js/components/crud/ (required React UI components)';
        }
        if ($missingWiring) {
            $missingItems[] = 'HandleInertiaRequests / AppSidebar NavBuilder wiring (required for dynamic sidebar links)';
        }

        warning('Package setup is incomplete in this app:');
        foreach ($missingItems as $item) {
            $this->line("  <fg=yellow>•</> {$item}");
        }
        $this->newLine();

        $choice = select(
            label: 'How would you like to prepare the app before generating CRUD?',
            options: [
                'starter' => 'Run `crud:install --starter` now (Recommended — publishes config/components, sets up roles & wires sidebar)',
                'quick'   => 'Quick publish missing config/components' . ($missingWiring ? ' & wire sidebar/flash' : '') . ' now',
                'skip'    => 'Continue anyway (I will finish setup manually)',
            ],
            default: 'starter',
        );

        if ($choice === 'starter') {
            $this->call('crud:install', ['--starter' => true]);
            $this->newLine();
            return;
        }

        if ($choice === 'quick') {
            if ($missingConfig) {
                $this->call('vendor:publish', ['--tag' => 'crud-config']);
            }
            if ($missingComponents) {
                $this->call('vendor:publish', ['--tag' => 'crud-assets']);
            }
            if ($missingWiring) {
                $bootstrapper = new StarterBootstrapper($this->files);
                $bootstrapper->wireApplication([], false);
                if (!empty($bootstrapper->results())) {
                    $this->table(['Artifact', 'Status', 'Details'], $bootstrapper->results());
                }
            }
            $this->newLine();
        }
    }

    // ── Banner ───────────────────────────────────────────────

    protected function renderBanner(): void
    {
        $controllerNs = (string) config('crud.generator.controller_namespace', 'App\\Http\\Controllers\\Dashboard');
        $pagesRoot    = $this->resolvePagesRoot();
        $chunkEnabled = (bool) config('crud.chunk_upload.enabled', true);
        $chunkRoute   = '/' . ltrim((string) config('crud.chunk_upload.route', '/crud/chunk-upload'), '/');
        $configExists = $this->files->exists(config_path('crud.php'));

        $chunkDisplay  = $chunkEnabled ? "<fg=green>Enabled</> <fg=gray>(POST {$chunkRoute})</>" : '<fg=yellow>Disabled</>';
        $configDisplay = $configExists ? '<fg=green>Published</> <fg=gray>(config/crud.php)</>' : '<fg=yellow>Using defaults</> <fg=gray>(run vendor:publish --tag=crud-config)</>';

        CrudBanner::render(
            command: $this,
            mode: 'STUDIO',
            subtitle: 'Interactive CRUD Studio for Laravel + Inertia (React/TS)',
            metaRows: [
                [
                    'label' => 'Defaults',
                    'value' => "Controllers: <options=bold>{$controllerNs}</>  <fg=gray>•</>  Pages: <options=bold>{$pagesRoot}</>",
                ],
                [
                    'label' => 'Chunk Upload',
                    'value' => "{$chunkDisplay}  <fg=gray>•</>  Config: {$configDisplay}",
                ],
            ],
            interactive: $this->input->isInteractive(),
        );
    }

    protected function resolvePackageVersion(): string
    {
        return CrudBanner::resolvePackageVersion();
    }

    // ── Interactive Studio Entry ─────────────────────────────

    protected function handleInteractive(): int
    {
        $models = $this->inspector->inspectModels();

        if (!empty($models)) {
            info('Discovered Eloquent Models & CRUD Status:');

            $rows = array_map(fn (array $m) => [
                $m['model_ref'],
                $m['table'] ? ($m['table_exists'] ? $m['table'] : "{$m['table']} (not migrated)") : '—',
                $m['has_crud'] ? '✓ CRUD Ready' : '○ Not scaffolded',
                $m['controller']['short_name'] ?? '—',
                $m['feature_summary'],
            ], $models);

            table(
                headers: ['Model', 'Table', 'Status', 'Controller', 'Active Features'],
                rows: $rows,
            );
        } else {
            warning('No Eloquent models found in ' . config('crud.generator.model_path', 'app/Models') . '. You can create one right here!');
        }

        $implemented   = array_values(array_filter($models, fn ($m) => $m['has_crud']));
        $unimplemented = array_values(array_filter($models, fn ($m) => !$m['has_crud']));

        $modeOptions = [];
        if (!empty($models)) {
            $unimplementedCount      = count($unimplemented);
            $modeOptions['generate'] = $unimplementedCount > 0
                ? "Generate CRUD for an existing model ({$unimplementedCount} pending)"
                : 'Generate CRUD for an existing model';
        }
        if (!empty($implemented)) {
            $implementedCount      = count($implemented);
            $modeOptions['update'] = "Update features on an existing CRUD ({$implementedCount} implemented)";
        }
        $modeOptions['new-model'] = 'Create a new Model (+ migration/factory/seeder) & generate CRUD';

        $defaultMode = !empty($unimplemented)
            ? 'generate'
            : (!empty($implemented) ? 'update' : 'new-model');

        $mode = select(
            label: 'What would you like to do?',
            options: $modeOptions,
            default: $defaultMode,
        );

        if ($mode === 'new-model') {
            return $this->handleInteractiveNewModel();
        }

        if ($mode === 'update') {
            return $this->handleInteractiveUpdate($implemented);
        }

        // Mode: Generate CRUD for an existing model (un-scaffolded models sorted first)
        $orderedModels = array_merge($unimplemented, $implemented);
        $modelLabels   = [];
        foreach ($orderedModels as $m) {
            $tag = $m['has_crud'] ? '✓ CRUD Ready' : '○ Not scaffolded';
            $modelLabels[$m['model_ref']] = "{$m['model_ref']}  [{$tag}]";
        }

        $selectedRef = search(
            label: 'Select a model to generate CRUD for',
            options: fn (string $query) => collect($modelLabels)
                ->filter(fn ($label, $ref) => $query === '' || str_contains(strtolower($label), strtolower($query)) || str_contains(strtolower($ref), strtolower($query)))
                ->toArray(),
            placeholder: 'Type to filter models...',
        );

        $selectedRecord = collect($models)->firstWhere('model_ref', $selectedRef);
        if ($selectedRecord && $selectedRecord['has_crud']) {
            $existingChoice = select(
                label: "{$selectedRef} already has a CRUD ({$selectedRecord['controller']['relative_path']}). How would you like to proceed?",
                options: [
                    'patch'      => 'Update features in-place (Recommended — preserves custom code)',
                    'regenerate' => 'Regenerate files from scratch (overwrites existing files)',
                    'cancel'     => 'Cancel',
                ],
                default: 'patch',
            );

            if ($existingChoice === 'cancel') {
                info('Cancelled.');
                return self::SUCCESS;
            }

            if ($existingChoice === 'patch') {
                return $this->runInPlaceFeatureUpdater($selectedRecord);
            }

            return $this->runInteractiveGenerateWizard(
                modelRef: $selectedRef,
                prefilledColumns: null,
                forceDefault: true,
                modelSoftDeletes: (bool) $selectedRecord['soft_deletes'],
            );
        }

        return $this->runInteractiveGenerateWizard(
            modelRef: $selectedRef,
            prefilledColumns: null,
            forceDefault: (bool) $this->option('force'),
            modelSoftDeletes: (bool) ($selectedRecord['soft_deletes'] ?? false),
        );
    }

    // ── Interactive Workflow 1: New Model + Migration Builder ─

    protected function handleInteractiveNewModel(): int
    {
        info('New Model & Migration Builder');

        $rawName = text(
            label: 'Model name (e.g., Invoice or Billing/Invoice)',
            placeholder: 'Invoice',
            required: true,
            validate: function (string $value): ?string {
                $norm = $this->modelScaffolder->normalizeModelRef($value);
                if (!$this->modelScaffolder->isValidModelRef($norm)) {
                    return 'Please enter a valid StudlyCase PHP class name (e.g. Invoice or Billing/Invoice).';
                }
                return null;
            },
        );

        $modelRef  = $this->modelScaffolder->normalizeModelRef($rawName);
        $tableName = $this->modelScaffolder->inferTableName($modelRef);

        if ($this->files->exists($this->modelScaffolder->modelFilePath($modelRef))) {
            warning("Model {$modelRef} already exists at app/Models/{$modelRef}.php.");
            if (confirm("Continue to CRUD generation for existing model {$modelRef}?", true)) {
                return $this->runInteractiveGenerateWizard($modelRef, null, (bool) $this->option('force'));
            }
            return self::SUCCESS;
        }

        // Guard against an orphaned or pre-existing table in the database before creating a conflicting migration
        $tableAlreadyExists = false;
        try {
            $tableAlreadyExists = Schema::hasTable($tableName);
        } catch (\Throwable) {
            $tableAlreadyExists = false;
        }

        $useExistingTable = false;
        if ($tableAlreadyExists) {
            warning("Table '{$tableName}' already exists in the database.");
            $tableAction = select(
                label: "How would you like to handle the existing '{$tableName}' table?",
                options: [
                    'use_existing'  => "Map {$modelRef} to the existing '{$tableName}' table (skip migration & inspect live columns)",
                    'create_anyway' => "Define new columns & write migration anyway (resolve/drop '{$tableName}' before migrating)",
                    'cancel'        => 'Cancel',
                ],
                default: 'use_existing',
            );

            if ($tableAction === 'cancel') {
                info('Cancelled.');
                return self::SUCCESS;
            }

            $useExistingTable = ($tableAction === 'use_existing');
        }

        if ($useExistingTable) {
            $existingCols   = $this->inspectExistingTableColumns($tableName);
            $useSoftDeletes = collect($existingCols['raw'])->contains(fn ($c) => $c['name'] === 'deleted_at');

            $companionFiles = multiselect(
                label: 'Select companion Laravel files to create',
                options: [
                    'factory' => 'Model Factory',
                    'seeder'  => 'Database Seeder',
                ],
                default: [],
            );

            $createMigration = false;
            $createFactory   = in_array('factory', $companionFiles, true);
            $createSeeder    = in_array('seeder', $companionFiles, true);
            $definedColumns  = $existingCols['model_columns'];
        } else {
            $companionFiles = multiselect(
                label: 'Select companion Laravel files & model traits to create',
                options: [
                    'migration'    => "Database Migration (create_{$tableName}_table)",
                    'soft_deletes' => 'SoftDeletes trait & softDeletes() migration column',
                    'factory'      => 'Model Factory',
                    'seeder'       => 'Database Seeder',
                ],
                default: ['migration'],
            );

            $createMigration = in_array('migration', $companionFiles, true);
            $useSoftDeletes  = in_array('soft_deletes', $companionFiles, true);
            $createFactory   = in_array('factory', $companionFiles, true);
            $createSeeder    = in_array('seeder', $companionFiles, true);

            $definedColumns = [];
            if (confirm('Define database columns interactively now?', true)) {
                $definedColumns = $this->promptInteractiveColumns();
            }
        }

        $force = (bool) $this->option('force');

        // 1. Write Model
        $modelOutcome    = $this->modelScaffolder->writeModel($modelRef, $definedColumns, $useSoftDeletes, true, $force);
        $this->results[] = ['Model', $modelOutcome['status'], $modelOutcome['relative_path']];

        // 2. Write Migration
        if ($createMigration) {
            $migOutcome      = $this->modelScaffolder->writeMigration($modelRef, $definedColumns, $useSoftDeletes, $force);
            $this->results[] = ['Migration', $migOutcome['status'], $migOutcome['relative_path']];
        }

        // 3. Optional Factory & Seeder via Laravel's native generators
        $modelBase = class_basename(str_replace('/', '\\', $modelRef));
        if ($createFactory) {
            $this->callSilent('make:factory', [
                'name'    => "{$modelBase}Factory",
                '--model' => $modelOutcome['fqcn'],
            ]);
            $this->results[] = ['Factory', 'CREATED', "database/factories/{$modelBase}Factory.php"];
        }
        if ($createSeeder) {
            $this->callSilent('make:seeder', [
                'name' => "{$modelBase}Seeder",
            ]);
            $this->results[] = ['Seeder', 'CREATED', "database/seeders/{$modelBase}Seeder.php"];
        }

        // Ensure the newly written class is autoloadable inside this same CLI process
        if (!class_exists($modelOutcome['fqcn']) && $this->files->exists($modelOutcome['path'])) {
            require_once $modelOutcome['path'];
        }

        // 4. Optional immediate migrate (safely guarded against DB/migration errors)
        $didMigrate = false;
        if ($createMigration) {
            $migratePrompt = $tableAlreadyExists
                ? "Table '{$tableName}' already exists — run `php artisan migrate` anyway?"
                : 'Run `php artisan migrate` now so columns are live in the database?';

            if (confirm($migratePrompt, !$tableAlreadyExists)) {
                try {
                    $exitCode   = $this->call('migrate');
                    $didMigrate = ($exitCode === self::SUCCESS);
                } catch (\Throwable $e) {
                    $didMigrate                 = false;
                    $this->pendingMigrationHint = true;
                    $this->newLine();
                    warning('Migration failed: ' . $e->getMessage());
                    $this->line('  <fg=gray>Tip: Resolve the table/migration conflict (or run `php artisan migrate:fresh`), then migrate again. Continuing with your defined columns.</>');
                }
            } else {
                $this->pendingMigrationHint = true;
            }
        }

        $prefilledColumns = ($didMigrate || $useExistingTable)
            ? $this->detectColumns($modelRef)
            : $this->modelScaffolder->toCrudColumns($definedColumns, $useSoftDeletes);

        if (empty($prefilledColumns) && !empty($definedColumns)) {
            $prefilledColumns = $this->modelScaffolder->toCrudColumns($definedColumns, $useSoftDeletes);
        }

        if (!confirm("Continue to generate CRUD scaffolding for {$modelRef}?", true)) {
            $this->table(['Artifact', 'Status', 'Path'], $this->results);
            return self::SUCCESS;
        }

        return $this->runInteractiveGenerateWizard(
            modelRef: $modelRef,
            prefilledColumns: $prefilledColumns,
            forceDefault: $force,
            modelSoftDeletes: $useSoftDeletes,
        );
    }

    /**
     * Interactive column builder loop for new models & migrations.
     *
     * @return array<int, array<string, mixed>>
     */
    protected function promptInteractiveColumns(): array
    {
        $columns = [];

        while (true) {
            if (!empty($columns)) {
                $this->newLine();
                table(
                    headers: ['#', 'Column', 'Type', 'Modifiers', 'Default'],
                    rows: collect($columns)->values()->map(function ($col, $i) {
                        $mods = array_values(array_filter([
                            $col['nullable'] ? 'nullable' : null,
                            $col['unique'] ? 'unique' : null,
                            $col['index'] ? 'index' : null,
                        ]));
                        return [
                            (string) ($i + 1),
                            $col['name'],
                            $col['type'] === 'decimal'
                                ? "decimal({$col['precision']},{$col['scale']})"
                                : ($col['type'] === 'foreignId' ? "foreignId → {$col['foreign_table']}" : $col['type']),
                            empty($mods) ? 'required' : implode(', ', $mods),
                            $col['default'] !== null && $col['default'] !== '' ? (string) $col['default'] : '—',
                        ];
                    })->toArray(),
                );
            }

            $colName = trim(text(
                label: empty($columns)
                    ? 'Add column name (leave empty to finish)'
                    : 'Add another column name (leave empty to finish)',
                placeholder: empty($columns) ? 'title' : 'Press Enter when done',
                validate: function (string $value) use ($columns): ?string {
                    $clean = trim($value);
                    if ($clean === '') {
                        return null;
                    }
                    if (!preg_match('/^[a-z][a-z0-9_]*$/', $clean)) {
                        return 'Use lowercase snake_case (e.g. title, price, is_active, category_id).';
                    }
                    if (in_array($clean, ['id', 'created_at', 'updated_at', 'deleted_at'], true)) {
                        return "'{$clean}' is added automatically.";
                    }
                    if (collect($columns)->contains('name', $clean)) {
                        return "Column '{$clean}' has already been added.";
                    }
                    return null;
                },
            ));

            if ($colName === '') {
                break;
            }

            $defaultType = match (true) {
                Str::endsWith($colName, '_id')                                      => 'foreignId',
                Str::startsWith($colName, ['is_', 'has_', 'can_']) || $colName === 'active' => 'boolean',
                Str::endsWith($colName, '_at')                                      => 'datetime',
                Str::endsWith($colName, '_date') || $colName === 'date'             => 'date',
                in_array($colName, ['body', 'description', 'content', 'notes', 'excerpt'], true) => 'text',
                in_array($colName, ['price', 'amount', 'total', 'cost', 'rate'], true) => 'decimal',
                in_array($colName, ['tags', 'meta', 'metadata', 'options'], true)   => 'json',
                default                                                             => 'string',
            };

            $type = select(
                label: "Column type for '{$colName}'",
                options: [
                    'string'     => 'string (VARCHAR 255)',
                    'text'       => 'text (Long text / Markdown)',
                    'integer'    => 'integer',
                    'bigInteger' => 'bigInteger',
                    'decimal'    => 'decimal (currency / exact numbers)',
                    'boolean'    => 'boolean (true/false toggle)',
                    'date'       => 'date',
                    'datetime'   => 'datetime',
                    'json'       => 'json (tags / structured data)',
                    'foreignId'  => 'foreignId (belongsTo relation)',
                ],
                default: $defaultType,
            );

            $precision    = 10;
            $scale        = 2;
            $foreignTable = null;
            $foreignModel = null;

            if ($type === 'decimal') {
                $precision = (int) text(label: 'Decimal precision (total digits)', default: '10');
                $scale     = (int) text(label: 'Decimal scale (decimal places)', default: '2');
            } elseif ($type === 'foreignId') {
                $inferredStem  = preg_replace('/_id$/', '', $colName) ?: $colName;
                $foreignTable  = text(label: 'Referenced table name', default: Str::plural($inferredStem));
                $foreignModel  = text(label: 'Related Model FQCN', default: 'App\\Models\\' . Str::studly($inferredStem));
            }

            $modifiers = multiselect(
                label: "Modifiers for '{$colName}'",
                options: [
                    'nullable' => 'Nullable',
                    'unique'   => 'Unique index',
                    'index'    => 'Standard index',
                    'default'  => 'Set default value',
                ],
                default: $type === 'text' || $type === 'json' || $type === 'datetime' ? ['nullable'] : [],
            );

            $defaultVal = null;
            if (in_array('default', $modifiers, true)) {
                $defaultVal = text(
                    label: "Default value for '{$colName}'",
                    default: $type === 'boolean' ? 'false' : '',
                );
            }

            $columns[] = [
                'name'          => $colName,
                'type'          => $type,
                'precision'     => $precision,
                'scale'         => $scale,
                'foreign_table' => $foreignTable,
                'foreign_model' => $foreignModel,
                'nullable'      => in_array('nullable', $modifiers, true),
                'unique'        => in_array('unique', $modifiers, true),
                'index'         => in_array('index', $modifiers, true),
                'default'       => $defaultVal,
            ];
        }

        return $columns;
    }

    // ── Interactive Workflow 2: Update Existing CRUD ─────────

    /**
     * @param  array<int, array<string, mixed>>  $implementedModels
     */
    protected function handleInteractiveUpdate(array $implementedModels): int
    {
        $options = [];
        foreach ($implementedModels as $m) {
            $options[$m['model_ref']] = "{$m['model_ref']}  ({$m['controller']['short_name']} — {$m['feature_summary']})";
        }

        $selectedRef = select(
            label: 'Select an existing CRUD resource to update',
            options: $options,
        );

        $record = collect($implementedModels)->firstWhere('model_ref', $selectedRef);
        if (!$record) {
            warning('Could not locate selected CRUD controller.');
            return self::FAILURE;
        }

        return $this->runInPlaceFeatureUpdater($record);
    }

    /**
     * @param  array<string, mixed>  $record
     */
    protected function runInPlaceFeatureUpdater(array $record): int
    {
        $controller = $record['controller'];
        $config     = $controller['config'];
        $artifacts  = $controller['artifacts'];
        $modelRef   = $record['model_ref'];
        $modelBase  = $record['model_base'];
        $routePrefix = (string) ($config['route_prefix'] ?? Str::kebab(Str::plural($modelBase)));
        $pagePrefix  = (string) ($config['page_prefix'] ?? 'Dashboard/' . Str::plural($modelBase));
        $controllerNs = preg_replace('/\\\\[^\\\\]+$/', '', (string) $controller['class'])
            ?: (string) config('crud.generator.controller_namespace', 'App\\Http\\Controllers\\Dashboard');

        $this->newLine();
        info("Inspecting {$controller['relative_path']}:");
        table(
            headers: ['Check / Artifact', 'Current State'],
            rows: [
                ['Controller', $controller['relative_path']],
                ['Actions', implode(', ', (array) ($config['actions'] ?? []))],
                ['Form UX', ($config['form_mode'] ?? 'page') . ' • ' . ($config['form_columns'] ?? 1) . ' col(s)'],
                ['Bulk / Row UX', 'row_selection=' . (!empty($config['row_selection']) ? 'true' : 'false') . ' • bulk=' . ($config['bulk_actions_style'] ?? config('crud.bulk_actions_style', 'inline')) . ' • row=' . ($config['row_actions_style'] ?? config('crud.row_actions_style', 'inline'))],
                ['Sticky / Header Menu', 'header_menu=' . (($config['column_header_menu'] ?? config('crud.column_header_menu', true)) ? 'true' : 'false') . ' • sticky_actions=' . (!empty($config['sticky_actions']) ? 'true' : 'false')],
                ['Tiered Delete Confirm', !empty($config['delete_confirm']) ? 'Enabled' : 'Disabled (1-click)'],
                ['Companion Files', sprintf(
                    'Policy %s • Index %s • Form %s • Show %s • Permissions %s • Route %s • Nav %s',
                    $artifacts['policy'] ? '✓' : '✗',
                    $artifacts['index_page'] ? '✓' : '✗',
                    $artifacts['form_page'] ? '✓' : '✗',
                    $artifacts['show_page'] ? '✓' : '✗',
                    $artifacts['permissions'] ? '✓' : '✗',
                    $artifacts['route'] ? '✓' : '✗',
                    $artifacts['nav'] ? '✓' : '✗',
                )],
            ],
        );

        $updateStyle = select(
            label: 'How would you like to update this CRUD?',
            options: [
                'patch'      => 'Update features in-place (Recommended — preserves custom code, closures & hooks)',
                'regenerate' => 'Regenerate controller & artifacts from scratch (--force)',
            ],
            default: 'patch',
        );

        if ($updateStyle === 'regenerate') {
            return $this->runInteractiveGenerateWizard(
                modelRef: $modelRef,
                prefilledColumns: null,
                forceDefault: true,
                modelSoftDeletes: (bool) $record['soft_deletes'],
            );
        }

        // Detect any new DB columns not yet in controller columns/fields
        $dbColumns        = $this->detectColumns($modelRef);
        $existingColKeys  = array_column($config['columns'] ?? [], 'key');
        $existingFldKeys  = (array) ($config['field_keys'] ?? []);
        $missingDbCols    = array_values(array_filter(
            $dbColumns,
            fn ($c) => !in_array($c['name'], $existingColKeys, true) && !in_array($c['name'], $this->hiddenColumns, true)
        ));

        $areaOptions = [
            'actions'  => 'Resource Actions (create, edit, duplicate, delete, show, export, import)',
            'table_ux' => 'Table & Bulk UX (row_selection, bulk_actions_style, row_actions_style, header menu, sticky columns, per_page)',
            'form_ux'  => 'Form UX (form_mode, form_columns)',
            'safety'   => 'Destructive Confirmations (delete_confirm, bulk_force_delete_confirm)',
        ];
        if (!empty($missingDbCols)) {
            $areaOptions['sync_columns'] = 'Sync New DB Columns (' . count($missingDbCols) . ' new column(s) detected)';
        }
        $areaOptions['artifacts'] = 'Scaffold / Wire Missing Companion Files (Policy, Show.tsx, Config, Route, Nav)';

        $areas = multiselect(
            label: 'Which areas would you like to update?',
            options: $areaOptions,
            default: ['table_ux'],
            required: true,
        );

        $updates       = [];
        $removals      = [];
        $stickyUpdate  = null;
        $appendCols    = [];
        $appendFields  = [];
        $diffRows      = [];
        $nextActions   = (array) ($config['actions'] ?? ['create', 'edit', 'delete', 'export']);

        // 1. Actions
        if (in_array('actions', $areas, true)) {
            $nextActions = multiselect(
                label: 'Enabled resource actions',
                options: $this->actionPromptOptions(),
                default: $nextActions,
            );
            if ($nextActions !== (array) ($config['actions'] ?? [])) {
                $updates['actions'] = $nextActions;
                $diffRows[]         = ['actions', implode(', ', (array) ($config['actions'] ?? [])), implode(', ', $nextActions)];
            }
        }

        // 2. Table & Bulk UX
        if (in_array('table_ux', $areas, true)) {
            $curRowSel     = (bool) ($config['row_selection'] ?? false);
            $curBulkStyle  = (string) ($config['bulk_actions_style'] ?? config('crud.bulk_actions_style', 'inline'));
            $curRowStyle   = (string) ($config['row_actions_style'] ?? config('crud.row_actions_style', 'inline'));
            $curHeaderMenu = (bool) ($config['column_header_menu'] ?? config('crud.column_header_menu', true));
            $curStickyAct  = (bool) ($config['sticky_actions'] ?? config('crud.sticky_actions', false));
            $curPagPos     = (string) ($config['pagination_position'] ?? config('crud.pagination_position', 'inline'));
            $curPerPage    = (int) ($config['per_page'] ?? 15);
            $curLeftSticky = collect($config['columns'] ?? [])->firstWhere('sticky', 'left')['key'] ?? '__none__';

            $newRowSel = confirm('Enable row selection checkboxes & BulkActions?', $curRowSel);
            if ($newRowSel !== $curRowSel) {
                if ($newRowSel) {
                    $updates['row_selection'] = true;
                } else {
                    $removals[] = 'row_selection';
                }
                $diffRows[] = ['row_selection', $curRowSel ? 'true' : 'false', $newRowSel ? 'true' : 'false'];
            }

            if ($newRowSel) {
                $newBulkStyle = select(
                    label: 'Bulk actions toolbar style',
                    options: [
                        'inline'   => 'Inline bar above table (default)',
                        'floating' => 'Floating bottom-center toolbar (with Esc clear)',
                    ],
                    default: $curBulkStyle,
                );
                if ($newBulkStyle !== $curBulkStyle) {
                    if ($newBulkStyle === 'inline' && config('crud.bulk_actions_style', 'inline') === 'inline') {
                        $removals[] = 'bulk_actions_style';
                    } else {
                        $updates['bulk_actions_style'] = $newBulkStyle;
                    }
                    $diffRows[] = ['bulk_actions_style', $curBulkStyle, $newBulkStyle];
                }
            }

            $newRowStyle = select(
                label: 'Row actions display style',
                options: [
                    'inline'   => 'Inline icon buttons (default)',
                    'dropdown' => 'Compact dropdown menu (⋯)',
                ],
                default: $curRowStyle,
            );
            if ($newRowStyle !== $curRowStyle) {
                if ($newRowStyle === 'inline' && config('crud.row_actions_style', 'inline') === 'inline') {
                    $removals[] = 'row_actions_style';
                } else {
                    $updates['row_actions_style'] = $newRowStyle;
                }
                $diffRows[] = ['row_actions_style', $curRowStyle, $newRowStyle];
            }

            $newHeaderMenu = confirm('Enable sortable column header dropdown menu (Asc / Desc / Hide)?', $curHeaderMenu);
            if ($newHeaderMenu !== $curHeaderMenu) {
                if ($newHeaderMenu === true && config('crud.column_header_menu', true) === true) {
                    $removals[] = 'column_header_menu';
                } else {
                    $updates['column_header_menu'] = $newHeaderMenu;
                }
                $diffRows[] = ['column_header_menu', $curHeaderMenu ? 'true' : 'false', $newHeaderMenu ? 'true' : 'false'];
            }

            if (!empty($existingColKeys)) {
                $stickyOptions = ['__none__' => 'None (no sticky left column)'];
                foreach ($existingColKeys as $colKey) {
                    $stickyOptions[$colKey] = "Pin '{$colKey}' on the left";
                }
                $newLeftSticky = select(
                    label: 'Sticky left column on horizontal scroll',
                    options: $stickyOptions,
                    default: isset($stickyOptions[$curLeftSticky]) ? $curLeftSticky : '__none__',
                );
                if ($newLeftSticky !== $curLeftSticky) {
                    $stickyUpdate = [
                        'left'         => $newLeftSticky === '__none__' ? null : $newLeftSticky,
                        'clear_others' => true,
                    ];
                    $diffRows[] = ['sticky left column', $curLeftSticky === '__none__' ? 'none' : $curLeftSticky, $newLeftSticky === '__none__' ? 'none' : $newLeftSticky];
                }
            }

            $newStickyAct = confirm('Pin the trailing Actions column to the right edge (sticky_actions)?', $curStickyAct);
            if ($newStickyAct !== $curStickyAct) {
                if (!$newStickyAct && !config('crud.sticky_actions', false)) {
                    $removals[] = 'sticky_actions';
                } else {
                    $updates['sticky_actions'] = $newStickyAct;
                }
                $diffRows[] = ['sticky_actions', $curStickyAct ? 'true' : 'false', $newStickyAct ? 'true' : 'false'];
            }

            $newPagPos = (string) select(
                label: 'Pagination bar position',
                options: [
                    'inline' => 'Below table (default)',
                    'sticky' => 'Sticky bottom bar (pinned to viewport bottom)',
                ],
                default: $curPagPos,
            );
            if ($newPagPos !== $curPagPos) {
                if ($newPagPos === 'inline' && config('crud.pagination_position', 'inline') === 'inline') {
                    $removals[] = 'pagination_position';
                } else {
                    $updates['pagination_position'] = $newPagPos;
                }
                $diffRows[] = ['pagination_position', $curPagPos, $newPagPos];
            }

            $newPerPage = (int) text(label: 'Default rows per page', default: (string) $curPerPage);
            if ($newPerPage > 0 && $newPerPage !== $curPerPage) {
                $updates['per_page'] = $newPerPage;
                $diffRows[]          = ['per_page', (string) $curPerPage, (string) $newPerPage];
            }
        }

        // 3. Form UX
        if (in_array('form_ux', $areas, true)) {
            $curFormMode = (string) ($config['form_mode'] ?? 'page');
            $curFormCols = (int) ($config['form_columns'] ?? 1);

            $newFormMode = select(
                label: 'Create / Edit form UX mode',
                options: [
                    'page'   => 'Dedicated Inertia pages (default)',
                    'modal'  => 'In-place Modal dialog',
                    'drawer' => 'Slide-over Drawer panel',
                ],
                default: $curFormMode,
            );
            if ($newFormMode !== $curFormMode) {
                if ($newFormMode === 'page') {
                    $removals[] = 'form_mode';
                } else {
                    $updates['form_mode'] = $newFormMode;
                }
                $diffRows[] = ['form_mode', $curFormMode, $newFormMode];
            }

            $newFormCols = (int) select(
                label: 'Form grid columns',
                options: [
                    '1' => '1 column (default)',
                    '2' => '2 columns responsive grid',
                ],
                default: (string) $curFormCols,
            );
            if ($newFormCols !== $curFormCols) {
                if ($newFormCols === 1) {
                    $removals[] = 'form_columns';
                } else {
                    $updates['form_columns'] = $newFormCols;
                }
                $diffRows[] = ['form_columns', (string) $curFormCols, (string) $newFormCols];
            }
        }

        // 4. Safety / Tiered Confirmations
        if (in_array('safety', $areas, true)) {
            $curDelConfirm = $config['delete_confirm'] ?? null;
            $newDelConfirm = $this->promptDeleteConfirm($existingColKeys, is_array($curDelConfirm) ? $curDelConfirm : null);

            if ($newDelConfirm !== $curDelConfirm) {
                if ($newDelConfirm === null) {
                    $removals[] = 'delete_confirm';
                    $diffRows[] = ['delete_confirm', 'Enabled', 'Disabled (1-click)'];
                } else {
                    $updates['delete_confirm'] = $newDelConfirm;
                    $diffRows[]                = ['delete_confirm', $curDelConfirm ? 'Enabled' : 'Disabled', json_encode($newDelConfirm)];
                }
            }

            if ($record['soft_deletes']) {
                $curBulkForce = $config['bulk_force_delete_confirm'] ?? true;
                $requireWord  = confirm('Require typing "DELETE" for bulk permanent delete?', $curBulkForce !== false);
                if (!$requireWord && $curBulkForce !== false) {
                    $updates['bulk_force_delete_confirm'] = false;
                    $diffRows[]                           = ['bulk_force_delete_confirm', 'DELETE keyword', 'Disabled (1-click)'];
                } elseif ($requireWord && $curBulkForce === false) {
                    $removals[] = 'bulk_force_delete_confirm';
                    $diffRows[] = ['bulk_force_delete_confirm', 'Disabled', 'DELETE keyword (default)'];
                }
            }
        }

        // 5. Sync New Database Columns
        if (in_array('sync_columns', $areas, true) && !empty($missingDbCols)) {
            $toSync = multiselect(
                label: 'Select new database columns to append to columns & fields',
                options: collect($missingDbCols)->mapWithKeys(fn ($c) => [$c['name'] => "{$c['name']} ({$c['crud_type']})"])->toArray(),
                default: array_column($missingDbCols, 'name'),
            );

            foreach ($missingDbCols as $col) {
                if (!in_array($col['name'], $toSync, true)) {
                    continue;
                }
                $appendCols[] = $this->formatColumnLine($col);
                if (!in_array($col['name'], $this->excludeFromFields, true) && !in_array($col['name'], $existingFldKeys, true)) {
                    $appendFields[] = $this->formatFieldLine($col);
                }
            }

            if (!empty($toSync)) {
                $diffRows[] = ['sync columns', '—', 'Append: ' . implode(', ', $toSync)];
            }
        }

        // 6. Missing Companion Artifacts
        $companionToRun = [];
        if (in_array('artifacts', $areas, true)) {
            $missingArtifactOptions = [];
            if (!$artifacts['policy']) {
                $missingArtifactOptions['policy'] = "Generate {$modelBase}Policy";
            }
            if (!$artifacts['index_page'] || !$artifacts['form_page'] || (in_array('show', $nextActions, true) && !$artifacts['show_page'])) {
                $missingArtifactOptions['pages'] = "Generate missing Inertia pages under {$artifacts['pages_dir']}";
            }
            if (!$artifacts['permissions']) {
                $missingArtifactOptions['permissions'] = "Add '{$routePrefix}' to config/crud.php";
            }
            if (!$artifacts['route']) {
                $missingArtifactOptions['route'] = "Register Route::crudResource('{$routePrefix}', ...) in routes/web.php";
            }
            if (!$artifacts['nav']) {
                $missingArtifactOptions['nav'] = "Add sidebar nav item to HandleInertiaRequests.php";
            }

            if (empty($missingArtifactOptions)) {
                info('All companion files (Policy, Pages, Permissions, Route, Nav) are already present!');
            } else {
                $companionToRun = multiselect(
                    label: 'Select missing companion files to generate / wire',
                    options: $missingArtifactOptions,
                    default: array_keys($missingArtifactOptions),
                );
            }
        }

        // Auto-offer Show.tsx if 'show' was newly added and Show.tsx doesn't exist
        if (in_array('show', $nextActions, true) && !$artifacts['show_page'] && !in_array('pages', $companionToRun, true)) {
            $companionToRun[] = 'show_page';
            $diffRows[]       = ['Show.tsx', 'Missing', "Create {$artifacts['pages_dir']}/Show.tsx"];
        }

        if (empty($diffRows) && empty($companionToRun)) {
            info('No changes selected.');
            return self::SUCCESS;
        }

        if (!empty($diffRows)) {
            $this->newLine();
            info('Planned In-Place Updates:');
            table(headers: ['Setting', 'Before', 'After'], rows: $diffRows);
        }

        if (!confirm('Apply these updates?', true)) {
            info('Cancelled.');
            return self::SUCCESS;
        }

        // Apply safe in-place controller patch
        if (!empty($updates) || !empty($removals) || $stickyUpdate !== null || !empty($appendCols) || !empty($appendFields)) {
            $originalSource = $this->files->get($controller['path']);
            $patchedSource  = $this->patcher->patch(
                source: $originalSource,
                updates: $updates,
                removals: $removals,
                stickyUpdate: $stickyUpdate,
                appendColumns: $appendCols,
                appendFields: $appendFields,
            );

            if (!$this->patcher->isValidPhp($patchedSource)) {
                $this->error("Safety check failed: patched PHP syntax was invalid. {$controller['relative_path']} was NOT modified.");
                return self::FAILURE;
            }

            $this->files->put($controller['path'], $patchedSource);
            $this->results[] = ['Controller', 'UPDATED', $controller['relative_path']];
        }

        // Companion artifacts
        $policyNs = (string) config('crud.generator.policy_namespace', 'App\\Policies');
        if (in_array('policy', $companionToRun, true)) {
            $this->generatePolicy($modelBase, $routePrefix, $policyNs, false);
        }
        if (in_array('pages', $companionToRun, true)) {
            $this->generatePages($pagePrefix, $nextActions, false);
        } elseif (in_array('show_page', $companionToRun, true)) {
            $showPath = base_path($this->resolvePageTargetDirectory($pagePrefix) . '/Show.tsx');
            $this->writeFile($showPath, $this->files->get($this->resolveStubPath('ShowPage.stub')), false, 'Show Page');
        }
        if (in_array('permissions', $companionToRun, true)) {
            $this->addToConfig($routePrefix);
        }
        if (in_array('route', $companionToRun, true)) {
            $this->registerRoute($routePrefix, $controllerNs, $modelBase);
        }
        if (in_array('nav', $companionToRun, true)) {
            $this->registerNavItem($modelBase, $routePrefix, $record['model_fqcn']);
        }

        $this->renderCompletionSummary($modelBase, $routePrefix, $controllerNs, in_array('route', $companionToRun, true) || $artifacts['route']);

        return self::SUCCESS;
    }

    // ── Interactive Workflow 3: Full Feature Generation Wizard ─

    /**
     * @param  array<int, array<string, mixed>>|null  $prefilledColumns
     */
    protected function runInteractiveGenerateWizard(
        string $modelRef,
        ?array $prefilledColumns = null,
        bool $forceDefault = false,
        bool $modelSoftDeletes = false,
    ): int {
        $modelBase = class_basename(str_replace('/', '\\', $modelRef));

        // Step 1: Route & Page Prefixes
        $suggestedRoute = Str::kebab(Str::plural($modelBase));
        $routePrefix    = text(
            label: 'Step 1/6 — Route prefix',
            default: $suggestedRoute,
            hint: 'URL segment: ' . rtrim((string) config('crud.url_prefix', '/dashboard'), '/') . "/{$suggestedRoute}",
        );

        $suggestedPage = 'Dashboard/' . Str::plural($modelBase);
        $pagePrefix    = text(
            label: 'Step 2/6 — Inertia page prefix',
            default: $suggestedPage,
            hint: 'Relative path under ' . $this->resolvePagesRoot() . '/',
        );

        // Step 3: Columns & Sticky Pinning
        $columns = $prefilledColumns ?? $this->detectColumns($modelRef);
        $stickyLeftColumn = null;

        if (empty($columns)) {
            warning("Could not detect columns for {$modelRef}. Generating with default structure.");
            $selectedColumns = [];
        } else {
            $this->newLine();
            info('Step 3/6 — Detected columns:');

            $tableRows = collect($columns)->map(fn ($col) => [
                $col['name'],
                $col['crud_type'],
                $col['nullable'] ? 'nullable' : 'required',
                in_array($col['name'], $this->hiddenColumns, true) ? '✗' : '✓',
            ])->toArray();

            table(
                headers: ['Column', 'Type', 'Nullable', 'Show in Index'],
                rows: $tableRows,
            );

            $selectedColumns = multiselect(
                label: 'Select columns to include in the index table',
                options: collect($columns)
                    ->pluck('name')
                    ->mapWithKeys(fn ($name) => [$name => $name])
                    ->toArray(),
                default: collect($columns)
                    ->filter(fn ($col) => !in_array($col['name'], $this->hiddenColumns, true))
                    ->pluck('name')
                    ->toArray(),
            );

            if (!empty($selectedColumns)) {
                $stickyOptions = ['__none__' => 'None (default — standard horizontal scroll)'];
                foreach ($selectedColumns as $colName) {
                    $stickyOptions[$colName] = "Pin '{$colName}' on the left (sticky)";
                }
                $stickyChoice = select(
                    label: 'Pin a primary column on the left during horizontal scroll?',
                    options: $stickyOptions,
                    default: '__none__',
                );
                $stickyLeftColumn = $stickyChoice === '__none__' ? null : $stickyChoice;
            }
        }

        // Step 4: Enabled Resource Actions
        $selectedActions = multiselect(
            label: 'Step 4/6 — Enabled resource actions',
            options: $this->actionPromptOptions(),
            default: ['create', 'edit', 'delete', 'show', 'export'],
        );

        // Step 5: Table, Form & Safety UX Customization
        info('Step 5/6 — Customize Table, Form & Safety Features (press Enter to keep package defaults):');

        $formMode = select(
            label: 'Create / Edit form mode',
            options: [
                'page'   => 'Dedicated Inertia pages (default)',
                'modal'  => 'In-place Modal dialog',
                'drawer' => 'Slide-over Drawer panel',
            ],
            default: 'page',
        );

        $formColumns = (int) select(
            label: 'Form grid columns',
            options: [
                '1' => '1 column (default)',
                '2' => '2 columns responsive grid',
            ],
            default: '1',
        );

        $rowSelection = confirm(
            label: 'Enable multi-row selection checkboxes & bulk actions?',
            default: in_array('delete', $selectedActions, true) || in_array('export', $selectedActions, true),
        );

        $bulkActionsStyle = (string) config('crud.bulk_actions_style', 'inline');
        if ($rowSelection) {
            $bulkActionsStyle = select(
                label: 'Bulk actions toolbar style',
                options: [
                    'inline'   => 'Inline bar above table (default)',
                    'floating' => 'Floating bottom-center toolbar (with Esc clear)',
                ],
                default: $bulkActionsStyle,
            );
        }

        $rowActionsStyle = select(
            label: 'Row actions display style',
            options: [
                'inline'   => 'Inline icon buttons (default)',
                'dropdown' => 'Compact dropdown menu (⋯)',
            ],
            default: (string) config('crud.row_actions_style', 'inline'),
        );

        $columnHeaderMenu = confirm(
            label: 'Enable sortable column header dropdown menu (Asc / Desc / Hide)?',
            default: (bool) config('crud.column_header_menu', true),
        );

        $stickyActions = confirm(
            label: 'Pin the trailing Actions column to the right edge on horizontal scroll?',
            default: (bool) config('crud.sticky_actions', false),
        );

        $paginationPosition = (string) select(
            label: 'Pagination bar position',
            options: [
                'inline' => 'Below table (default)',
                'sticky' => 'Sticky bottom bar (pinned to viewport bottom)',
            ],
            default: (string) config('crud.pagination_position', 'inline'),
        );

        $perPage = (int) text(
            label: 'Default rows per page',
            default: '15',
            validate: fn (string $v) => ctype_digit(trim($v)) && (int) $v > 0 ? null : 'Enter a positive integer.',
        );

        $extrasOptions = [
            'stats'          => 'Scaffold starter KPI stats cards row (stats)',
            'filters'        => 'Auto-generate starter filters from column types',
            'delete_confirm' => 'Configure tiered destructive delete confirmation (delete_confirm)',
        ];
        if (in_array('import', $selectedActions, true)) {
            $extrasOptions['import'] = 'Scaffold starter CSV import schema (import)';
        }
        if ($modelSoftDeletes) {
            $extrasOptions['disable_bulk_force_keyword'] = 'Disable "DELETE" keyword requirement on bulk permanent delete';
        }

        $selectedExtras = multiselect(
            label: 'Optional extras to scaffold',
            options: $extrasOptions,
            default: [],
        );

        $deleteConfirm = null;
        if (in_array('delete_confirm', $selectedExtras, true)) {
            $deleteConfirm = $this->promptDeleteConfirm($selectedColumns, null, true);
        }

        $features = [
            'per_page'                  => $perPage,
            'form_mode'                 => $formMode,
            'form_columns'              => $formColumns,
            'row_selection'             => $rowSelection,
            'bulk_actions_style'        => $bulkActionsStyle,
            'row_actions_style'         => $rowActionsStyle,
            'column_header_menu'        => $columnHeaderMenu,
            'sticky_column'             => $stickyLeftColumn,
            'sticky_actions'            => $stickyActions,
            'pagination_position'       => $paginationPosition,
            'delete_confirm'            => $deleteConfirm,
            'bulk_force_delete_confirm' => in_array('disable_bulk_force_keyword', $selectedExtras, true) ? false : null,
            'with_stats'                => in_array('stats', $selectedExtras, true),
            'with_filters'              => in_array('filters', $selectedExtras, true),
            'with_import'               => in_array('import', $selectedExtras, true),
        ];

        // Step 6: Artifacts & App Wiring
        $artifactOptions = [
            'controller'  => 'Controller',
            'policy'      => 'Policy',
            'pages'       => 'Inertia Pages (Index.tsx, Form.tsx' . (in_array('show', $selectedActions, true) ? ', Show.tsx)' : ')'),
            'permissions' => 'Add entry to config/crud.php permissions',
            'route'       => 'Register Route::crudResource(...) in routes/web.php',
            'nav'         => 'Add sidebar link to HandleInertiaRequests.php navGroups',
        ];

        $generateOptions = multiselect(
            label: 'Step 6/6 — What to generate & wire?',
            options: $artifactOptions,
            default: ['controller', 'policy', 'pages', 'permissions', 'route'],
        );

        // Final Summary & Confirm
        $controllerNs = (string) config('crud.generator.controller_namespace', 'App\\Http\\Controllers\\Dashboard');
        $policyNs     = (string) config('crud.generator.policy_namespace', 'App\\Policies');
        $pagesDir     = $this->resolvePageTargetDirectory($pagePrefix);
        $modelFqcn    = $this->resolveModelFqcn($modelRef);

        $summaryRows = [
            ['Model', $modelFqcn],
            ['Actions', empty($selectedActions) ? '(none)' : implode(', ', $selectedActions)],
            ['Table UX', "per_page={$perPage} • row_selection=" . ($rowSelection ? 'true' : 'false') . " • bulk={$bulkActionsStyle} • row={$rowActionsStyle}" . ($stickyLeftColumn ? " • sticky={$stickyLeftColumn}" : '') . ($stickyActions ? ' • sticky_actions' : '')],
            ['Form UX', "mode={$formMode} • columns={$formColumns}" . ($deleteConfirm ? ' • tiered delete' : '')],
        ];

        if (in_array('controller', $generateOptions, true)) {
            $summaryRows[] = ['Controller', "{$controllerNs}\\{$modelBase}Controller"];
        }
        if (in_array('policy', $generateOptions, true)) {
            $summaryRows[] = ['Policy', "{$policyNs}\\{$modelBase}Policy"];
        }
        if (in_array('pages', $generateOptions, true)) {
            $summaryRows[] = ['Pages', "{$pagesDir}/Index.tsx, Form.tsx" . (in_array('show', $selectedActions, true) ? ', Show.tsx' : '')];
        }
        if (in_array('permissions', $generateOptions, true)) {
            $summaryRows[] = ['Permissions', "config/crud.php → resources.{$routePrefix}"];
        }
        if (in_array('route', $generateOptions, true)) {
            $summaryRows[] = ['Route', "routes/web.php → Route::crudResource('{$routePrefix}', ...)"];
        }
        if (in_array('nav', $generateOptions, true)) {
            $summaryRows[] = ['Sidebar Nav', "HandleInertiaRequests.php → /dashboard/{$routePrefix}"];
        }

        $this->newLine();
        info('Generation Summary:');
        table(headers: ['Artifact / Setting', 'Target'], rows: $summaryRows);

        if (!confirm('Generate these files?', true)) {
            info('Cancelled.');
            return self::SUCCESS;
        }

        $force = $forceDefault || (bool) $this->option('force');

        if (in_array('controller', $generateOptions, true)) {
            $this->generateController($modelRef, $routePrefix, $pagePrefix, $controllerNs, $columns, $selectedColumns, $selectedActions, $force, $features);
        }
        if (in_array('policy', $generateOptions, true)) {
            $this->generatePolicy($modelBase, $routePrefix, $policyNs, $force);
        }
        if (in_array('pages', $generateOptions, true)) {
            $this->generatePages($pagePrefix, $selectedActions, $force);
        }
        if (in_array('permissions', $generateOptions, true)) {
            $this->addToConfig($routePrefix);
        }
        if (in_array('route', $generateOptions, true)) {
            $this->registerRoute($routePrefix, $controllerNs, $modelBase);
        }
        if (in_array('nav', $generateOptions, true)) {
            $this->registerNavItem($modelBase, $routePrefix, $modelFqcn);
        }

        $this->renderCompletionSummary($modelBase, $routePrefix, $controllerNs, in_array('route', $generateOptions, true));

        return self::SUCCESS;
    }

    // ── Non-Interactive Modes (CLI / CI) ─────────────────────

    protected function handleNonInteractive(): int
    {
        $modelRef = (string) $this->option('model');

        if ($modelRef === '') {
            $this->error('Model name is required. Use --model=ModelName');
            return self::FAILURE;
        }

        $modelBase       = class_basename(str_replace('/', '\\', $modelRef));
        $modelFqcn       = $this->resolveModelFqcn($modelRef);
        $routePrefix     = $this->option('route-prefix') ?: Str::kebab(Str::plural($modelBase));
        $pagePrefix      = $this->option('page-prefix') ?: 'Dashboard/' . Str::plural($modelBase);
        $controllerNs    = $this->option('controller-namespace') ?: config('crud.generator.controller_namespace', 'App\\Http\\Controllers\\Dashboard');
        $policyNs        = config('crud.generator.policy_namespace', 'App\\Policies');
        $generateAll     = (bool) $this->option('all');
        $force           = (bool) $this->option('force');
        $columns         = $this->detectColumns($modelRef);
        $selectedColumns = collect($columns)
            ->filter(fn ($col) => !in_array($col['name'], $this->hiddenColumns, true))
            ->pluck('name')
            ->toArray();

        $actionsOption   = $this->option('actions');
        $selectedActions = $actionsOption !== null
            ? array_values(array_filter(array_map('trim', explode(',', (string) $actionsOption))))
            : ['create', 'edit', 'delete', 'export'];

        $features = $this->parseNonInteractiveFeatures();

        // Always generate controller
        $this->generateController($modelRef, $routePrefix, $pagePrefix, $controllerNs, $columns, $selectedColumns, $selectedActions, $force, $features);

        if ($generateAll || $this->option('policy')) {
            $this->generatePolicy($modelBase, $routePrefix, $policyNs, $force);
        }
        if ($generateAll || $this->option('pages')) {
            $this->generatePages($pagePrefix, $selectedActions, $force);
        }
        if ($generateAll || $this->option('permissions')) {
            $this->addToConfig($routePrefix);
        }
        if ($this->option('register-route')) {
            $this->registerRoute($routePrefix, $controllerNs, $modelBase);
        }
        if ($this->option('register-nav')) {
            $this->registerNavItem($modelBase, $routePrefix, $modelFqcn);
        }

        $this->renderCompletionSummary($modelBase, $routePrefix, $controllerNs, (bool) $this->option('register-route'));

        return self::SUCCESS;
    }

    protected function handleNonInteractiveUpdate(): int
    {
        $modelRef     = (string) $this->option('model');
        $modelBase    = class_basename(str_replace('/', '\\', $modelRef));
        $modelFqcn    = $this->resolveModelFqcn($modelRef);
        $controllerNs = $this->option('controller-namespace') ?: (string) config('crud.generator.controller_namespace', 'App\\Http\\Controllers\\Dashboard');

        $controllers = $this->inspector->discoverCrudControllers();
        $controller  = $controllers[$modelFqcn] ?? null;

        if ($controller === null) {
            $fallbackPath = $this->namespaceToPath($controllerNs, "{$modelBase}Controller.php");
            if (!$this->files->exists($fallbackPath)) {
                $this->error("No existing CRUD controller found for {$modelRef}. Run without --update to generate one.");
                return self::FAILURE;
            }
            $source     = $this->files->get($fallbackPath);
            $controller = [
                'class'         => "{$controllerNs}\\{$modelBase}Controller",
                'path'          => $fallbackPath,
                'relative_path' => ltrim(str_replace(base_path(), '', $fallbackPath), '/'),
                'config'        => $this->patcher->extractConfig($source),
            ];
        }

        $config       = $controller['config'];
        $routePrefix  = (string) ($this->option('route-prefix') ?: ($config['route_prefix'] ?? Str::kebab(Str::plural($modelBase))));
        $pagePrefix   = (string) ($this->option('page-prefix') ?: ($config['page_prefix'] ?? 'Dashboard/' . Str::plural($modelBase)));
        $updates      = [];
        $removals     = [];
        $stickyUpdate = null;

        if ($this->option('actions') !== null) {
            $updates['actions'] = array_values(array_filter(array_map('trim', explode(',', (string) $this->option('actions')))));
        }
        if ($this->option('per-page') !== null) {
            $updates['per_page'] = max(1, (int) $this->option('per-page'));
        }
        if ($this->option('form-mode') !== null) {
            $mode = strtolower((string) $this->option('form-mode'));
            if (in_array($mode, ['page', 'modal', 'drawer'], true)) {
                if ($mode === 'page') {
                    $removals[] = 'form_mode';
                } else {
                    $updates['form_mode'] = $mode;
                }
            }
        }
        if ($this->option('form-columns') !== null) {
            $cols = (int) $this->option('form-columns') === 2 ? 2 : 1;
            if ($cols === 1) {
                $removals[] = 'form_columns';
            } else {
                $updates['form_columns'] = 2;
            }
        }
        if ($this->option('row-selection') !== null) {
            $rowSel = $this->parseBoolOption($this->option('row-selection'));
            if ($rowSel) {
                $updates['row_selection'] = true;
            } else {
                $removals[] = 'row_selection';
            }
        }
        if ($this->option('bulk-style') !== null) {
            $style = strtolower((string) $this->option('bulk-style')) === 'floating' ? 'floating' : 'inline';
            if ($style === 'inline' && config('crud.bulk_actions_style', 'inline') === 'inline') {
                $removals[] = 'bulk_actions_style';
            } else {
                $updates['bulk_actions_style'] = $style;
            }
        }
        if ($this->option('row-style') !== null) {
            $style = strtolower((string) $this->option('row-style')) === 'dropdown' ? 'dropdown' : 'inline';
            if ($style === 'inline' && config('crud.row_actions_style', 'inline') === 'inline') {
                $removals[] = 'row_actions_style';
            } else {
                $updates['row_actions_style'] = $style;
            }
        }
        if ($this->option('header-menu') !== null) {
            $headerMenu = $this->parseBoolOption($this->option('header-menu'));
            if ($headerMenu && config('crud.column_header_menu', true)) {
                $removals[] = 'column_header_menu';
            } else {
                $updates['column_header_menu'] = $headerMenu;
            }
        }
        if ($this->option('sticky-actions')) {
            $updates['sticky_actions'] = true;
        }
        if ($this->option('pagination-position') !== null) {
            $pos = strtolower(trim((string) $this->option('pagination-position')));
            if (in_array($pos, ['inline', 'sticky'], true)) {
                if ($pos === 'inline' && config('crud.pagination_position', 'inline') === 'inline') {
                    $removals[] = 'pagination_position';
                } else {
                    $updates['pagination_position'] = $pos;
                }
            }
        }
        if ($this->option('sticky-column') !== null) {
            $col = trim((string) $this->option('sticky-column'));
            $stickyUpdate = [
                'left'         => ($col === '' || $col === 'none' || $col === 'false') ? null : $col,
                'clear_others' => true,
            ];
        }
        if ($this->option('delete-confirm') !== null) {
            $dc = $this->parseDeleteConfirmOption((string) $this->option('delete-confirm'));
            if ($dc === null) {
                $removals[] = 'delete_confirm';
            } else {
                $updates['delete_confirm'] = $dc;
            }
        }

        $appendCols   = [];
        $appendFields = [];
        if ($this->option('sync-columns')) {
            $dbColumns       = $this->detectColumns($modelRef);
            $existingColKeys = array_column($config['columns'] ?? [], 'key');
            $existingFldKeys = (array) ($config['field_keys'] ?? []);
            foreach ($dbColumns as $col) {
                if (!in_array($col['name'], $existingColKeys, true) && !in_array($col['name'], $this->hiddenColumns, true)) {
                    $appendCols[] = $this->formatColumnLine($col);
                }
                if (!in_array($col['name'], $this->excludeFromFields, true) && !in_array($col['name'], $existingFldKeys, true)) {
                    $appendFields[] = $this->formatFieldLine($col);
                }
            }
        }

        if (!empty($updates) || !empty($removals) || $stickyUpdate !== null || !empty($appendCols) || !empty($appendFields)) {
            $original = $this->files->get($controller['path']);
            $patched  = $this->patcher->patch($original, $updates, $removals, $stickyUpdate, $appendCols, $appendFields);

            if (!$this->patcher->isValidPhp($patched)) {
                $this->error("Safety check failed: patched PHP syntax was invalid. {$controller['relative_path']} was NOT modified.");
                return self::FAILURE;
            }

            $this->files->put($controller['path'], $patched);
            $this->results[] = ['Controller', 'UPDATED', $controller['relative_path']];
        }

        $effectiveActions = $updates['actions'] ?? (array) ($config['actions'] ?? []);
        $policyNs         = (string) config('crud.generator.policy_namespace', 'App\\Policies');

        if ($this->option('policy')) {
            $this->generatePolicy($modelBase, $routePrefix, $policyNs, (bool) $this->option('force'));
        }
        if ($this->option('pages')) {
            $this->generatePages($pagePrefix, $effectiveActions, (bool) $this->option('force'));
        } elseif (in_array('show', $effectiveActions, true)) {
            $showPath = base_path($this->resolvePageTargetDirectory($pagePrefix) . '/Show.tsx');
            if (!$this->files->exists($showPath)) {
                $this->writeFile($showPath, $this->files->get($this->resolveStubPath('ShowPage.stub')), false, 'Show Page');
            }
        }
        if ($this->option('permissions')) {
            $this->addToConfig($routePrefix);
        }
        if ($this->option('register-route')) {
            $this->registerRoute($routePrefix, $controllerNs, $modelBase);
        }
        if ($this->option('register-nav')) {
            $this->registerNavItem($modelBase, $routePrefix, $modelFqcn);
        }

        $this->renderCompletionSummary($modelBase, $routePrefix, $controllerNs, (bool) $this->option('register-route'));

        return self::SUCCESS;
    }

    // ── Completion Summary ───────────────────────────────────

    protected function renderCompletionSummary(
        string $modelBase,
        string $routePrefix,
        string $controllerNs,
        bool $routeRegistered = false,
    ): void {
        $this->newLine();

        if (!empty($this->results)) {
            $this->table(['Artifact', 'Status', 'Path'], $this->results);
            $this->newLine();
        }

        $this->line('  <fg=green;options=bold>✓ Scaffolding complete!</> Next steps:');
        $step = 1;

        if ($this->pendingMigrationHint) {
            $this->line("  <fg=cyan>{$step}.</> Run pending database migrations:");
            $this->line('     <fg=yellow>php artisan migrate</>');
            $step++;
        }

        if (!$routeRegistered) {
            $this->line("  <fg=cyan>{$step}.</> Register the resource route in <options=bold>routes/web.php</>:");
            $this->line("     <fg=yellow>Route::crudResource('{$routePrefix}', \\{$controllerNs}\\{$modelBase}Controller::class);</>");
            $step++;
        }

        $missingConfig     = !$this->files->exists(config_path('crud.php'));
        $missingComponents = !$this->files->exists(resource_path('js/components/crud/ResourceIndex.tsx'));

        if ($missingConfig || $missingComponents) {
            $this->line("  <fg=cyan>{$step}.</> Complete package installation (config, React components, roles & sidebar):");
            $this->line('     <fg=yellow>php artisan crud:install --starter</>');
            $this->line('     <fg=gray>Or minimal publish: php artisan vendor:publish --tag=crud-config && php artisan vendor:publish --tag=crud-assets</>');
            $step++;
        }

        $inertiaPath = app_path('Http/Middleware/HandleInertiaRequests.php');
        if ($this->files->exists($inertiaPath) && !str_contains($this->files->get($inertiaPath), 'NavBuilder::filter')) {
            $this->line("  <fg=cyan>{$step}.</> Wire dynamic sidebar navigation & flash toasts:");
            $this->line('     <fg=yellow>php artisan crud:install --starter --roles=none --examples=none --wire-app</>');
            $step++;
        }

        if ($step === 1) {
            $this->line('  <fg=gray>Your route and CRUD files are ready — visit /dashboard/' . $routePrefix . ' in your browser (run php artisan crud:doctor anytime)!</>');
        }

        $this->newLine();
    }

    // ── Prompt Helpers ───────────────────────────────────────

    /**
     * @return array<string, string>
     */
    protected function actionPromptOptions(): array
    {
        return [
            'create'    => 'Create (Add button & form)',
            'edit'      => 'Edit (Row edit action, inline toggles & status)',
            'duplicate' => 'Duplicate (Opt-in Make a copy action)',
            'delete'    => 'Delete (Row delete, bulk delete & SoftDeletes)',
            'show'      => 'Show (Detail view page Show.tsx)',
            'export'    => 'Export (CSV export & selected-row export)',
            'import'    => 'Import (CSV upload modal, sample CSV & queue)',
        ];
    }

    /**
     * @param  string[]                 $columnKeys
     * @param  array<string, mixed>|null $current
     * @return array<string, string>|null
     */
    protected function promptDeleteConfirm(array $columnKeys, ?array $current = null, bool $forceEnable = false): ?array
    {
        $curMode = 'none';
        if ($current !== null) {
            $curMode = (!empty($current['field']) || !empty($current['confirm_field'])) ? 'field' : 'literal';
        } elseif ($forceEnable) {
            $curMode = 'literal';
        }

        $options = [
            'literal' => 'Require typing a literal keyword (e.g. DELETE)',
            'field'   => 'Require typing a record field (e.g. email, slug, name)',
        ];
        if (!$forceEnable) {
            $options = ['none' => 'Disabled (standard 1-click confirmation)'] + $options;
        }

        $mode = select(
            label: 'Tiered delete confirmation mode',
            options: $options,
            default: isset($options[$curMode]) ? $curMode : array_key_first($options),
        );

        if ($mode === 'none') {
            return null;
        }

        $cfg = [];
        if ($mode === 'field') {
            $defaultField = (string) ($current['field'] ?? $current['confirm_field'] ?? (in_array('email', $columnKeys, true) ? 'email' : (in_array('slug', $columnKeys, true) ? 'slug' : ($columnKeys[0] ?? 'name'))));
            if (!empty($columnKeys)) {
                $fieldChoices = array_combine($columnKeys, $columnKeys);
                $cfg['field'] = select(
                    label: 'Which record attribute must the user type to confirm deletion?',
                    options: $fieldChoices,
                    default: isset($fieldChoices[$defaultField]) ? $defaultField : $columnKeys[0],
                );
            } else {
                $cfg['field'] = text(label: 'Record attribute name to match', default: $defaultField);
            }
        } else {
            $cfg['confirm_text'] = text(
                label: 'Confirmation keyword to type',
                default: (string) ($current['confirm_text'] ?? 'DELETE'),
            );
        }

        $warning = trim(text(
            label: 'Optional warning banner message (leave blank to omit)',
            default: (string) ($current['warning'] ?? 'This action permanently removes the record and cannot be undone.'),
        ));

        if ($warning !== '') {
            $cfg['warning'] = $warning;
        }

        return $cfg;
    }

    /**
     * @return array<string, mixed>
     */
    protected function parseNonInteractiveFeatures(): array
    {
        return [
            'per_page'                  => $this->option('per-page') !== null ? max(1, (int) $this->option('per-page')) : 10,
            'form_mode'                 => in_array(strtolower((string) $this->option('form-mode')), ['page', 'modal', 'drawer'], true)
                ? strtolower((string) $this->option('form-mode'))
                : 'page',
            'form_columns'              => (int) $this->option('form-columns') === 2 ? 2 : 1,
            'row_selection'             => $this->option('row-selection') !== null ? $this->parseBoolOption($this->option('row-selection')) : false,
            'bulk_actions_style'        => strtolower((string) $this->option('bulk-style')) === 'floating' ? 'floating' : (string) config('crud.bulk_actions_style', 'inline'),
            'row_actions_style'         => strtolower((string) $this->option('row-style')) === 'dropdown' ? 'dropdown' : (string) config('crud.row_actions_style', 'inline'),
            'column_header_menu'        => $this->option('header-menu') !== null ? $this->parseBoolOption($this->option('header-menu')) : (bool) config('crud.column_header_menu', true),
            'sticky_column'             => $this->option('sticky-column') ? trim((string) $this->option('sticky-column')) : null,
            'sticky_actions'            => (bool) $this->option('sticky-actions'),
            'pagination_position'       => strtolower((string) $this->option('pagination-position')) === 'sticky' ? 'sticky' : (string) config('crud.pagination_position', 'inline'),
            'delete_confirm'            => $this->option('delete-confirm') !== null ? $this->parseDeleteConfirmOption((string) $this->option('delete-confirm')) : null,
            'bulk_force_delete_confirm' => null,
            'with_stats'                => (bool) $this->option('stats'),
            'with_filters'              => (bool) $this->option('with-filters'),
            'with_import'               => (bool) $this->option('with-import'),
        ];
    }

    protected function parseBoolOption(mixed $value): bool
    {
        return in_array(strtolower(trim((string) $value)), ['1', 'true', 'yes', 'on'], true);
    }

    /**
     * Parse `--delete-confirm=DELETE`, `--delete-confirm=field:email`, or `--delete-confirm=false`.
     *
     * @return array<string, string>|null
     */
    protected function parseDeleteConfirmOption(string $raw): ?array
    {
        $trimmed = trim($raw);
        if ($trimmed === '' || in_array(strtolower($trimmed), ['false', 'none', 'off', '0'], true)) {
            return null;
        }

        if (str_starts_with(strtolower($trimmed), 'field:')) {
            $field = trim(substr($trimmed, 6));
            return $field !== '' ? ['field' => $field] : null;
        }

        return ['confirm_text' => $trimmed];
    }

    // ── Discovery Helpers ────────────────────────────────────

    protected function discoverModels(): array
    {
        return $this->inspector->discoverModelRefs();
    }

    protected function resolveModelFqcn(string $modelRef): string
    {
        return $this->inspector->resolveModelFqcn($modelRef);
    }

    /**
     * Inspect an already-existing database table and convert its columns into
     * ModelScaffolder descriptors so a new Eloquent model can map cleanly to it.
     *
     * @return array{raw: array<int, array<string, mixed>>, model_columns: array<int, array<string, mixed>>}
     */
    protected function inspectExistingTableColumns(string $table): array
    {
        try {
            $dbColumns = Schema::getColumns($table);
        } catch (\Throwable) {
            return ['raw' => [], 'model_columns' => []];
        }

        $modelColumns = [];
        foreach ($dbColumns as $col) {
            $name = (string) ($col['name'] ?? '');
            if ($name === '' || in_array($name, ['id', 'created_at', 'updated_at', 'deleted_at'], true)) {
                continue;
            }

            $fullType = strtolower((string) ($col['type'] ?? $col['type_name'] ?? 'varchar'));
            $crudType = $this->mapColumnType($fullType, $name);

            $modelType = match ($crudType) {
                'toggle'   => 'boolean',
                'number'   => str_contains($fullType, 'decimal') ? 'decimal' : 'integer',
                'date'     => 'date',
                'datetime' => 'datetime',
                'tags'     => 'json',
                'textarea' => 'text',
                default    => 'string',
            };

            $modelColumns[] = [
                'name'     => $name,
                'type'     => $modelType,
                'nullable' => (bool) ($col['nullable'] ?? false),
                'unique'   => false,
                'index'    => false,
                'default'  => $col['default'] ?? null,
            ];
        }

        return [
            'raw'           => $dbColumns,
            'model_columns' => $modelColumns,
        ];
    }

    protected function detectColumns(string $modelRef): array
    {
        $fqcn = $this->resolveModelFqcn($modelRef);

        if (!class_exists($fqcn)) {
            return [];
        }

        try {
            $model = new $fqcn();
            $table = $model->getTable();

            if (!Schema::hasTable($table)) {
                return [];
            }

            $dbColumns = Schema::getColumns($table);

            return collect($dbColumns)->map(function ($col) {
                $fullType = strtolower((string) ($col['type'] ?? $col['type_name'] ?? 'varchar'));
                $typeName = strtolower((string) ($col['type_name'] ?? $col['type'] ?? 'varchar'));

                return [
                    'name'      => $col['name'],
                    'type'      => $typeName,
                    'crud_type' => $this->mapColumnType($fullType, $col['name']),
                    'nullable'  => $col['nullable'] ?? false,
                    'default'   => $col['default'] ?? null,
                ];
            })->toArray();
        } catch (\Throwable) {
            return [];
        }
    }

    protected function mapColumnType(string $dbType, string $columnName): string
    {
        if ($columnName === 'password') {
            return 'password';
        }
        if ($columnName === 'email') {
            return 'email';
        }
        if (Str::endsWith($columnName, '_id')) {
            return 'select';
        }
        if (str_starts_with($dbType, 'tinyint(1)') || $dbType === 'bool' || $dbType === 'boolean') {
            return 'toggle';
        }

        // Strip length/precision parens and MySQL/Postgres modifiers like "unsigned", "signed", "zerofill"
        $normalized = trim((string) preg_replace('/\(.*\)/', '', $dbType));
        $baseType   = preg_split('/\s+/', $normalized)[0] ?? $normalized;

        if (
            $baseType === 'tinyint'
            && (Str::startsWith($columnName, ['is_', 'has_', 'can_'])
                || in_array($columnName, ['active', 'enabled', 'featured', 'published', 'verified'], true))
        ) {
            return 'toggle';
        }

        return $this->typeMap[$baseType] ?? 'text';
    }

    // ── Generators ───────────────────────────────────────────

    /**
     * @param  array<string, mixed>  $features
     */
    protected function generateController(
        string $modelRef,
        string $routePrefix,
        string $pagePrefix,
        string $controllerNs,
        array $columns,
        array $selectedColumns,
        array $selectedActions,
        bool $force,
        array $features = [],
    ): void {
        $stubPath  = $this->resolveStubPath('CrudController.stub');
        $stub      = $this->files->get($stubPath);
        $modelBase = class_basename(str_replace('/', '\\', $modelRef));
        $modelFqcn = $this->resolveModelFqcn($modelRef);

        $stickyColumn = $features['sticky_column'] ?? null;

        // Place sticky-left column first in generated columns so Checkbox + sticky column align cleanly
        $orderedColumns = $columns;
        if ($stickyColumn) {
            usort($orderedColumns, function ($a, $b) use ($stickyColumn) {
                if ($a['name'] === $stickyColumn) return -1;
                if ($b['name'] === $stickyColumn) return 1;
                return 0;
            });
        }

        $columnsStr = '';
        $fieldsStr  = '';
        $searchable = [];

        foreach ($orderedColumns as $col) {
            $name = $col['name'];

            if (in_array($name, $selectedColumns, true)) {
                $isStickyLeft = $stickyColumn !== null && $name === $stickyColumn;
                $columnsStr  .= $this->formatColumnLine($col, $isStickyLeft) . "\n";
            }

            if (!in_array($name, $this->excludeFromFields, true)) {
                $fieldsStr .= $this->formatFieldLine($col) . "\n";
            }

            if (in_array($col['crud_type'], ['text', 'email'], true) && !in_array($name, $this->hiddenColumns, true) && $name !== 'id') {
                $searchable[] = "'{$name}'";
            }
        }

        if (empty($columnsStr)) {
            $nameSticky  = $stickyColumn === 'name' ? ", 'sticky' => 'left'" : '';
            $idSticky    = $stickyColumn === 'id' ? ", 'sticky' => 'left'" : '';
            $columnsStr  = "                ['key' => 'id', 'label' => 'ID', 'sortable' => true, 'type' => 'number'{$idSticky}],\n";
            $columnsStr .= "                ['key' => 'name', 'label' => 'Name', 'sortable' => true, 'type' => 'text'{$nameSticky}],\n";
        }
        if (empty($fieldsStr)) {
            $fieldsStr = "                ['key' => 'name', 'label' => 'Name', 'type' => 'text', 'rules' => 'required|string|max:255', 'required' => true],\n";
        }
        if (empty($searchable)) {
            $searchable = ["'name'"];
        }

        $actionsStr  = implode(', ', array_map(fn ($a) => "'{$a}'", $selectedActions));
        $extraConfig = $this->buildExtraConfigBlock($modelBase, $columns, $selectedActions, $features);
        $filtersStr  = !empty($features['with_filters']) ? $this->buildAutoFiltersBlock($columns) : '';
        $perPage     = (int) ($features['per_page'] ?? 10);

        $replacements = [
            '{{ namespace }}'    => $controllerNs,
            '{{ class }}'        => $modelBase . 'Controller',
            '{{ model }}'        => $modelBase,
            '{{ modelFqcn }}'    => $modelFqcn,
            '{{ resourceName }}' => Str::title(Str::snake($modelBase, ' ')),
            '{{ routePrefix }}'  => $routePrefix,
            '{{ pagePrefix }}'   => $pagePrefix,
            '{{ perPage }}'      => (string) $perPage,
            '{{ searchable }}'   => implode(', ', $searchable),
            '{{ actions }}'      => $actionsStr,
            '{{ extraConfig }}'  => $extraConfig,
            '{{ columns }}'      => rtrim($columnsStr, "\n"),
            '{{ filters }}'      => $filtersStr,
            '{{ fields }}'       => rtrim($fieldsStr, "\n"),
        ];

        $content = str_replace(array_keys($replacements), array_values($replacements), $stub);
        $path    = $this->namespaceToPath($controllerNs, "{$modelBase}Controller.php");

        $this->writeFile($path, $content, $force, 'Controller');
    }

    /**
     * Build clean non-default config lines omitted whenever values match defaults.
     *
     * @param  array<int, array<string, mixed>>  $columns
     * @param  string[]                          $selectedActions
     * @param  array<string, mixed>              $features
     */
    protected function buildExtraConfigBlock(
        string $modelBase,
        array $columns,
        array $selectedActions,
        array $features,
    ): string {
        $lines = [];

        if (!empty($features['row_selection'])) {
            $lines[] = "            'row_selection'      => true,";
        }
        if (($features['bulk_actions_style'] ?? 'inline') === 'floating') {
            $lines[] = "            'bulk_actions_style' => 'floating',";
        }
        if (($features['row_actions_style'] ?? 'inline') === 'dropdown') {
            $lines[] = "            'row_actions_style'  => 'dropdown',";
        }
        if (array_key_exists('column_header_menu', $features) && $features['column_header_menu'] === false) {
            $lines[] = "            'column_header_menu' => false,";
        }
        if (!empty($features['sticky_actions'])) {
            $lines[] = "            'sticky_actions'     => true,";
        }
        if (($features['pagination_position'] ?? 'inline') === 'sticky') {
            $lines[] = "            'pagination_position' => 'sticky',";
        }
        if (!empty($features['form_mode']) && $features['form_mode'] !== 'page') {
            $lines[] = "            'form_mode'          => '{$features['form_mode']}',";
        }
        if ((int) ($features['form_columns'] ?? 1) === 2) {
            $lines[] = "            'form_columns'       => 2,";
        }
        if (!empty($features['delete_confirm']) && is_array($features['delete_confirm'])) {
            $formatted = $this->patcher->formatPhpValue($features['delete_confirm'], '            ');
            $lines[]   = "            'delete_confirm'     => {$formatted},";
        }
        if (array_key_exists('bulk_force_delete_confirm', $features) && $features['bulk_force_delete_confirm'] === false) {
            $lines[] = "            'bulk_force_delete_confirm' => false,";
        }

        if (!empty($features['with_stats'])) {
            $plural    = Str::plural(Str::title(Str::snake($modelBase, ' ')));
            $statCards = [
                "                ['title' => 'Total {$plural}', 'value' => (clone \$query)->count(), 'icon' => 'Database'],",
            ];
            $boolCol = collect($columns)->first(fn ($c) => $c['crud_type'] === 'toggle');
            if ($boolCol) {
                $label       = Str::title(str_replace('_', ' ', $boolCol['name']));
                $statCards[] = "                ['title' => '{$label}', 'value' => (clone \$query)->where('{$boolCol['name']}', true)->count(), 'icon' => 'CheckCircle'],";
            }
            $lines[] = "            'stats' => fn (\$query) => [\n" . implode("\n", $statCards) . "\n            ],";
        }

        if (!empty($features['with_import']) && in_array('import', $selectedActions, true)) {
            $importCols = [];
            foreach ($columns as $col) {
                if (in_array($col['name'], $this->excludeFromFields, true) || $col['crud_type'] === 'password') {
                    continue;
                }
                $header = Str::title(str_replace('_', ' ', $col['name']));
                $req    = !$col['nullable'] ? 'required' : 'nullable';
                $importCols[] = "                    '{$header}' => ['attribute' => '{$col['name']}', 'rules' => '{$req}'],";
            }
            if (empty($importCols)) {
                $importCols[] = "                    'Name' => ['attribute' => 'name', 'rules' => 'required|string|max:255'],";
            }
            $colsBlock = implode("\n", $importCols);
            $lines[]   = "            'import' => [\n                'mode' => 'auto',\n                'columns' => [\n{$colsBlock}\n                ],\n            ],";
        }

        return empty($lines) ? '' : "\n" . implode("\n", $lines);
    }

    /**
     * @param  array<int, array<string, mixed>>  $columns
     */
    protected function buildAutoFiltersBlock(array $columns): string
    {
        $filterLines = [];

        foreach ($columns as $col) {
            $name  = $col['name'];
            $label = Str::title(str_replace('_', ' ', $name));

            if ($col['crud_type'] === 'toggle') {
                $filterLines[] = "                ['key' => '{$name}', 'label' => '{$label}', 'type' => 'boolean'],";
            } elseif ($name === 'status') {
                $filterLines[] = "                ['key' => 'status', 'label' => 'Status', 'type' => 'text'],";
            } elseif ($name === 'created_at') {
                $filterLines[] = "                ['key' => 'created_at', 'label' => 'Created', 'type' => 'date_range'],";
            }
        }

        if (empty($filterLines)) {
            return '';
        }

        return "\n" . implode("\n", $filterLines) . "\n            ";
    }

    /**
     * @param  array<string, mixed>  $col
     */
    protected function formatColumnLine(array $col, bool $stickyLeft = false): string
    {
        $name    = $col['name'];
        $colType = match ($col['crud_type']) {
            'toggle'                                  => 'boolean',
            'email', 'password', 'textarea', 'select' => 'text',
            default                                   => $col['crud_type'],
        };
        $label   = Str::title(str_replace('_', ' ', $name));
        $sticky  = $stickyLeft ? ", 'sticky' => 'left'" : '';

        return "                ['key' => '{$name}', 'label' => '{$label}', 'sortable' => true, 'type' => '{$colType}'{$sticky}],";
    }

    /**
     * @param  array<string, mixed>  $col
     */
    protected function formatFieldLine(array $col): string
    {
        $name     = $col['name'];
        $required = !$col['nullable'] ? 'required' : 'nullable';
        $ruleType = match ($col['crud_type']) {
            'number'           => 'integer',
            'email'            => 'email',
            'toggle'           => 'boolean',
            'textarea'         => 'string',
            'password'         => 'string|min:8',
            'date', 'datetime' => 'date',
            'tags'             => 'array',
            default            => 'string|max:255',
        };

        $isRequired       = !$col['nullable'];
        $optionalOnUpdate = $col['crud_type'] === 'password' ? ", 'optional_on_update' => true" : '';
        $label            = Str::title(str_replace('_', ' ', $name));

        return "                ['key' => '{$name}', 'label' => '{$label}', 'type' => '{$col['crud_type']}', 'rules' => '{$required}|{$ruleType}', 'required' => " . ($isRequired ? 'true' : 'false') . "{$optionalOnUpdate}],";
    }

    protected function generatePolicy(string $modelBase, string $routePrefix, string $policyNs, bool $force): void
    {
        $stubPath = $this->resolveStubPath('CrudPolicy.stub');
        $stub     = $this->files->get($stubPath);

        $replacements = [
            '{{ namespace }}'   => $policyNs,
            '{{ class }}'       => $modelBase . 'Policy',
            '{{ resourceKey }}' => $routePrefix,
        ];

        $content = str_replace(array_keys($replacements), array_values($replacements), $stub);
        $path    = $this->namespaceToPath($policyNs, "{$modelBase}Policy.php");

        $this->writeFile($path, $content, $force, 'Policy');
    }

    protected function generatePages(string $pagePrefix, array $selectedActions, bool $force): void
    {
        $targetDir = $this->resolvePageTargetDirectory($pagePrefix);

        // Index page
        $indexStub    = $this->resolveStubPath('IndexPage.stub');
        $indexContent = $this->files->get($indexStub);
        $indexPath    = base_path("{$targetDir}/Index.tsx");
        $this->writeFile($indexPath, $indexContent, $force, 'Index Page');

        // Form page
        $formStub    = $this->resolveStubPath('FormPage.stub');
        $formContent = $this->files->get($formStub);
        $formPath    = base_path("{$targetDir}/Form.tsx");
        $this->writeFile($formPath, $formContent, $force, 'Form Page');

        // Show page (generated automatically when 'show' action is enabled)
        if (in_array('show', $selectedActions, true)) {
            $showStub    = $this->resolveStubPath('ShowPage.stub');
            $showContent = $this->files->get($showStub);
            $showPath    = base_path("{$targetDir}/Show.tsx");
            $this->writeFile($showPath, $showContent, $force, 'Show Page');
        }
    }

    protected function addToConfig(string $routePrefix): void
    {
        $configPath = config_path('crud.php');

        if (!$this->files->exists($configPath)) {
            $this->results[] = ['Config', 'SKIPPED', 'config/crud.php not published'];
            warning('Config file not found. Run: php artisan vendor:publish --tag=crud-config');
            return;
        }

        $content = $this->files->get($configPath);

        if (preg_match("/^[ \t]*['\"]" . preg_quote($routePrefix, '/') . "['\"]\s*=>/m", $content)) {
            $this->results[] = ['Config', 'EXISTS', "config/crud.php → resources.{$routePrefix}"];
            return;
        }

        $entry   = "        '{$routePrefix}' => ['roles' => ['super_admin', 'admin']],\n";
        $updated = preg_replace(
            "/('resources'\s*=>\s*\[\r?\n)/",
            "$1{$entry}",
            $content,
            1,
            $count
        );

        if ($count > 0 && $updated !== null) {
            $this->files->put($configPath, $updated);
            $this->results[] = ['Config', 'UPDATED', "config/crud.php → resources.{$routePrefix}"];
        } else {
            $this->results[] = ['Config', 'SKIPPED', "Could not locate 'resources' array in config/crud.php"];
        }
    }

    protected function registerRoute(string $routePrefix, string $controllerNs, string $modelBase): void
    {
        $webPath = base_path('routes/web.php');
        if (!$this->files->exists($webPath)) {
            $this->results[] = ['Route', 'SKIPPED', 'routes/web.php not found'];
            return;
        }

        $content = $this->files->get($webPath);
        if (preg_match("/crudResource\(\s*['\"]" . preg_quote($routePrefix, '/') . "['\"]/", $content)) {
            $this->results[] = ['Route', 'EXISTS', "routes/web.php → {$routePrefix}"];
            return;
        }

        $routeLine = "    Route::crudResource('{$routePrefix}', \\{$controllerNs}\\{$modelBase}Controller::class);";

        if (str_contains($content, '// Laravel Inertia CRUD Resources')) {
            $updated = preg_replace(
                '/(^\s*\/\/ Laravel Inertia CRUD Resources\r?\n)/m',
                "$1{$routeLine}\n",
                $content,
                1,
                $count
            );

            if ($count > 0 && $updated !== null) {
                $this->files->put($webPath, $updated);
                $this->results[] = ['Route', 'UPDATED', "routes/web.php → {$routePrefix}"];
                return;
            }
        }

        $urlPrefix = ltrim((string) config('crud.url_prefix', '/dashboard'), '/');
        $snippet   = "\nRoute::middleware(['auth', 'verified'])->prefix('{$urlPrefix}')->group(function () {\n"
            . "    // Laravel Inertia CRUD Resources\n"
            . "{$routeLine}\n"
            . "});\n";

        $this->files->put($webPath, rtrim($content) . "\n" . $snippet);
        $this->results[] = ['Route', 'UPDATED', "routes/web.php → {$routePrefix}"];
    }

    protected function registerNavItem(string $modelBase, string $routePrefix, string $modelFqcn): void
    {
        $path = app_path('Http/Middleware/HandleInertiaRequests.php');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Sidebar Nav', 'SKIPPED', 'HandleInertiaRequests.php not found'];
            return;
        }

        $content   = $this->files->get($path);
        $urlPrefix = rtrim((string) config('crud.url_prefix', '/dashboard'), '/');
        $href      = "{$urlPrefix}/{$routePrefix}";

        if (str_contains($content, "'{$href}'") || str_contains($content, "\"{$href}\"")) {
            $this->results[] = ['Sidebar Nav', 'EXISTS', "HandleInertiaRequests.php → {$href}"];
            return;
        }

        if (!str_contains($content, 'NavBuilder::filter')) {
            $this->results[] = ['Sidebar Nav', 'SKIPPED', 'NavBuilder::filter not found (run: php artisan crud:install --starter --roles=none --examples=none --wire-app)'];
            return;
        }

        $title = Str::plural(Str::title(Str::snake($modelBase, ' ')));
        $icon  = match (strtolower($modelBase)) {
            'user'  => 'Users',
            'post'  => 'FileText',
            default => 'Database',
        };
        $itemEntry = "['title' => '{$title}', 'href' => '{$href}', 'icon' => '{$icon}', 'permission' => \\{$modelFqcn}::class],";

        // 1. Prefer appending to an existing 'Management' group's 'items' array
        $count   = 0;
        $updated = preg_replace_callback(
            "/('title'\s*=>\s*['\"]Management['\"]\s*,\s*\r?\n([ \t]*)'items'\s*=>\s*\[)(.*?)(\r?\n\\2\],)/s",
            static function (array $m) use ($itemEntry): string {
                $itemIndent = $m[2] . '    ';
                return "{$m[1]}{$m[3]}\n{$itemIndent}{$itemEntry}{$m[4]}";
            },
            $content,
            1,
            $count
        );

        if ($count > 0 && $updated !== null) {
            $this->files->put($path, $updated);
            $this->results[] = ['Sidebar Nav', 'UPDATED', "HandleInertiaRequests.php → {$title} ({$href})"];
            return;
        }

        // 2. Otherwise append a dedicated 'Management' group at the end of NavBuilder::filter([...], ...)
        $groupCount = 0;
        $updated    = preg_replace_callback(
            "/(([ \t]*)'navGroups'\s*=>[^\r\n]*NavBuilder::filter\(\[.*?)(\r?\n\\2\],\s*[^\r\n]+\))/s",
            static function (array $m) use ($itemEntry): string {
                $base  = $m[2];
                $block = "\n{$base}    [\n"
                    . "{$base}        'title' => 'Management',\n"
                    . "{$base}        'items' => [\n"
                    . "{$base}            {$itemEntry}\n"
                    . "{$base}        ],\n"
                    . "{$base}    ],";

                return "{$m[1]}{$block}{$m[3]}";
            },
            $content,
            1,
            $groupCount
        );

        if ($groupCount > 0 && $updated !== null) {
            $this->files->put($path, $updated);
            $this->results[] = ['Sidebar Nav', 'UPDATED', "HandleInertiaRequests.php → Management / {$title} ({$href})"];
            return;
        }

        // 3. Final fallback: append to the end of the first nav group's 'items' array (after Dashboard)
        $fallbackCount = 0;
        $updated       = preg_replace_callback(
            "/(NavBuilder::filter\(\[\s*\r?\n.*?([ \t]*)'items'\s*=>\s*\[)(.*?)(\r?\n\\2\],)/s",
            static function (array $m) use ($itemEntry): string {
                $itemIndent = $m[2] . '    ';
                return "{$m[1]}{$m[3]}\n{$itemIndent}{$itemEntry}{$m[4]}";
            },
            $content,
            1,
            $fallbackCount
        );

        if ($fallbackCount > 0 && $updated !== null) {
            $this->files->put($path, $updated);
            $this->results[] = ['Sidebar Nav', 'UPDATED', "HandleInertiaRequests.php → {$title} ({$href})"];
            return;
        }

        $this->results[] = ['Sidebar Nav', 'MANUAL', "Add {$itemEntry} to navGroups"];
    }

    // ── Path & Stub Helpers ──────────────────────────────────

    protected function resolvePagesRoot(): string
    {
        return $this->inspector->resolvePagesRoot();
    }

    protected function resolvePageTargetDirectory(string $pagePrefix): string
    {
        return $this->inspector->resolvePageTargetDirectory($pagePrefix);
    }

    protected function namespaceToPath(string $namespace, string $filename): string
    {
        $relative = str_replace('\\', '/', trim($namespace, '\\')) . '/' . $filename;
        $relative = preg_replace('/^App\//', 'app/', $relative);

        return base_path($relative);
    }

    protected function resolveStubPath(string $stub): string
    {
        $customPath = base_path("stubs/crud/{$stub}");
        if ($this->files->exists($customPath)) {
            return $customPath;
        }

        return __DIR__ . '/../../stubs/' . $stub;
    }

    protected function writeFile(string $path, string $content, bool $force, string $label): void
    {
        $relativePath = ltrim(str_replace(base_path(), '', $path), '/');

        if ($this->files->exists($path) && !$force) {
            $this->results[] = [$label, 'SKIPPED', "{$relativePath} (exists; use --force)"];
            return;
        }

        $status = $this->files->exists($path) ? 'OVERWRITTEN' : 'CREATED';

        $this->files->ensureDirectoryExists(dirname($path));
        $this->files->put($path, $content);
        $this->results[] = [$label, $status, $relativePath];
    }
}
