<?php

namespace NagibMahfuj\Crud;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Inertia\Inertia;
use NagibMahfuj\Crud\Commands\CrudCleanupChunksCommand;
use NagibMahfuj\Crud\Commands\CrudDoctorCommand;
use NagibMahfuj\Crud\Commands\CrudGenerateCommand;
use NagibMahfuj\Crud\Commands\CrudInstallCommand;
use NagibMahfuj\Crud\Contracts\RoleResolver;
use NagibMahfuj\Crud\Contracts\SettingsStore;
use NagibMahfuj\Crud\Contracts\ThemeStore;
use NagibMahfuj\Crud\Http\Controllers\ChunkUploadController;
use NagibMahfuj\Crud\Http\Controllers\CrudGlobalSearchController;
use NagibMahfuj\Crud\Http\Controllers\CrudImportController;
use NagibMahfuj\Crud\Http\Controllers\CrudOptionsController;
use NagibMahfuj\Crud\Http\Controllers\CrudSessionController;
use NagibMahfuj\Crud\Http\Controllers\CrudSettingsController;
use NagibMahfuj\Crud\Http\Controllers\CrudThemeController;
use NagibMahfuj\Crud\Services\BrowserSessionService;
use NagibMahfuj\Crud\Services\ChunkUploadService;
use NagibMahfuj\Crud\Services\CsvImportService;
use NagibMahfuj\Crud\Services\FileUploadService;
use NagibMahfuj\Crud\Services\GlobalSearchService;
use NagibMahfuj\Crud\Services\OptionsService;
use NagibMahfuj\Crud\Services\SettingsService;
use NagibMahfuj\Crud\Services\ThemeService;
use NagibMahfuj\Crud\Support\DatabaseSettingsStore;
use NagibMahfuj\Crud\Support\DatabaseThemeStore;
use NagibMahfuj\Crud\Support\EloquentRoleResolver;
use NagibMahfuj\Crud\Support\FileSettingsStore;
use NagibMahfuj\Crud\Support\FileThemeStore;
use NagibMahfuj\Crud\Support\SpatieRoleResolver;

