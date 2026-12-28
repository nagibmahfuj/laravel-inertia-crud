<?php

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\File;
use NagibMahfuj\Crud\Contracts\ThemeStore;
use NagibMahfuj\Crud\Services\ThemeService;
use NagibMahfuj\Crud\Support\NavBuilder;
use NagibMahfuj\Crud\Tests\Fixtures\Category;
use NagibMahfuj\Crud\Tests\Fixtures\Product;
use NagibMahfuj\Crud\Tests\Fixtures\ProductController;
use NagibMahfuj\Crud\Tests\Fixtures\SoftArticle;
use NagibMahfuj\Crud\Tests\Fixtures\SoftArticleController;

afterEach(function () {
    // Always clean up persisted test theme file & cache
    if (app()->bound(ThemeStore::class)) {
        app(ThemeStore::class)->forget();
    }

    File::deleteDirectory(app_path('Http/Controllers/Dashboard'));
    File::deleteDirectory(app_path('Http/Middleware'));
    File::deleteDirectory(app_path('Policies'));
    File::deleteDirectory(app_path('Models'));
    File::deleteDirectory(resource_path('js/pages/Dashboard'));
    File::deleteDirectory(resource_path('js/layouts'));
    File::deleteDirectory(resource_path('js/components'));
    File::deleteDirectory(resource_path('views'));
    File::delete(resource_path('js/app.tsx'));
    File::delete(config_path('crud.php'));
    File::delete(database_path('seeders/CrudAdminSeeder.php'));
    File::delete(base_path('routes/web.php'));
    File::delete(base_path('routes/console.php'));
    foreach (File::glob(database_path('migrations/*_add_role_to_users_table.php')) as $m) {
        File::delete($m);
    }
    foreach (File::glob(database_path('migrations/*_create_posts_table.php')) as $m) {
        File::delete($m);
    }
});

// ── 1. NavBuilder Badges, Quick Create & topNav() ───────────

it('evaluates lazy nav badge closures only for authorized items and strips closures & permissions', function () {
    $viewer     = $this->createUser('viewer');
    $superAdmin = $this->createUser('super_admin');

    $unauthorizedBadgeCalled = false;
    $authorizedBadgeCalled   = false;

    $groups = [
        [
            'title' => 'Management',
            'items' => [
                [
                    'title'       => 'Products',
                    'href'        => '/dashboard/products',
                    'create_href' => '/dashboard/products/create',
                    'icon'        => 'Package',
                    'permission'  => Product::class,
                    'badge'       => function () use (&$authorizedBadgeCalled) {
                        $authorizedBadgeCalled = true;
                        return 7;
                    },
                    'badge_variant' => 'destructive',
                    'keywords'      => ['catalog', 'sku'],
                ],
                [
                    'title'      => 'Empty Badge Item',
                    'href'       => '/dashboard/articles',
                    'permission' => SoftArticle::class,
                    'badge'      => fn () => null,
                ],
                [
                    'title'      => 'Restricted Secret',
                    'href'       => '/dashboard/secret',
                    'permission' => 'non-existent-gate-ability',
                    'badge'      => function () use (&$unauthorizedBadgeCalled) {
                        $unauthorizedBadgeCalled = true;
                        return 99;
                    },
                ],
            ],
        ],
    ];

    // Viewer can viewAny Products (read-only), cannot create Products, cannot access Restricted Secret
    $viewerNav = NavBuilder::filter($groups, $viewer);
    expect($unauthorizedBadgeCalled)->toBeFalse()
        ->and($authorizedBadgeCalled)->toBeTrue()
        ->and($viewerNav)->toHaveCount(1)
        ->and($viewerNav[0]['items'])->toHaveCount(2)
        ->and($viewerNav[0]['items'][0]['badge'])->toBe(7)
        ->and($viewerNav[0]['items'][0]['badge_variant'])->toBe('destructive')
        ->and($viewerNav[0]['items'][0])->not->toHaveKey('permission')
        ->and($viewerNav[0]['items'][0])->not->toHaveKey('create_href')
        ->and($viewerNav[0]['items'][1])->not->toHaveKey('badge');

    // Super admin CAN create Products → create_href is preserved
    $adminNav = NavBuilder::filter($groups, $superAdmin);
    expect($adminNav[0]['items'][0]['create_href'])->toBe('/dashboard/products/create')
        ->and($adminNav[0]['items'][0]['keywords'])->toBe(['catalog', 'sku']);
});

