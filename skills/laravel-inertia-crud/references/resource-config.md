# `resourceConfig()` Reference (v2)

## Top-Level Keys

| Key | Type | Notes |
| --- | --- | --- |
| `model` | `class-string<Model>` | Required |
| `resource_name` / `resource_plural` | `string` | Auto-derived from model class if omitted |
| `title` / `create_title` / `edit_title` / `show_title` | `string\|null` | Context-aware page titles |
| `title_attribute` | `string\|Closure\|null` | Display label for Show headings, breadcrumbs & delete dialogs (auto-detects `name`/`title`/`label`/`email`/`slug`) |
| `description` / `show_description` | `string\|null` | Optional index subtitle (`description`) and optional Show subtitle (`show_description`) |
| `route_prefix` / `base_route` / `url_prefix` | `string` | Auto-resolves via `route("{$route_prefix}.index", [], false)` |
| `page_prefix` | `string` | Inertia folder prefix (e.g. `Dashboard/Products`) |
| `form_mode` | `'page'\|'modal'\|'drawer'` | Default `'page'` |
| `form_columns` | `1\|2` | Responsive grid column count |
| `form_sections` | `array<string, array{title?: string, description?: string, columns?: 1\|2}>` | Card section metadata |
| `soft_deletes` | `bool` | Auto-detected from `SoftDeletes` trait |
| `per_page` | `int` | Clamped by `config('crud.max_per_page', 100)` |
| `searchable` | `string[]` | Attributes or `relation.column` paths |
| `default_sort` / `default_direction` | `string` | Direction whitelisted to `asc`/`desc` |
| `with` / `with_count` | `string[]` | Eloquent eager loads / counts |
| `stats` | `array\|Closure` | `fn ($baseQuery) => [['title', 'value', 'change?', 'description?', 'icon?']]` |
| `actions` | `string[]` | `'create'`, `'edit'`, `'duplicate'`, `'delete'`, `'show'`, `'export'`, `'import'` |
| `custom_actions` | `array[]` | Declarative `row`, `bulk`, & `header` handlers (`POST {uri}/action/{key}`) with `options`, `fields`, & tiered `confirm` |
| `row_selection` | `bool` | Enables checkboxes, selected-row CSV export (`?ids=...`), & `BulkActions` |
| `bulk_actions_style` | `'inline'\|'floating'` | Bulk toolbar layout (default `'inline'` in `config/crud.php`; `'floating'` = bottom-center bar) |
| `row_actions_style` | `'inline'\|'dropdown'` | Row actions layout (default `'inline'` in `config/crud.php`; `'dropdown'` = `⋯` menu) |
| `column_header_menu` | `bool` | Sortable header `Asc`/`Desc`/`Hide` dropdown (default `true`) |
| `sticky_actions` | `bool` | Pin `Actions` column on right edge (default `false`) |
| `delete_confirm` | `array\|null` | Optional tiered delete confirm (`field`, `confirm_text`, `warning`) |
| `bulk_force_delete_confirm` | `array\|false` | Tiered confirm for bulk permanent delete (defaults to typing `DELETE`; `false` to disable) |
| `duplicate_except` | `string[]` | Extra attributes excluded when cloning via `duplicate` |
| `row_permissions` | `bool` | Evaluates per-record `_can` flags on rows (default `true`; set `false` to opt out) |
| `breadcrumbs` | `array\|null` | Base trail; Create/Edit/Details auto-appended |
| `columns` / `show_fields` / `filters` / `fields` | `array[]` | UI schemas |
| `import` | `array` | Built-in CSV import config |

## Column Types (15)

`text`, `number`, `serial`, `boolean`, `toggle` (inline PATCH), `badge`, `status` (inline PATCH dropdown), `copyable`, `currency` (`currency`, `locale`), `link`, `tags`, `truncate` (`max_length`), `date`, `datetime`, `image`.

Common column keys: `key`, `label`, `sortable`, `type`, `className`, `default_hidden`, `hideable`, `sticky` (`'left'`|`'right'`|`true`), `true_label`, `false_label`, `display_format` (`Closure`), `export_format` (`Closure`).

## Field Types (22)

`text`, `email`, `password`, `number`, `textarea`, `rich-text` (Markdown + toolbar + preview), `select` (`multiple`, lazy `options` Closure, `relationship`), `radio`, `date`, `datetime`, `toggle`, `checkbox`, `file`, `image`, `chunked-file`, `slug` (`slug_from`), `tags`, `color`, `key-value`, `options-builder`, `repeater` (`fields`), `hidden`.

Layout & UX field keys: `help`, `help_on_create`, `help_on_edit`, `section`, `col_span` (`1`|`2`), `visible_when` (`['field' => '...', 'equals'|'not_equals'|'in'|'not_in'|'truthy'|'falsy'|'empty'|'not_empty' => ...]`), `rules`, `rules_update`, `required` (auto-derived from `rules` when omitted), `optional_on_update`, `default`, `disabled`, `hide_on_create`, `hide_on_edit`, `hidden`, `ignore_on_save`.

## Filter Types (5)

`select` (`multiple`, `separator`, `all_label`, lazy `options`, `relationship`), `boolean` (`all_label`), `text`, `date`, `date_range`. All support `column` and `relation` (`whereHas`).

## Declarative `custom_actions`

```php
'custom_actions' => [
    [
        'key'        => 'approve',
        'label'      => 'Approve',
        'scope'      => 'row', // 'row' | 'bulk' | 'header'
        'icon'       => 'CheckCircle',
        'variant'    => 'ghost',
        'permission' => 'update',
        'visible'    => fn ($record) => $record->status !== 'approved', // row predicate or 0-arg header predicate (stripped from Inertia meta)
        'options'    => [['label' => 'Approved', 'value' => 'approved']], // optional dropdown / submenu options (validated via Rule::in)
        'fields'     => [['key' => 'note', 'label' => 'Note', 'type' => 'textarea', 'rules' => 'nullable|string']], // optional ActionFormDialog modal
        'confirm'    => ['title' => 'Approve record?', 'confirm_text' => 'APPROVE', 'warning' => 'Cannot be reversed.'],
        'handler'    => fn ($target, \Illuminate\Http\Request $request, array $validated) => ...,
    ],
],
```

## Permissions (`config/crud.php`)

```php
'resources' => [
    'products' => [
        'roles'       => ['super_admin', 'admin', 'manager', 'viewer'],
        'read_only'   => ['viewer'],   // alias: read_only_roles
        'create_only' => ['manager'],  // alias: create_only_roles
        'no_delete'   => ['admin'],    // bool true or role[]; alias: no_delete_roles
    ],
],
```

