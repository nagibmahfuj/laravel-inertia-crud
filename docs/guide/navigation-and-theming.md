# Navigation, Layouts & Theming

Wire permission-aware sidebar navigation, Inertia layouts, flash toasts, and runtime brand colors.

## Normalized `AppLayout` & Flash Toasts

In v2.0, none of `ResourceIndex`, `ResourceForm`, or `ResourceShow` wraps `<AppLayout>` internally. Configure your `AppLayout` to read normalized `meta.breadcrumbs` as a fallback and display session flash messages:

```tsx
// resources/js/layouts/app-layout.tsx
import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import type { BreadcrumbItem } from '@/types';
import { usePage } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

export default function AppLayout({
    breadcrumbs,
    children,
}: {
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
}) {
    const { flash, meta } = usePage().props as any;
    const resolvedBreadcrumbs = breadcrumbs ?? meta?.breadcrumbs ?? [];
    const lastFlashRef = useRef<unknown>(null);

    useEffect(() => {
        if (!flash || flash === lastFlashRef.current) return;
        lastFlashRef.current = flash;

        if (flash.success) {
            toast.success(flash.success);
        }
        if (flash.error) {
            toast.error(flash.error);
        }
        if (flash.warning) {
            toast.warning(flash.warning);
        }
        if (flash.info) {
            toast.info(flash.info);
        }
    }, [flash]);

    return (
        <AppLayoutTemplate breadcrumbs={resolvedBreadcrumbs}>
            {children}
        </AppLayoutTemplate>
    );
}
```

Share `flash` (including `flash.data`, which powers the live background CSV import progress banner in `ResourceIndex`) in `app/Http/Middleware/HandleInertiaRequests.php`:

```php
public function share(Request $request): array
{
    return array_merge(parent::share($request), [
        'flash' => [
            'success' => fn () => $request->session()->get('success'),
            'error'   => fn () => $request->session()->get('error'),
            'warning' => fn () => $request->session()->get('warning'),
            'info'    => fn () => $request->session()->get('info'),
            'data'    => fn () => $request->session()->get('data'),
        ],
    ]);
}
```

---

## Toaster & Runtime Theme (`app.tsx`)

Publish the theme file (`resources/js/lib/crud-theme.ts`) via `php artisan vendor:publish --tag=crud-assets` and apply it in your Inertia entry file:

::: code-group

```tsx [Inertia v3]
import { Toaster } from '@/components/ui/sonner';
import { createInertiaApp } from '@inertiajs/react';
import { applyCustomTheme, theme, customThemeColors } from '@/lib/crud-theme';

createInertiaApp({
    // ...
    withApp(app) {
        return (
            <>
                {app}
                <Toaster {...theme.toast} />
            </>
        );
    },
    progress: {
        color: customThemeColors.primary,
    },
});

applyCustomTheme();
```

```tsx [Inertia v1 / v2]
import { Toaster } from '@/components/ui/sonner';
import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import { applyCustomTheme, theme, customThemeColors } from '@/lib/crud-theme';

createInertiaApp({
    // ...
    setup({ el, App, props }) {
        createRoot(el).render(
            <>
                <App {...props} />
                <Toaster {...theme.toast} />
            </>,
        );
    },
    progress: {
        color: customThemeColors.primary,
    },
});

applyCustomTheme();
```

:::

Customize colors in `resources/js/lib/crud-theme.ts` (pair `primary` with `primaryForeground` so buttons and checkboxes stay high-contrast in both Light and Dark modes):

```ts
export const customThemeColors: CustomThemeColors = {
    primary: 'oklch(0.59 0.16 241.96)',
    primaryForeground: 'oklch(0.985 0 0)',
    // sidebarBackground: 'oklch(0.205 0 0)',
    // sidebarForeground: 'oklch(0.985 0 0)',
};
```

---

## Dynamic Permission-Aware Navigation

### 1. Filter Groups, Lazy Badges & Quick Create (`NavBuilder`)