it('filters header topNav items with policy checks and lazy badges', function () {
    $viewer = $this->createUser('viewer');

    $topNav = NavBuilder::topNav([
        ['title' => 'Overview', 'href' => '/dashboard', 'icon' => 'LayoutGrid'],
        [
            'title'      => 'Products',
            'href'       => '/dashboard/products',
            'permission' => Product::class,
            'badge'      => fn () => 'Live',
        ],
        [
            'title'      => 'Secret',
            'href'       => '/dashboard/secret',
            'permission' => 'super-secret-ability',
        ],
    ], $viewer);

    expect($topNav)->toHaveCount(2)
        ->and($topNav[0]['title'])->toBe('Overview')
        ->and($topNav[1]['title'])->toBe('Products')
        ->and($topNav[1]['badge'])->toBe('Live')
        ->and($topNav[1])->not->toHaveKey('permission');
});

// ── 2. Global Search Endpoint (`GET /crud/search`) ──────────

it('requires authentication for GET /crud/search and returns empty groups when short or unconfigured', function () {
    $this->getJson('/crud/search?q=widget')->assertUnauthorized();

    $admin = $this->createUser('super_admin');
    config()->set('crud.global_search.resources', []);

    $this->actingAs($admin)
        ->getJson('/crud/search?q=widget')
        ->assertOk()
        ->assertExactJson(['query' => 'widget', 'groups' => []]);

    config()->set('crud.global_search.resources', [ProductController::class]);
    $this->actingAs($admin)
        ->getJson('/crud/search?q=a')
        ->assertOk()
        ->assertExactJson(['query' => 'a', 'groups' => []]);
});

it('searches CrudController and declarative array resources while enforcing policies, SoftDeletes, and LIKE wildcard escaping', function () {
    $admin     = $this->createUser('super_admin');
    $guestRole = $this->createUser('unauthorized_role');

    $cat = Category::create(['name' => 'Hardware']);
    $p1  = Product::create([
        'name'        => '100% Pure Widget',
        'sku'         => 'WGT-100',
        'status'      => 'active',
        'category_id' => $cat->id,
    ]);
    Product::create([
        'name'        => '1000 Plain Gadget',
        'sku'         => 'GDG-1000',
        'status'      => 'active',
        'category_id' => $cat->id,
    ]);

    $activeArticle  = SoftArticle::create(['title' => '100% Launch Guide', 'slug' => 'launch-guide']);
    $trashedArticle = SoftArticle::create(['title' => '100% Trashed Draft', 'slug' => 'trashed-draft']);
    $trashedArticle->delete();

    config()->set('crud.global_search.resources', [
        ProductController::class,
        SoftArticleController::class,
        [
            'label'      => 'Categories',
            'model'      => Category::class,
            'columns'    => ['name'],
            'title'      => 'name',
            'icon'       => 'Tag',
            'permission' => fn ($u) => $u->role === 'super_admin',
            'url'        => fn (Category $c) => "/dashboard/categories/{$c->id}",
        ],
    ]);

    // Wildcard escaping: "100%" must match literal "100%" records, NOT "1000 Plain Gadget" or soft-deleted article!
    $res = $this->actingAs($admin)
        ->getJson('/crud/search?q=' . urlencode('100%'))
        ->assertOk();

    $groups = collect($res->json('groups'))->keyBy('label');
    expect($groups->has('Products'))->toBeTrue()
        ->and($groups['Products']['items'])->toHaveCount(1)
        ->and($groups['Products']['items'][0]['title'])->toBe('100% Pure Widget')
        ->and($groups['Products']['items'][0]['href'])->toBe(route('products.show', $p1->id, false))
        ->and($groups->has('Articles'))->toBeTrue()
        ->and($groups['Articles']['items'])->toHaveCount(1)
        ->and($groups['Articles']['items'][0]['title'])->toBe('100% Launch Guide')
        ->and($groups['Articles']['items'][0]['href'])->toBe(route('articles.show', $activeArticle->id, false));

    // Unauthorized role fails ProductPolicy::viewAny & SoftArticlePolicy::viewAny → gets zero product/article matches
    $unauthRes = $this->actingAs($guestRole)
        ->getJson('/crud/search?q=' . urlencode('100%'))
        ->assertOk();
    expect($unauthRes->json('groups'))->toBe([]);

    // Relational dot-notation search (`category.name`) + declarative model array with custom URL closure
    $catRes    = $this->actingAs($admin)->getJson('/crud/search?q=Hard')->assertOk();
    $catGroups = collect($catRes->json('groups'))->keyBy('label');
    expect($catGroups->has('Products'))->toBeTrue()
        ->and($catGroups->has('Categories'))->toBeTrue()
        ->and($catGroups['Categories']['items'][0]['title'])->toBe('Hardware')
        ->and($catGroups['Categories']['items'][0]['href'])->toBe("/dashboard/categories/{$cat->id}");
});

