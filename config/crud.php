<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Default Separator
    |--------------------------------------------------------------------------
    |
    | Used for multi-select filter values in URL query strings.
    | e.g. ?filter_status=active--inactive
    |
    */
    'default_separator' => '--',

    /*
    |--------------------------------------------------------------------------
    | URL & Pagination Defaults
    |--------------------------------------------------------------------------
    |
    | 'url_prefix'   — Fallback URL prefix when a named route is not found.
    | 'max_per_page' — Upper bound for the ?per_page query parameter.
    |
    */
    'url_prefix'            => '/dashboard',
    'max_per_page'          => 100,
    'default_import_format' => 'csv', // 'csv' (default) | 'xlsx' (overridable per controller resourceConfig)
    'default_export_format' => 'csv', // 'csv' (default) | 'xlsx' (overridable per controller resourceConfig)

    /*
    |--------------------------------------------------------------------------
    | Table & Action UI Defaults
    |--------------------------------------------------------------------------
    |
    | Global defaults for table & form interactions (all overridable per
    | resource in CrudController::resourceConfig()).
    |
    |  - 'bulk_actions_style'       — 'inline' (default) | 'floating'
    |  - 'row_actions_style'        — 'inline' (default) | 'dropdown'
    |  - 'column_header_menu'       — true (Asc/Desc/Hide menu) | false (1-click sort)
    |  - 'sticky_first_column'      — false (default) | true (pin first data column left)
    |  - 'sticky_actions'           — false (default) | true (pin Actions column right)
    |  - 'show_actions_max_visible' — 2 (default) | 0 (all in More) | null (all inline)
    |  - 'toggle_style'             — 'checkbox' (default) | 'switch' (inline table toggles)
    |  - 'date_field_picker'        — true (shadcn Calendar DatePicker) | false (native date input)
    |
    */
    'bulk_actions_style'       => 'inline',
    'row_actions_style'        => 'inline',
    'column_header_menu'       => true,
    'sticky_first_column'      => false,
    'sticky_actions'           => false,
    'show_actions_max_visible' => 2,
    'pagination_position'      => 'inline', // 'inline' (below table, default) | 'sticky' (pinned to viewport bottom)
    'toggle_style'             => 'checkbox',
    'date_field_picker'        => true,

    /*
    |--------------------------------------------------------------------------
    | Default Breadcrumbs
    |--------------------------------------------------------------------------
    |
    | Root breadcrumb automatically prepended to generated resource breadcrumbs.
    | Set 'root' to null to omit a root breadcrumb.
    |
    */
    'breadcrumbs' => [
        'root' => [
            'title' => 'Dashboard',
            'href'  => '/dashboard',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Role Resolver
    |--------------------------------------------------------------------------
    |
    | Override the auto-detected role resolver.
    | Set to null to use auto-detection (Spatie if installed, else Eloquent).
    | Or provide a fully qualified class name implementing
    | NagibMahfuj\Crud\Contracts\RoleResolver.
    |
    */
    'role_resolver' => null,

    /*
    |--------------------------------------------------------------------------
    | Resource Permissions
    |--------------------------------------------------------------------------
    |
    | Each key maps to a route_prefix / resourceKey used by policies.
    | The 'roles' array determines which roles can access the resource.
    |
    | Optional per-resource overrides:
    |  - 'read_only'   (or 'read_only_roles'):   bool|string[] — roles limited to read-only access
    |  - 'create_only' (or 'create_only_roles'): bool|string[] — roles that can view & create, not update/delete
    |  - 'no_delete'   (or 'no_delete_roles'):   bool|string[] — true disables delete for all roles, or list of roles
    |
    */
    'resources' => [
        // 'users' => ['roles' => ['super_admin', 'admin']],
    ],

    /*
    |--------------------------------------------------------------------------
    | Global Role Behaviour Flags
    |--------------------------------------------------------------------------
    |
    | 'read_only_roles'  — Roles that can only view data across all resources.
    | 'no_delete_roles'  — Roles that cannot delete any record.
    |
    */
    'read_only_roles' => [],
    'no_delete_roles' => [],

    /*
    |--------------------------------------------------------------------------
    | Chunked File Uploads
    |--------------------------------------------------------------------------
    |
    | Native chunked upload endpoint and defaults for `chunked-file` form fields.
    | Individual fields in resourceConfig() can override chunk_size_mb,
    | max_size_mb, max_retries, accept, disk, directory, and column mappings.
    |
    */
    'chunk_upload' => [
        'enabled'            => true,
        'route'              => '/crud/chunk-upload',
        'route_name'         => 'crud.chunk-upload',
        'middleware'         => ['web', 'auth'],
        'disk'               => 'public',
        'temp_directory'     => 'crud-chunks',
        'chunk_size_mb'      => 5,
        'max_chunk_size_mb'  => 25,
        'max_file_size_mb'   => 512,
        'max_retries'        => 3,
        'ttl_hours'          => 6,
        'allowed_extensions' => [],
    ],

    /*
    |--------------------------------------------------------------------------
    | Async Relationship Options
    |--------------------------------------------------------------------------
    |
    | Native signed endpoint powering async searchable select fields/filters.
    |
    */
    'options' => [
        'enabled'    => true,
        'route'      => '/crud/options',
        'route_name' => 'crud.options',
        'middleware' => ['web', 'auth'],
        'limit'      => 25,
        'ttl_hours'  => 6,
    ],

    /*
    |--------------------------------------------------------------------------
    | CSV Import & Background Processing
    |--------------------------------------------------------------------------
    |
    | Defaults for the built-in CSV import engine, auto-queueing threshold,
    | Cache-backed progress polling, and downloadable error CSV reports.
    |
    */
    'import' => [
        'enabled'            => true,
        'route'              => '/crud/imports',
        'route_name'         => 'crud.import',
        'middleware'         => ['web', 'auth'],
        'mode'               => 'auto',      // 'sync' | 'queued' | 'auto'
        'queue_threshold_kb' => 1024,        // Auto-queue files larger than 1 MB
        'queue'              => null,        // null = default queue
        'connection'         => null,        // null = default connection
        'chunk_size'         => 500,         // DB insert/upsert batch size
        'disk'               => 'local',     // Disk where uploaded import CSVs & error reports are stored
        'temp_directory'     => 'crud-imports',
        'status_ttl_hours'   => 24,          // How long import progress stays in Cache
        'max_errors_sample'  => 50,          // Max row errors included inline in JSON status
        'tries'              => 3,
        'timeout'            => 600,
    ],

    /*
    |--------------------------------------------------------------------------
    | Global Command Palette Search
    |--------------------------------------------------------------------------
    |
    | Native policy-enforced endpoint powering live record search inside
    | <CrudCommandMenu /> (Cmd+K / Ctrl+K).
    |
    | Add CrudController::class entries (which automatically reuse the
    | controller's model, searchable columns, policy, and route_prefix) or
    | explicit Eloquent model arrays to 'resources'. When empty, zero DB
    | queries are executed.
    |
    */
    'global_search' => [
        'enabled'            => true,
        'route'              => '/crud/search',
        'route_name'         => 'crud.search',
        'middleware'         => ['web', 'auth'],
        'min_query_length'   => 2,
        'limit_per_resource' => 5,
        'resources'          => [
            // \App\Http\Controllers\Dashboard\UserController::class,
            // \App\Http\Controllers\Dashboard\PostController::class,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Admin Shell Theme & Global Preset Persistence
    |--------------------------------------------------------------------------
    |
    | Controls <ThemeSettingsDrawer />, <CrudThemeSwitch />, and the optional
    | @crudTheme zero-FOUC Blade directive.
    |
    |  - 'mode' => 'global'  — Admins (manage_roles / manage_ability) can
    |                          customize & save one global brand theme for all
    |                          users; every user can still personalize Appearance,
    |                          Sidebar style, Layout, and Direction locally.
    |  - 'mode' => 'locked'  — Brand theme comes from config / CLI (--preset);
    |                          every user can still personalize Appearance,
    |                          Sidebar style, Layout, and Direction locally.
    |  - 'mode' => 'user'    — Every user customizes both Brand Theme and
    |                          Personal preferences in their own browser.
    |
    */
    'theme' => [
        'enabled'        => true,
        'mode'           => 'global',
        'route'          => '/crud/theme',
        'route_name'     => 'crud.theme',
        'middleware'     => ['web', 'auth'],
        'manage_roles'   => ['super_admin'],
        'manage_ability' => null,
        'driver'         => env('CRUD_THEME_STORE', 'file'), // 'file' (JSON + Cache) | 'database' (DB + Cache)
        'store'          => null,                            // Optional custom ThemeStore FQCN override
        'storage_path'   => 'crud-theme.json',
        'database'       => [
            'connection' => null,                            // null = inherits crud.settings.database.connection / default DB
            'table'      => null,                            // null = shares crud.settings.database.table ('crud_settings')
            'group'      => 'theme',
        ],
        'defaults'       => [
            // Global brand theme tokens (admin-saved in 'global' mode)
            'palette'         => 'default',     // default | zinc | slate | stone | mauve | mist | ocean | sage | nord | midnight
            'color_preset'    => 'default',     // preset key ('sky', 'emerald', ...) or custom hex ('#0ea5e9')
            'radius'          => 'default',     // default | 0 | 0.3rem | 0.5rem | 0.625rem | 0.75rem | 1rem
            'font'            => 'default',     // default | geist | inter | urbanist | bricolage-grotesque | plus-jakarta | dm-sans | manrope | figtree | outfit | space-grotesk | instrument-sans | public-sans | nunito-sans | noto-sans | roboto | raleway | montserrat | ibm-plex-sans | source-sans-3 | oxanium | system | playfair-display | instrument-serif | lora | merriweather | noto-serif | roboto-slab | eb-garamond | serif | jetbrains-mono | geist-mono | mono | <custom_fonts>
            'heading_font'    => 'default',     // default (match body) | any built-in font above or <custom_fonts>
            'sidebar_theme'   => 'default',     // default | dark | light | tinted | brand | '#rrggbb'
            'menu_color'      => 'default',     // default | translucent | inverted | inverted-translucent
            'menu_accent'     => 'subtle',      // subtle | bold
            'density'         => 'comfortable', // comfortable | compact | spacious
            // Personal workspace defaults (each user can personalize in their own browser)
            'sidebar_variant' => 'inset',       // inset | floating | sidebar
            'sidebar_layout'  => 'default',     // default | compact | full
            'dir'             => 'ltr',         // ltr | rtl
        ],
        /*
        | Register additional fonts (Google Fonts, Bunny Fonts, or self-hosted)
        | to appear automatically inside <ThemeSettingsDrawer /> and @crudTheme.
        |
        | Example:
        | 'poppins' => [
        |     'label'       => 'Poppins',
        |     'description' => 'Geometric display sans',
        |     'stack'       => "'Poppins', ui-sans-serif, system-ui, sans-serif",
        |     'url'         => 'https://fonts.bunny.net/css?family=poppins:400,500,600,700&display=swap',
        | ],
        */
        'custom_fonts'   => [],
    ],

    /*
    |--------------------------------------------------------------------------
    | App Settings Hub (Phase 4 — Opt-In)
    |--------------------------------------------------------------------------
    |
    | Turnkey 9-tab admin settings hub mounted at `/dashboard/settings/*`:
    | General, Appearance, Branding & Identity (Logos + Auth Screen),
    | SEO & Social (Open Graph / X Card), CRUD & Tables, Uploads & Imports,
    | Email & Mailer (encrypted secrets + runtime override), Security & Access,
    | and Announcements & System.
    |
    | Defaults to `FileSettingsStore` (storage/app/crud-settings.json + Cache,
    | zero DB migrations). For multi-server deployments, publish the optional
    | migration (`--tag=crud-settings-migration`), run `migrate`, and set:
    |   'store' => \NagibMahfuj\Crud\Support\DatabaseSettingsStore::class
    |
    */
    'settings' => [
        'enabled'            => false,
        'route_prefix'       => '/dashboard/settings',
        'route_name'         => 'crud.settings',
        'middleware'         => ['web', 'auth'],
        'page_prefix'        => 'Dashboard/Settings',
        'manage_roles'       => ['super_admin'],
        'manage_ability'     => null,
        'driver'             => env('CRUD_SETTINGS_STORE', 'file'), // 'file' (JSON + Cache) | 'database' (DB + Cache)
        'store'              => null,                               // Optional custom SettingsStore FQCN override
        'storage_path'       => 'crud-settings.json',
        'database'           => [
            'connection' => null,
            'table'      => 'crud_settings',
        ],
        'disk'               => 'public',
        'apply_php_timezone' => false, // Keep DB timestamps in UTC by default; set true to call date_default_timezone_set()
        'defaults'           => [],
        'custom_groups'      => [
            // Register extra host settings tabs into <CrudSettingsLayout />:
            // [
            //     'title' => 'Integrations',
            //     'items' => [
            //         ['title' => 'SMS Gateway', 'href' => '/dashboard/settings/sms', 'icon' => 'MessageSquare'],
            //     ],
            // ],
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Active Browser Sessions (Personal Account Hub)
    |--------------------------------------------------------------------------
    |
    | Allows every signed-in user to view and revoke active browser sessions
    | under `/dashboard/account/sessions` (reads Laravel's `sessions` table
    | when SESSION_DRIVER=database; gracefully degrades for other drivers).
    |
    */
    'sessions' => [
        'enabled'      => true,
        'route_prefix' => '/dashboard/account/sessions',
        'route_name'   => 'crud.sessions',
        'middleware'   => ['web', 'auth'],
        'page'         => 'settings/sessions',
    ],

    /*
    |--------------------------------------------------------------------------
    | Generator Defaults
    |--------------------------------------------------------------------------
    |
    | Default namespaces and paths used by the `php artisan crud:generate` command.
    | Set 'pages_directory' to null to auto-detect `resources/js/pages`
    | vs `resources/js/Pages`.
    |
    */
    'generator' => [
        'controller_namespace' => 'App\\Http\\Controllers\\Dashboard',
        'policy_namespace'     => 'App\\Policies',
        'pages_directory'      => null,
        'model_path'           => 'app/Models',
    ],
];
