<?php

namespace NagibMahfuj\Crud\Support;

use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Str;

/**
 * Idempotent starter bootstrapper invoked by `php artisan crud:install --starter`
 * (or granular flags `--roles=`, `--examples=`, `--wire-app`).
 *
 * Scaffolds user-selected role setup (`column` or `spatie`), starter CRUD resources
 * (`users` and/or `posts`), and wires stock Laravel React Starter Kit files safely.
 */
class StarterBootstrapper
{
    /**
     * @var array<int, array{0: string, 1: string, 2: string}>
     */
    protected array $results = [];

    protected int $migrationOffset = 0;

    public function __construct(protected Filesystem $files) {}

    /**
     * Return accumulated artifact results: [Category, Status, Detail].
     *
     * @return array<int, array{0: string, 1: string, 2: string}>
     */
    public function results(): array
    {
        return $this->results;
    }

    /**
     * Configure the selected role system ('column', 'spatie', or 'none').
     */
    public function setupRoles(string $roleMode, bool $force = false): void
    {
        if ($roleMode === 'none') {
            return;
        }

        if ($roleMode === 'column') {
            $this->publishMigration(
                'add_role_to_users_table',
                $this->starterStubPath('add_role_to_users_table.php.stub'),
                $force,
                'Role Migration'
            );
            $this->addRoleToUserFillable();
            $this->writeStubFile(
                $this->starterStubPath('CrudAdminSeederColumn.stub'),
                database_path('seeders/CrudAdminSeeder.php'),
                [],
                $force,
                'Admin Seeder'
            );
            return;
        }

        if ($roleMode === 'spatie') {
            $this->addHasRolesTraitToUser();
            $this->writeStubFile(
                $this->starterStubPath('CrudAdminSeederSpatie.stub'),
                database_path('seeders/CrudAdminSeeder.php'),
                [],
                $force,
                'Admin Seeder'
            );
        }
    }

    /**
     * Scaffold user-selected starter CRUD resources ('users', 'posts').
     *
     * @param  string[]  $examples
     */
    public function scaffoldExamples(array $examples, string $roleMode = 'column', bool $force = false): void
    {
        if (empty($examples)) {
            return;
        }

        $controllerNs = (string) config('crud.generator.controller_namespace', 'App\\Http\\Controllers\\Dashboard');
        $policyNs     = (string) config('crud.generator.policy_namespace', 'App\\Policies');
        $routesToAdd  = [];

        if (in_array('users', $examples, true)) {
            $useSpatie = $roleMode === 'spatie'
                || ($roleMode === 'none' && trait_exists(\Spatie\Permission\Traits\HasRoles::class));

            $controllerStub = $useSpatie
                ? $this->starterStubPath('UserControllerSpatie.stub')
                : $this->starterStubPath('UserControllerColumn.stub');

            $this->writeStubFile(
                $controllerStub,
                $this->namespaceToPath($controllerNs, 'UserController.php'),
                [
                    '{{ namespace }}'  => $controllerNs,
                    '{{ pagePrefix }}' => 'Dashboard/Users',
                ],
                $force,
                'Users Controller'
            );

            $this->writeStubFile(
                $this->starterStubPath('UserPolicy.stub'),
                $this->namespaceToPath($policyNs, 'UserPolicy.php'),
                ['{{ namespace }}' => $policyNs],
                $force,
                'Users Policy'
            );

            $this->scaffoldCrudPages('Dashboard/Users', $force, 'Users');

            $this->addResourceConfigEntry(
                'users',
                "        'users' => [\n            'roles'     => ['super_admin', 'admin', 'manager', 'viewer'],\n            'read_only' => ['viewer'],\n            'no_delete' => ['manager'],\n        ],\n"
            );

            $routesToAdd['users'] = "\\{$controllerNs}\\UserController::class";
        }

        if (in_array('posts', $examples, true)) {
            $this->writeStubFile(
                $this->starterStubPath('PostModel.stub'),
                app_path('Models/Post.php'),
                [],
                $force,
                'Post Model'
            );

            $this->publishMigration(
                'create_posts_table',
                $this->starterStubPath('create_posts_table.php.stub'),
                $force,
                'Posts Migration'
            );

            $this->writeStubFile(
                $this->starterStubPath('PostController.stub'),
                $this->namespaceToPath($controllerNs, 'PostController.php'),
                [
                    '{{ namespace }}'  => $controllerNs,
                    '{{ pagePrefix }}' => 'Dashboard/Posts',
                ],
                $force,
                'Posts Controller'
            );

            $this->writeStubFile(
                $this->starterStubPath('PostPolicy.stub'),
                $this->namespaceToPath($policyNs, 'PostPolicy.php'),
                ['{{ namespace }}' => $policyNs],
                $force,
                'Posts Policy'
            );

            $this->scaffoldCrudPages('Dashboard/Posts', $force, 'Posts');

            $this->addResourceConfigEntry(
                'posts',
                "        'posts' => [\n            'roles'     => ['super_admin', 'admin', 'manager', 'viewer'],\n            'read_only' => ['viewer'],\n        ],\n"
            );

            $routesToAdd['posts'] = "\\{$controllerNs}\\PostController::class";
        }

        if (!empty($routesToAdd)) {
            $this->registerCrudRoutes($routesToAdd);
        }
    }

    /**
     * Idempotently wire stock Laravel React Starter Kit files for CRUD layouts,
     * flash toasts, dynamic navigation, runtime theming, and chunk cleanup schedule.
     *
     * @param  string[]  $examples
     */
    public function wireApplication(array $examples = [], bool $force = false): void
    {
        $this->wireHandleInertiaRequests($examples);
        $this->wireAppLayout($force);
        $this->wireAppTsx();
        $this->wireSonnerToaster();
        $navMainHasTitle = $this->wireNavMain();
        $this->wireAppSidebar($navMainHasTitle);
        $this->wireConsoleSchedule();
    }

    /**
     * Idempotently wire the Phase 3 Admin Shell into stock Laravel React Starter Kit files:
     * - HandleInertiaRequests: shares `topNav`, `crudTheme`, Quick Create hrefs & sample badge
     * - config/crud.php: registers scaffolded controllers in `global_search.resources`
     * - resources/views/app.blade.php: inserts `@crudTheme` for zero-FOUC first paint
     * - resources/js/app.tsx: initializes `initializeCrudPreferences()`
     * - app-sidebar-layout.tsx: wraps with `<CrudShellProvider>` + `<SkipToMain />` + `#main-content`
     * - app-sidebar-header.tsx: replaces with `<CrudHeader breadcrumbs={breadcrumbs} />`
     * - app-sidebar.tsx: wires `<CrudNavMain />` + reactive `useCrudSidebarProps()` (keeping `<NavUser />`)
     *
     * @param  string[]  $examples
     */
    public function wireAdminShell(array $examples = [], bool $force = false): void
    {
        $this->wireShellInertiaProps($examples);
        $this->wireGlobalSearchResources($examples);
        $this->wireBladeCrudThemeDirective();
        $this->wireAppTsxShellPreferences();
        $this->wireAppSidebarLayoutShell($force);
        $this->wireAppSidebarHeaderShell($force);
        $this->wireAppSidebarShell($force);
        $this->wireNavFooterShell();
        $this->wireAppearancePageShell($force);
    }

    /**
     * Phase 4: Wire the opt-in 9-tab App Settings Hub (`/dashboard/settings/*`),
     * Active Browser Sessions (`/dashboard/account/sessions`), Personal Account route
     * shift (`/settings/*` -> `/dashboard/account/*`), `<CrudAppLogo />`, and `<CrudAuthLayout />`.
     */
    public function wireAppSettingsHub(bool $force = false): void
    {
        $this->enableSettingsInConfig();
        $this->scaffoldSettingsHubPages($force);
        $this->scaffoldSessionsPage($force);
        $this->wireAccountRouteShift();
        $this->wireAccountSettingsLayout($force);
        $this->wireSettingsInertiaProps();
        $this->wireCrudAppLogo($force);
        $this->wireCrudAuthLayout($force);
        $this->wireSonnerToaster();
    }

    // ── Resource Scaffolding Helpers ─────────────────────────

    protected function scaffoldCrudPages(string $pagePrefix, bool $force, string $labelPrefix): void
    {
        $targetDir = $this->resolvePageTargetDirectory($pagePrefix);

        foreach (['Index' => 'IndexPage.stub', 'Form' => 'FormPage.stub', 'Show' => 'ShowPage.stub'] as $page => $stub) {
            $this->writeStubFile(
                $this->packageStubPath($stub),
                base_path("{$targetDir}/{$page}.tsx"),
                [],
                $force,
                "{$labelPrefix} {$page}.tsx"
            );
        }
    }

    protected function publishMigration(string $suffix, string $stubPath, bool $force, string $label): void
    {
        $migrationsDir = database_path('migrations');
        $existing      = $this->files->isDirectory($migrationsDir)
            ? $this->files->glob("{$migrationsDir}/*_{$suffix}.php")
            : [];

        if (!empty($existing) && !$force) {
            $this->results[] = [$label, 'EXISTS', $this->relativePath($existing[0])];
            return;
        }

        $targetPath = !empty($existing)
            ? $existing[0]
            : $migrationsDir . '/' . date('Y_m_d_His', time() + $this->migrationOffset++) . "_{$suffix}.php";

        $this->files->ensureDirectoryExists($migrationsDir);
        $this->files->put($targetPath, $this->files->get($stubPath));

        $status          = !empty($existing) ? 'OVERWRITTEN' : 'CREATED';
        $this->results[] = [$label, $status, $this->relativePath($targetPath)];
    }

    protected function addResourceConfigEntry(string $routePrefix, string $entry): void
    {
        $configPath = config_path('crud.php');

        if (!$this->files->exists($configPath)) {
            $this->results[] = ['Config', 'SKIPPED', "config/crud.php not found (skipped '{$routePrefix}')"];
            return;
        }

        $content = $this->files->get($configPath);

        // Match only active (uncommented) resource keys, ignoring example comments like `// 'users' => ...`
        if (preg_match("/^[ \t]*['\"]" . preg_quote($routePrefix, '/') . "['\"]\s*=>/m", $content)) {
            $this->results[] = ['Config', 'EXISTS', "config/crud.php → resources.{$routePrefix}"];
            return;
        }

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
            return;
        }