// ── 3. Global Theme Persistence (`POST/DELETE /crud/theme` + `@crudTheme`) ──

it('allows authorized super_admin to save & reset global theme while regular users inherit it and cannot modify it', function () {
    config()->set('crud.theme.mode', 'global');
    config()->set('crud.theme.manage_roles', ['super_admin']);
    config()->set('crud.theme.storage_path', 'test-crud-theme-' . uniqid() . '.json');

    $admin  = $this->createUser('super_admin');
    $viewer = $this->createUser('viewer');

    /** @var ThemeService $theme */
    $theme = app(ThemeService::class);
    expect($theme->sharedProps($admin)['canCustomize'])->toBeTrue()
        ->and($theme->sharedProps($viewer)['canCustomize'])->toBeFalse();

    // Super admin saves global theme (including bold menu accent + inverted menu color)
    $this->actingAs($admin)
        ->postJson('/crud/theme', [
            'palette'        => 'slate',
            'colorPreset'    => 'emerald',
            'radius'         => '0.75rem',
            'font'           => 'inter',
            'menuColor'      => 'inverted',
            'menuAccent'     => 'bold',
            'sidebarVariant' => 'floating',
            'sidebarLayout'  => 'compact',
            'dir'            => 'rtl',
        ])
        ->assertOk()
        ->assertJsonPath('crudTheme.preferences.palette', 'slate')
        ->assertJsonPath('crudTheme.preferences.colorPreset', 'emerald')
        ->assertJsonPath('crudTheme.preferences.radius', '0.75rem')
        ->assertJsonPath('crudTheme.preferences.font', 'inter')
        ->assertJsonPath('crudTheme.preferences.menuColor', 'inverted')
        ->assertJsonPath('crudTheme.preferences.menuAccent', 'bold')
        ->assertJsonPath('crudTheme.preferences.sidebarVariant', 'floating')
        ->assertJsonPath('crudTheme.preferences.sidebarLayout', 'compact')
        ->assertJsonPath('crudTheme.preferences.dir', 'rtl');

    // Regular viewer receives the exact saved global theme with canCustomize = false
    $viewerProps = $theme->sharedProps($viewer);
    expect($viewerProps['canCustomize'])->toBeFalse()
        ->and($viewerProps['preferences']['palette'])->toBe('slate')
        ->and($viewerProps['preferences']['colorPreset'])->toBe('emerald')
        ->and($viewerProps['preferences']['radius'])->toBe('0.75rem')
        ->and($viewerProps['preferences']['font'])->toBe('inter')
        ->and($viewerProps['preferences']['dir'])->toBe('rtl');

    // @crudTheme Blade directive renders zero-FOUC head tags matching saved preset
    // including active submenu SVG contrast, select-item SVG contrast & inverted menu foreground
    $headHtml = Blade::render('@crudTheme');
    expect($headHtml)
        ->toContain('[data-slot="sidebar-menu-sub-button"][data-active="true"] svg')
        ->toContain('[data-slot="select-item"][data-highlighted] svg')
        ->toContain('--foreground: oklch(0.965 0.004 260);');
    expect($headHtml)
        ->toContain('data-crud-font="inter"')
        ->toContain('fonts.bunny.net')
        ->toContain('<style id="crud-theme-ssr">')
        ->toContain('--radius: 0.75rem;')
        ->toContain('document.documentElement.dir="rtl"');

    // Regular viewer is strictly blocked (403) from saving or resetting
    $this->actingAs($viewer)
        ->postJson('/crud/theme', ['palette' => 'ocean'])
        ->assertForbidden();

    $this->actingAs($viewer)
        ->deleteJson('/crud/theme')
        ->assertForbidden();

    // Invalid token values are rejected with 422
    $this->actingAs($admin)
        ->postJson('/crud/theme', ['palette' => 'invalid; } body { color: red }'])
        ->assertUnprocessable();

    $this->actingAs($admin)
        ->postJson('/crud/theme', ['colorPreset' => '#12345; background: red'])
        ->assertUnprocessable();

    // Custom hex accent color + radius '0' (emits 0px across full Tailwind v4 scale) + custom_fonts from config
    config()->set('crud.theme.custom_fonts', [
        'poppins' => [
            'label'       => 'Poppins',
            'description' => 'Geometric sans',
            'stack'       => "'Poppins', ui-sans-serif, system-ui, sans-serif",
            'url'         => 'https://fonts.bunny.net/css?family=poppins:400,500,600,700&display=swap',
        ],
    ]);

    $this->actingAs($admin)
        ->postJson('/crud/theme', [
            'colorPreset'  => '#E11D48',
            'radius'       => '0',
            'font'         => 'poppins',
            'sidebarTheme' => '#1E1B4B',
        ])
        ->assertOk()
        ->assertJsonPath('crudTheme.preferences.colorPreset', '#e11d48')
        ->assertJsonPath('crudTheme.preferences.radius', '0')
        ->assertJsonPath('crudTheme.preferences.font', 'poppins')
        ->assertJsonPath('crudTheme.preferences.sidebarTheme', '#1e1b4b')
        ->assertJsonPath('crudTheme.customFonts.0.key', 'poppins');

    $customHead = Blade::render('@crudTheme');
    expect($customHead)
        ->toContain('--primary: #e11d48;')
        ->toContain('--primary-foreground: oklch(0.985 0 0);')
        ->toContain('--sidebar: #1e1b4b;')
        ->toContain('--sidebar-foreground: oklch(0.985 0 0);')
        ->toContain('--radius: 0px;')
        ->toContain('--radius-md: 0px;')
        ->toContain('--radius-xl: 0px;')
        ->toContain('data-crud-font="poppins"')
        ->toContain("font-family: var(--font-sans)");

    // Invalid sidebarTheme rejected with 422; preset 'brand' & 'dark' accepted cleanly
    $this->actingAs($admin)
        ->postJson('/crud/theme', ['sidebarTheme' => 'not-a-color'])
        ->assertUnprocessable();

    $this->actingAs($admin)
        ->postJson('/crud/theme', ['sidebarTheme' => 'brand'])
        ->assertOk()
        ->assertJsonPath('crudTheme.preferences.sidebarTheme', 'brand');

    expect(Blade::render('@crudTheme'))->toContain('--sidebar: var(--primary);');

    // Bright hex accent automatically gets dark contrasting foreground
    expect(ThemeService::contrastingForegroundForHex('#facc15'))->toBe('oklch(0.145 0 0)')
        ->and(ThemeService::contrastingForegroundForHex('#1e3a8a'))->toBe('oklch(0.985 0 0)');

    // ui.shadcn.com/create brand options: mauve/mist palettes, headingFont, menuColor, menuAccent, density
    // Also verify legacy 'playfair' alias normalizes cleanly to 'playfair-display', plus Urbanist & Bricolage Grotesque
    $this->actingAs($admin)
        ->postJson('/crud/theme', [
            'palette'      => 'mauve',
            'font'         => 'urbanist',
            'headingFont'  => 'bricolage-grotesque',
            'menuColor'    => 'inverted-translucent',
            'menuAccent'   => 'bold',
            'density'      => 'compact',
            'sidebarTheme' => 'default',
        ])
        ->assertOk()
        ->assertJsonPath('crudTheme.preferences.palette', 'mauve')
        ->assertJsonPath('crudTheme.preferences.font', 'urbanist')
        ->assertJsonPath('crudTheme.preferences.headingFont', 'bricolage-grotesque')
        ->assertJsonPath('crudTheme.preferences.menuColor', 'inverted-translucent')
        ->assertJsonPath('crudTheme.preferences.menuAccent', 'bold')
        ->assertJsonPath('crudTheme.preferences.density', 'compact');

    $studioHead = Blade::render('@crudTheme');
    expect($studioHead)
        ->toContain('data-crud-font="urbanist"')
        ->toContain('data-crud-font="bricolage-grotesque"')
        ->toContain("'Urbanist'")
        ->toContain("'Bricolage Grotesque'")
        ->toContain('--font-heading:')
        ->toContain('h1, h2, h3, h4 { font-family: var(--font-heading); }')
        ->toContain('backdrop-filter: blur(12px)')
        ->toContain('--popover: oklch(0.175 0.014 260)')
        ->toContain('background-color: var(--primary); color: var(--primary-foreground);')
        ->toContain('html { font-size: 14.5px; }');

    // Verify additional shadcn/ui Create fonts (geist, jetbrains-mono, instrument-serif) + legacy 'playfair' alias
    $this->actingAs($admin)
        ->postJson('/crud/theme', [
            'font'        => 'geist',
            'headingFont' => 'playfair',
        ])
        ->assertOk()
        ->assertJsonPath('crudTheme.preferences.font', 'geist')
        ->assertJsonPath('crudTheme.preferences.headingFont', 'playfair-display');

    expect(Blade::render('@crudTheme'))
        ->toContain('data-crud-font="geist"')
        ->toContain('data-crud-font="playfair-display"');

    $this->actingAs($admin)
        ->postJson('/crud/theme', [
            'font'        => 'jetbrains-mono',
            'headingFont' => 'instrument-serif',
        ])
        ->assertOk()
        ->assertJsonPath('crudTheme.preferences.font', 'jetbrains-mono')
        ->assertJsonPath('crudTheme.preferences.headingFont', 'instrument-serif');

    // Mist palette & spacious density also accepted; invalid menuColor/menuAccent/density rejected with 422
    $this->actingAs($admin)
        ->postJson('/crud/theme', [
            'palette'    => 'mist',
            'menuColor'  => 'translucent',
            'menuAccent' => 'subtle',
            'density'    => 'spacious',
        ])
        ->assertOk()
        ->assertJsonPath('crudTheme.preferences.palette', 'mist')
        ->assertJsonPath('crudTheme.preferences.density', 'spacious');

    expect(Blade::render('@crudTheme'))->toContain('html { font-size: 16.5px; }');

    $this->actingAs($admin)
        ->postJson('/crud/theme', ['menuColor' => 'neon-glow'])
        ->assertUnprocessable();
    $this->actingAs($admin)
        ->postJson('/crud/theme', ['menuAccent' => 'rainbow'])
        ->assertUnprocessable();
    $this->actingAs($admin)
        ->postJson('/crud/theme', ['density' => 'micro'])
        ->assertUnprocessable();

    // Super admin resets back to defaults → @crudTheme emits empty string
    $this->actingAs($admin)
        ->deleteJson('/crud/theme')
        ->assertOk()
        ->assertJsonPath('crudTheme.preferences.palette', 'default')
        ->assertJsonPath('crudTheme.preferences.radius', 'default');

    expect(trim(Blade::render('@crudTheme')))->toBe('');
});

