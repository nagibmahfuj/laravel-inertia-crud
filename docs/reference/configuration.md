# Configuration (`config/crud.php`)

Configure global defaults, role/resource permissions, chunked uploads, async options, CSV imports, and generator namespaces in `config/crud.php`.

Publish the configuration file with:

```bash
php artisan vendor:publish --tag=crud-config
```

## Full Annotated Reference

```php
<?php

return [
    'default_separator'  => '--',
    'url_prefix'            => '/dashboard',
    'max_per_page'          => 100,
    'default_import_format' => 'csv',      // 'csv' | 'xlsx' (overridable per controller)
    'default_export_format' => 'csv',      // 'csv' | 'xlsx' (overridable per controller)
    'bulk_actions_style'       => 'inline',   // 'inline' (default) | 'floating'
    'row_actions_style'        => 'inline',   // 'inline' (default) | 'dropdown'
    'column_header_menu'       => true,       // true (Asc/Desc/Hide menu) | false (1-click sort)
    'sticky_first_column'      => false,      // false (default) | true (pin first data column left)
    'sticky_actions'           => false,      // false (default) | true (pin Actions column right)
    'show_actions_max_visible' => 2,          // 2 (default) | 0 (all in More) | null (all inline)
    'pagination_position'      => 'inline',   // 'inline' (below table, default) | 'sticky' (pinned to viewport bottom)
    'toggle_style'             => 'checkbox', // 'checkbox' (default) | 'switch' (inline table toggles)
    'date_field_picker'        => true,       // true (shadcn Calendar DatePicker) | false (native date input)

    'breadcrumbs' => [
        'root' => [
            'title' => 'Dashboard',
            'href'  => '/dashboard',
        ],
    ],

    'role_resolver' => null,

    'resources' => [
        // 'products' => [
        //     'roles'       => ['super_admin', 'admin', 'manager', 'viewer'],
        //     'read_only'   => ['viewer'],
        //     'create_only' => ['manager'],
        //     'no_delete'   => ['admin'],
        // ],
    ],

    'read_only_roles' => [],
    'no_delete_roles' => [],

    /*
    | Native chunked file upload endpoint & defaults.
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
    | Native signed async relationship options endpoint.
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
    | Built-in CSV import & background queue defaults.
    */
    'import' => [
        'enabled'            => true,
        'route'              => '/crud/imports',
        'route_name'         => 'crud.import',
        'middleware'         => ['web', 'auth'],
        'mode'               => 'auto',      // 'sync' | 'queued' | 'auto'
        'queue_threshold_kb' => 1024,        // Auto-queue files > 1 MB
        'queue'              => null,
        'connection'         => null,
        'chunk_size'         => 500,
        'disk'               => 'local',
        'temp_directory'     => 'crud-imports',
        'status_ttl_hours'   => 24,
        'max_errors_sample'  => 50,
        'tries'              => 3,
        'timeout'            => 600,
    ],

    /*
    | Policy-enforced global record search for <CrudCommandMenu /> (Cmd+K).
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
    | Admin Shell theme governance & global preset persistence.
    | mode: 'global' (admin saves for all) | 'locked' (code/CLI only) | 'user' (per-user localStorage)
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
        'store'          => null,                            // Optional custom ThemeStore class override
        'storage_path'   => 'crud-theme.json',
        'database'       => ['connection' => null, 'table' => null, 'group' => 'theme'],
        'defaults'       => [
            // Global brand tokens (saved via POST /crud/theme in 'global' mode)
            'palette'         => 'default',     // default | zinc | slate | stone | mauve | mist | ocean | sage | nord | midnight
            'color_preset'    => 'default',     // preset key (sky, emerald, ...) or custom hex ('#0ea5e9')
            'radius'          => 'default',     // default | 0 | 0.3rem | 0.5rem | 0.625rem | 0.75rem | 1rem
            'font'            => 'default',     // 33 built-in fonts (all shadcn/ui Create fonts + urbanist + bricolage-grotesque + plus-jakarta) or <custom_fonts key>
            'heading_font'    => 'default',     // default (match body) | any built-in font or <custom_fonts key>
            'sidebar_theme'   => 'default',     // default | dark | light | tinted | brand | '#rrggbb'
            'menu_color'      => 'default',     // default | translucent | inverted | inverted-translucent
            'menu_accent'     => 'subtle',      // subtle | bold
            'density'         => 'comfortable', // compact | comfortable | spacious

            // Initial defaults for personal workspace preferences (each user can override locally)
            'sidebar_variant' => 'inset',       // inset | floating | sidebar
            'sidebar_layout'  => 'default',     // default | compact | full
            'dir'             => 'ltr',         // ltr | rtl
        ],
        'custom_fonts'   => [
            // 'poppins' => [
            //     'label'       => 'Poppins',
            //     'description' => 'Geometric display sans',
            //     'stack'       => "'Poppins', ui-sans-serif, system-ui, sans-serif",
            //     'url'         => 'https://fonts.bunny.net/css?family=poppins:400,500,600,700&display=swap',
            // ],
        ],
    ],

    /*
    | Opt-in 9-tab App Settings Hub (`/dashboard/settings/*`).
    | Supports 'file' (JSON + Cache, zero migrations) or 'database' (DB + Cache via crud_settings).
    */
    'settings' => [
        'enabled'            => false,
        'route_prefix'       => '/dashboard/settings',
        'route_name'         => 'crud.settings',
        'middleware'         => ['web', 'auth'],
        'page_prefix'        => 'Dashboard/Settings',
        'manage_roles'       => ['super_admin'],
        'manage_ability'     => null,
        'driver'             => env('CRUD_SETTINGS_STORE', 'file'), // 'file' | 'database'
        'store'              => null,                               // Optional custom SettingsStore class override
        'storage_path'       => 'crud-settings.json',
        'database'           => ['connection' => null, 'table' => 'crud_settings'],
        'disk'               => 'public',
        'apply_php_timezone' => false,
        'defaults'           => [],
        'custom_groups'      => [],
    ],

    /*
    | Active Browser Sessions under `/dashboard/account/sessions`.
    */
    'sessions' => [
        'enabled'      => true,
        'route_prefix' => '/dashboard/account/sessions',
        'route_name'   => 'crud.sessions',
        'middleware'   => ['web', 'auth'],
        'page'         => 'settings/sessions',
    ],

    'generator' => [
        'controller_namespace' => 'App\\Http\\Controllers\\Dashboard',
        'policy_namespace'     => 'App\\Policies',
        'pages_directory'      => null, // Auto-detects resources/js/pages vs resources/js/Pages
        'model_path'           => 'app/Models',
    ],
];
```
