# Normalized Resource Config

In v2.0, `CrudController::resourceConfig()` is the **single source of truth** for titles, descriptions, routes, breadcrumbs, KPI stats, columns, filters, fields, detail views, form modes, soft deletes, custom actions, and imports.

## Minimal Inertia Pages

::: code-group

```tsx [Index.tsx]
import ResourceIndex from '@/components/crud/ResourceIndex';
import type { ResourceIndexProps } from '@/components/crud/types';
import AppLayout from '@/layouts/app-layout';

export default function Index(props: ResourceIndexProps) {
    return <ResourceIndex {...props} />;
}

Index.layout = (page: any) => (
    <AppLayout breadcrumbs={page.props?.meta?.breadcrumbs ?? []}>
        {page}
    </AppLayout>
);
```

```tsx [Form.tsx]
import ResourceForm from '@/components/crud/ResourceForm';
import type { ResourceFormProps } from '@/components/crud/types';
import AppLayout from '@/layouts/app-layout';

export default function Form(props: ResourceFormProps) {
    return <ResourceForm {...props} />;
}

Form.layout = (page: any) => (
    <AppLayout breadcrumbs={page.props?.meta?.breadcrumbs ?? []}>
        {page}
    </AppLayout>
);
```

```tsx [Show.tsx]
import ResourceShow from '@/components/crud/ResourceShow';
import type { ResourceShowProps } from '@/components/crud/types';
import AppLayout from '@/layouts/app-layout';

export default function Show(props: ResourceShowProps) {
    return <ResourceShow {...props} />;
}

Show.layout = (page: any) => (
    <AppLayout breadcrumbs={page.props?.meta?.breadcrumbs ?? []}>
        {page}
    </AppLayout>
);
```

:::

---

## Complete `resourceConfig()` Keys

