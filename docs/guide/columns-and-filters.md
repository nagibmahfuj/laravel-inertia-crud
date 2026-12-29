# Columns, Search & Filters

Configure table presentation, column visibility, CSV export formatting, relationship search, SoftDeletes filtering, sorting, and lazy/async filters from `resourceConfig()`.

## Column Configuration

```php
'columns' => [
    ['key' => 'id',           'label' => 'ID',      'sortable' => true,  'type' => 'number'],
    ['key' => 'cover_path',   'label' => 'Cover',   'sortable' => false, 'type' => 'image'],
    ['key' => 'sku',          'label' => 'SKU',     'sortable' => true,  'type' => 'copyable'],
    ['key' => 'name',         'label' => 'Name',    'sortable' => true,  'type' => 'truncate', 'max_length' => 35],
    ['key' => 'price',        'label' => 'Price',   'sortable' => true,  'type' => 'currency', 'currency' => 'USD'],
    ['key' => 'tags',         'label' => 'Tags',    'sortable' => false, 'type' => 'tags'],
    ['key' => 'website',      'label' => 'URL',     'sortable' => false, 'type' => 'link', 'default_hidden' => true],
    ['key' => 'status',       'label' => 'Status',  'sortable' => true,  'type' => 'status'],
    ['key' => 'is_featured',  'label' => 'Featured','sortable' => true,  'type' => 'toggle'],
    ['key' => 'is_active',    'label' => 'Active',  'sortable' => true,  'type' => 'boolean'],
    ['key' => 'created_at',   'label' => 'Created', 'sortable' => true,  'type' => 'datetime'],
],
```

### Column Options Reference

| Key | Type | Description |
| --- | --- | --- |
| `key` | `string` | Model attribute or dot-notated relationship path (e.g. `category.name`) |
| `label` | `string` | Column header text & CSV export header |
| `sortable` | `bool` | Whitelists this column for `?sort=` ordering |
| `type` | `string` | Display renderer (see the supported types below) |
| `className` | `string` | Optional Tailwind classes applied to `<th>` and `<td>` |
| `default_hidden` | `bool` | Hide column by default until toggled on in the **Columns** menu |
| `hideable` | `bool` | Set `false` to prevent hiding this column (default `true`) |
| `sticky` | `'left'\|'right'\|bool` | Pin this column horizontally on wide tables (`true` aliases `'left'`; off by default). Place `'left'`-pinned columns at the beginning of `columns` and `'right'`-pinned columns at the end |
| `currency` / `locale` | `string` | Formatting options for `type => 'currency'` (e.g. `'USD'`, `'en-US'`) |
| `true_label` / `false_label` | `string` | Custom labels for `type => 'boolean'` (defaults to `Active`/`Inactive` for `active`/`is_active` keys and `Yes`/`No` otherwise) |
| `toggle_style` | `'checkbox'\|'switch'` | Inline control style for `type => 'toggle'` (defaults to `config('crud.toggle_style', 'checkbox')`) |
| `max_length` | `int` | Character limit for `type => 'truncate'` (default `40`) |
| `avatar_key` / `image_key` / `subtitle_key` | `string` | Optional image attribute and muted second-line attribute for `type => 'avatar'` (alias `'user'`) |
| `prefix_badge_key` / `prefix_badge_variant` | `string` | Prepends an inline badge (e.g. `[Bug] Fix auth flow`) on `text` or `truncate` columns |
| `display_format` | `Closure` | Server-side formatter `fn ($record) => ...` applied on the serialized row array (safe with Eloquent `date`/`datetime`/enum casts; stripped from Inertia meta) |
| `export_format` | `Closure` | Custom CSV export formatter `fn ($record) => ...` (stripped from Inertia meta) |

### Supported Column Types (18)

| Type | Rendered UI | Extra Options |
| --- | --- | --- |
| `text` (default) | Direct or dot-notated attribute value | `prefix_badge_key`, `prefix_badge_variant` |
| `number` | Numeric value | — |
| `serial` | Paginated row number | — |
| `boolean` | Semantic badge (`Active`/`Inactive` for active keys, `Yes`/`No` otherwise) | `true_label`, `false_label` |
| `toggle` | Inline `<Checkbox>` or `<CrudSwitch>` calling `PATCH {baseRoute}/{id}` (falls back to badge if user lacks `edit`) | `toggle_style` (`'checkbox'` \| `'switch'`) |
| `badge` | Auto-colored `StatusBadge` | — |
| `status` | Inline `PATCH` status dropdown (when matching filter options exist + user has `edit`) | — |
| `copyable` | Monospace text + one-click copy button with checkmark feedback | — |
| `currency` | `Intl.NumberFormat` formatted currency | `currency` (`'USD'`), `locale` |
| `link` / `url` | Clickable anchor with external link icon (`url` aliases `link` across table & show) | — |
| `tags` | Chip badges (shows first 3 + `+N` overflow badge) | — |
| `truncate` | Clamped text with accessible `<LongText>` click/focus popover + Copy action | `max_length` (default `40`), `prefix_badge_key` |
| `avatar` / `user` | Circular avatar (with initials fallback) + bold primary label + muted subtitle | `avatar_key` (`image_key`), `subtitle_key` |
| `date` | Localized date string | — |
| `datetime` | Localized date & time string | — |
| `image` | Thumbnail preview (supports full `http(s)://`, `/`, and `/storage/` paths; opens Lightbox on Show) | — |
| `images` / `gallery` | Stacked mini thumbnails + `+N` count badge on Index; full responsive photo grid + Next/Prev Lightbox on Show | `grid_columns`, `previewable`, `downloadable` (Show) |
| `file` / `files` / `attachments` | Filename download link or `N files` badge on Index; rich file list with icons, inline PDF/video/audio/image preview & download on Show | `previewable`, `downloadable` (Show) |