```php
use App\Models\Post;
use App\Models\User;
use NagibMahfuj\Crud\Services\ThemeService;
use NagibMahfuj\Crud\Support\NavBuilder;

public function share(Request $request): array
{
    return [
        ...parent::share($request),
        'topNav' => fn () => NavBuilder::topNav([
            ['title' => 'Overview', 'href' => '/dashboard', 'icon' => 'LayoutGrid'],
            ['title' => 'Users',    'href' => '/dashboard/users', 'icon' => 'Users',    'permission' => User::class],
            ['title' => 'Posts',    'href' => '/dashboard/posts', 'icon' => 'FileText', 'permission' => Post::class],
            ['title' => 'Settings', 'href' => '/settings/profile', 'icon' => 'Settings'],
        ], $request->user()),
        'crudTheme' => fn () => app(ThemeService::class)->sharedProps($request->user()),
        'navGroups' => fn () => NavBuilder::filter([
            [
                'title' => 'General',
                'items' => [
                    ['title' => 'Dashboard', 'href' => '/dashboard', 'icon' => 'LayoutGrid'],
                ],
            ],
            [
                'title' => 'Management',
                'items' => [
                    [
                        'title'       => 'Users',
                        'href'        => '/dashboard/users',
                        'create_href' => '/dashboard/users/create',
                        'icon'        => 'Users',
                        'permission'  => User::class,
                    ],
                    [
                        'title'       => 'Posts',
                        'href'        => '/dashboard/posts',
                        'create_href' => '/dashboard/posts/create',
                        'icon'        => 'FileText',
                        'permission'  => Post::class,
                        'badge'       => fn () => Post::where('status', 'draft')->count() ?: null,
                        'keywords'    => ['articles', 'blog'],
                    ],
                ],
            ],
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
        ], $request->user()),
    ];
}
```

- When `permission` is a Model class name, `NavBuilder` checks `Gate::forUser($user)->allows('viewAny', $modelClass)`.
- **Lazy `badge` closures** are invoked **only after** authorization passes (never running DB queries for unauthorized users), and `null` / `''` values are omitted.
- **`create_href`** automatically checks `Gate::forUser($user)->allows('create', $modelClass)` (or `create_permission`) so read-only roles never see Quick Create items in `Cmd+K`.
- Empty groups are automatically pruned, and `'permission'`, `'create_permission'`, and closures are stripped before Inertia serialization.

### 2. Render in Sidebar (`useNavGroups` + `<CrudNavMain />`)

```tsx
import { CrudNavMain, useCrudSidebarProps } from '@/components/crud/shell';
import { useNavGroups } from '@/hooks/use-nav-items';

export function AppSidebar() {
    const navGroups = useNavGroups();
    const sidebarProps = useCrudSidebarProps();

    return (
        <Sidebar {...sidebarProps}>
            <SidebarContent>
                {navGroups.map((group) => (
                    <CrudNavMain
                        key={group.title}
                        title={group.title}
                        items={group.items}
                    />
                ))}
            </SidebarContent>
            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
```

`<CrudNavMain />` renders right-aligned badge pills, expandable collapsible nested menus when expanded, and right-side (RTL-aware) `DropdownMenu` flyouts when the sidebar is collapsed to icon mode.

---

## Opt-In Admin Shell & Header Widgets

Wire everything automatically on stock Laravel React Starter Kit layouts with:

```bash
php artisan crud:install --starter --shell
# Or apply shell wiring to an existing app:
php artisan crud:install --shell
```

Or compose individual widgets from `@/components/crud/shell` inside your host layout:

```tsx
// resources/js/layouts/app/app-sidebar-layout.tsx
import { CrudShellProvider, SkipToMain } from '@/components/crud/shell';

export default function AppSidebarLayout({ children, breadcrumbs = [] }: AppLayoutProps) {
    return (
        <CrudShellProvider>
            <SkipToMain />
            <AppShell variant="sidebar">
                <AppSidebar />
                <AppContent id="main-content" variant="sidebar" className="min-w-0 overflow-x-clip">
                    <AppSidebarHeader breadcrumbs={breadcrumbs} />
                    {children}
                </AppContent>
            </AppShell>
        </CrudShellProvider>
    );
}
```

```tsx
// resources/js/components/app-sidebar-header.tsx
import { CrudHeader } from '@/components/crud/shell';

export function AppSidebarHeader({ breadcrumbs = [] }) {
    return (
        <CrudHeader
            breadcrumbs={breadcrumbs}
            navigationDisplay="topnav-and-breadcrumbs" // 'topnav-and-breadcrumbs' | 'topnav' | 'breadcrumbs'
            showSearch
            showThemeSwitch
            showThemeSettings
            showUserMenu
        />
    );
}
```

