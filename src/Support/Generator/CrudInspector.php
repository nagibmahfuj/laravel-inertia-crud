<?php

namespace NagibMahfuj\Crud\Support\Generator;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Discovers Eloquent models and existing `CrudController` implementations across the
 * host Laravel application, summarizing active CRUD features and companion artifacts.
 */
class CrudInspector
{
    public function __construct(
        protected Filesystem $files,
        protected CrudConfigPatcher $patcher,
    ) {}

    /**
     * Discover all Eloquent models along with their CRUD implementation status.
     *
     * @return array<int, array{
     *     model_ref: string,
     *     model_base: string,
     *     model_fqcn: string,
     *     table: string|null,
     *     table_exists: bool,
     *     soft_deletes: bool,
     *     has_crud: bool,
     *     controller: array<string, mixed>|null,
     *     feature_summary: string
     * }>
     */
    public function inspectModels(): array
    {
        $controllersByModel = $this->discoverCrudControllers();
        $modelRefs          = $this->discoverModelRefs();
        $records            = [];

        foreach ($modelRefs as $modelRef) {
            $modelFqcn  = $this->resolveModelFqcn($modelRef);
            $modelBase  = class_basename($modelFqcn);
            $table      = null;
            $tableExist = false;
            $softDel    = false;

            if (class_exists($modelFqcn)) {
                try {
                    $instance   = new $modelFqcn();
                    $table      = $instance->getTable();
                    $tableExist = Schema::hasTable($table);
                    $softDel    = in_array(SoftDeletes::class, class_uses_recursive($modelFqcn), true);
                } catch (\Throwable) {
                    // DB might not be migrated yet — degrade gracefully
                }
            }

            $controller = $controllersByModel[$modelFqcn] ?? null;

            $records[] = [
                'model_ref'       => $modelRef,
                'model_base'      => $modelBase,
                'model_fqcn'      => $modelFqcn,
                'table'           => $table,
                'table_exists'    => $tableExist,
                'soft_deletes'    => $softDel,
                'has_crud'        => $controller !== null,
                'controller'      => $controller,
                'feature_summary' => $controller ? $this->buildFeatureSummary($controller['config']) : '—',
            ];
        }

        return $records;
    }

    /**
     * Scan controller directories for subclasses of `CrudController` and map them by Model FQCN.
     *
     * @return array<string, array{
     *     class: string,
     *     short_name: string,
     *     path: string,
     *     relative_path: string,
     *     config: array<string, mixed>,
     *     artifacts: array<string, mixed>
     * }>
     */
    public function discoverCrudControllers(): array
    {
        $scanDirs = array_unique(array_filter([
            app_path('Http/Controllers'),
            $this->namespaceToDir((string) config('crud.generator.controller_namespace', 'App\\Http\\Controllers\\Dashboard')),
        ], fn ($dir) => is_dir($dir)));

        $mapped = [];

        foreach ($scanDirs as $dir) {
            foreach ($this->files->allFiles($dir) as $file) {
                if ($file->getExtension() !== 'php') {
                    continue;
                }

                $path   = $file->getPathname();
                $source = $this->files->get($path);

                // Quick filter before full tokenization
                if (!preg_match('/extends\s+(?:\\\\NagibMahfuj\\\\Crud\\\\)?CrudController\b/', $source)) {
                    continue;
                }

                $config = $this->patcher->extractConfig($source);
                $model  = $config['model'] ?? null;
                if (!is_string($model) || $model === '') {
                    continue;
                }

                $modelFqcn  = ltrim($model, '\\');
                $namespace  = preg_match('/^\s*namespace\s+([^;\s]+)\s*;/m', $source, $nm) ? trim($nm[1], '\\') : '';
                $className  = $file->getFilenameWithoutExtension();
                $fullClass  = $namespace !== '' ? "{$namespace}\\{$className}" : $className;
                $shortClass = str_starts_with($fullClass, 'App\\Http\\Controllers\\')
                    ? substr($fullClass, strlen('App\\Http\\Controllers\\'))
                    : $className;

                $mapped[$modelFqcn] = [
                    'class'         => $fullClass,
                    'short_name'    => $shortClass,
                    'path'          => $path,
                    'relative_path' => ltrim(str_replace(base_path(), '', $path), '/'),
                    'config'        => $config,
                    'artifacts'     => $this->inspectCompanionArtifacts($modelFqcn, $config),
                ];
            }
        }

        return $mapped;
    }

    /**
     * Discover all Eloquent model references relative to `config('crud.generator.model_path')`.
     *
     * @return string[]
     */
    public function discoverModelRefs(): array
    {
        $modelPath = base_path(config('crud.generator.model_path', 'app/Models'));
        if (!is_dir($modelPath)) {
            return [];
        }

        $models = [];
        foreach ($this->files->allFiles($modelPath) as $file) {
            if ($file->getExtension() !== 'php') {
                continue;
            }

            $relativeDir = trim(str_replace('\\', '/', $file->getRelativePath()), '/');
            $className   = $file->getFilenameWithoutExtension();
            $modelRef    = $relativeDir !== '' ? "{$relativeDir}/{$className}" : $className;
            $fqcn        = $this->resolveModelFqcn($modelRef);

            if (!class_exists($fqcn)) {
                // Attempt direct load for brand-new models created during the same command
                try {
                    require_once $file->getPathname();
                } catch (\Throwable) {
                    continue;
                }
            }

            if (class_exists($fqcn) && is_subclass_of($fqcn, Model::class)) {
                $models[] = $modelRef;
            }
        }

        sort($models);

        return $models;
    }

