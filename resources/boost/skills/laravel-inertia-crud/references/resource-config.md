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
| `sticky_first_column` | `bool` | Pin first eligible data column on left edge automatically (default `false`) |
| `sticky_actions` | `bool` | Pin `Actions` column on right edge (default `false`) |
| `show_actions_max_visible` | `int\|null` | Max inline header action buttons on `ResourceShow` before collapsing extras into a `"More"` dropdown (default `2`; `0` = all in More; `null` = all inline) |
| `pagination_position` | `'inline'\|'sticky'` | Pagination footer placement: `'inline'` below table (default) or `'sticky'` pinned to viewport bottom |
| `toggle_style` | `'checkbox'\|'switch'` | Inline table `toggle` column control style (default `'checkbox'` in `config/crud.php`) |
| `date_field_picker` | `bool` | Render Calendar `<DatePicker />` for `date` fields (default `true`; `false` uses native `<input type="date">`) |
| `delete_confirm` | `array\|null` | Optional tiered delete confirm (`field`, `confirm_text`, `warning`) |
| `bulk_force_delete_confirm` | `array\|false` | Tiered confirm for bulk permanent delete (defaults to typing `DELETE`; `false` to disable) |
| `duplicate_except` | `string[]` | Extra attributes excluded when cloning via `duplicate` |
| `row_permissions` | `bool` | Evaluates per-record `_can` flags on rows (default `true`; set `false` to opt out) |
| `breadcrumbs` | `array\|null` | Base trail; Create/Edit/Details auto-appended |
| `columns` / `show_fields` / `filters` / `fields` | `array[]` | UI schemas |
| `import` | `array` | Built-in CSV import config |

## Column & Show Types (18)

`text`, `number`, `serial`, `boolean`, `toggle` (inline PATCH checkbox or `toggle_style => 'switch'`), `badge`, `status` (inline PATCH dropdown), `copyable`, `currency` (`currency`, `locale`), `link` / `url`, `tags`, `truncate` (`max_length`, `<LongText>` popover), `avatar` / `user` (`avatar_key`, `subtitle_key`), `date`, `datetime`, `image` (single Lightbox preview on Show; auto-upgrades if array), `images` / `gallery` (responsive photo grid + Next/Prev Lightbox on Show; stacked thumbs on Index), `file` / `files` / `attachments` (rich file list + inline image/PDF/video/audio preview & download on Show; compact badge/link on Index), `html-preview` (Show sandboxed iframe preview).

Common column keys: `key`, `label`, `sortable`, `type`, `className`, `default_hidden`, `hideable`, `sticky` (`'left'`|`'right'`|`true`), `true_label`, `false_label`, `toggle_style`, `avatar_key`, `subtitle_key`, `prefix_badge_key`, `prefix_badge_variant`, `display_format` (`Closure`, serialized cast-safely), `export_format` (`Closure`).
Extra `show_fields` keys: `hide_label`, `grid_columns`, `previewable`, `downloadable`, plus `html-preview` keys (`subject_field`, `sample_data`, `wrapper_html`, `preview_headers`, `preview_height`, `placeholder_prefix`, `show_source`, `sandbox`).

## Field Types (25)

`text`, `email`, `url`, `password` (with Eye reveal toggle; `'revealable' => false` to disable), `number`, `textarea`, `rich-text` (Markdown + toolbar + preview), `html-preview` (HTML editor + clickable placeholder chips + sandboxed live Desktop/Mobile `<iframe>` preview), `select` (`multiple`, lazy `options` Closure, `relationship`), `radio`, `date` (Calendar `<DatePicker />`, `'picker' => false` for native input), `datetime`, `toggle` (right-aligned `<CrudSwitch />` card), `checkbox`, `file`, `image`, `chunked-file`, `slug` (`slug_from`), `tags`, `string-list` (`item_rules`, `add_label`, `max_items`, `input_type`), `color`, `key-value`, `options-builder`, `repeater` (`fields`), `hidden`.

Layout & UX field keys: `help`, `help_on_create`, `help_on_edit`, `section`, `col_span` (`1`|`2`), `visible_when`, `disabled_when` (`['field' => '...', 'equals'|'not_equals'|'in'|'not_in'|'truthy'|'falsy'|'empty'|'not_empty' => ...]`), `rules`, `rules_update`, `item_rules`, `required` (auto-derived from `rules` when omitted), `optional_on_update`, `default`, `disabled`, `hide_on_create`, `hide_on_edit`, `hidden`, `ignore_on_save`.

## Filter Types (5)

`select` (`multiple`, `counts`, `count_query` Closure, option `'icon'`, `separator`, `all_label`, lazy `options`, `relationship` with live async search), `boolean` (`all_label`), `text`, `date`, `date_range`. All support `column` and `relation` (`whereHas`).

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
        'confirm'      => ['title' => 'Approve record?', 'confirm_text' => 'APPROVE', 'warning' => 'Cannot be reversed.'],
        'show_pinned'  => false, // optional: keep inline in ResourceShow header
        'show_in_more' => false, // optional: always place in ResourceShow "More" dropdown
        'handler'      => fn ($target, \Illuminate\Http\Request $request, array $validated) => ...,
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