        $this->results[] = ['Config', 'MANUAL', "Add '{$routePrefix}' under resources in config/crud.php"];
    }

    /**
     * @param  array<string, string>  $routes  [routePrefix => ControllerFqcn::class]
     */
    protected function registerCrudRoutes(array $routes): void
    {
        $webPath = base_path('routes/web.php');

        if (!$this->files->exists($webPath)) {
            $this->results[] = ['Routes', 'SKIPPED', 'routes/web.php not found'];
            return;
        }

        $content = $this->files->get($webPath);
        $missing = [];

        foreach ($routes as $prefix => $controllerClass) {
            if (!preg_match("/crudResource\(\s*['\"]" . preg_quote($prefix, '/') . "['\"]/", $content)) {
                $missing[$prefix] = $controllerClass;
            }
        }

        if (empty($missing)) {
            $this->results[] = ['Routes', 'EXISTS', 'routes/web.php (CRUD routes already registered)'];
            return;
        }

        $lines = [];
        foreach ($missing as $prefix => $controllerClass) {
            $lines[] = "    Route::crudResource('{$prefix}', {$controllerClass});";
        }
        $routeBlock = implode("\n", $lines);

        // If a CRUD group marker already exists, append inside it cleanly
        if (str_contains($content, '// Laravel Inertia CRUD Resources')) {
            $updated = preg_replace(
                '/(^\s*\/\/ Laravel Inertia CRUD Resources\r?\n)/m',
                "$1{$routeBlock}\n",
                $content,
                1,
                $count
            );

            if ($count > 0 && $updated !== null) {
                $this->files->put($webPath, $updated);
                $this->results[] = ['Routes', 'UPDATED', 'routes/web.php (' . implode(', ', array_keys($missing)) . ')'];
                return;
            }
        }

        $groupSnippet = "\nRoute::middleware(['auth', 'verified'])->prefix('dashboard')->group(function () {\n"
            . "    // Laravel Inertia CRUD Resources\n"
            . "{$routeBlock}\n"
            . "});\n";

        $this->files->put($webPath, rtrim($content) . "\n" . $groupSnippet);
        $this->results[] = ['Routes', 'UPDATED', 'routes/web.php (' . implode(', ', array_keys($missing)) . ')'];
    }

    // ── User Model Role Helpers ──────────────────────────────

    protected function addRoleToUserFillable(): void
    {
        $userPath = app_path('Models/User.php');
        if (!$this->files->exists($userPath)) {
            $this->results[] = ['User Model', 'SKIPPED', 'app/Models/User.php not found'];
            return;
        }

        $content = $this->files->get($userPath);

        // Support both Laravel 13 `#[Fillable([...])]` attribute and classic `protected $fillable = [...]`
        if (
            preg_match('/#\[Fillable\(\[[^\]]*[\'"]role[\'"]/s', $content)
            || preg_match('/\$fillable\s*=\s*\[[^\]]*[\'"]role[\'"]/s', $content)
        ) {
            $this->results[] = ['User Model', 'EXISTS', "app/Models/User.php already includes 'role' in fillable attributes"];
            return;
        }

        // Case 1: Laravel 13 PHP attribute `#[Fillable(['name', 'email', 'password'])]`
        $updated = preg_replace_callback(
            '/(#\[Fillable\(\[)([^\]]*)(\]\)\])/s',
            function (array $matches): string {
                $body = rtrim($matches[2]);
                if ($body === '') {
                    return "{$matches[1]}'role'{$matches[3]}";
                }
                if (str_contains($body, "\n")) {
                    if (!str_ends_with($body, ',')) {
                        $body .= ',';
                    }
                    return "{$matches[1]}{$body}\n    'role',\n{$matches[3]}";
                }
                $sep = str_ends_with($body, ',') ? ' ' : ', ';

                return "{$matches[1]}{$body}{$sep}'role'{$matches[3]}";
            },
            $content,
            1,
            $attrCount
        );

        if ($attrCount > 0 && $updated !== null) {
            $this->files->put($userPath, $updated);
            $this->results[] = ['User Model', 'UPDATED', "Added 'role' to #[Fillable] in app/Models/User.php"];
            return;
        }

        // Case 2: Classic `protected $fillable = [...]` property
        $updated = preg_replace_callback(
            '/(\$fillable\s*=\s*\[)([^\]]*)(\];)/s',
            function (array $matches): string {
                $body = rtrim($matches[2]);
                if ($body !== '' && !str_ends_with($body, ',')) {
                    $body .= ',';
                }

                return "{$matches[1]}{$body}\n        'role',\n    {$matches[3]}";
            },
            $content,
            1,
            $count
        );

        if ($count > 0 && $updated !== null) {
            $this->files->put($userPath, $updated);
            $this->results[] = ['User Model', 'UPDATED', "Added 'role' to User::\$fillable"];
            return;
        }

        $this->results[] = ['User Model', 'MANUAL', "Add 'role' to fillable attributes in app/Models/User.php"];
    }

    protected function addHasRolesTraitToUser(): void
    {
        $userPath = app_path('Models/User.php');
        if (!$this->files->exists($userPath)) {
            $this->results[] = ['User Model', 'SKIPPED', 'app/Models/User.php not found'];
            return;
        }

        $content = $this->files->get($userPath);
        if (str_contains($content, 'HasRoles')) {
            $this->results[] = ['User Model', 'EXISTS', 'app/Models/User.php already uses HasRoles'];
            return;
        }

        // Insert import after namespace declaration
        $updated = preg_replace(
            '/(namespace\s+App\\\\Models;\r?\n)/',
            "$1\nuse Spatie\\Permission\\Traits\\HasRoles;\n",
            $content,
            1,
            $importCount
        );

        // Insert trait use statement inside class body
        if ($importCount > 0 && $updated !== null) {
            $updated = preg_replace(
                '/(class\s+User\s+extends\s+[^{]+\{\r?\n)/',
                "$1    use HasRoles;\n",
                $updated,
                1,
                $traitCount
            );

            if ($traitCount > 0 && $updated !== null) {
                $this->files->put($userPath, $updated);
                $this->results[] = ['User Model', 'UPDATED', 'Added Spatie HasRoles trait to app/Models/User.php'];
                return;
            }
        }

        $this->results[] = ['User Model', 'MANUAL', 'Add `use Spatie\\Permission\\Traits\\HasRoles;` to app/Models/User.php'];
    }

    // ── Host Application Wiring Helpers ──────────────────────

    /**
     * @param  string[]  $examples
     */
    protected function wireHandleInertiaRequests(array $examples): void
    {
        $path = app_path('Http/Middleware/HandleInertiaRequests.php');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Inertia Middleware', 'SKIPPED', 'app/Http/Middleware/HandleInertiaRequests.php not found'];
            return;
        }

        $content      = $this->files->get($path);
        $hasFlashData = str_contains($content, "'flash'") && str_contains($content, "get('data')");
        $hasNavGroups = str_contains($content, 'NavBuilder::filter');

        if ($hasFlashData && $hasNavGroups) {
            $this->results[] = ['Inertia Middleware', 'EXISTS', 'HandleInertiaRequests already shares flash & navGroups'];
            return;
        }

        $updated = $content;

        if (!str_contains($updated, 'NagibMahfuj\\Crud\\Support\\NavBuilder')) {
            $updated = preg_replace(
                '/(use\s+Inertia\\\\Middleware;\r?\n)/',
                "$1use NagibMahfuj\\Crud\\Support\\NavBuilder;\n",
                $updated,
                1
            ) ?? $updated;
        }

        $snippets = [];
        if (!$hasFlashData && !str_contains($updated, "'flash'")) {
            $snippets[] = <<<'PHP'
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error'   => fn () => $request->session()->get('error'),
                'warning' => fn () => $request->session()->get('warning'),
                'info'    => fn () => $request->session()->get('info'),
                'data'    => fn () => $request->session()->get('data'),
            ],