    public function resolveModelFqcn(string $modelRef): string
    {
        $normalized = str_replace('/', '\\', ltrim($modelRef, '\\'));
        if (str_starts_with($normalized, 'App\\')) {
            return $normalized;
        }

        return 'App\\Models\\' . $normalized;
    }

    /**
     * Check companion artifacts (Policy, Index/Form/Show pages, permissions config, web route, nav entry).
     *
     * @param  array<string, mixed>  $config
     * @return array<string, mixed>
     */
    public function inspectCompanionArtifacts(string $modelFqcn, array $config): array
    {
        $modelBase   = class_basename($modelFqcn);
        $routePrefix = (string) ($config['route_prefix'] ?? Str::kebab(Str::plural($modelBase)));
        $pagePrefix  = (string) ($config['page_prefix'] ?? 'Dashboard/' . Str::plural($modelBase));
        $policyNs    = (string) config('crud.generator.policy_namespace', 'App\\Policies');
        $policyPath  = $this->namespaceToDir($policyNs) . "/{$modelBase}Policy.php";

        $pagesDir = $this->resolvePageTargetDirectory($pagePrefix);

        $configPath = config_path('crud.php');
        $hasPerm    = $this->files->exists($configPath)
            && (bool) preg_match("/^[ \t]*['\"]" . preg_quote($routePrefix, '/') . "['\"]\s*=>/m", $this->files->get($configPath));

        $webPath  = base_path('routes/web.php');
        $hasRoute = $this->files->exists($webPath)
            && (bool) preg_match("/crudResource\(\s*['\"]" . preg_quote($routePrefix, '/') . "['\"]/", $this->files->get($webPath));

        $inertiaPath = app_path('Http/Middleware/HandleInertiaRequests.php');
        $hasNav      = $this->files->exists($inertiaPath)
            && (bool) preg_match(
                "/['\"][^'\"]*\/" . preg_quote($routePrefix, '/') . "['\"]|route\(\s*['\"][^'\"]*" . preg_quote($routePrefix, '/') . "\.index['\"]/",
                $this->files->get($inertiaPath)
            );

        return [
            'policy'      => $this->files->exists($policyPath),
            'index_page'  => $this->files->exists(base_path("{$pagesDir}/Index.tsx")),
            'form_page'   => $this->files->exists(base_path("{$pagesDir}/Form.tsx")),
            'show_page'   => $this->files->exists(base_path("{$pagesDir}/Show.tsx")),
            'permissions' => $hasPerm,
            'route'       => $hasRoute,
            'nav'         => $hasNav,
            'pages_dir'   => $pagesDir,
        ];
    }

    /**
     * Build a compact human-readable feature summary string for the CLI overview table.
     *
     * @param  array<string, mixed>  $config
     */
    public function buildFeatureSummary(array $config): string
    {
        $parts = [];

        $bulkStyle = (string) ($config['bulk_actions_style'] ?? config('crud.bulk_actions_style', 'inline'));
        $rowStyle  = (string) ($config['row_actions_style'] ?? config('crud.row_actions_style', 'inline'));
        $formMode  = (string) ($config['form_mode'] ?? 'page');

        if ($bulkStyle === 'floating') {
            $parts[] = 'floating bulk';
        }
        if ($rowStyle === 'dropdown') {
            $parts[] = 'dropdown rows';
        }
        if ($formMode !== 'page') {
            $parts[] = "{$formMode} form";
        }

        $hasStickyCol = collect($config['columns'] ?? [])->contains(fn ($c) => !empty($c['sticky']));
        if ($hasStickyCol || !empty($config['sticky_actions']) || !empty($config['sticky_first_column'])) {
            $parts[] = 'sticky';
        }

        if (!empty($config['delete_confirm'])) {
            $parts[] = 'tiered delete';
        }

        $actions = is_array($config['actions'] ?? null) ? $config['actions'] : [];
        if (in_array('duplicate', $actions, true)) {
            $parts[] = 'duplicate';
        }

        if (empty($parts)) {
            $parts[] = 'inline';
        }

        $actionCount = count($actions);
        $parts[]     = "{$actionCount} " . Str::plural('action', $actionCount);

        return implode(' • ', $parts);
    }

    public function resolvePagesRoot(): string
    {
        $configured = config('crud.generator.pages_directory');
        if (!empty($configured)) {
            return trim((string) $configured, '/');
        }

        return is_dir(base_path('resources/js/pages'))
            ? 'resources/js/pages'
            : 'resources/js/Pages';
    }

    public function resolvePageTargetDirectory(string $pagePrefix): string
    {
        $pagesRoot   = $this->resolvePagesRoot();
        $cleanPrefix = trim(str_replace('\\', '/', $pagePrefix), '/');

        if ($cleanPrefix === '') {
            return $pagesRoot;
        }

        $prefixParts = explode('/', $cleanPrefix);
        $rootParts   = explode('/', $pagesRoot);

        if (!empty($prefixParts) && !empty($rootParts) && end($rootParts) === $prefixParts[0]) {
            array_shift($prefixParts);
            $cleanPrefix = implode('/', $prefixParts);
        }

        return $cleanPrefix !== '' ? "{$pagesRoot}/{$cleanPrefix}" : $pagesRoot;
    }

    protected function namespaceToDir(string $namespace): string
    {
        $relative = str_replace('\\', '/', trim($namespace, '\\'));
        $relative = preg_replace('/^App\//', 'app/', $relative);

        return base_path($relative);
    }
}