| Key | Type | Default / Behavior |
| --- | --- | --- |
| `model` | `string` | **Required.** Model FQCN (e.g. `App\Models\Product::class`) |
| `resource_name` | `string` | Singular label (auto-derived from model class name if omitted) |
| `resource_plural` | `string` | Plural label (`Str::plural($resource_name)`) |
| `title` / `create_title` / `edit_title` / `show_title` | `string\|null` | Context-aware page titles |
| `title_attribute` | `string\|Closure\|null` | Attribute or `fn ($record) => ...` used for Show headings, breadcrumbs, and delete confirmation names (auto-detects `name`, `title`, `label`, `email`, `slug`) |
| `description` / `show_description` | `string\|null` | Optional index subtitle (`description`) and optional Show-page subtitle (`show_description`) |
| `route_prefix` | `string` | Named route prefix (e.g. `'products'`) |
| `base_route` / `url_prefix` | `string\|null` | Auto-resolved via `route("{$route_prefix}.index", [], false)` |
| `page_prefix` | `string` | Inertia page folder prefix (e.g. `'Dashboard/Products'`) |
| `form_mode` | `'page'\|'modal'\|'drawer'` | Create/Edit UX mode (default `'page'`) |
| `form_columns` | `1\|2` | Responsive form grid column count (default `1`) |
| `form_sections` | `array` | Optional section titles, descriptions, and per-section column overrides |
| `soft_deletes` | `bool` | Auto-detected from `Illuminate\Database\Eloquent\SoftDeletes` trait |
| `per_page` | `int` | Default page size (default `10`, clamped by `config('crud.max_per_page')`) |
| `searchable` | `string[]` | Searchable attributes & dot-notated relations |
| `default_sort` / `default_direction` | `string` | Default sort column & direction (`'desc'`) |
| `with` / `with_count` | `string[]` | Eloquent eager loads & count relations |
| `stats` | `array\|Closure` | KPI `StatCard` definitions rendered above the table on `index()` |
| `actions` | `string[]` | `'create'`, `'edit'`, `'duplicate'`, `'delete'`, `'show'`, `'export'`, `'import'` |
| `custom_actions` | `array[]` | Declarative `row`, `bulk`, and `header` actions with policy checks, `options` dropdowns, validated modal `fields`, & tiered confirmations |
| `row_selection` | `bool` | Enables checkboxes, selected-row CSV export, `bulkDestroy`, `bulkRestore`, `bulkForceDestroy`, & bulk custom actions |
| `bulk_actions_style` | `'inline'\|'floating'` | Bulk bar layout (defaults to `config('crud.bulk_actions_style', 'inline')`; `'floating'` renders an elevated bottom-center toolbar with `Esc` clear) |
| `row_actions_style` | `'inline'\|'dropdown'` | Row action layout (defaults to `config('crud.row_actions_style', 'inline')`; `'dropdown'` renders a compact `⋯` menu with submenus) |
| `column_header_menu` | `bool` | Sortable column header `Asc` / `Desc` / `Hide` dropdown menu (default `true`; set `false` for 1-click toggle) |
| `sticky_first_column` | `bool` | Automatically pin the first eligible data column to the left edge on horizontal scroll when no column sets `'sticky' => 'left'` (defaults to `config('crud.sticky_first_column', false)`) |
| `sticky_actions` | `bool` | Pin the trailing `Actions` column to the right edge on horizontal scroll (defaults to `config('crud.sticky_actions', false)`) |
| `show_actions_max_visible` | `int\|null` | Max visible inline action buttons in `ResourceShow` header before collapsing extras into a `"More"` dropdown (defaults to `config('crud.show_actions_max_visible', 2)`; set `0` for all in More, or `null` to show all inline) |
| `pagination_position` | `'inline'\|'sticky'` | Pagination footer placement: `'inline'` below the table (default) or `'sticky'` pinned to the viewport bottom (defaults to `config('crud.pagination_position', 'inline')` / App Settings) |
| `toggle_style` | `'checkbox'\|'switch'` | Inline `toggle` column control style (defaults to `config('crud.toggle_style', 'checkbox')`; `'switch'` renders compact `<CrudSwitch />`) |
| `date_field_picker` | `bool` | Render shadcn Calendar `<DatePicker />` for `date` form fields (defaults to `config('crud.date_field_picker', true)`) |
| `delete_confirm` | `array\|null` | Optional tiered confirmation for single delete (`field`, `confirm_text`, `warning`, `title`, `description`, `confirm_label`) |
| `bulk_force_delete_confirm` | `array\|false` | Tiered confirmation for bulk permanent delete (defaults to typing `DELETE`; set `false` for 1-click confirmation) |
| `duplicate_except` | `string[]` | Additional model attributes excluded when duplicating a record via `POST {uri}/{id}/duplicate` |
| `row_permissions` | `bool` | Evaluates per-record `_can` policy flags on index/show rows (default `true`; set `false` to opt out) |
| `import` | `array` | Config-driven sync/queued CSV import engine ([see Actions, Export & Import](/guide/actions-import-export)) |
| `import_format_url` / `import_accept` / `import_max_size_mb` | `string\|int` | Optional overrides for import template link, accepted file types (default `'.csv,.txt'`), and max upload size in MB (default `100`) |
| `create_route` / `export_route` / `import_route` / `bulk_*_route` | `string\|null` | Optional URL overrides (auto-resolved from `route_prefix` / `base_route` by default) |
| `columns` | `array[]` | Index table & CSV export column definitions |
| `show_fields` | `array[]` | Optional detail-page field layout for `ResourceShow` (falls back to `columns` / `fields`) |
| `filters` | `array[]` | `FilterBar` definitions (supports lazy Closure & async relationship options) |
| `fields` | `array[]` | `ResourceForm` field definitions |
| `breadcrumbs` | `array\|null` | Custom base breadcrumb trail (Create/Edit/Details auto-appended) |

---

## Normalized `meta` Contract

`CrudService::buildMeta()` automatically builds and sends a normalized `meta` object to `Index.tsx`, `Form.tsx`, `Show.tsx`, and `AppLayout`:

- **Identity & Titles:** `resource_name`, `resource_plural`, `title`, `record_title`, `description`, `show_description`, `route_prefix`, `base_route`
- **Resolved Routes (`meta.routes`):** `index`, `create`, `store`, `update`, `export`, `import`, `import_sample`, `bulk_destroy`, `bulk_restore`, `bulk_force_destroy`, `action_base`, `chunk_upload`
- **Layout & UX:** `breadcrumbs`, `form_mode`, `form_columns`, `form_sections`, `soft_deletes`, `soft_delete_abilities`, `searchable`, `default_sort`, `default_direction`, `max_per_page`, `row_selection`, `bulk_actions_style`, `row_actions_style`, `column_header_menu`, `sticky_first_column`, `sticky_actions`, `show_actions_max_visible`, `pagination_position`, `toggle_style`, `date_field_picker`, `delete_confirm`, `bulk_force_delete_confirm`, `per_page`, `default_separator`
- **Permissions & Schema:** Policy-filtered `actions`, `custom_actions`, `columns`, `filters`, plus `import_format_url`, `import_accept`, `import_max_size_mb`, `import_chunked`, and `import_mode`