class CrudServiceProvider extends ServiceProvider
{
    /**
     * Register package services.
     */
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__ . '/../config/crud.php', 'crud');

        $this->app->singleton(ChunkUploadService::class);
        $this->app->singleton(FileUploadService::class);
        $this->app->singleton(OptionsService::class);
        $this->app->singleton(CsvImportService::class, function ($app) {
            return new CsvImportService($app->make(ChunkUploadService::class));
        });
        $this->app->singleton(CrudService::class, function ($app) {
            return new CrudService(
                $app->make(ChunkUploadService::class),
                $app->make(FileUploadService::class),
                $app->make(OptionsService::class),
                $app->make(CsvImportService::class),
            );
        });

        $this->app->singleton(GlobalSearchService::class);

        $this->registerRoleResolver();
        $this->registerThemeStore();
        $this->registerSettingsStore();

        $this->app->singleton(ThemeService::class, function ($app) {
            return new ThemeService(
                $app->make(ThemeStore::class),
                $app->make(RoleResolver::class),
            );
        });

        $this->app->singleton(SettingsService::class, function ($app) {
            return new SettingsService(
                $app->make(SettingsStore::class),
                $app->make(RoleResolver::class),
            );
        });

        $this->app->singleton(BrowserSessionService::class, function ($app) {
            return new BrowserSessionService(
                $app->make(SettingsService::class),
            );
        });
    }

    /**
     * Bootstrap package services.
     */
    public function boot(): void
    {
        $this->registerRouteMacros();
        $this->registerChunkUploadRoutes();
        $this->registerOptionsRoutes();
        $this->registerImportRoutes();
        $this->registerGlobalSearchRoutes();
        $this->registerThemeRoutes();
        $this->registerSettingsRoutes();
        $this->registerSessionRoutes();
        $this->registerBladeDirectives();
        $this->registerInertiaSharedProps();
        $this->bootRuntimeSettings();
        $this->registerPublishing();
        $this->registerCommands();
    }

    /**
     * Register the global App Settings store binding (`file` = JSON + Cache by default,
     * `database` = DB + Cache via `crud_settings`, or a custom SettingsStore class).
     */
    protected function registerSettingsStore(): void
    {
        $this->app->singletonIf(SettingsStore::class, function ($app) {
            $customStore = config('crud.settings.store');
            if ($customStore && class_exists($customStore)) {
                return $app->make($customStore);
            }

            if (strtolower((string) config('crud.settings.driver', 'file')) === 'database') {
                return $app->make(DatabaseSettingsStore::class);
            }

            return $app->make(FileSettingsStore::class);
        });
    }

    /**
     * Apply runtime Mail & optional PHP Timezone overrides and keep long-running
     * queue workers synced with updated encrypted mail settings.
     */
    protected function bootRuntimeSettings(): void
    {
        if (!config('crud.settings.enabled', false)) {
            return;
        }

        try {
            $settings = $this->app->make(SettingsService::class);
            $settings->applyRuntimeTimezoneIfEnabled();
            $settings->applyRuntimeMailConfig();

            Queue::before(function () use ($settings): void {
                $settings->refreshRuntimeMailIfStale();
            });
        } catch (\Throwable) {
            // Never block boot if storage/cache isn't ready yet during package:discover or migrations
        }
    }

    /**
     * Register the global theme store binding (`file` = JSON + Cache by default,
     * `database` = DB + Cache via `crud_settings` group='theme', or a custom ThemeStore class).
     */
    protected function registerThemeStore(): void
    {
        $this->app->singletonIf(ThemeStore::class, function ($app) {
            $customStore = config('crud.theme.store');
            if ($customStore && class_exists($customStore)) {
                return $app->make($customStore);
            }

            if (strtolower((string) config('crud.theme.driver', 'file')) === 'database') {
                return $app->make(DatabaseThemeStore::class);
            }

            return $app->make(FileThemeStore::class);
        });
    }

    /**
     * Register the role resolver binding.
     */
    protected function registerRoleResolver(): void
    {
        $this->app->singletonIf(RoleResolver::class, function ($app) {
            $customResolver = config('crud.role_resolver');
            if ($customResolver && class_exists($customResolver)) {
                return $app->make($customResolver);
            }

            if (trait_exists(\Spatie\Permission\Traits\HasRoles::class)) {
                return new SpatieRoleResolver();
            }

            return new EloquentRoleResolver();
        });
    }

    /**
     * Register the Route::crudResource() macro.
     */
    protected function registerRouteMacros(): void
    {
        if (Route::hasMacro('crudResource')) {
            return;
        }

        Route::macro('crudResource', function (string $name, string $controller, array $options = []) {
            $uri = $options['uri'] ?? $name;

            if (method_exists($controller, 'export')) {
                Route::get("{$uri}/export", [$controller, 'export'])->name("{$name}.export");
            }

            if (method_exists($controller, 'import')) {
                Route::post("{$uri}/import", [$controller, 'import'])->name("{$name}.import");
            }

            if (method_exists($controller, 'importSample')) {
                Route::get("{$uri}/import-sample", [$controller, 'importSample'])->name("{$name}.import-sample");
            }

            if (method_exists($controller, 'bulkDestroy')) {
                Route::post("{$uri}/bulk-destroy", [$controller, 'bulkDestroy'])->name("{$name}.bulk-destroy");
            }

            if (method_exists($controller, 'bulkRestore')) {
                Route::post("{$uri}/bulk-restore", [$controller, 'bulkRestore'])->name("{$name}.bulk-restore");
            }

            if (method_exists($controller, 'bulkForceDestroy')) {
                Route::post("{$uri}/bulk-force-destroy", [$controller, 'bulkForceDestroy'])->name("{$name}.bulk-force-destroy");
            }

            if (method_exists($controller, 'handleAction')) {
                Route::post("{$uri}/action/{action}", [$controller, 'handleAction'])->name("{$name}.action");
            }

            if (method_exists($controller, 'duplicate')) {
                Route::post("{$uri}/{id}/duplicate", [$controller, 'duplicate'])->name("{$name}.duplicate");
            }

            if (method_exists($controller, 'restore')) {
                Route::post("{$uri}/{id}/restore", [$controller, 'restore'])->name("{$name}.restore");
            }

            if (method_exists($controller, 'forceDestroy')) {
                Route::delete("{$uri}/{id}/force", [$controller, 'forceDestroy'])->name("{$name}.force-destroy");
            }

            return Route::resource($name, $controller, $options);
        });
    }

    /**
     * Register native package chunked upload endpoints when enabled.
     */
    protected function registerChunkUploadRoutes(): void
    {
        if (!config('crud.chunk_upload.enabled', true)) {
            return;
        }

        $route      = '/' . ltrim((string) config('crud.chunk_upload.route', '/crud/chunk-upload'), '/');
        $routeName  = (string) config('crud.chunk_upload.route_name', 'crud.chunk-upload');
        $middleware = (array) config('crud.chunk_upload.middleware', ['web', 'auth']);

        Route::middleware($middleware)->group(function () use ($route, $routeName) {
            Route::post($route, [ChunkUploadController::class, 'upload'])
                ->name($routeName);

            Route::delete("{$route}/{uploadId}", [ChunkUploadController::class, 'cancel'])
                ->where('uploadId', '[a-zA-Z0-9_\-]+')
                ->name("{$routeName}.cancel");
        });
    }

    /**
     * Register native async relationship options endpoint when enabled.
     */
    protected function registerOptionsRoutes(): void
    {
        if (!config('crud.options.enabled', true)) {
            return;
        }

        $route      = '/' . ltrim((string) config('crud.options.route', '/crud/options'), '/');
        $routeName  = (string) config('crud.options.route_name', 'crud.options');
        $middleware = (array) config('crud.options.middleware', ['web', 'auth']);

        Route::middleware($middleware)
            ->get($route, [CrudOptionsController::class, 'search'])
            ->name($routeName);
    }

    /**
     * Register native background import status & failed-rows download endpoints.
     */
    protected function registerImportRoutes(): void
    {
        if (!config('crud.import.enabled', true)) {
            return;
        }

        $route      = '/' . ltrim((string) config('crud.import.route', '/crud/imports'), '/');
        $routeName  = (string) config('crud.import.route_name', 'crud.import');
        $middleware = (array) config('crud.import.middleware', ['web', 'auth']);

        Route::middleware($middleware)->group(function () use ($route, $routeName) {
            Route::get("{$route}/{importId}/status", [CrudImportController::class, 'status'])
                ->where('importId', '[a-zA-Z0-9_\-]+')
                ->name("{$routeName}.status");

            Route::get("{$route}/{importId}/errors", [CrudImportController::class, 'errors'])
                ->where('importId', '[a-zA-Z0-9_\-]+')
                ->name("{$routeName}.errors");
        });
    }

    /**
     * Register native global command-palette search endpoint when enabled.
     */
    protected function registerGlobalSearchRoutes(): void
    {
        if (!config('crud.global_search.enabled', true)) {
            return;
        }

        $route      = '/' . ltrim((string) config('crud.global_search.route', '/crud/search'), '/');
        $routeName  = (string) config('crud.global_search.route_name', 'crud.search');
        $middleware = (array) config('crud.global_search.middleware', ['web', 'auth']);

        Route::middleware($middleware)
            ->get($route, CrudGlobalSearchController::class)
            ->name($routeName);
    }

    /**
     * Register native global theme save & reset endpoints when enabled.
     */
    protected function registerThemeRoutes(): void
    {
        if (!config('crud.theme.enabled', true)) {
            return;
        }

        $route      = '/' . ltrim((string) config('crud.theme.route', '/crud/theme'), '/');
        $routeName  = (string) config('crud.theme.route_name', 'crud.theme');
        $middleware = (array) config('crud.theme.middleware', ['web', 'auth']);

        Route::middleware($middleware)->group(function () use ($route, $routeName) {
            Route::post($route, [CrudThemeController::class, 'update'])
                ->name("{$routeName}.update");

            Route::delete($route, [CrudThemeController::class, 'reset'])
                ->name("{$routeName}.reset");
        });
    }

    /**
     * Register opt-in App Settings Hub routes (`/dashboard/settings/*`).
     */
    protected function registerSettingsRoutes(): void
    {
        if (!config('crud.settings.enabled', false)) {
            return;
        }

        $prefix     = '/' . trim((string) config('crud.settings.route_prefix', '/dashboard/settings'), '/');
        $namePrefix = (string) config('crud.settings.route_name', 'crud.settings');
        $middleware = (array) config('crud.settings.middleware', ['web', 'auth']);

        Route::middleware($middleware)->group(function () use ($prefix, $namePrefix) {
            Route::get($prefix, [CrudSettingsController::class, 'index'])
                ->name("{$namePrefix}.index");

            Route::get("{$prefix}/general", [CrudSettingsController::class, 'general'])
                ->name("{$namePrefix}.general");
            Route::post("{$prefix}/general", [CrudSettingsController::class, 'updateGeneral'])
                ->name("{$namePrefix}.general.update");

            Route::get("{$prefix}/appearance", [CrudSettingsController::class, 'appearance'])
                ->name("{$namePrefix}.appearance");

            Route::get("{$prefix}/branding", [CrudSettingsController::class, 'branding'])
                ->name("{$namePrefix}.branding");
            Route::post("{$prefix}/branding", [CrudSettingsController::class, 'updateBranding'])
                ->name("{$namePrefix}.branding.update");

            Route::get("{$prefix}/seo", [CrudSettingsController::class, 'seo'])
                ->name("{$namePrefix}.seo");
            Route::post("{$prefix}/seo", [CrudSettingsController::class, 'updateSeo'])
                ->name("{$namePrefix}.seo.update");

            Route::get("{$prefix}/crud-defaults", [CrudSettingsController::class, 'crudDefaults'])
                ->name("{$namePrefix}.crud-defaults");
            Route::post("{$prefix}/crud-defaults", [CrudSettingsController::class, 'updateCrudDefaults'])
                ->name("{$namePrefix}.crud-defaults.update");

            Route::get("{$prefix}/uploads", [CrudSettingsController::class, 'uploads'])
                ->name("{$namePrefix}.uploads");
            Route::post("{$prefix}/uploads", [CrudSettingsController::class, 'updateUploads'])
                ->name("{$namePrefix}.uploads.update");

            Route::get("{$prefix}/mail", [CrudSettingsController::class, 'mail'])
                ->name("{$namePrefix}.mail");
            Route::post("{$prefix}/mail", [CrudSettingsController::class, 'updateMail'])
                ->name("{$namePrefix}.mail.update");
            Route::post("{$prefix}/mail/test", [CrudSettingsController::class, 'sendTestMail'])
                ->name("{$namePrefix}.mail.test");

            Route::get("{$prefix}/security", [CrudSettingsController::class, 'security'])
                ->name("{$namePrefix}.security");
            Route::post("{$prefix}/security", [CrudSettingsController::class, 'updateSecurity'])
                ->name("{$namePrefix}.security.update");

            Route::get("{$prefix}/system", [CrudSettingsController::class, 'system'])
                ->name("{$namePrefix}.system");
            Route::post("{$prefix}/system", [CrudSettingsController::class, 'updateSystem'])
                ->name("{$namePrefix}.system.update");
            Route::post("{$prefix}/system/clear-cache", [CrudSettingsController::class, 'clearCache'])
                ->name("{$namePrefix}.system.clear-cache");

            Route::delete("{$prefix}/{group}", [CrudSettingsController::class, 'reset'])
                ->where('group', 'general|branding|seo|crud-defaults|crud_defaults|uploads|mail|security|system')
                ->name("{$namePrefix}.reset");
        });
    }

    /**
     * Register personal Active Browser Sessions routes (`/dashboard/account/sessions`).
     */
    protected function registerSessionRoutes(): void
    {
        if (!config('crud.sessions.enabled', true)) {
            return;
        }

        $prefix     = '/' . trim((string) config('crud.sessions.route_prefix', '/dashboard/account/sessions'), '/');
        $namePrefix = (string) config('crud.sessions.route_name', 'crud.sessions');
        $middleware = (array) config('crud.sessions.middleware', ['web', 'auth']);

        Route::middleware($middleware)->group(function () use ($prefix, $namePrefix) {
            Route::get($prefix, [CrudSessionController::class, 'index'])
                ->name("{$namePrefix}.index");
            Route::delete($prefix, [CrudSessionController::class, 'destroyOthers'])
                ->name("{$namePrefix}.destroy-others");
            Route::delete("{$prefix}/{sessionId}", [CrudSessionController::class, 'destroy'])
                ->where('sessionId', '[a-zA-Z0-9_\-]+')
                ->name("{$namePrefix}.destroy");
        });
    }

    /**
     * Register Blade directives (`@crudTheme` for zero-FOUC global theme + SEO styles,
     * and standalone `@crudSeo` for Open Graph / Twitter Card / meta tags).
     */
    protected function registerBladeDirectives(): void
    {
        Blade::directive('crudTheme', function () {
            return '<?php echo app(\\' . ThemeService::class . '::class)->renderHeadHtml(); ?>';
        });

        Blade::directive('crudSeo', function () {
            return '<?php echo app(\\' . SettingsService::class . '::class)->renderSeoHeadHtml(); ?>';
        });
    }

    /**
     * Share lightweight, route-resolved auth metadata (`crudAuth.logoutUrl`) with Inertia
     * so shell components like `<CrudUserMenu />` automatically honor custom Fortify prefixes.
     */
    protected function registerInertiaSharedProps(): void
    {
        if (!class_exists(Inertia::class)) {
            return;
        }

        Inertia::share('crudAuth', static fn (): array => [
            'logoutUrl' => Route::has('logout') ? route('logout', [], false) : '/logout',
        ]);
    }

    /**
     * Register publishable assets.
     */
    protected function registerPublishing(): void
    {
        if (!$this->app->runningInConsole()) {
            return;
        }

        $this->publishes([
            __DIR__ . '/../config/crud.php' => config_path('crud.php'),
        ], 'crud-config');

        $this->publishes([
            __DIR__ . '/../resources/js/components/crud' => resource_path('js/components/crud'),
        ], 'crud-components');

        $this->publishes([
            __DIR__ . '/../resources/js/components/crud/shell' => resource_path('js/components/crud/shell'),
        ], 'crud-shell');

        $this->publishes([
            __DIR__ . '/../resources/js/components/crud/settings' => resource_path('js/components/crud/settings'),
        ], 'crud-settings');

        $this->publishes([
            __DIR__ . '/../stubs/migrations/create_crud_settings_table.php.stub' => database_path('migrations/' . date('Y_m_d_His') . '_create_crud_settings_table.php'),
        ], 'crud-settings-migration');

        $this->publishes([
            __DIR__ . '/../resources/js/lib/theme.ts' => resource_path('js/lib/crud-theme.ts'),
            __DIR__ . '/../resources/js/hooks'        => resource_path('js/hooks'),
        ], 'crud-lib');

        $this->publishes([
            __DIR__ . '/../resources/js/components/crud' => resource_path('js/components/crud'),
            __DIR__ . '/../resources/js/lib/theme.ts'    => resource_path('js/lib/crud-theme.ts'),
            __DIR__ . '/../resources/js/hooks'           => resource_path('js/hooks'),
        ], 'crud-assets');

        $this->publishes([
            __DIR__ . '/../stubs' => base_path('stubs/crud'),
        ], 'crud-stubs');

        $this->publishes([
            __DIR__ . '/../resources/boost/skills/laravel-inertia-crud' => base_path('.agents/skills/laravel-inertia-crud'),
        ], 'crud-ai');
    }

    /**
     * Register Artisan commands.
     */
    protected function registerCommands(): void
    {
        if (!$this->app->runningInConsole()) {
            return;
        }

        $this->commands([
            CrudGenerateCommand::class,
            CrudCleanupChunksCommand::class,
            CrudInstallCommand::class,
            CrudDoctorCommand::class,
        ]);
    }
}