PHP;
        }

        if (!$hasNavGroups) {
            $managementItems = [];
            if (in_array('users', $examples, true)) {
                $managementItems[] = "                        ['title' => 'Users', 'href' => '/dashboard/users', 'icon' => 'Users', 'permission' => \\App\\Models\\User::class],";
            }
            if (in_array('posts', $examples, true)) {
                $managementItems[] = "                        ['title' => 'Posts', 'href' => '/dashboard/posts', 'icon' => 'FileText', 'permission' => \\App\\Models\\Post::class],";
            }

            $managementBlock = '';
            if (!empty($managementItems)) {
                $itemsStr        = implode("\n", $managementItems);
                $managementBlock = "\n                [\n                    'title' => 'Management',\n                    'items' => [\n{$itemsStr}\n                    ],\n                ],";
            }

            $snippets[] = <<<PHP
            'navGroups' => fn () => NavBuilder::filter([
                [
                    'title' => 'General',
                    'items' => [
                        ['title' => 'Dashboard', 'href' => '/dashboard', 'icon' => 'LayoutGrid'],
                    ],
                ],{$managementBlock}
            ], \$request->user()),
PHP;
        }

        if (empty($snippets)) {
            $this->results[] = ['Inertia Middleware', 'EXISTS', 'HandleInertiaRequests already configured'];
            return;
        }

        $insertion = "\n" . implode("\n", $snippets) . "\n";

        $patterns = [
            '/(\.\.\.parent::share\(\$request\),\r?\n)/',
            '/(return\s+array_merge\(parent::share\(\$request\),\s*\[\r?\n)/',
        ];

        $replaced = false;
        foreach ($patterns as $pattern) {
            $candidate = preg_replace($pattern, "$1{$insertion}", $updated, 1, $count);
            if ($count > 0 && $candidate !== null) {
                $updated  = $candidate;
                $replaced = true;
                break;
            }
        }

        if ($replaced) {
            $this->files->put($path, $updated);
            $this->results[] = ['Inertia Middleware', 'UPDATED', 'Added flash & NavBuilder navGroups in HandleInertiaRequests.php'];
            return;
        }

        $this->results[] = ['Inertia Middleware', 'MANUAL', 'Share flash (success, error, data) & navGroups in HandleInertiaRequests.php'];
    }

    protected function wireAppLayout(bool $force): void
    {
        $path = resource_path('js/layouts/app-layout.tsx');
        if (!$this->files->exists($path)) {
            $this->results[] = ['AppLayout', 'SKIPPED', 'resources/js/layouts/app-layout.tsx not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'meta?.breadcrumbs') && str_contains($content, 'toast.')) {
            $this->results[] = ['AppLayout', 'EXISTS', 'resources/js/layouts/app-layout.tsx already wired'];
            return;
        }

        if (!$force && !str_contains($content, 'AppLayoutTemplate')) {
            $this->results[] = ['AppLayout', 'SKIPPED', 'Custom AppLayout detected (use --force or wire meta.breadcrumbs manually)'];
            return;
        }

        $normalizedLayout = <<<'TSX'
import { usePage } from '@inertiajs/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { toast } from 'sonner';
import { syncCrudToastConfig } from '@/lib/crud-theme';
import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import type { BreadcrumbItem } from '@/types';

interface AppLayoutProps {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}

export default function AppLayout({ children, breadcrumbs, ...props }: AppLayoutProps) {
    const { flash, meta, crudSettings } = usePage().props as any;
    const resolvedBreadcrumbs = breadcrumbs ?? meta?.breadcrumbs ?? [];
    const lastFlashRef = useRef<unknown>(null);
    const toastPosition = crudSettings?.crudDefaults?.toastPosition;
    const toastDuration = crudSettings?.crudDefaults?.toastDuration;

    useEffect(() => {
        if (toastPosition !== undefined || toastDuration !== undefined) {
            syncCrudToastConfig({
                position: toastPosition,
                duration: toastDuration,
            });
        }
    }, [toastPosition, toastDuration]);

    useEffect(() => {
        if (!flash || flash === lastFlashRef.current) return;
        lastFlashRef.current = flash;

        const toastOptions = syncCrudToastConfig({
            position: toastPosition,
            duration: toastDuration,
        });

        if (flash.success) {
            toast.success(flash.success, toastOptions);
        }
        if (flash.error) {
            toast.error(flash.error, toastOptions);
        }
        if (flash.warning) {
            toast.warning(flash.warning, toastOptions);
        }
        if (flash.info) {
            toast.info(flash.info, toastOptions);
        }
    }, [flash, toastPosition, toastDuration]);

    return (
        <AppLayoutTemplate breadcrumbs={resolvedBreadcrumbs} {...props}>
            {children}
        </AppLayoutTemplate>
    );
}
TSX;

        $this->files->put($path, $normalizedLayout . "\n");
        $this->results[] = ['AppLayout', 'UPDATED', 'Wired meta.breadcrumbs fallback & flash toasts in app-layout.tsx'];
    }

    protected function wireAppTsx(): void
    {
        $path = resource_path('js/app.tsx');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Inertia Entry', 'SKIPPED', 'resources/js/app.tsx not found'];
            return;
        }

        $content = $this->files->get($path);
        $hasThemeBoot = str_contains($content, 'applyCustomTheme') || str_contains($content, 'initializeCrudPreferences');
        if ($hasThemeBoot && str_contains($content, '<Toaster')) {
            $this->results[] = ['Inertia Entry', 'EXISTS', 'resources/js/app.tsx already mounts Toaster & theme'];
            return;
        }

        $updated    = $content;
        $changed    = false;
        $hasToaster = str_contains($updated, '<Toaster');

        if (!$hasToaster && !str_contains($updated, '@/components/ui/sonner')) {
            $updated = "import { Toaster } from '@/components/ui/sonner';\n" . $updated;
            $changed = true;
        }

        if (!str_contains($updated, '@/lib/crud-theme')) {
            $themeImport = $hasToaster
                ? "import { applyCustomTheme } from '@/lib/crud-theme';\n"
                : "import { applyCustomTheme, theme } from '@/lib/crud-theme';\n";
            $updated = $themeImport . $updated;
            $changed = true;
        }

        // Inject <Toaster /> inside Inertia v3 `withApp` or Inertia v1/v2 `root.render`
        if (!$hasToaster) {
            if (preg_match('/(<App\s+\{\.\.\.props\}\s*\/>)/', $updated)) {
                $updated = preg_replace(
                    '/(<App\s+\{\.\.\.props\}\s*\/>)/',
                    "<>\n                $1\n                <Toaster {...theme.toast} />\n            </>",
                    $updated,
                    1
                ) ?? $updated;
                $changed = true;
            } elseif (preg_match('/(\{app\})/', $updated)) {
                $updated = preg_replace(
                    '/(\{app\})/',
                    "$1\n                <Toaster {...theme.toast} />",
                    $updated,
                    1
                ) ?? $updated;
                $changed = true;
            }
        }

        if (!str_contains($updated, 'applyCustomTheme()')) {
            $updated = rtrim($updated) . "\n\napplyCustomTheme();\n";
            $changed = true;
        }

        if ($changed) {
            $this->files->put($path, $updated);
            $this->results[] = ['Inertia Entry', 'UPDATED', 'Added <Toaster /> & applyCustomTheme() to resources/js/app.tsx'];
            return;
        }

        $this->results[] = ['Inertia Entry', 'MANUAL', 'Mount <Toaster {...theme.toast} /> and call applyCustomTheme() in resources/js/app.tsx'];
    }

    /**
     * Wire `resources/js/components/ui/sonner.tsx` to read live position & duration
     * from `useCrudToastConfig()` (synced with App Settings -> CRUD & Tables).
     */
    protected function wireSonnerToaster(): void
    {
        $path = resource_path('js/components/ui/sonner.tsx');
        if (!$this->files->exists($path)) {
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'useCrudToastConfig')) {
            return;
        }

        if (!str_contains($content, '<Sonner')) {
            return;
        }

        $updated = $content;
        if (!str_contains($updated, '@/lib/crud-theme')) {
            $updated = "import { useCrudToastConfig } from '@/lib/crud-theme';\n" . $updated;
        }

        // Inject `const toastConfig = useCrudToastConfig();` inside Toaster component body
        $updated = preg_replace(
            '/((?:export\s+)?(?:function\s+Toaster|const\s+Toaster\s*=\s*)\([^)]*\)[^{]*\{\s*\n)/',
            "$1    const toastConfig = useCrudToastConfig();\n",
            $updated,
            1,
            $hookCount
        ) ?? $updated;

        if ($hookCount === 0) {
            return;
        }

        // Replace hardcoded position="..." if present, or inject position & duration on <Sonner
        if (preg_match('/position\s*=\s*["\'][^"\']+["\']/', $updated)) {
            $updated = preg_replace(
                '/position\s*=\s*["\'][^"\']+["\']/',
                "position={toastConfig.position}\n            duration={toastConfig.duration}",
                $updated,
                1
            ) ?? $updated;
        } else {
            $updated = preg_replace(
                '/<Sonner\b/',
                "<Sonner\n            position={toastConfig.position}\n            duration={toastConfig.duration}",
                $updated,
                1
            ) ?? $updated;
        }

        if ($updated !== $content) {
            $this->files->put($path, $updated);
            $this->results[] = ['Toast Component', 'UPDATED', 'Synced resources/js/components/ui/sonner.tsx with App Settings toast position & duration'];
        }
    }

    protected function wireNavMain(): bool
    {
        $path = resource_path('js/components/nav-main.tsx');
        if (!$this->files->exists($path)) {
            return false;
        }

        $content  = $this->files->get($path);
        $updated  = $content;
        $changed  = false;
        $hasTitle = (bool) preg_match('/title\s*\??\s*:\s*string/', $updated);

        if (!$hasTitle) {
            $candidate = preg_replace(
                '/export\s+function\s+NavMain\(\{\s*items(?:\s*=\s*\[\])?\s*\}:\s*\{\s*items:\s*NavItem\[\];?\s*\}\)/',
                "export function NavMain({\n    items = [],\n    title = 'Platform',\n}: {\n    items: NavItem[];\n    title?: string;\n})",
                $updated,
                1,
                $sigCount
            );

            if ($sigCount > 0 && $candidate !== null && str_contains($candidate, '<SidebarGroupLabel>Platform</SidebarGroupLabel>')) {
                $updated  = str_replace(
                    '<SidebarGroupLabel>Platform</SidebarGroupLabel>',
                    '<SidebarGroupLabel>{title}</SidebarGroupLabel>',
                    $candidate
                );
                $hasTitle = true;
                $changed  = true;
            }
        }

        // Auto-close mobile sidebar drawer on Inertia link navigation
        if (!str_contains($updated, 'setOpenMobile') && str_contains($updated, '<Link href={item.href')) {
            if (!str_contains($updated, 'useSidebar')) {
                $updated = preg_replace(
                    '/(import\s*\{[^}]*)(}\s*from\s*[\'"]@\/components\/ui\/sidebar[\'"];)/s',
                    "$1    useSidebar,\n$2",
                    $updated,
                    1
                ) ?? $updated;
            }

            if (str_contains($updated, 'useSidebar')) {
                $withHook = preg_replace(
                    '/(export\s+function\s+NavMain\([^)]*\)[^{]*\{\r?\n)/s',
                    "$1    const { setOpenMobile } = useSidebar();\n",
                    $updated,
                    1,
                    $hookCount
                );

                if ($hookCount > 0 && $withHook !== null) {
                    $updated = str_replace(
                        '<Link href={item.href}',
                        '<Link href={item.href} onClick={() => setOpenMobile(false)}',
                        $withHook
                    );
                    $changed = true;
                }
            }
        }

        if ($changed) {
            $this->files->put($path, $updated);
            $this->results[] = ['NavMain', 'UPDATED', 'Wired group title prop & mobile drawer auto-close in resources/js/components/nav-main.tsx'];
        }

        return $hasTitle;
    }

    protected function wireAppSidebar(bool $navMainHasTitle = false): void
    {
        $path = resource_path('js/components/app-sidebar.tsx');
        if (!$this->files->exists($path)) {
            $this->results[] = ['AppSidebar', 'SKIPPED', 'resources/js/components/app-sidebar.tsx not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'useNavGroups')) {
            $cleaned = $this->stripStarterKitFooterLinks($content);
            if ($cleaned !== $content) {
                $this->files->put($path, $cleaned);
                $this->results[] = ['AppSidebar', 'UPDATED', 'Removed stock Laravel Starter Kit footer links from app-sidebar.tsx'];
                return;
            }
            $this->results[] = ['AppSidebar', 'EXISTS', 'resources/js/components/app-sidebar.tsx already uses useNavGroups()'];
            return;
        }

        if (!str_contains($content, '<NavMain items={mainNavItems} />')) {
            $this->results[] = ['AppSidebar', 'MANUAL', 'Wire useNavGroups() in resources/js/components/app-sidebar.tsx'];
            return;
        }

        $updated = "import { useNavGroups } from '@/hooks/use-nav-items';\n" . $content;

        // Add `const navGroups = useNavGroups();` inside AppSidebar component
        $updated = preg_replace(
            '/(export\s+function\s+AppSidebar\s*\([^)]*\)\s*\{\r?\n)/',
            "$1    const navGroups = useNavGroups();\n",
            $updated,
            1,
            $fnCount
        );

        if ($fnCount > 0 && $updated !== null) {
            $navMainTag = $navMainHasTitle
                ? '<NavMain key={group.title} title={group.title} items={group.items} />'
                : '<NavMain key={group.title} items={group.items} />';

            $navReplacement = "{navGroups.length > 0 ? (\n                    navGroups.map((group) => (\n                        {$navMainTag}\n                    ))\n                ) : (\n                    <NavMain items={mainNavItems} />\n                )}";
            $updated = str_replace('<NavMain items={mainNavItems} />', $navReplacement, $updated);
            $updated = $this->stripStarterKitFooterLinks($updated);

            $this->files->put($path, $updated);
            $this->results[] = ['AppSidebar', 'UPDATED', 'Wired dynamic useNavGroups() in resources/js/components/app-sidebar.tsx'];
            return;
        }

        $this->results[] = ['AppSidebar', 'MANUAL', 'Wire useNavGroups() in resources/js/components/app-sidebar.tsx'];
    }

    /**
     * Remove stock Laravel React Starter Kit boilerplate footer links
     * (`Repository` → github.com/laravel/react-starter-kit & `Documentation` → laravel.com/docs/starter-kits)
     * while leaving any user-customized footer links untouched.
     */
    protected function stripStarterKitFooterLinks(string $source): string
    {
        if (
            !str_contains($source, 'github.com/laravel/react-starter-kit')
            && !str_contains($source, 'laravel.com/docs/starter-kits')
        ) {
            return $source;
        }

        $updated = $source;

        // Remove `const footerNavItems: NavItem[] = [ ... ];`
        $updated = preg_replace(
            '/\r?\nconst\s+footerNavItems\s*(?::\s*NavItem\[\])?\s*=\s*\[.*?\];\r?\n/s',
            "\n",
            $updated,
            1
        ) ?? $updated;

        // Remove `<NavFooter items={footerNavItems} ... />`
        $updated = preg_replace(
            '/[ \t]*<NavFooter\s+items=\{footerNavItems\}[^>]*\/>\r?\n?/',
            '',
            $updated
        ) ?? $updated;

        // Remove unused `import { NavFooter } from '@/components/nav-footer';`
        if (!str_contains($updated, '<NavFooter')) {
            $updated = preg_replace(
                '/^import\s+\{\s*NavFooter\s*\}\s+from\s+[\'"]@\/components\/nav-footer[\'"];?\r?\n/m',
                '',
                $updated
            ) ?? $updated;
        }

        // Remove unused boilerplate lucide-react icons (`BookOpen`, `FolderGit2`, `Folder`)
        $updated = preg_replace_callback(
            '/^import\s+\{([^}]+)\}\s+from\s+[\'"]lucide-react[\'"];?/m',
            function (array $m) use ($updated): string {
                $bodyWithoutImport = str_replace($m[0], '', $updated);
                $icons = array_values(array_filter(
                    array_map('trim', explode(',', $m[1])),
                    function (string $icon) use ($bodyWithoutImport): bool {
                        if ($icon === '') {
                            return false;
                        }
                        if (in_array($icon, ['BookOpen', 'FolderGit2', 'Folder'], true)) {
                            return (bool) preg_match('/\b' . preg_quote($icon, '/') . '\b/', $bodyWithoutImport);
                        }
                        return true;
                    }
                ));
                if (empty($icons)) {
                    return '';
                }
                return "import { " . implode(', ', $icons) . " } from 'lucide-react';";
            },
            $updated,
            1
        ) ?? $updated;

        return $updated;
    }

    protected function wireConsoleSchedule(): void
    {
        $path = base_path('routes/console.php');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Console Schedule', 'SKIPPED', 'routes/console.php not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'crud:cleanup-chunks')) {
            $this->results[] = ['Console Schedule', 'EXISTS', 'routes/console.php already schedules crud:cleanup-chunks'];
            return;
        }

        $updated = $content;
        if (!str_contains($updated, 'Illuminate\\Support\\Facades\\Schedule')) {
            $updated = preg_replace(
                '/(<\?php\r?\n)/',
                "$1\nuse Illuminate\\Support\\Facades\\Schedule;\n",
                $updated,
                1
            ) ?? $updated;
        }

        $updated = rtrim($updated) . "\n\nSchedule::command('crud:cleanup-chunks')->hourly();\n";
        $this->files->put($path, $updated);
        $this->results[] = ['Console Schedule', 'UPDATED', 'Scheduled crud:cleanup-chunks hourly in routes/console.php'];
    }

    // ── Phase 3 Admin Shell Wiring Helpers ───────────────────

    /**
     * @param  string[]  $examples
     */
    protected function wireShellInertiaProps(array $examples): void
    {
        $path = app_path('Http/Middleware/HandleInertiaRequests.php');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Shell Inertia Props', 'SKIPPED', 'app/Http/Middleware/HandleInertiaRequests.php not found'];
            return;
        }

        $content      = $this->files->get($path);
        $hasTopNav    = str_contains($content, "'topNav'");
        $hasCrudTheme = str_contains($content, "'crudTheme'");

        if ($hasTopNav && $hasCrudTheme) {
            $this->results[] = ['Shell Inertia Props', 'EXISTS', 'HandleInertiaRequests already shares topNav & crudTheme'];
            return;
        }

        $updated = $content;

        if (!str_contains($updated, 'NagibMahfuj\\Crud\\Support\\NavBuilder')) {
            $updated = preg_replace(
                '/(use\s+Inertia\\\\Middleware;\r?\n)/',
                "$1use NagibMahfuj\\Crud\\Support\\NavBuilder;\n",
                $updated,
                1
            ) ?? $updated;
        }

        if (!str_contains($updated, 'NagibMahfuj\\Crud\\Services\\ThemeService')) {
            $updated = preg_replace(
                '/(use\s+Inertia\\\\Middleware;\r?\n)/',
                "$1use NagibMahfuj\\Crud\\Services\\ThemeService;\n",
                $updated,
                1
            ) ?? $updated;
        }

        // Enhance starter navGroups items with create_href and sample Posts badge when present
        if (in_array('users', $examples, true)) {
            $updated = str_replace(
                "['title' => 'Users', 'href' => '/dashboard/users', 'icon' => 'Users', 'permission' => \\App\\Models\\User::class]",
                "['title' => 'Users', 'href' => '/dashboard/users', 'create_href' => '/dashboard/users/create', 'icon' => 'Users', 'permission' => \\App\\Models\\User::class]",
                $updated
            );
        }

        if (in_array('posts', $examples, true)) {
            $updated = str_replace(
                "['title' => 'Posts', 'href' => '/dashboard/posts', 'icon' => 'FileText', 'permission' => \\App\\Models\\Post::class]",
                "['title' => 'Posts', 'href' => '/dashboard/posts', 'create_href' => '/dashboard/posts/create', 'icon' => 'FileText', 'permission' => \\App\\Models\\Post::class, 'badge' => fn () => \\App\\Models\\Post::where('status', 'draft')->count() ?: null]",
                $updated
            );
        }

        // Add a collapsible Settings nested group if not already present (showcases collapsible + icon-mode flyout submenus)
        if (str_contains($updated, 'NavBuilder::filter') && !str_contains($updated, "'/settings/profile'")) {
            $settingsGroup = <<<'PHP'
                [
                    'title' => 'Settings',
                    'items' => [
                        [
                            'title' => 'Settings',
                            'icon'  => 'Settings',
                            'items' => [
                                ['title' => 'Profile',    'href' => '/settings/profile',    'icon' => 'User'],
                                ['title' => 'Security',   'href' => '/settings/security',   'icon' => 'Shield'],
                                ['title' => 'Appearance', 'href' => '/settings/appearance', 'icon' => 'Sparkles'],
                            ],
                        ],
                    ],
                ],
PHP;
            $updated = preg_replace(
                '/(\s*\]\s*,\s*\$request->user\(\)\s*\))/',
                "\n{$settingsGroup}$1",
                $updated,
                1
            ) ?? $updated;
        }

        $snippets = [];
        if (!$hasTopNav) {
            $topNavLines = [
                "                ['title' => 'Overview', 'href' => '/dashboard', 'icon' => 'LayoutGrid'],",
            ];
            if (in_array('users', $examples, true)) {
                $topNavLines[] = "                ['title' => 'Users', 'href' => '/dashboard/users', 'icon' => 'Users', 'permission' => \\App\\Models\\User::class],";
            }
            if (in_array('posts', $examples, true)) {
                $topNavLines[] = "                ['title' => 'Posts', 'href' => '/dashboard/posts', 'icon' => 'FileText', 'permission' => \\App\\Models\\Post::class],";
            }
            $topNavLines[] = "                ['title' => 'Settings', 'href' => '/settings/profile', 'icon' => 'Settings'],";

            $itemsBody  = implode("\n", $topNavLines);
            $snippets[] = <<<PHP
            'topNav' => fn () => NavBuilder::topNav([
{$itemsBody}
            ], \$request->user()),
PHP;
        }

        if (!$hasCrudTheme) {
            $snippets[] = <<<'PHP'
            'crudTheme' => fn () => app(ThemeService::class)->sharedProps($request->user()),
PHP;
        }

        if (empty($snippets)) {
            $this->results[] = ['Shell Inertia Props', 'EXISTS', 'HandleInertiaRequests already configured'];
            return;
        }

        $insertion = "\n" . implode("\n", $snippets) . "\n";
        $patterns  = [
            '/(\.\.\.parent::share\(\$request\),\r?\n)/',
            '/(return\s+array_merge\(parent::share\(\$request\),\s*\[\r?\n)/',
        ];

        $replaced = false;
        foreach ($patterns as $pattern) {
            $candidate = preg_replace($pattern, "$1{$insertion}", $updated, 1, $count);
            if ($count > 0 && $candidate !== null) {
                $updated  = $candidate;
                $replaced = true;
                break;
            }
        }

        if ($replaced) {
            $this->files->put($path, $updated);
            $this->results[] = ['Shell Inertia Props', 'UPDATED', 'Added topNav & crudTheme in HandleInertiaRequests.php'];
            return;
        }

        $this->results[] = ['Shell Inertia Props', 'MANUAL', 'Share topNav (NavBuilder::topNav) & crudTheme (ThemeService::sharedProps) in HandleInertiaRequests.php'];
    }

    /**
     * @param  string[]  $examples
     */
    protected function wireGlobalSearchResources(array $examples): void
    {
        if (empty($examples)) {
            return;
        }

        $configPath = config_path('crud.php');
        if (!$this->files->exists($configPath)) {
            $this->results[] = ['Global Search Config', 'SKIPPED', 'config/crud.php not found'];
            return;
        }

        $controllerNs = trim((string) config('crud.generator.controller_namespace', 'App\\Http\\Controllers\\Dashboard'), '\\');
        $controllers  = [];
        if (in_array('users', $examples, true)) {
            $controllers[] = "\\{$controllerNs}\\UserController::class";
        }
        if (in_array('posts', $examples, true)) {
            $controllers[] = "\\{$controllerNs}\\PostController::class";
        }

        $content = $this->files->get($configPath);
        if (!str_contains($content, "'global_search'")) {
            $this->results[] = ['Global Search Config', 'MANUAL', 'Add global_search.resources entries in config/crud.php'];
            return;
        }

        $toInsert = [];
        foreach ($controllers as $fqcn) {
            // Skip if already present uncommented
            if (!preg_match('/^[ \t]*' . preg_quote($fqcn, '/') . '/m', $content)) {
                $toInsert[] = "            {$fqcn},";
            }
        }

        if (empty($toInsert)) {
            $this->results[] = ['Global Search Config', 'EXISTS', 'config/crud.php → global_search.resources already wired'];
            return;
        }

        $block   = implode("\n", $toInsert) . "\n";
        $updated = preg_replace(
            "/('global_search'\s*=>\s*\[.*?'resources'\s*=>\s*\[\r?\n)/s",
            "$1{$block}",
            $content,
            1,
            $count
        );

        if ($count > 0 && $updated !== null) {
            $this->files->put($configPath, $updated);
            $this->results[] = ['Global Search Config', 'UPDATED', 'Registered starter controllers in config/crud.php → global_search.resources'];
            return;
        }

        $this->results[] = ['Global Search Config', 'MANUAL', 'Register controllers under global_search.resources in config/crud.php'];
    }

    protected function wireBladeCrudThemeDirective(): void
    {
        $path = resource_path('views/app.blade.php');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Blade @crudTheme', 'SKIPPED', 'resources/views/app.blade.php not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, '@crudTheme')) {
            $this->results[] = ['Blade @crudTheme', 'EXISTS', 'resources/views/app.blade.php already includes @crudTheme'];
            return;
        }

        $updated = preg_replace(
            '/([ \t]*<\/head>)/',
            "        @crudTheme\n$1",
            $content,
            1,
            $count
        );

        if ($count > 0 && $updated !== null) {
            $this->files->put($path, $updated);
            $this->results[] = ['Blade @crudTheme', 'UPDATED', 'Added @crudTheme directive in resources/views/app.blade.php'];
            return;
        }

        $this->results[] = ['Blade @crudTheme', 'MANUAL', 'Add @crudTheme inside <head> in resources/views/app.blade.php'];
    }

    protected function wireAppTsxShellPreferences(): void
    {
        $path = resource_path('js/app.tsx');
        if (!$this->files->exists($path)) {
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'initializeCrudPreferences')) {
            $this->results[] = ['Shell Theme Init', 'EXISTS', 'resources/js/app.tsx already calls initializeCrudPreferences()'];
            return;
        }

        $updated = $content;
        $needsThemeImport = str_contains($updated, 'theme.toast');
        if (str_contains($updated, '@/lib/crud-theme')) {
            $importLine = $needsThemeImport
                ? "import { initializeCrudPreferences, theme } from '@/lib/crud-theme';"
                : "import { initializeCrudPreferences } from '@/lib/crud-theme';";
            $updated = preg_replace(
                '/import\s*\{([^}]*)\}\s*from\s*[\'"]@\/lib\/crud-theme[\'"];/',
                $importLine,
                $updated,
                1
            ) ?? $updated;
        } else {
            $updated = "import { initializeCrudPreferences } from '@/lib/crud-theme';\n" . $updated;
        }

        if (str_contains($updated, 'applyCustomTheme();')) {
            $updated = str_replace('applyCustomTheme();', 'initializeCrudPreferences();', $updated);
        } else {
            $updated = rtrim($updated) . "\n\ninitializeCrudPreferences();\n";
        }

        $this->files->put($path, $updated);
        $this->results[] = ['Shell Theme Init', 'UPDATED', 'Wired initializeCrudPreferences() in resources/js/app.tsx'];
    }

    protected function wireAppSidebarLayoutShell(bool $force): void
    {
        $path = resource_path('js/layouts/app/app-sidebar-layout.tsx');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Sidebar Layout', 'SKIPPED', 'resources/js/layouts/app/app-sidebar-layout.tsx not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'CrudShellProvider')) {
            $this->results[] = ['Sidebar Layout', 'EXISTS', 'app-sidebar-layout.tsx already wired with CrudShellProvider'];
            return;
        }

        if (!$force && (!str_contains($content, '<AppShell') || !str_contains($content, '<AppSidebar'))) {
            $this->results[] = ['Sidebar Layout', 'SKIPPED', 'Custom app-sidebar-layout.tsx detected (use --force or wrap with <CrudShellProvider> manually)'];
            return;
        }

        $layout = <<<'TSX'
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { CrudShellProvider, SkipToMain } from '@/components/crud/shell';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    return (
        <CrudShellProvider>
            <SkipToMain />
            <AppShell variant="sidebar">
                <AppSidebar />
                <AppContent
                    id="main-content"
                    variant="sidebar"
                    className="min-w-0 overflow-x-clip"
                >
                    <AppSidebarHeader breadcrumbs={breadcrumbs} />
                    {children}
                </AppContent>
            </AppShell>
        </CrudShellProvider>
    );
}
TSX;

        $this->files->put($path, $layout . "\n");
        $this->results[] = ['Sidebar Layout', 'UPDATED', 'Wired CrudShellProvider & SkipToMain in app-sidebar-layout.tsx'];
    }

    protected function wireAppSidebarHeaderShell(bool $force): void
    {
        $path = resource_path('js/components/app-sidebar-header.tsx');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Sidebar Header', 'SKIPPED', 'resources/js/components/app-sidebar-header.tsx not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'CrudHeader')) {
            $this->results[] = ['Sidebar Header', 'EXISTS', 'app-sidebar-header.tsx already uses CrudHeader'];
            return;
        }

        if (!$force && (!str_contains($content, 'SidebarTrigger') || !str_contains($content, 'Breadcrumbs'))) {
            $this->results[] = ['Sidebar Header', 'SKIPPED', 'Custom app-sidebar-header.tsx detected (use --force or drop in <CrudHeader /> manually)'];
            return;
        }

        $header = <<<'TSX'