it('enforces locked and user theme modes properly', function () {
    $admin  = $this->createUser('super_admin');
    $viewer = $this->createUser('viewer');
    /** @var ThemeService $theme */
    $theme = app(ThemeService::class);

    // Locked mode: nobody sees customizer and POST /crud/theme returns 403 even for super_admin
    config()->set('crud.theme.mode', 'locked');
    expect($theme->sharedProps($admin)['canCustomize'])->toBeFalse()
        ->and($theme->sharedProps($viewer)['canCustomize'])->toBeFalse();

    $this->actingAs($admin)
        ->postJson('/crud/theme', ['palette' => 'ocean'])
        ->assertForbidden();

    // User mode: every user can customize locally, server endpoint remains blocked
    config()->set('crud.theme.mode', 'user');
    expect($theme->sharedProps($admin)['canCustomize'])->toBeTrue()
        ->and($theme->sharedProps($viewer)['canCustomize'])->toBeTrue();

    $this->actingAs($admin)
        ->postJson('/crud/theme', ['palette' => 'ocean'])
        ->assertForbidden();
});

// ── 4. Installer (`--shell`, `--preset`) & Doctor Checks ────

it('rejects malformed --preset codes cleanly', function () {
    $this->artisan('crud:install', [
        '--preset'    => 'bad;rm -rf',
        '--no-assets' => true,
    ])->assertFailed();
});