---

## KPI Stats Row (`stats`)

Return KPI summary cards from either `resourceConfig()['stats']` or by overriding `protected function stats($baseQuery): array`:

```php
'stats' => fn ($query) => [
    ['title' => 'Total Products', 'value' => (clone $query)->count(), 'icon' => 'Package', 'description' => 'All catalog items'],
    ['title' => 'Active',         'value' => (clone $query)->where('is_active', true)->count(), 'change' => 12, 'icon' => 'CheckCircle'],
],
```

Each stat item supports:
- `title` (`string`, required) — Card label
- `value` (`string|int|float`, required) — Metric value
- `change` (`int|float`, optional) — Percentage delta badge (positive green, negative red)
- `description` (`string`, optional) — Helper subtext below the value
- `icon` (`string`, optional) — Lucide icon name from `resources/js/components/crud/icon-map.ts` (e.g., `Package`, `Users`, `TrendingUp`, `CheckCircle`, `DollarSign`)

`ResourceIndex` renders a responsive 1–4 column `<StatCard />` grid directly above the DataTable automatically.

---

## Modal & Slide-Over Drawer Forms (`form_mode`)

For lightweight resources (tags, categories, blacklisted phones), set `'form_mode'` to `'modal'` or `'drawer'`:

```php
'form_mode' => 'drawer', // 'page' (default) | 'modal' | 'drawer'
```

Clicking **Add** or row **Edit** fetches the server-prepared fields, signed upload configs, and `existing_file` metadata from `create()` / `edit()` (using `X-Crud-Form: 1` with full Policy authorization) and renders `<ResourceForm embedded />` in place without leaving the table!

---

## Built-In Detail View (`ResourceShow`)

When `'show'` is in `actions`, `CrudController::show()` passes `showFields` to `Show.tsx`:

```php
'show_fields' => [
    ['key' => 'title',       'label' => 'Title',           'type' => 'text',         'section' => 'Overview'],
    ['key' => 'sku',         'label' => 'SKU',             'type' => 'copyable',     'section' => 'Overview'],
    ['key' => 'website',     'label' => 'Website',         'type' => 'url',          'section' => 'Overview'],
    ['key' => 'photos',      'label' => 'Uploaded Photos', 'type' => 'images',       'section' => 'Uploaded Photos', 'col_span' => 2, 'grid_columns' => 4, 'hide_label' => true],
    ['key' => 'attachments', 'label' => 'Documents',       'type' => 'files',        'section' => 'Documents', 'col_span' => 2, 'hide_label' => true],
    ['key' => 'body',        'label' => 'Email Preview',   'type' => 'html-preview', 'section' => 'Rendered Email', 'col_span' => 2, 'hide_label' => true, 'subject_field' => 'subject'],
],
```

`ResourceShow` renders single/multi-image fields with an interactive **Next/Prev Lightbox** (zoom, keyboard arrows, thumbnail filmstrip, open/download), renders `file`/`files`/`attachments` with type icons, inline modal previews (images, PDF, video, audio) & downloads, and keeps headers clean via `show_actions_max_visible` (default `2` inline buttons + `"More"` dropdown with portaled submenus).
    ['key' => 'price',      'label' => 'Price',   'type' => 'currency',  'currency' => 'USD', 'section' => 'Overview'],
    ['key' => 'cover_path', 'label' => 'Cover',   'type' => 'image',     'section' => 'Media'],
    ['key' => 'body',       'label' => 'Content', 'type' => 'rich-text', 'section' => 'Content', 'col_span' => 2],
],
```

Each `show_fields` entry supports `key` (dot-notation supported), `label`, `type`, `section`, `col_span` (`1` or `2`), `currency`, `locale`, `display_format` (`fn ($record) => ...`), and `hide_on_show => true`. If `show_fields` is omitted, `ResourceShow` falls back cleanly to your `columns` (or `fields`) definitions and automatically omits `password` and `serial` fields.