import { CrudHeader } from '@/components/crud/shell';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    return <CrudHeader breadcrumbs={breadcrumbs} />;
}
TSX;

        $this->files->put($path, $header . "\n");
        $this->results[] = ['Sidebar Header', 'UPDATED', 'Wired CrudHeader (TopNav, Cmd+K, Theme, Settings & User Menu) in app-sidebar-header.tsx'];
    }

    protected function wireAppSidebarShell(bool $force): void
    {
        $path = resource_path('js/components/app-sidebar.tsx');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Shell Sidebar', 'SKIPPED', 'resources/js/components/app-sidebar.tsx not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'CrudNavMain') && str_contains($content, 'useCrudSidebarProps')) {
            $cleaned = $this->stripStarterKitFooterLinks($content);
            if ($cleaned !== $content) {
                $this->files->put($path, $cleaned);
                $this->results[] = ['Shell Sidebar', 'UPDATED', 'Removed stock Laravel Starter Kit footer links from app-sidebar.tsx'];
                return;
            }
            $this->results[] = ['Shell Sidebar', 'EXISTS', 'app-sidebar.tsx already uses CrudNavMain & useCrudSidebarProps'];
            return;
        }

        if (!$force && !str_contains($content, '<Sidebar ')) {
            $this->results[] = ['Shell Sidebar', 'SKIPPED', 'Custom app-sidebar.tsx detected (use --force or wire CrudNavMain manually)'];
            return;
        }

        $updated = $content;

        if (!str_contains($updated, 'useNavGroups')) {
            $updated = "import { useNavGroups } from '@/hooks/use-nav-items';\n" . $updated;
        }

        if (!str_contains($updated, '@/components/crud/shell')) {
            $updated = "import { CrudNavMain, useCrudSidebarProps } from '@/components/crud/shell';\n" . $updated;
        }

        // Inject hooks inside AppSidebar
        if (!str_contains($updated, 'useCrudSidebarProps()')) {
            $updated = preg_replace(
                '/(export\s+function\s+AppSidebar\s*\([^)]*\)\s*\{\r?\n)/',
                "$1    const sidebarProps = useCrudSidebarProps();\n",
                $updated,
                1
            ) ?? $updated;
        }

        if (!str_contains($updated, 'const navGroups = useNavGroups();')) {
            $updated = preg_replace(
                '/(export\s+function\s+AppSidebar\s*\([^)]*\)\s*\{\r?\n)/',
                "$1    const navGroups = useNavGroups();\n",
                $updated,
                1
            ) ?? $updated;
        }

        // Replace static `<Sidebar collapsible="icon" variant="inset">` with reactive `{...sidebarProps}`
        $updated = preg_replace(
            '/<Sidebar\s+collapsible="icon"\s+variant="inset"\s*>/',
            '<Sidebar {...sidebarProps}>',
            $updated,
            1
        ) ?? $updated;

        // Upgrade NavMain inside navGroups map (or raw stock <NavMain items={mainNavItems} />) to CrudNavMain
        if (str_contains($updated, '<NavMain key={group.title}')) {
            $updated = preg_replace(
                '/<NavMain\s+key=\{group\.title\}(?:\s+title=\{group\.title\})?\s+items=\{group\.items\}\s*\/>/',
                '<CrudNavMain key={group.title} title={group.title} items={group.items} />',
                $updated,
                1
            ) ?? $updated;
        } elseif (str_contains($updated, '<NavMain items={mainNavItems} />')) {
            $navReplacement = "{navGroups.length > 0 ? (\n                    navGroups.map((group) => (\n                        <CrudNavMain key={group.title} title={group.title} items={group.items} />\n                    ))\n                ) : (\n                    <NavMain items={mainNavItems} />\n                )}";
            $updated = str_replace('<NavMain items={mainNavItems} />', $navReplacement, $updated);
        }

        $updated = $this->stripStarterKitFooterLinks($updated);

        $this->files->put($path, $updated);
        $this->results[] = ['Shell Sidebar', 'UPDATED', 'Wired CrudNavMain (badges & collapsed flyouts) & reactive sidebar props in app-sidebar.tsx'];
    }

    protected function wireNavFooterShell(): void
    {
        $path = resource_path('js/components/nav-footer.tsx');
        if (!$this->files->exists($path)) {
            return;
        }

        $content = $this->files->get($path);
        $target  = 'text-neutral-600 hover:text-neutral-800 dark:text-neutral-300 dark:hover:text-neutral-100';
        if (!str_contains($content, $target)) {
            return;
        }

        $updated = str_replace(
            $target,
            'text-sidebar-foreground/75 hover:text-sidebar-foreground',
            $content
        );
        $this->files->put($path, $updated);
        $this->results[] = ['NavFooter Theme', 'UPDATED', 'Switched NavFooter links to adaptive sidebar-foreground tokens'];
    }

    protected function wireAppearancePageShell(bool $force): void
    {
        $candidates = [
            resource_path('js/pages/settings/appearance.tsx'),
            resource_path('js/Pages/settings/appearance.tsx'),
        ];

        $path = null;
        foreach ($candidates as $candidate) {
            if ($this->files->exists($candidate)) {
                $path = $candidate;
                break;
            }
        }

        if ($path === null) {
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'ThemeSettingsPanel')) {
            $this->results[] = ['Appearance Page', 'EXISTS', $this->relativePath($path) . ' already renders ThemeSettingsPanel'];
            return;
        }

        if (!$force && !str_contains($content, '<AppearanceTabs')) {
            $this->results[] = ['Appearance Page', 'SKIPPED', 'Custom appearance.tsx detected (drop <ThemeSettingsPanel variant="page" /> manually)'];
            return;
        }

        $updated = $content;
        $updated = preg_replace(
            '/import\s+AppearanceTabs\s+from\s+[\'"]@\/components\/appearance-tabs[\'"];?\r?\n?/',
            "import { ThemeSettingsPanel } from '@/components/crud/shell';\n",
            $updated,
            1
        ) ?? $updated;

        if (!str_contains($updated, 'ThemeSettingsPanel')) {
            $updated = "import { ThemeSettingsPanel } from '@/components/crud/shell';\n" . $updated;
        }

        $updated = str_replace('<AppearanceTabs />', '<ThemeSettingsPanel variant="page" />', $updated);
        $updated = str_replace('<AppearanceTabs/>', '<ThemeSettingsPanel variant="page" />', $updated);

        $this->files->put($path, $updated);
        $this->results[] = ['Appearance Page', 'UPDATED', 'Wired ThemeSettingsPanel into ' . $this->relativePath($path)];
    }

    /**
     * Configure storage driver (`file` = JSON + Cache, `database` = DB + Cache)
     * for Global Theme Settings and/or App Settings Hub, publishing the shared
     * `crud_settings` migration idempotently when `database` is selected.
     */
    public function configureStorageDriver(
        string $driver,
        bool $wireShell,
        bool $wireSettings,
        bool $force = false
    ): void {
        if (!$wireShell && !$wireSettings) {
            return;
        }

        $driver = strtolower($driver) === 'database' ? 'database' : 'file';
        $path   = config_path('crud.php');

        if ($driver === 'file') {
            if ($this->files->exists($path)) {
                $content = $this->files->get($path);
                $updated = $content;
                if ($wireShell || $wireSettings) {
                    $updated = str_replace(
                        "env('CRUD_THEME_STORE', 'database')",
                        "env('CRUD_THEME_STORE', 'file')",
                        $updated
                    );
                }
                if ($wireSettings) {
                    $updated = str_replace(
                        "env('CRUD_SETTINGS_STORE', 'database')",
                        "env('CRUD_SETTINGS_STORE', 'file')",
                        $updated
                    );
                }
                if ($updated !== $content) {
                    $this->files->put($path, $updated);
                }
            }

            $filesLabel = match (true) {
                $wireShell && $wireSettings => 'storage/app/crud-theme.json & crud-settings.json',
                $wireSettings               => 'storage/app/crud-settings.json & crud-theme.json',
                default                     => 'storage/app/crud-theme.json',
            };

            $this->results[] = [
                'Storage Driver',
                'CONFIGURED',
                "JSON File + Cache ({$filesLabel})",
            ];

            return;
        }

        // Database + Cache mode: update config/crud.php driver defaults & publish crud_settings migration
        if ($this->files->exists($path)) {
            $content = $this->files->get($path);
            $updated = $content;

            if ($wireShell || $wireSettings) {
                if (str_contains($updated, "env('CRUD_THEME_STORE', 'file')")) {
                    $updated = str_replace(
                        "env('CRUD_THEME_STORE', 'file')",
                        "env('CRUD_THEME_STORE', 'database')",
                        $updated
                    );
                } elseif (!str_contains($updated, 'CRUD_THEME_STORE')) {
                    $updated = preg_replace(
                        "/('theme'\s*=>\s*\[.*?'manage_ability'\s*=>\s*[^,\n]+,\r?\n)/s",
                        "$1        'driver'         => env('CRUD_THEME_STORE', 'database'),\n",
                        $updated,
                        1
                    ) ?? $updated;
                }
            }
            if ($wireSettings) {
                if (str_contains($updated, "env('CRUD_SETTINGS_STORE', 'file')")) {
                    $updated = str_replace(
                        "env('CRUD_SETTINGS_STORE', 'file')",
                        "env('CRUD_SETTINGS_STORE', 'database')",
                        $updated
                    );
                } elseif (!str_contains($updated, 'CRUD_SETTINGS_STORE')) {
                    $updated = preg_replace(
                        "/('settings'\s*=>\s*\[.*?'manage_ability'\s*=>\s*[^,\n]+,\r?\n)/s",
                        "$1        'driver'             => env('CRUD_SETTINGS_STORE', 'database'),\n",
                        $updated,
                        1
                    ) ?? $updated;
                }
            }

            if ($updated !== $content) {
                $this->files->put($path, $updated);
                $this->results[] = [
                    'Storage Driver',
                    'UPDATED',
                    'Database + Cache (crud_settings table) for ' . ($wireSettings ? 'Theme & App Settings' : 'Theme Settings'),
                ];
            } else {
                $this->results[] = [
                    'Storage Driver',
                    'EXISTS',
                    'config/crud.php already configured for Database + Cache',
                ];
            }
        } else {
            $this->results[] = ['Storage Driver', 'SKIPPED', 'config/crud.php not found'];
        }

        $this->publishCrudSettingsMigration($force);
    }

    protected function publishCrudSettingsMigration(bool $force): void
    {
        $migrationsDir = database_path('migrations');
        $this->files->ensureDirectoryExists($migrationsDir);

        $existing = glob($migrationsDir . '/*_create_crud_settings_table.php') ?: [];
        if (!empty($existing) && !$force) {
            $this->results[] = [
                'Settings Migration',
                'EXISTS',
                $this->relativePath($existing[0]) . ' (exists)',
            ];
            return;
        }

        $stubPath = __DIR__ . '/../../stubs/migrations/create_crud_settings_table.php.stub';
        if (!$this->files->exists($stubPath)) {
            $this->results[] = ['Settings Migration', 'SKIPPED', 'Migration stub not found'];
            return;
        }

        $target = !empty($existing)
            ? $existing[0]
            : $migrationsDir . '/' . date('Y_m_d_His') . '_create_crud_settings_table.php';

        $this->files->put($target, $this->files->get($stubPath));
        $this->results[] = [
            'Settings Migration',
            !empty($existing) ? 'OVERWRITTEN' : 'CREATED',
            $this->relativePath($target),
        ];
    }

    // ── Phase 4 App Settings Hub & Browser Sessions Wiring ───

    protected function enableSettingsInConfig(): void
    {
        $path = config_path('crud.php');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Settings Config', 'SKIPPED', 'config/crud.php not found'];
            return;
        }

        $content = $this->files->get($path);
        if (!str_contains($content, "'settings'")) {
            $this->results[] = ['Settings Config', 'MANUAL', 'Publish updated config/crud.php (--tag=crud-config --force) and set settings.enabled = true'];
            return;
        }

        if (preg_match("/'settings'\s*=>\s*\[\s*'enabled'\s*=>\s*true/s", $content)) {
            $this->results[] = ['Settings Config', 'EXISTS', 'config/crud.php → settings.enabled is already true'];
            return;
        }

        $updated = preg_replace(
            "/('settings'\s*=>\s*\[\s*'enabled'\s*=>\s*)false/s",
            '$1true',
            $content,
            1,
            $count
        );

        if ($count > 0 && $updated !== null) {
            $this->files->put($path, $updated);
            $this->results[] = ['Settings Config', 'UPDATED', 'Enabled config/crud.php → settings.enabled = true'];
            return;
        }

        $this->results[] = ['Settings Config', 'MANUAL', 'Set settings.enabled => true in config/crud.php'];
    }

    protected function scaffoldSettingsHubPages(bool $force): void
    {
        $pagePrefix = trim((string) config('crud.settings.page_prefix', 'Dashboard/Settings'), '/');
        $targetDir  = base_path($this->resolvePageTargetDirectory($pagePrefix));
        $this->files->ensureDirectoryExists($targetDir);

        $pages = [
            'General.tsx' => <<<'TSX'
import {
    CrudSettingsLayout,
    GeneralSettingsPanel,
    type GeneralSettingsPanelProps,
} from '@/components/crud/settings';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function GeneralSettingsPage(props: GeneralSettingsPanelProps) {
    return (
        <>
            <Head title="General Settings" />
            <CrudSettingsLayout
                sectionTitle="General Settings"
                sectionDescription="Configure basic site information, contact & support links, timezone, and formatting preferences."
                sectionIcon="Settings"
                sectionHeading="General Settings"
                categoryBadge="System Configuration"
                calloutTitle="Site Configuration"
                calloutDescription="Configure basic site information, contact details, support/docs URLs, timezone, and currency defaults used across your application."
            >
                <GeneralSettingsPanel {...props} />
            </CrudSettingsLayout>
        </>
    );
}

GeneralSettingsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'App Settings', href: '/dashboard/settings/general' },
            { title: 'General', href: '/dashboard/settings/general' },
        ]}
    >
        {page}
    </AppLayout>
);
TSX,
            'Appearance.tsx' => <<<'TSX'