it('wires Phase 3 Admin Shell files idempotently via crud:install --starter --shell and passes crud:doctor', function () {
    File::ensureDirectoryExists(app_path('Models'));
    File::ensureDirectoryExists(app_path('Http/Middleware'));
    File::ensureDirectoryExists(base_path('routes'));
    File::ensureDirectoryExists(database_path('migrations'));
    File::ensureDirectoryExists(database_path('seeders'));
    File::ensureDirectoryExists(resource_path('views'));
    File::ensureDirectoryExists(resource_path('js/layouts/app'));
    File::ensureDirectoryExists(resource_path('js/components'));
    File::ensureDirectoryExists(resource_path('js/pages/settings'));
    File::put(resource_path('js/pages/settings/appearance.tsx'), "import AppearanceTabs from '@/components/appearance-tabs';\nexport default function Appearance() { return <AppearanceTabs />; }\n");

    File::put(app_path('Models/User.php'), "<?php\nnamespace App\\Models;\nuse Illuminate\\Foundation\\Auth\\User as Authenticatable;\nclass User extends Authenticatable { protected \$fillable = ['name', 'email', 'password']; }\n");
    File::put(app_path('Http/Middleware/HandleInertiaRequests.php'), <<<'PHP'
<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
        ];
    }
}
PHP);
    File::put(base_path('routes/web.php'), "<?php\nuse Illuminate\\Support\\Facades\\Route;\nRoute::get('/', fn () => 'home');\n");
    File::put(base_path('routes/console.php'), "<?php\nuse Illuminate\\Support\\Facades\\Artisan;\n");
    File::put(resource_path('views/app.blade.php'), "<!DOCTYPE html><html><head><title>App</title></head><body></body></html>\n");
    File::put(resource_path('js/layouts/app-layout.tsx'), "import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';\nexport default function AppLayout({ children }: any) { return <AppLayoutTemplate>{children}</AppLayoutTemplate>; }\n");
    File::put(resource_path('js/layouts/app/app-sidebar-layout.tsx'), "import { AppShell } from '@/components/app-shell';\nimport { AppSidebar } from '@/components/app-sidebar';\nexport default function AppSidebarLayout({ children }: any) { return <AppShell><AppSidebar />{children}</AppShell>; }\n");
    File::put(resource_path('js/components/app-sidebar-header.tsx'), "import { Breadcrumbs } from '@/components/breadcrumbs';\nimport { SidebarTrigger } from '@/components/ui/sidebar';\nexport function AppSidebarHeader({ breadcrumbs = [] }: any) { return <header><SidebarTrigger /><Breadcrumbs breadcrumbs={breadcrumbs} /></header>; }\n");
    File::put(resource_path('js/components/app-sidebar.tsx'), "import { NavMain } from '@/components/nav-main';\nimport { Sidebar } from '@/components/ui/sidebar';\nconst mainNavItems: any[] = [];\nexport function AppSidebar() {\n    return <Sidebar collapsible=\"icon\" variant=\"inset\"><NavMain items={mainNavItems} /></Sidebar>;\n}\n");
    File::put(resource_path('js/app.tsx'), "import { createInertiaApp } from '@inertiajs/react';\ncreateInertiaApp({ withApp(app) { return <>{app}</>; } });\n");

    $this->artisan('crud:install', [
        '--starter'   => true,
        '--roles'     => 'column',
        '--examples'  => 'users,posts',
        '--wire-app'  => true,
        '--shell'     => true,
        '--no-assets' => true,
        '--force'     => true,
    ])->assertSuccessful();

    expect(File::get(app_path('Http/Middleware/HandleInertiaRequests.php')))
        ->toContain("'topNav'")
        ->toContain("'crudTheme'")
        ->toContain("ThemeService::class")
        ->toContain("'create_href' => '/dashboard/posts/create'")
        ->and(File::get(resource_path('js/pages/settings/appearance.tsx')))
        ->toContain('ThemeSettingsPanel')
        ->and(File::get(resource_path('views/app.blade.php')))
        ->toContain('@crudTheme')
        ->and(File::get(resource_path('js/app.tsx')))
        ->toContain('initializeCrudPreferences()')
        ->and(File::get(resource_path('js/layouts/app/app-sidebar-layout.tsx')))
        ->toContain('CrudShellProvider')
        ->toContain('SkipToMain')
        ->and(File::get(resource_path('js/components/app-sidebar-header.tsx')))
        ->toContain('CrudHeader')
        ->and(File::get(resource_path('js/components/app-sidebar.tsx')))
        ->toContain('CrudNavMain')
        ->toContain('useCrudSidebarProps')
        ->and(File::get(config_path('crud.php')))
        ->toContain('UserController::class')
        ->toContain('PostController::class');

    // Re-running without --force is idempotent (no duplicate insertions)
    $this->artisan('crud:install', [
        '--starter'   => true,
        '--roles'     => 'column',
        '--examples'  => 'users,posts',
        '--wire-app'  => true,
        '--shell'     => true,
        '--no-assets' => true,
    ])->assertSuccessful();

    expect(substr_count(File::get(resource_path('views/app.blade.php')), '@crudTheme'))->toBe(1)
        ->and(substr_count(File::get(app_path('Http/Middleware/HandleInertiaRequests.php')), "'crudTheme'"))->toBe(1);

    // Doctor reports Global Search Route & Global Theme Route OK
    $this->artisan('crud:doctor')
        ->assertSuccessful()
        ->expectsOutputToContain('Global Search Route')
        ->expectsOutputToContain('Global Theme Route');
});
