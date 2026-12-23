<?php

namespace NagibMahfuj\Crud\Commands;

use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use NagibMahfuj\Crud\Contracts\RoleResolver;
use NagibMahfuj\Crud\Contracts\SettingsStore;
use NagibMahfuj\Crud\Contracts\ThemeStore;
use NagibMahfuj\Crud\CrudController;
use NagibMahfuj\Crud\Services\ChunkUploadService;
use NagibMahfuj\Crud\Services\ThemeService;
use NagibMahfuj\Crud\Support\Console\CrudBanner;
use NagibMahfuj\Crud\Support\DatabaseSettingsStore;
use NagibMahfuj\Crud\Support\DatabaseThemeStore;
use NagibMahfuj\Crud\Support\FileSettingsStore;
use NagibMahfuj\Crud\Support\FileThemeStore;
use NagibMahfuj\Crud\Support\SpatieRoleResolver;
use ReflectionClass;

class CrudDoctorCommand extends Command
{
    protected $signature = 'crud:doctor';

    protected $description = 'Audit Laravel Inertia CRUD configuration, native routes, storage, queues, and registered CrudControllers';

    public function handle(Filesystem $files, ChunkUploadService $chunkUploads): int
    {
        CrudBanner::render(
            command: $this,
            mode: 'DOCTOR',
            subtitle: 'Configuration, Routes, Storage & Controller Health Audit',
            interactive: $this->input->isInteractive(),
        );

        $rows     = [];
        $hasError = false;

        // 1. Config file published
        $configPublished = $files->exists(config_path('crud.php'));
        $rows[] = [
            'Config File',
            $configPublished ? 'OK' : 'WARN',
            $configPublished ? 'config/crud.php published' : 'Using package defaults (run vendor:publish --tag=crud-config)',
        ];

        // 2. Role Resolver
        $resolver = app()->bound(RoleResolver::class) ? get_class(app(RoleResolver::class)) : 'Not bound';
        $rows[]   = ['Role Resolver', $resolver !== 'Not bound' ? 'OK' : 'FAIL', $resolver];
        if ($resolver === 'Not bound') {
            $hasError = true;
        }

        // 2b. Spatie User model & roles table check when SpatieRoleResolver is active
        if (app()->bound(RoleResolver::class) && app(RoleResolver::class) instanceof SpatieRoleResolver) {
            $userModel = (string) config('auth.providers.users.model', 'App\\Models\\User');
            $hasTrait  = class_exists($userModel)
                && in_array('Spatie\\Permission\\Traits\\HasRoles', class_uses_recursive($userModel), true);

            $rolesTable       = (string) config('permission.table_names.roles', 'roles');
            $rolesTableExists = false;
            try {
                $rolesTableExists = Schema::hasTable($rolesTable);
            } catch (\Throwable) {
                $rolesTableExists = false;
            }

            if (!$hasTrait) {
                $rows[] = [
                    'Spatie User Model',
                    'WARN',
                    class_basename($userModel) . ' missing Spatie HasRoles trait (policies will return 403)',
                ];
            } elseif (!$rolesTableExists) {
                $rows[] = [
                    'Spatie User Model',
                    'WARN',
                    class_basename($userModel) . " uses HasRoles, but '{$rolesTable}' table is missing (run php artisan migrate)",
                ];
            } else {
                $rows[] = [
                    'Spatie User Model',
                    'OK',
                    class_basename($userModel) . " uses HasRoles & '{$rolesTable}' table migrated",
                ];
            }
        }

        // 3. Native package routes
        $chunkRouteName   = (string) config('crud.chunk_upload.route_name', 'crud.chunk-upload');
        $optionsRouteName = (string) config('crud.options.route_name', 'crud.options');
        $importRouteName  = (string) config('crud.import.route_name', 'crud.import') . '.status';

        $rows[] = [
            'Chunk Upload Route',
            config('crud.chunk_upload.enabled', true)
                ? (Route::has($chunkRouteName) ? 'OK' : 'FAIL')
                : 'DISABLED',
            config('crud.chunk_upload.enabled', true)
                ? (Route::has($chunkRouteName) ? 'POST ' . route($chunkRouteName, [], false) : "Missing route '{$chunkRouteName}'")
                : 'Disabled in config/crud.php',
        ];

        $rows[] = [
            'Async Options Route',
            config('crud.options.enabled', true)
                ? (Route::has($optionsRouteName) ? 'OK' : 'FAIL')
                : 'DISABLED',
            config('crud.options.enabled', true)
                ? (Route::has($optionsRouteName) ? 'GET ' . route($optionsRouteName, [], false) : "Missing route '{$optionsRouteName}'")
                : 'Disabled in config/crud.php',
        ];

        $rows[] = [
            'Import Status Route',
            config('crud.import.enabled', true)
                ? (Route::has($importRouteName) ? 'OK' : 'FAIL')
                : 'DISABLED',
            config('crud.import.enabled', true)
                ? (Route::has($importRouteName) ? "Registered ({$importRouteName})" : "Missing route '{$importRouteName}'")
                : 'Disabled in config/crud.php',
        ];

        $searchRouteName = (string) config('crud.global_search.route_name', 'crud.search');
        $searchResources = (array) config('crud.global_search.resources', []);
        $rows[] = [
            'Global Search Route',
            config('crud.global_search.enabled', true)
                ? (Route::has($searchRouteName) ? 'OK' : 'FAIL')
                : 'DISABLED',
            config('crud.global_search.enabled', true)
                ? (Route::has($searchRouteName)
                    ? 'GET ' . route($searchRouteName, [], false) . ' (' . count($searchResources) . ' configured resource' . (count($searchResources) === 1 ? '' : 's') . ')'
                    : "Missing route '{$searchRouteName}'")
                : 'Disabled in config/crud.php',
        ];

        $themeRouteName = (string) config('crud.theme.route_name', 'crud.theme') . '.update';
        $themeMode      = app()->bound(ThemeService::class) ? app(ThemeService::class)->mode() : (string) config('crud.theme.mode', 'global');
        $themeStoreNote = '';
        if (app()->bound(ThemeStore::class)) {
            $themeStore = app(ThemeStore::class);
            if ($themeStore instanceof FileThemeStore) {
                $storePath      = $themeStore->storageFilePath();
                $storeDir       = dirname($storePath);
                $storeWrite     = is_dir($storeDir) ? is_writable($storeDir) : is_writable(dirname($storeDir));
                $themeStoreNote = $storeWrite ? ', JSON + Cache writable' : ', JSON store NOT writable';
                if (!$storeWrite) {
                    $hasError = true;
                }
            } elseif ($themeStore instanceof DatabaseThemeStore) {
                $hasTable = false;
                try {
                    $hasTable = Schema::connection($themeStore->connection())->hasTable($themeStore->table());
                } catch (\Throwable) {
                    $hasTable = false;
                }
                $themeStoreNote = $hasTable
                    ? ", DB + Cache table '{$themeStore->table()}' ready"
                    : ", DB table '{$themeStore->table()}' MISSING (run migrate)";
                if (!$hasTable) {
                    $hasError = true;
                }
            }
        }
        $rows[] = [
            'Global Theme Route',
            config('crud.theme.enabled', true)
                ? (Route::has($themeRouteName) ? 'OK' : 'FAIL')
                : 'DISABLED',
            config('crud.theme.enabled', true)
                ? (Route::has($themeRouteName)
                    ? "POST " . route($themeRouteName, [], false) . " (mode='{$themeMode}'{$themeStoreNote})"
                    : "Missing route '{$themeRouteName}'")
                : 'Disabled in config/crud.php',
        ];

        $settingsRouteName = (string) config('crud.settings.route_name', 'crud.settings') . '.general';
        $settingsEnabled   = (bool) config('crud.settings.enabled', false);
        $settingsStoreInfo = '';
        if ($settingsEnabled && app()->bound(SettingsStore::class)) {
            $store = app(SettingsStore::class);
            if ($store instanceof FileSettingsStore) {
                $dir   = dirname($store->storageFilePath());
                $write = is_dir($dir) ? is_writable($dir) : is_writable(dirname($dir));
                $settingsStoreInfo = $write ? ', JSON + Cache writable' : ', JSON store NOT writable';
                if (!$write) {
                    $hasError = true;
                }
            } elseif ($store instanceof DatabaseSettingsStore) {
                $hasTable = false;
                try {
                    $hasTable = Schema::connection($store->connection())->hasTable($store->table());
                } catch (\Throwable) {
                    $hasTable = false;
                }
                $settingsStoreInfo = $hasTable
                    ? ", DB + Cache table '{$store->table()}' ready"
                    : ", DB table '{$store->table()}' MISSING (run migrate)";
                if (!$hasTable) {
                    $hasError = true;
                }
            }
        }
        $rows[] = [
            'App Settings Hub',
            $settingsEnabled
                ? (Route::has($settingsRouteName) ? 'OK' : 'FAIL')
                : 'DISABLED',
            $settingsEnabled
                ? (Route::has($settingsRouteName)
                    ? 'GET ' . route($settingsRouteName, [], false) . " (8 tabs{$settingsStoreInfo})"
                    : "Missing route '{$settingsRouteName}'")
                : 'Opt-in disabled (run php artisan crud:install --settings)',
        ];

        $sessionsRouteName = (string) config('crud.sessions.route_name', 'crud.sessions') . '.index';
        $sessionsEnabled   = (bool) config('crud.sessions.enabled', true);
        $sessionDriver     = (string) config('session.driver', 'file');
        $rows[] = [
            'Browser Sessions Route',
            $sessionsEnabled
                ? (Route::has($sessionsRouteName) ? ($sessionDriver === 'database' ? 'OK' : 'WARN') : 'FAIL')
                : 'DISABLED',
            $sessionsEnabled
                ? (Route::has($sessionsRouteName)
                    ? 'GET ' . route($sessionsRouteName, [], false) . " (driver='{$sessionDriver}')"
                    : "Missing route '{$sessionsRouteName}'")
                : 'Disabled in config/crud.php',
        ];

        // 4. Queue driver vs import mode
        $importMode  = (string) config('crud.import.mode', 'auto');
        $queueDriver = (string) config('queue.default', 'sync');
        $queueWarn   = in_array($importMode, ['queued', 'auto'], true) && $queueDriver === 'sync';
        $rows[] = [
            'Import Queue Driver',
            $queueWarn ? 'WARN' : 'OK',
            $queueWarn
                ? "import.mode='{$importMode}' but QUEUE_CONNECTION='sync' (jobs will run synchronously)"
                : "import.mode='{$importMode}', queue='{$queueDriver}'",
        ];

        // 5. Chunk temp path writability
        $tempDir = $chunkUploads->tempBasePath();
        $writable = is_dir($tempDir) ? is_writable($tempDir) : is_writable(dirname($tempDir));
        $rows[]   = [
            'Chunk Temp Storage',
            $writable ? 'OK' : 'FAIL',
            $tempDir . ($writable ? ' (writable)' : ' (not writable)'),
        ];
        if (!$writable) {
            $hasError = true;
        }

        // 6. Frontend published components, prerequisites & host wiring checks
        $crudUiPath = resource_path('js/components/crud/ResourceIndex.tsx');
        $rows[] = [
            'Published Components',
            $files->exists($crudUiPath) ? 'OK' : 'WARN',
            $files->exists($crudUiPath)
                ? 'resources/js/components/crud/ detected'
                : 'Not published (run vendor:publish --tag=crud-assets)',
        ];

        $packageJsonPath = base_path('package.json');
        if ($files->exists($packageJsonPath)) {
            $decoded   = json_decode((string) $files->get($packageJsonPath), true);
            $installed = is_array($decoded)
                ? array_merge(
                    array_keys((array) ($decoded['dependencies'] ?? [])),
                    array_keys((array) ($decoded['devDependencies'] ?? [])),
                )
                : [];
            $missingNpm = array_values(array_diff(['date-fns', 'lucide-react', 'react-day-picker'], $installed));
            $rows[]     = [
                'Frontend NPM Packages',
                empty($missingNpm) ? 'OK' : 'WARN',
                empty($missingNpm)
                    ? 'date-fns, lucide-react, react-day-picker detected'
                    : 'Missing: ' . implode(', ', $missingNpm),
            ];
        }

        $uiDir = resource_path('js/components/ui');
        if ($files->isDirectory($uiDir)) {
            $requiredUi = [
                'badge', 'button', 'calendar', 'card', 'checkbox', 'command',
                'dialog', 'dropdown-menu', 'input', 'label', 'popover',
                'progress', 'select', 'separator', 'table', 'textarea',
            ];
            $missingUi = array_values(array_filter(
                $requiredUi,
                fn (string $c) => !$files->exists("{$uiDir}/{$c}.tsx") && !$files->exists("{$uiDir}/{$c}.jsx")
            ));
            $rows[] = [
                'shadcn/ui Primitives',
                empty($missingUi) ? 'OK' : 'WARN',
                empty($missingUi)
                    ? 'All 16 required UI primitives present'
                    : 'Missing (' . count($missingUi) . '): ' . implode(', ', $missingUi),
            ];
        }

        $inertiaMiddleware = app_path('Http/Middleware/HandleInertiaRequests.php');
        if ($files->exists($inertiaMiddleware)) {
            $mwContent    = $files->get($inertiaMiddleware);
            $hasFlash     = str_contains($mwContent, "'flash'");
            $hasNavGroups = str_contains($mwContent, 'navGroups');
            $missingMw    = array_filter([
                $hasFlash ? null : 'flash',
                $hasNavGroups ? null : 'navGroups',
            ]);
            $rows[] = [
                'Inertia Shared Props',
                empty($missingMw) ? 'OK' : 'WARN',
                empty($missingMw)
                    ? 'flash & navGroups shared in HandleInertiaRequests'
                    : 'Missing in HandleInertiaRequests: ' . implode(', ', $missingMw),
            ];
        }

        $appEntry = resource_path('js/app.tsx');
        if ($files->exists($appEntry)) {
            $hasToaster = str_contains($files->get($appEntry), '<Toaster');
            $rows[]     = [
                'Toast Provider',
                $hasToaster ? 'OK' : 'WARN',
                $hasToaster
                    ? '<Toaster /> mounted in resources/js/app.tsx'
                    : 'No <Toaster /> detected in resources/js/app.tsx',
            ];
        }

        $this->table(['Check', 'Status', 'Details'], $rows);

        // 7. Audit discovered CrudController subclasses
        $controllerRows = $this->auditControllers($files, $hasError);
        if (!empty($controllerRows)) {
            $this->newLine();
            $this->line('  <fg=cyan;options=bold>Discovered CrudControllers</>');
            $this->table(['Controller', 'Status', 'Notes'], $controllerRows);
        }

        $this->newLine();
        if ($hasError) {
            $this->components->error('Doctor found one or more failing checks.');
            return self::FAILURE;
        }

        $this->components->info('All critical CRUD checks passed.');
        return self::SUCCESS;
    }