import { CrudSettingsLayout } from '@/components/crud/settings';
import { ThemeSettingsPanel } from '@/components/crud/shell';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function AppearanceSettingsPage() {
    return (
        <>
            <Head title="Appearance & Theme Studio" />
            <CrudSettingsLayout
                sectionTitle="Appearance & Brand Theme"
                sectionDescription="Customize color palettes, accents, typography, menus, density, and personal workspace layout."
                sectionIcon="Palette"
                sectionHeading="Theme Studio"
                categoryBadge="Visual Identity"
                calloutTitle="Global Brand Theme & Personal Display"
                calloutDescription="Save one global Brand Theme for all users while allowing every team member to personalize Light/Dark mode, Sidebar style, Layout, and Direction."
            >
                <div className="bg-card border-border rounded-xl border p-5 shadow-xs sm:p-6">
                    <ThemeSettingsPanel variant="page" />
                </div>
            </CrudSettingsLayout>
        </>
    );
}

AppearanceSettingsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'App Settings', href: '/dashboard/settings/general' },
            { title: 'Appearance', href: '/dashboard/settings/appearance' },
        ]}
    >
        {page}
    </AppLayout>
);
TSX,
            'Branding.tsx' => <<<'TSX'
import {
    BrandingIdentityPanel,
    CrudSettingsLayout,
    type BrandingIdentityPanelProps,
} from '@/components/crud/settings';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function BrandingSettingsPage(props: BrandingIdentityPanelProps) {
    return (
        <>
            <Head title="Branding & Identity" />
            <CrudSettingsLayout
                sectionTitle="Branding & Identity"
                sectionDescription="Manage your logos, sidebar icon, favicon, placeholder image, and login/auth screen experience."
                sectionIcon="Image"
                sectionHeading="Branding & Identity"
                categoryBadge="Visual Identity"
                calloutTitle="Unified Visual Identity"
                calloutDescription="Upload light & dark logos, browser favicon, default table placeholder, and customize the auth screens with a live interactive login preview."
                calloutIcon="Palette"
                contentClassName="max-w-5xl"
            >
                <BrandingIdentityPanel {...props} />
            </CrudSettingsLayout>
        </>
    );
}

BrandingSettingsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'App Settings', href: '/dashboard/settings/general' },
            { title: 'Branding & Identity', href: '/dashboard/settings/branding' },
        ]}
    >
        {page}
    </AppLayout>
);
TSX,
            'Seo.tsx' => <<<'TSX'
import {
    CrudSettingsLayout,
    SeoSettingsPanel,
    type SeoSettingsPanelProps,
} from '@/components/crud/settings';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function SeoSettingsPage(props: SeoSettingsPanelProps) {
    return (
        <>
            <Head title="SEO & Social Sharing" />
            <CrudSettingsLayout
                sectionTitle="SEO & Social Sharing"
                sectionDescription="Configure search engine metadata, indexing visibility, Open Graph tags, and X/Twitter social share cards."
                sectionIcon="Globe"
                sectionHeading="SEO & Social Sharing"
                categoryBadge="Discoverability"
                calloutTitle="Server-Rendered Metadata"
                calloutDescription="All Open Graph, X Card, canonical URL, and robots tags are emitted server-side via @crudTheme (or standalone @crudSeo) so social crawlers always receive fresh metadata."
            >
                <SeoSettingsPanel {...props} />
            </CrudSettingsLayout>
        </>
    );
}

SeoSettingsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'App Settings', href: '/dashboard/settings/general' },
            { title: 'SEO & Social', href: '/dashboard/settings/seo' },
        ]}
    >
        {page}
    </AppLayout>
);
TSX,
            'CrudDefaults.tsx' => <<<'TSX'
