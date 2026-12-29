# Actions, Export, Import, Soft Deletes & Custom Actions

Control standard actions, CSV export, sync/queued background CSV imports, SoftDeletes trash management, and declarative row/bulk custom actions directly from `resourceConfig()`.

## Action-Driven Visibility

```php
'actions' => ['create', 'edit', 'duplicate', 'delete', 'show', 'export', 'import'],
```

| Action | Placement | Policy Ability | Behavior |
| --- | --- | --- | --- |
| `create` | PageHeader (`Add {Resource}`) | `create` | Navigates to `/create` (or opens modal/drawer when `form_mode` is `modal`/`drawer`) |
| `export` | PageHeader (`Export`) & `BulkActions` | `export` | Streams filtered CSV (`GET /{uri}/export`); accepts optional `?ids=1,2,3` for selected-row export; returns `403` when omitted |
| `import` | PageHeader (`Import`) | `import` | Opens `FileImport` dialog posting to `POST /{uri}/import`; both `POST /{uri}/import` and `GET /{uri}/import-sample` return `403` when omitted |
| `show` | Row action (`Eye`) | `view` | Opens `ResourceShow` (`GET /{uri}/{id}`) |
| `edit` | Row action (`Pencil`) | `update` | Opens edit form + enables inline `status` & `toggle` columns |
| `duplicate` | Row action (`Copy`) & Show (`Make a copy`) | `view` + `create` | Opt-in record cloning (`POST /{uri}/{id}/duplicate`) with automatic `(Copy)` title suffix, unique slug generation, file column exclusion, and overridable `prepareDuplicate($replica, $original)` hook; returns `403` when omitted |
| `delete` | Row action & `BulkActions` | `delete` | Single delete (with optional tiered `delete_confirm`), `bulkDestroy`, plus `restore` / `forceDestroy` on `SoftDeletes` models |

### Configurable Bulk & Row Action Layouts + Tiered Confirmations

Both new layout modes are **strictly opt-in** (defaulting to `'inline'` globally in `config/crud.php` and per resource):

```php
'bulk_actions_style'       => 'floating', // 'inline' (default) | 'floating' (elevated bottom bar with Esc clear)
'row_actions_style'        => 'dropdown', // 'inline' (default icon buttons) | 'dropdown' (compact ⋯ menu)
'sticky_first_column'      => true,       // false (default) | true (pin first data column left)
'sticky_actions'           => true,       // false (default) | true (pin Actions column right on horizontal scroll)
'show_actions_max_visible' => 2,          // 2 (default) | 0 (all in More) | null (show all inline on ResourceShow)

// Optional per-action Show header placement hints inside custom_actions:
// 'show_pinned'  => true, // keep this action visible inline on ResourceShow
// 'show_in_more' => true, // always place inside the "More" overflow dropdown on ResourceShow

// Optional tiered destructive confirmation (type record field or literal keyword + warning callout)
'delete_confirm' => [
    'field'   => 'email', // or 'confirm_text' => 'DELETE'
    'warning' => 'Deleting this user permanently removes their account and dashboard access.',
],

// Bulk permanent delete defaults to typing 'DELETE'; set to false to allow 1-click confirmation
'bulk_force_delete_confirm' => false,
```

---

## Default & Background Queued CSV Import

`CrudController` ships with a built-in, streaming CSV import engine (`CsvImportService` + `ProcessCrudImportJob`) designed for both quick small uploads and 100 MB+ background imports.

### Configuration Example