    protected function auditControllers(Filesystem $files, bool &$hasError): array
    {
        $controllersDir = app_path('Http/Controllers');
        if (!$files->isDirectory($controllersDir)) {
            return [];
        }

        $rows = [];

        foreach ($files->allFiles($controllersDir) as $file) {
            if ($file->getExtension() !== 'php') {
                continue;
            }

            $relative = str_replace(['/', '.php'], ['\\', ''], $file->getRelativePathname());
            $fqcn     = 'App\\Http\\Controllers\\' . $relative;

            if (!class_exists($fqcn)) {
                continue;
            }

            $ref = new ReflectionClass($fqcn);
            if ($ref->isAbstract() || !$ref->isSubclassOf(CrudController::class)) {
                continue;
            }

            $issues = [];
            try {
                /** @var CrudController $instance */
                $instance = app($fqcn);
                $config   = $instance->getResourceConfigForImport();

                $modelClass  = $config['model'] ?? null;
                $routePrefix = $config['route_prefix'] ?? null;

                if (!$modelClass || !class_exists($modelClass)) {
                    $issues[] = 'Missing/invalid model class';
                    $hasError = true;
                } else {
                    if (!Gate::getPolicyFor($modelClass)) {
                        $issues[] = 'No policy registered for ' . class_basename($modelClass);
                    }
                }

                if ($routePrefix) {
                    if (!Route::has("{$routePrefix}.index")) {
                        $issues[] = "Route '{$routePrefix}.index' not registered";
                    }
                    if (!config("crud.resources.{$routePrefix}")) {
                        $issues[] = "Missing config('crud.resources.{$routePrefix}') (BaseCrudPolicy will return 403)";
                    }
                }

                foreach ($config['fields'] ?? [] as $field) {
                    if (in_array($field['type'] ?? '', ['chunked-file', 'file', 'image'], true) && !empty($field['disk'])) {
                        if (!config("filesystems.disks.{$field['disk']}")) {
                            $issues[] = "Unknown disk '{$field['disk']}' on field '{$field['key']}'";
                            $hasError = true;
                        }
                    }
                }
            } catch (\Throwable $e) {
                $issues[] = 'Error inspecting config: ' . $e->getMessage();
                $hasError = true;
            }

            $rows[] = [
                class_basename($fqcn),
                empty($issues) ? 'OK' : 'WARN',
                empty($issues) ? 'Healthy' : implode('; ', $issues),
            ];
        }

        return $rows;
    }
}