import {
    CrudDefaultsSettingsPanel,
    CrudSettingsLayout,
    type CrudDefaultsSettingsPanelProps,
} from '@/components/crud/settings';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function CrudDefaultsSettingsPage(
    props: CrudDefaultsSettingsPanelProps,
) {
    return (
        <>
            <Head title="CRUD & Table Defaults" />
            <CrudSettingsLayout
                sectionTitle="CRUD & Table Defaults"
                sectionDescription="Set workspace-wide pagination, export/import format, table UX, and toast defaults."
                sectionIcon="Table"
                sectionHeading="CRUD & Table Defaults"
                categoryBadge="Workspace UX"
                calloutTitle="3-Tier Precedence"
                calloutDescription="Explicit settings inside a controller's resourceConfig() always take priority over these global App Settings, which in turn override static config/crud.php defaults."
            >
                <CrudDefaultsSettingsPanel {...props} />
            </CrudSettingsLayout>
        </>
    );
}

CrudDefaultsSettingsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'App Settings', href: '/dashboard/settings/general' },
            { title: 'CRUD & Tables', href: '/dashboard/settings/crud-defaults' },
        ]}
    >
        {page}
    </AppLayout>
);
TSX,
            'Uploads.tsx' => <<<'TSX'
import {
    CrudSettingsLayout,
    UploadsSettingsPanel,
    type UploadsSettingsPanelProps,
} from '@/components/crud/settings';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function UploadsSettingsPage(props: UploadsSettingsPanelProps) {
    return (
        <>
            <Head title="Uploads & Imports" />
            <CrudSettingsLayout
                sectionTitle="Uploads & Imports"
                sectionDescription="Configure native chunked file upload limits and background CSV import thresholds."
                sectionIcon="Upload"
                sectionHeading="Uploads & Imports"
                categoryBadge="Storage & Queues"
                calloutTitle="Runtime Upload & Import Defaults"
                calloutDescription="Adjust default disk, chunk sizes, and auto-queue thresholds cleanly from the dashboard without editing PHP config files."
            >
                <UploadsSettingsPanel {...props} />
            </CrudSettingsLayout>
        </>
    );
}

UploadsSettingsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'App Settings', href: '/dashboard/settings/general' },
            { title: 'Uploads & Imports', href: '/dashboard/settings/uploads' },
        ]}
    >
        {page}
    </AppLayout>
);
TSX,
            'Mail.tsx' => <<<'TSX'
import {
    CrudSettingsLayout,
    MailSettingsPanel,
    type MailSettingsPanelProps,
} from '@/components/crud/settings';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function MailSettingsPage(props: MailSettingsPanelProps) {
    return (
        <>
            <Head title="Email & Mailer Settings" />
            <CrudSettingsLayout
                sectionTitle="Email & Mailer"
                sectionDescription="Manage outgoing email transport, encrypted credentials, sender identity, and live test delivery."
                sectionIcon="Mail"
                sectionHeading="Email & Mailer"
                categoryBadge="Messaging"
                calloutTitle="Encrypted Runtime Mail Configuration"
                calloutDescription="All mail secrets are encrypted with Laravel APP_KEY inside your settings store and applied safely at runtime (including queue workers) without modifying .env."
            >
                <MailSettingsPanel {...props} />
            </CrudSettingsLayout>
        </>
    );
}

MailSettingsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'App Settings', href: '/dashboard/settings/general' },
            { title: 'Email & Mailer', href: '/dashboard/settings/mail' },
        ]}
    >
        {page}
    </AppLayout>
);
TSX,
            'Security.tsx' => <<<'TSX'
import {
    CrudSettingsLayout,
    SecuritySettingsPanel,
    type SecuritySettingsPanelProps,
} from '@/components/crud/settings';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function SecuritySettingsPage(props: SecuritySettingsPanelProps) {
    return (
        <>
            <Head title="Security & Access" />
            <CrudSettingsLayout
                sectionTitle="Security & Access"
                sectionDescription="Configure destructive-delete confirmation defaults, password policies, and review role permissions."
                sectionIcon="Shield"
                sectionHeading="Security & Access"
                categoryBadge="Security"
                calloutTitle="Workspace Safety & Role Matrix"
                calloutDescription="Enforce consistent destructive-delete guards and password requirements across the dashboard, and inspect active resource permissions."
            >
                <SecuritySettingsPanel {...props} />
            </CrudSettingsLayout>
        </>
    );
}

SecuritySettingsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'App Settings', href: '/dashboard/settings/general' },
            { title: 'Security & Access', href: '/dashboard/settings/security' },
        ]}
    >
        {page}
    </AppLayout>
);
TSX,
            'System.tsx' => <<<'TSX'
import {
    CrudSettingsLayout,
    SystemSettingsPanel,
    type SystemSettingsPanelProps,
} from '@/components/crud/settings';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function SystemSettingsPage(props: SystemSettingsPanelProps) {
    return (
        <>
            <Head title="Announcements & System" />
            <CrudSettingsLayout
                sectionTitle="Announcements & System"
                sectionDescription="Publish scheduled workspace announcement banners and monitor runtime system health."
                sectionIcon="Megaphone"
                sectionHeading="Announcements & System"
                categoryBadge="Operations"
                calloutTitle="Workspace Operations"
                calloutDescription="Broadcast dismissible announcements across all dashboard headers, inspect runtime diagnostics, and clear settings & theme caches on demand."
            >
                <SystemSettingsPanel {...props} />
            </CrudSettingsLayout>
        </>
    );
}

SystemSettingsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'App Settings', href: '/dashboard/settings/general' },
            { title: 'Announcements & System', href: '/dashboard/settings/system' },
        ]}
    >
        {page}
    </AppLayout>
);
TSX,
        ];

        $created = 0;
        foreach ($pages as $filename => $source) {
            $path   = "{$targetDir}/{$filename}";
            $exists = $this->files->exists($path);
            if ($exists && !$force) {
                continue;
            }
            $this->files->put($path, $source . "\n");
            $created++;
        }

        $this->results[] = [
            'Settings Hub Pages',
            $created > 0 ? 'CREATED' : 'EXISTS',
            $this->relativePath($targetDir) . " ({$created} written / 8 total)",
        ];
    }

    protected function resolvePagesRoot(): string
    {
        $jsDir = resource_path('js');
        if ($this->files->isDirectory($jsDir)) {
            $entries = @scandir($jsDir) ?: [];
            if (in_array('pages', $entries, true)) {
                return "{$jsDir}/pages";
            }
            if (in_array('Pages', $entries, true)) {
                return "{$jsDir}/Pages";
            }
        }

        return resource_path('js/pages');
    }

    protected function scaffoldSessionsPage(bool $force): void
    {
        $baseDir = $this->resolvePagesRoot() . '/settings';

        $path   = "{$baseDir}/sessions.tsx";
        $exists = $this->files->exists($path);
        if ($exists && !$force) {
            $this->results[] = ['Sessions Page', 'EXISTS', $this->relativePath($path) . ' (exists)'];
            return;
        }

        $appTsx     = resource_path('js/app.tsx');
        $usesV3Auto = $this->files->exists($appTsx)
            && str_contains($this->files->get($appTsx), "name.startsWith('settings/')");

        if ($usesV3Auto) {
            $content = <<<'TSX'
import {
    BrowserSessionsPanel,
    type BrowserSessionsPanelProps,
} from '@/components/crud/settings';
import { Head } from '@inertiajs/react';

export default function Sessions(props: BrowserSessionsPanelProps) {
    return (
        <>
            <Head title="Browser sessions" />
            <h1 className="sr-only">Browser sessions</h1>
            <BrowserSessionsPanel {...props} />
        </>
    );
}

Sessions.layout = {
    breadcrumbs: [
        {
            title: 'Browser sessions',
            href: '/dashboard/account/sessions',
        },
    ],
};
TSX;
        } else {
            $content = <<<'TSX'
import {
    BrowserSessionsPanel,
    type BrowserSessionsPanelProps,
} from '@/components/crud/settings';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { Head } from '@inertiajs/react';

export default function Sessions(props: BrowserSessionsPanelProps) {
    return (
        <>
            <Head title="Browser sessions" />
            <h1 className="sr-only">Browser sessions</h1>
            <BrowserSessionsPanel {...props} />
        </>
    );
}

Sessions.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Account', href: '/dashboard/account/profile' },
            { title: 'Sessions', href: '/dashboard/account/sessions' },
        ]}
    >
        <SettingsLayout>{page}</SettingsLayout>
    </AppLayout>
);
TSX;
        }

        $this->files->ensureDirectoryExists($baseDir);
        $this->files->put($path, $content . "\n");
        $this->results[] = ['Sessions Page', $exists ? 'OVERWRITTEN' : 'CREATED', $this->relativePath($path)];
    }

    /**
     * Shift personal account routes in `routes/settings.php` from `/settings/*`
     * to `/dashboard/account/*` while preserving every route name (`profile.edit`,
     * `security.edit`, `appearance.edit`, etc.) and adding legacy redirects.
     */
    protected function wireAccountRouteShift(): void
    {
        $path = base_path('routes/settings.php');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Account Routes', 'SKIPPED', 'routes/settings.php not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'dashboard/account/profile')) {
            $this->results[] = ['Account Routes', 'EXISTS', 'routes/settings.php already uses /dashboard/account/*'];
            return;
        }

        $updated = $content;
        $updated = str_replace(
            [
                "Route::redirect('settings', '/settings/profile');",
                "Route::get('settings/profile',",
                "Route::patch('settings/profile',",
                "Route::delete('settings/profile',",
                "Route::get('settings/security',",
                "Route::get('settings/password',",
                "Route::put('settings/password',",
                "Route::get('settings/two-factor',",
                "Route::inertia('settings/appearance',",
                "Route::get('settings/appearance',",
            ],
            [
                "Route::redirect('dashboard/account', '/dashboard/account/profile');\n    Route::redirect('settings', '/dashboard/account/profile');\n    Route::redirect('settings/profile', '/dashboard/account/profile');\n    Route::redirect('settings/security', '/dashboard/account/security');\n    Route::redirect('settings/appearance', '/dashboard/account/appearance');",
                "Route::get('dashboard/account/profile',",
                "Route::patch('dashboard/account/profile',",
                "Route::delete('dashboard/account/profile',",
                "Route::get('dashboard/account/security',",
                "Route::get('dashboard/account/password',",
                "Route::put('dashboard/account/password',",
                "Route::get('dashboard/account/two-factor',",
                "Route::inertia('dashboard/account/appearance',",
                "Route::get('dashboard/account/appearance',",
            ],
            $updated
        );

        if ($updated !== $content) {
            $this->files->put($path, $updated);
            $this->results[] = ['Account Routes', 'UPDATED', 'Shifted personal routes to /dashboard/account/* (+ legacy /settings/* redirects) in routes/settings.php'];
            return;
        }

        $this->results[] = ['Account Routes', 'MANUAL', 'Move personal account routes to /dashboard/account/* in routes/settings.php'];
    }

    protected function wireAccountSettingsLayout(bool $force): void
    {
        $path = resource_path('js/layouts/settings/layout.tsx');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Account Layout', 'SKIPPED', 'resources/js/layouts/settings/layout.tsx not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'CrudSettingsLayout')) {
            $this->results[] = ['Account Layout', 'EXISTS', 'resources/js/layouts/settings/layout.tsx already uses CrudSettingsLayout'];
            return;
        }

        if (!$force && !str_contains($content, 'sidebarNavItems')) {
            $this->results[] = ['Account Layout', 'SKIPPED', 'Custom layouts/settings/layout.tsx detected (use --force to upgrade to CrudSettingsLayout)'];
            return;
        }

        $layout = <<<'TSX'