```php
'actions' => ['create', 'edit', 'delete', 'export', 'import'],
'import'  => [
    'mode'               => 'auto',      // 'sync' | 'queued' | 'auto'
    'queue_threshold_kb' => 1024,        // Auto-queue files > 1 MB
    'chunked_upload'     => true,        // Use ChunkedFileInput inside Import dialog for huge CSVs
    'chunk_size'         => 500,         // DB insert/upsert batch size
    'strategy'           => 'upsert',    // 'insert' | 'insert_or_ignore' | 'upsert' | 'model'
    'unique_by'          => ['sku'],     // For 'upsert' strategy
    'columns'            => [
        'Name'  => ['attribute' => 'name',  'rules' => 'required|string|max:255'],
        'SKU'   => ['attribute' => 'sku',   'rules' => 'required|string|max:100'],
        'Price' => ['attribute' => 'price', 'rules' => 'nullable|numeric|min:0', 'cast' => 'float', 'default' => 0],
    ],
    'transform'   => fn (array $row) => [...$row, 'sku' => strtoupper((string) $row['sku'])],
    'sample_rows' => [
        ['Classic Cola 500ml', 'COKE-500', '1.99'],
    ],
],
```

### How Large-File Background Importing Works

1. **Chunked Upload Support (`chunked_upload => true`)**: When enabled, the Import modal uses `ChunkedFileInput` to slice huge CSV files via `/crud/chunk-upload` (bypassing PHP/Nginx/Cloudflare size caps) and sends only the assembled `chunk_token` to `POST {uri}/import`.
2. **Automatic Queue Dispatch (`mode => 'auto'`)**: Files under `queue_threshold_kb` run synchronously for instant feedback; larger files dispatch `ProcessCrudImportJob`.
3. **Closure-Safe Worker Resolution**: `ProcessCrudImportJob` stores only primitive IDs and resolves fresh `resourceConfig()` from your controller class inside the queue worker — so `'transform'` closures work safely with Redis, Database, SQS, and Horizon without serialization errors.
4. **O(1) Memory Streaming & Real-Time Polling**: Streams CSV rows via `fgetcsv`, validates each row, flushes batches of `chunk_size` rows, updates Cache-backed progress (`GET /crud/imports/{importId}/status`), and streams invalid rows into a downloadable failed-rows CSV (`GET /crud/imports/{importId}/errors`).
5. **Live UI Banner & Auto-Reload**: `ResourceIndex` polls progress every 2 seconds (even if the user closes the dialog!), offers a **Download Error CSV** button when any rows fail, and reloads table data & stats automatically upon completion.
6. **Auto-Generated Sample CSV**: `GET {uri}/import-sample` streams a UTF-8 BOM template built from `import.columns` and `import.sample_rows` — automatically linked as **Download Sample Format** inside the Import modal.

### `import` Configuration Reference

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `mode` | `'sync'\|'queued'\|'auto'` | `config('crud.import.mode')` | Execution mode (`'auto'` queues files larger than `queue_threshold_kb`) |
| `queue_threshold_kb` | `int` | `1024` | Size threshold in KB for `'auto'` mode |
| `chunked_upload` | `bool` | `false` | Uses `ChunkedFileInput` (`/crud/chunk-upload`) inside the Import dialog for large CSVs |
| `chunk_size` | `int` | `500` | Rows per DB batch (`insert` / `upsert` / `insert_or_ignore`) |
| `delimiter` | `string` | `','` | CSV delimiter character |
| `strategy` | `string` | `'insert'` | `'insert'`, `'insert_or_ignore'`, `'upsert'`, or `'model'` (fires Eloquent events/mutators) |
| `unique_by` | `string[]` | `[]` | Unique column(s) required when `strategy => 'upsert'` |
| `update_columns` | `string[]\|null` | `null` | Columns to update on upsert conflict (defaults to all non-unique columns except `created_at`) |
| `columns` | `array` | Auto-mapped from `fields` | `'CSV Header' => 'attr'` shorthand or `'CSV Header' => ['attribute', 'rules', 'cast', 'default']`. Supported `cast` values: `int`/`integer`, `float`/`double`/`decimal`, `bool`/`boolean`, `json`/`array` |
| `transform` | `Closure` | `null` | `fn (array $mapped, array $rawRow, array $headers): array` — runs before row validation |
| `sample_rows` | `array[]` | `[]` | Example rows included in `GET {uri}/import-sample` |
| `accept` / `max_size_mb` | `string` / `int` | `'.csv,.txt'` / `100` | Accepted file types & upload size limit (also configurable top-level as `import_accept` / `import_max_size_mb`) |
| `disk` / `temp_directory` | `string` | `config('crud.import.*')` | Per-resource storage override for temporary CSVs & error reports |
| `connection` / `queue` | `string\|null` | `config('crud.import.*')` | Per-resource queue connection & queue name override |