### Column Visibility, Header Menus & Sticky Columns

`DataTable` automatically renders a **Columns** visibility menu in the top-right toolbar (while **Rows per page** and numbered ellipsis pagination live in the bottom footer), persisted per resource in `localStorage` (`crud:cols:{route_prefix}`):
- Set `'default_hidden' => true` on secondary columns to hide them by default on wide tables.
- Set `'hideable' => false` on critical columns that should always remain visible.
- Sortable column headers render a compact **Asc / Desc / Hide** menu by default (`column_header_menu => true`); set `'column_header_menu' => false` per resource or in `config/crud.php` to restore 1-click toggle sorting.
- Set `'sticky_first_column' => true` globally (in `config/crud.php`, App Settings Hub, or per controller) to pin the first eligible data column left automatically, or set `'sticky' => 'left'` on any specific column and `'sticky_actions' => true` to pin columns cleanly during horizontal scroll (when `'row_selection' => true`, the selection checkbox auto-pins alongside `'left'`-pinned columns).

---

## Search & Filters

### Lazy Closure & Relationship Filter Options

Define `'options'` as a `Closure` so dropdown queries execute **only** on `index()` (never on `store`, `update`, `destroy`, or `export`):

```php
'filters' => [
    [
        'key'          => 'university_id',
        'label'        => 'University',
        'type'         => 'select',
        'multiple'     => true,
        'options'      => fn () => University::orderBy('name')->pluck('name', 'id')->toArray(),
    ],
    [
        'key'          => 'category_id',
        'label'        => 'Category',
        'type'         => 'select',
        'relationship' => [
            'model' => Category::class,
            'label' => 'name',
            'value' => 'id',
        ],
    ],
    ['key' => 'is_active',  'label' => 'Active',  'type' => 'boolean'],
    ['key' => 'sku',        'label' => 'SKU',     'type' => 'text'],
    ['key' => 'created_at', 'label' => 'Created', 'type' => 'date_range'],
],
```

### Filter Keys

| Key | Type | Description |
| --- | --- | --- |
| `key` | `string` | Query parameter suffix (`filter_{key}`) |
| `label` | `string` | Filter label / placeholder |
| `type` | `string` | `select`, `boolean`, `text`, `date`, or `date_range` |
| `column` | `string` | Database column (defaults to `key`) |
| `relation` | `string` | Filter via relationship (`whereHas`) — works on all filter types |
| `options` | `array\|Closure` | Static array (`[['label' => ..., 'value' => ..., 'icon' => 'CheckCircle']]` or `['val' => 'Label']`) or lazy `Closure` |
| `counts` | `bool` | Opt-in live faceted counts per option (`SELECT col, COUNT(*) GROUP BY col`, respecting `SoftDeletes`, search, and sibling filters while excluding the counted filter) |
| `count_query` | `Closure` | Optional custom count aggregator `fn ($query) => ['value' => count]` for relationship or computed facets (stripped from Inertia meta) |
| `relationship` | `array` | Declarative model options (`model`, `value`, `label`, `search_columns`, `order_by`, `order_dir`, `limit`, `query` Closure, `async`, `endpoint`) — async search works in both single and multi-select filters |
| `multiple` | `bool` | Searchable `DataTableFacetedFilter` multi-select with icons, live counts, and async search |
| `separator` | `string` | Multi-select URL delimiter (defaults to `config('crud.default_separator')`) |
| `placeholder` | `string` | Optional input placeholder for `text` filters |
| `all_label` | `string` | Custom label for the reset/all item in `select` & `boolean` filters (default `'All'`) |

### SoftDeletes Trashed Filter

If your model uses `Illuminate\Database\Eloquent\SoftDeletes`, `FilterBar` automatically displays an **Active Only / With Trashed / Only Trashed** selector (`?trashed=with|only`).