- **`<CrudTopNav />`** — Horizontal Quick Actions on wide desktop (`xl+` by default; configurable via `collapseBelow` / `<CrudHeader topNavCollapseBelow />`), collapsing to a compact dropdown menu button on narrower screens (`< xl`) so quick links never collide with search when the sidebar is expanded. When both `topNav` and deep `breadcrumbs` (`length > 1`) are present, `<CrudHeader />` renders a slim sub-header breadcrumb bar below the main header.
- **`<CrudSearchTrigger />` & `<CrudCommandMenu />` (`Cmd+K` / `Ctrl+K`)** — Instant keyboard-navigable palette searching `useNavGroups()` (with `Parent → Child` trails), Quick Create links, Theme commands, and live database records via `GET /crud/search`.
- **`<CrudThemeSwitch />`** — Light / Dark / System dropdown synchronized with Laravel's `appearance` cookie & `localStorage`.
- **`<ThemeSettingsTrigger />`, `<ThemeSettingsDrawer />` & `<ThemeSettingsPanel />`** — Two-tab Theme Studio (`Brand Theme` + `Personal`):
  - **Personal** *(always editable by every user in `global`, `locked`, and `user` modes; stored locally per browser in `localStorage` + cookies)*: Appearance (`System` / `Light` / `Dark`), Sidebar Style (`Inset` / `Floating` / `Sidebar`), Layout (`Default` / `Compact` / `Full layout`), and Reading Direction (`LTR` / `RTL`).
  - **Brand Theme** *(visible to admins in `global` mode or all users in `user` mode)*: Quick Style Presets (`Default`, `Nova`, `Vega`, `Maia`, `Lyra`, `Mira`), 10 Light+Dark Base Palettes (including `Mauve` & `Mist`), 9 Accent Colors + **custom `#RRGGBB` hex color picker** (with automatic WCAG-AA foreground contrast), **Sidebar Color / Theme** (`Match` / `Dark` / `Light` / `Tinted` / `Brand` + **custom `#RRGGBB` hex picker**), 6 Border Radius options (`--radius` through `--radius-3xl`), searchable grouped **Body & Heading Font** pickers with **33 built-in fonts** (all 26 `ui.shadcn.com/create` Sans/Serif/Mono fonts — Geist, Inter, Figtree, Outfit, Public Sans, Nunito Sans, Noto Sans, Roboto, Raleway, DM Sans, Manrope, Space Grotesk, Montserrat, IBM Plex Sans, Source Sans 3, Instrument Sans, Oxanium, Playfair Display, Instrument Serif, Lora, Merriweather, Noto Serif, Roboto Slab, EB Garamond, JetBrains Mono, Geist Mono — plus Plus Jakarta Sans, **Urbanist**, **Bricolage Grotesque**, system stacks, lazy Bunny Fonts loading, `loadWebFonts={false}` opt-out, and custom fonts via `config('crud.theme.custom_fonts')`), **Menu Surface** (`Default` / `Translucent` / `Inverted` / `Inverted Glass`), **Menu Accent** (`Subtle` / `Bold`), and **UI Density** (`Compact` / `Default` / `Spacious`).
  - Render `<ThemeSettingsPanel variant="page" />` directly on `/settings/appearance` (wired automatically by `crud:install --shell`) — regular users automatically see only the Personal controls while admins see both tabs.
- **`<CrudUserMenu />`** — Compact header avatar dropdown with initials fallback, auto-detected role badges, settings links, automatic route-resolved logout (`crudAuth.logoutUrl`, supporting prefixed Fortify routes out of the box), and optional logout confirmation (`confirmLogout`).

---

## Global Search Endpoint (`GET /crud/search`)

Register any `CrudController::class` or custom Eloquent model definition under `config/crud.php`:

```php
'global_search' => [
    'enabled'            => true,
    'min_query_length'   => 2,
    'limit_per_resource' => 5,
    'resources'          => [
        \App\Http\Controllers\Dashboard\UserController::class,
        \App\Http\Controllers\Dashboard\PostController::class,
        [
            'label'      => 'Categories',
            'model'      => \App\Models\Category::class,
            'columns'    => ['name'],
            'title'      => 'name',
            'icon'       => 'Tag',
            'permission' => \App\Models\Category::class,
            'url'        => fn ($c) => "/dashboard/categories/{$c->id}",
        ],
    ],
],
```

All queries enforce `Gate::forUser($user)->allows('viewAny', $model)` and record-level `view`/`update` checks, exclude soft-deleted records, and escape SQL `LIKE` wildcards automatically. When `resources` is empty, zero database queries are executed.

---

## Global Theme Locking & `ui.shadcn.com/create` Presets

Configure `config/crud.php` → `theme` to govern who can customize the workspace theme:

| Mode | Behavior |
| --- | --- |
| `'global'` *(default)* | Only roles in `manage_roles` (e.g. `['super_admin']`) or passing `manage_ability` see the **Brand Theme** tab and **"Save for All Users"** (`POST /crud/theme`). Regular users automatically inherit the saved global brand theme, while still being able to personalize **Appearance** (`System`/`Light`/`Dark`), **Sidebar** (`Inset`/`Floating`/`Sidebar`), **Layout** (`Default`/`Compact`/`Full`), and **Direction** (`LTR`/`RTL`) from the header drawer or `/settings/appearance`. |
| `'locked'` | The **Brand Theme** tab is hidden for **everyone** (brand tokens come strictly from config / CLI `--preset`), while every user can still personalize Appearance, Sidebar, Layout, and Direction locally. |
| `'user'` | Every user sees both **Brand Theme** and **Personal** tabs and saves their own preferences in `localStorage`. |

### Zero-FOUC Server Delivery (`@crudTheme`)

Add `@crudTheme` inside `<head>` of `resources/views/app.blade.php` (added automatically by `crud:install --shell`) so saved palettes, accents, border radius, fonts, and RTL render on first paint with zero flash:

```blade
<head>
    ...
    @crudTheme
</head>
```

### Theme Storage Backends (JSON + Cache vs. Database + Cache)

Global theme presets support the same two cached storage backends as App Settings (configured via `config('crud.theme.driver')` or `CRUD_THEME_STORE`):

- **Default — JSON File + Cache (`file`):** `FileThemeStore` persists saved presets atomically to `storage/app/crud-theme.json` with `Cache::rememberForever()` read-through (**zero database migrations**).
- **Multi-Server — Database + Cache (`database`):** Built-in `DatabaseThemeStore` persists tokens in the shared `crud_settings` table (`group = 'theme'`) with `Cache::rememberForever()` read-through (**0 SQL queries** on warm cache). Enable via `php artisan crud:install --shell --storage=database` (or publish `--tag=crud-settings-migration`, run `php artisan migrate`, and set `CRUD_THEME_STORE=database`).
- **Custom Store:** You can still bind any custom `NagibMahfuj\Crud\Contracts\ThemeStore` class via `'store' => App\Support\MyThemeStore::class` in `config/crud.php`.

### Adding Custom Fonts

Register any Google Fonts, Bunny Fonts, or self-hosted `@font-face` font in `config/crud.php` under `theme.custom_fonts`:

```php
// config/crud.php
'theme' => [
    // ...
    'custom_fonts' => [
        'poppins' => [
            'label'       => 'Poppins',
            'description' => 'Geometric display sans',
            'stack'       => "'Poppins', ui-sans-serif, system-ui, sans-serif",
            'url'         => 'https://fonts.bunny.net/css?family=poppins:400,500,600,700&display=swap',
        ],
        'hind-siliguri' => [
            'label'       => 'Hind Siliguri',
            'description' => 'Self-hosted / local font',
            'stack'       => "'Hind Siliguri', ui-sans-serif, system-ui, sans-serif",
            'url'         => null, // Omit URL if loaded in app.css / app.blade.php
        ],
    ],
],
```

Configured fonts automatically appear as cards in `<ThemeSettingsDrawer />`, pass `POST /crud/theme` validation, and emit zero-FOUC `<link>` & CSS tags in `@crudTheme`. For frontend-only (`mode => 'user'`) apps, you can also pass `fonts={[...CRUD_FONT_PRESETS, myFont]}` to `<CrudShellProvider />` or edit `CRUD_FONT_PRESETS` in `resources/js/lib/crud-theme.ts`.

### Custom Accent Color Picker

In addition to the 9 built-in accent presets, `<ThemeSettingsDrawer />` includes a **Custom Hex** color picker (`#RRGGBB`) that previews live, computes a WCAG-AA contrasting `--primary-foreground` automatically, persists via `POST /crud/theme` (or `localStorage` in `user` mode), and renders zero-FOUC via `@crudTheme`.

### Applying `ui.shadcn.com/create` Preset Codes via CLI

Bake any preset code from [ui.shadcn.com/create](https://ui.shadcn.com/create) directly into `resources/css/app.css` during install:

```bash
php artisan crud:install --preset=a2r6bw
```

This runs `npx shadcn@latest apply a2r6bw --only theme,font` safely without overwriting your components. Pair it with `'mode' => 'locked'` in `config/crud.php` so every user inherits the preset and toggles only Light / Dark mode.

---

## Built-In Icon Map (`icon-map.ts`)

KPI `stats` cards and declarative `custom_actions` accept string Lucide icon names (e.g. `'Package'`, `'Users'`, `'TrendingUp'`, `'CheckCircle'`, `'Send'`, `'Star'`, `'DollarSign'`, `'Trash2'`). These resolve via `resolveLucideIcon()` in your published `resources/js/components/crud/icon-map.ts`, which ships with 65+ common dashboard icons and can be extended freely with any icon from `lucide-react`.