::: tip Enable Live Background Polling Banner
Ensure your `HandleInertiaRequests` middleware shares `'flash' => ['data' => fn () => $request->session()->get('data'), ...]` so `ResourceIndex` automatically detects newly queued imports and polls `GET /crud/imports/{importId}/status`.
:::

### Import Lifecycle Events

Listen to `CrudImportCompleted` and `CrudImportFailed` to send email/Slack notifications or log to a custom database audit table:

```php
use NagibMahfuj\Crud\Events\CrudImportCompleted;
use NagibMahfuj\Crud\Events\CrudImportFailed;

Event::listen(CrudImportCompleted::class, function (CrudImportCompleted $event) {
    // $event->importId, $event->resource, $event->userId, $event->summary
});

Event::listen(CrudImportFailed::class, function (CrudImportFailed $event) {
    // $event->importId, $event->errorMessage
});
```

::: tip Custom Import Overrides
You can still override `public function import(Request $request)` on any controller whenever you need completely custom parsing or domain-specific batch models.
:::

---

## Soft Deletes & Trash Management

When your model uses `Illuminate\Database\Eloquent\SoftDeletes`, the package enables trash management automatically (or toggle manually via `'soft_deletes' => true|false`):

- **FilterBar**: Adds an **Active Only / With Trashed / Only Trashed** dropdown (`?trashed=with|only`).
- **Row Actions**: Trashed rows display a `Trashed` badge alongside **Restore** (`POST {uri}/{id}/restore`) and **Delete Permanently** (`DELETE {uri}/{id}/force`) buttons.
- **Bulk Actions**: `POST {uri}/bulk-restore` and `POST {uri}/bulk-force-destroy` appear in `BulkActions` when viewing trashed records.
- **Show Page**: Viewing a trashed record displays a `Trashed` badge alongside **Restore** and **Delete Permanently** actions (respecting `restore` / `forceDelete` policies).
- **State-Preserving Redirects**: In-place table mutations (inline toggles/status updates, row/bulk delete, restore, force-delete, and modal/drawer saves) preserve active search, filters, `trashed` scope, sort, and page automatically.
- **File Safety**: Soft-deleting preserves uploaded files on disk so restored records stay intact; `forceDestroy` / `bulkForceDestroy` permanently removes associated files.
- **Policy**: `BaseCrudPolicy` provides `restore()` and `forceDelete()` (defaulting to `hasDeleteAccess()`).

---

## Declarative Custom Row, Bulk & Header Actions

Define custom actions in `resourceConfig()['custom_actions']` without writing extra routes or JSX — including **header modal form actions** (`scope: 'header'` + `fields`), **row submenus / bulk option dropdowns** (`options`), and **tiered confirmations**:

```php
'custom_actions' => [
    [
        'key'               => 'quick_draft',
        'label'             => 'Quick Draft',
        'scope'             => 'header',       // 'row' | 'bulk' | 'header'
        'icon'              => 'FilePlus2',
        'variant'           => 'outline',
        'permission'        => 'create',
        'modal_title'       => 'Create Quick Draft',
        'modal_description' => 'Capture a post idea immediately without leaving the table.',
        'submit_label'      => 'Save Draft',
        'fields'            => [
            ['key' => 'title',   'label' => 'Title',   'type' => 'text',     'rules' => 'required|string|max:255'],
            ['key' => 'excerpt', 'label' => 'Excerpt', 'type' => 'textarea', 'rules' => 'nullable|string|max:500'],
        ],
        'handler' => function ($_, \Illuminate\Http\Request $request, array $validated) {
            Post::create(['title' => $validated['title'], 'status' => 'draft', 'excerpt' => $validated['excerpt'] ?? null]);
            return back()->with('success', 'Draft created.');
        },
    ],
    [
        'key'        => 'resend_sms',
        'label'      => 'Resend SMS',
        'scope'      => 'row',
        'icon'       => 'Send',
        'variant'    => 'ghost',
        'permission' => 'update',
        'confirm'    => [
            'title'       => 'Resend SMS?',
            'description' => 'Dispatch the performance link SMS again?',
        ],
        'handler' => function ($record, \Illuminate\Http\Request $request) {
            return back()->with('success', 'SMS queued.');
        },
    ],
    [
        'key'        => 'update_status',
        'label'      => 'Update Status',
        'scope'      => 'bulk',
        'icon'       => 'CircleArrowUp',
        'variant'    => 'outline',
        'permission' => 'update',
        'options'    => [
            ['label' => 'Draft',     'value' => 'draft',     'icon' => 'FileEdit'],
            ['label' => 'Published', 'value' => 'published', 'icon' => 'CheckCircle'],
            ['label' => 'Archived',  'value' => 'archived',  'icon' => 'Archive'],
        ],
        'handler' => function ($records, \Illuminate\Http\Request $request) {
            $records->each->update(['status' => $request->input('value')]);
        },
    ],
],
```

`Route::crudResource()` automatically registers `POST {uri}/action/{action}` → `CrudController::handleAction()`. You can also point an action at an external/custom route via `'url' => '/dashboard/recordings/{id}/send-sms'`.

### `custom_actions` Options

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `key` | `string` | **Required** | Unique action identifier used in `/action/{key}` |
| `label` | `string` | **Required** | Button label / tooltip |
| `scope` | `'row'\|'bulk'\|'header'` | `'row'` | Renders per row in `DataTable`/`ResourceShow`, in `BulkActions`, or in `PageHeader` |
| `icon` | `string\|null` | `null` | Lucide icon name from `icon-map.ts` (e.g. `Send`, `Star`, `FilePlus2`, `CircleArrowUp`) |
| `variant` | `string` | `'ghost'` (row) / `'outline'` (bulk/header) | `'default'`, `'outline'`, `'secondary'`, `'ghost'`, or `'destructive'` |
| `method` | `string` | `'post'` | HTTP method (`post`, `put`, `patch`, `delete`, `get`) |
| `url` | `string` | `"{baseRoute}/action/{key}"` | Optional custom endpoint override (supports `{id}` interpolation for row actions) |
| `permission` | `string\|null` | `null` | Policy ability checked before rendering and before executing `handler` |
| `visible` | `bool\|Closure` | `true` | Optional visibility predicate: `fn ($record) => bool` for row actions or `fn () => bool` for header actions (stripped before Inertia response) |
| `options` | `array\|Closure` | `null` | Option menu items (`[['label', 'value', 'icon?']]` or `['val' => 'Label']`); renders as a dropdown menu / row submenu and automatically validates `value` via `Rule::in(...)` |
| `value_key` | `string\|null` | `null` | Optional model attribute compared against `options[].value` to display a checkmark on the active item in row option menus |
| `fields` | `array[]` | `null` | Renders an `<ActionFormDialog />` using `FormField` and validates submitted values via `CrudService::buildValidationRules()` before invoking `handler` |
| `modal_title` / `modal_description` / `submit_label` / `modal_columns` | `string\|int` | Auto-derived | Optional presentation overrides for modal form actions (`modal_columns`: `1` or `2`) |
| `confirm` | `array\|null` | `null` | Optional `ConfirmDialog` config (`title`, `description`, `confirm_label`, `confirm_text`, `confirm_field`, `confirm_placeholder`, `warning`) |
| `handler` | `Closure` | — | `fn ($record, Request $request, array $validated)` (row), `fn (Collection $records, Request $request, array $validated)` (bulk), or `fn ($null, Request $request, array $validated)` (header); return a response or `null` for default `back()->with('success', ...)` |