import { CrudSettingsLayout } from '@/components/crud/settings';
import type { CrudSettingsNavGroup } from '@/hooks/use-crud-settings';
import type { PropsWithChildren } from 'react';

const accountNavGroups: CrudSettingsNavGroup[] = [
    {
        title: 'General',
        items: [
            {
                title: 'Account',
                href: '/dashboard/account/profile',
                icon: 'User',
            },
            {
                title: 'Sessions',
                href: '/dashboard/account/sessions',
                icon: 'Laptop',
            },
            {
                title: 'Appearance',
                href: '/dashboard/account/appearance',
                icon: 'Palette',
            },
        ],
    },
    {
        title: 'Security',
        items: [
            {
                title: 'Security',
                href: '/dashboard/account/security',
                icon: 'Shield',
            },
        ],
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    return (
        <CrudSettingsLayout
            title="Profile"
            description="Manage your account's profile information, active browser sessions, and security settings."
            groups={accountNavGroups}
            contentClassName="max-w-2xl"
        >
            <div className="space-y-8">{children}</div>
        </CrudSettingsLayout>
    );
}
TSX;

        $this->files->put($path, $layout . "\n");
        $this->results[] = ['Account Layout', 'UPDATED', 'Upgraded layouts/settings/layout.tsx to CrudSettingsLayout with Sessions tab'];
    }

    protected function wireSettingsInertiaProps(): void
    {
        $path = app_path('Http/Middleware/HandleInertiaRequests.php');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Settings Inertia Props', 'SKIPPED', 'app/Http/Middleware/HandleInertiaRequests.php not found'];
            return;
        }

        $content = $this->files->get($path);
        $updated = $content;
        $changed = false;

        if (!str_contains($updated, 'NagibMahfuj\\Crud\\Services\\SettingsService')) {
            $updated = preg_replace(
                '/(use\s+Inertia\\\\Middleware;\r?\n)/',
                "$1use NagibMahfuj\\Crud\\Services\\SettingsService;\n",
                $updated,
                1
            ) ?? $updated;
            $changed = true;
        }

        // Shift starter nav links from `/settings/*` -> `/dashboard/account/*`
        $replacements = [
            "'/settings/profile'"    => "'/dashboard/account/profile'",
            "'/settings/security'"   => "'/dashboard/account/security'",
            "'/settings/appearance'" => "'/dashboard/account/appearance'",
        ];
        foreach ($replacements as $from => $to) {
            if (str_contains($updated, $from)) {
                $updated = str_replace($from, $to, $updated);
                $changed = true;
            }
        }

        // Add Sessions link under Account/Settings submenu when missing
        if (str_contains($updated, "'/dashboard/account/profile'") && !str_contains($updated, "'/dashboard/account/sessions'")) {
            $updated = str_replace(
                "['title' => 'Profile',    'href' => '/dashboard/account/profile',    'icon' => 'User'],",
                "['title' => 'Profile',    'href' => '/dashboard/account/profile',    'icon' => 'User'],\n                                ['title' => 'Sessions',   'href' => '/dashboard/account/sessions',   'icon' => 'Laptop'],",
                $updated
            );
            $changed = true;
        }

        // Rename the nested personal 'Settings' collapsible to 'Account' when adding 'App Settings'
        if (str_contains($updated, "'/dashboard/account/profile'") && preg_match("/'title'\s*=>\s*'Settings',\s*\r?\n\s*'icon'\s*=>\s*'Settings',/", $updated)) {
            $updated = preg_replace(
                "/'title'\s*=>\s*'Settings',(\s*\r?\n\s*)'icon'\s*=>\s*'Settings',/",
                "'title' => 'Account',$1'icon'  => 'User',",
                $updated,
                1
            ) ?? $updated;
            $changed = true;
        }

        // Add role-gated App Settings link inside the Settings nav group when missing
        if (str_contains($updated, "'title' => 'Settings'") && !str_contains($updated, "'/dashboard/settings/general'")) {
            $appSettingsItem = "['title' => 'App Settings', 'href' => '/dashboard/settings/general', 'icon' => 'SlidersHorizontal', 'permission' => fn (\$u) => app(SettingsService::class)->canManage(\$u)],\n                        ";
            $updated = preg_replace(
                "/('title'\s*=>\s*'Settings',\s*'items'\s*=>\s*\[\r?\n\s*)/",
                "$1{$appSettingsItem}",
                $updated,
                1,
                $navCount
            ) ?? $updated;
            if ($navCount > 0) {
                $changed = true;
            }
        }

        // Share `crudSettings` prop
        if (!str_contains($updated, "'crudSettings'")) {
            $snippet  = "\n            'crudSettings' => fn () => app(SettingsService::class)->sharedProps(\$request->user()),\n";
            $patterns = [
                '/(\.\.\.parent::share\(\$request\),\r?\n)/',
                '/(return\s+array_merge\(parent::share\(\$request\),\s*\[\r?\n)/',
            ];
            foreach ($patterns as $pattern) {
                $candidate = preg_replace($pattern, "$1{$snippet}", $updated, 1, $count);
                if ($count > 0 && $candidate !== null) {
                    $updated = $candidate;
                    $changed = true;
                    break;
                }
            }
        }

        if ($changed && $updated !== $content) {
            $this->files->put($path, $updated);
            $this->results[] = ['Settings Inertia Props', 'UPDATED', 'Shared crudSettings & wired /dashboard/settings + /dashboard/account links in HandleInertiaRequests.php'];
            return;
        }

        $this->results[] = ['Settings Inertia Props', 'EXISTS', 'HandleInertiaRequests already shares crudSettings'];
    }

    protected function wireCrudAppLogo(bool $force): void
    {
        $path = resource_path('js/components/app-logo.tsx');
        if (!$this->files->exists($path)) {
            $this->results[] = ['App Logo', 'SKIPPED', 'resources/js/components/app-logo.tsx not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'CrudAppLogo')) {
            $this->results[] = ['App Logo', 'EXISTS', 'resources/js/components/app-logo.tsx already uses CrudAppLogo'];
            return;
        }

        if (!$force && !str_contains($content, 'AppLogoIcon')) {
            $this->results[] = ['App Logo', 'SKIPPED', 'Custom app-logo.tsx detected (use --force or drop in <CrudAppLogo /> manually)'];
            return;
        }

        $logo = <<<'TSX'
import AppLogoIcon from '@/components/app-logo-icon';
import { CrudAppLogo } from '@/components/crud/shell';

export default function AppLogo() {
    return (
        <CrudAppLogo
            fallbackIcon={
                <AppLogoIcon className="size-5 fill-current text-sidebar-primary-foreground" />
            }
        />
    );
}
TSX;

        $this->files->put($path, $logo . "\n");
        $this->results[] = ['App Logo', 'UPDATED', 'Wired dynamic CrudAppLogo into resources/js/components/app-logo.tsx'];
    }

    protected function wireCrudAuthLayout(bool $force): void
    {
        $path = resource_path('js/layouts/auth-layout.tsx');
        if (!$this->files->exists($path)) {
            $this->results[] = ['Auth Layout', 'SKIPPED', 'resources/js/layouts/auth-layout.tsx not found'];
            return;
        }

        $content = $this->files->get($path);
        if (str_contains($content, 'CrudAuthLayout')) {
            $this->results[] = ['Auth Layout', 'EXISTS', 'resources/js/layouts/auth-layout.tsx already uses CrudAuthLayout'];
            return;
        }

        if (!$force && !str_contains($content, 'AuthLayoutTemplate')) {
            $this->results[] = ['Auth Layout', 'SKIPPED', 'Custom auth-layout.tsx detected (use --force or render <CrudAuthLayout /> manually)'];
            return;
        }

        $authLayout = <<<'TSX'
import { CrudAuthLayout } from '@/components/crud/shell';
import type { ReactNode } from 'react';

export default function AuthLayout({
    title = '',
    description = '',
    children,
}: {
    title?: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <CrudAuthLayout title={title} description={description}>
            {children}
        </CrudAuthLayout>
    );
}
TSX;

        $this->files->put($path, $authLayout . "\n");
        $this->results[] = ['Auth Layout', 'UPDATED', 'Wired dynamic CrudAuthLayout into resources/js/layouts/auth-layout.tsx'];
    }

    // ── Low-Level File Utilities ─────────────────────────────

    /**
     * @param  array<string, string>  $replacements
     */
    protected function writeStubFile(
        string $stubPath,
        string $targetPath,
        array $replacements,
        bool $force,
        string $label
    ): void {
        $exists = $this->files->exists($targetPath);
        if ($exists && !$force) {
            $this->results[] = [$label, 'SKIPPED', $this->relativePath($targetPath) . ' (exists)'];
            return;
        }

        $content = $this->files->get($stubPath);
        if (!empty($replacements)) {
            $content = str_replace(array_keys($replacements), array_values($replacements), $content);
        }

        $this->files->ensureDirectoryExists(dirname($targetPath));
        $this->files->put($targetPath, $content);

        $this->results[] = [$label, $exists ? 'OVERWRITTEN' : 'CREATED', $this->relativePath($targetPath)];
    }

    protected function resolvePageTargetDirectory(string $pagePrefix): string
    {
        $configured = config('crud.generator.pages_directory');
        if (!empty($configured)) {
            return rtrim((string) $configured, '/') . '/' . ltrim($pagePrefix, '/');
        }

        $base = $this->files->isDirectory(base_path('resources/js/pages'))
            ? 'resources/js/pages'
            : ($this->files->isDirectory(base_path('resources/js/Pages')) ? 'resources/js/Pages' : 'resources/js/pages');

        return "{$base}/" . ltrim($pagePrefix, '/');
    }

    protected function namespaceToPath(string $namespace, string $filename): string
    {
        $relative = Str::replaceFirst('App\\', '', trim($namespace, '\\'));
        $relative = str_replace('\\', '/', $relative);

        return app_path($relative . '/' . $filename);
    }

    protected function starterStubPath(string $name): string
    {
        return __DIR__ . '/../../stubs/starter/' . $name;
    }

    protected function packageStubPath(string $name): string
    {
        $published = base_path("stubs/crud/{$name}");
        if ($this->files->exists($published)) {
            return $published;
        }

        return __DIR__ . '/../../stubs/' . $name;
    }

    protected function relativePath(string $absolutePath): string
    {
        $base = rtrim(base_path(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;

        return str_starts_with($absolutePath, $base)
            ? substr($absolutePath, strlen($base))
            : $absolutePath;
    }
}
