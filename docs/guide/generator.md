# Interactive CRUD Studio (`crud:generate`)

Inspect existing models & CRUD implementations, generate new CRUD resources with customized old/new features, safely update features on existing CRUD controllers in-place, or create brand-new Models + Migrations + Factories/Seeders and scaffold CRUD for them in one continuous workflow.

## Interactive Studio Mode

Run without arguments to launch the interactive CRUD studio:

```bash
php artisan crud:generate
```

![Laravel Inertia CRUD — Interactive CRUD Studio CLI Banner](/crud-banner.svg)

The command renders the animated gradient banner followed by a **live discovery table** of every Eloquent model in `app/Models`:

- **Model & Table** — Detects nested model subdirectories (e.g. `Billing/Invoice`) and whether the database table has been migrated.
- **CRUD Status** — Shows `✓ CRUD Ready` (linked to its controller) vs `○ Not scaffolded`.
- **Active Features** — Summarizes each implemented resource's active modes (`floating bulk`, `dropdown rows`, `sticky`, `duplicate`, `modal`/`drawer` form, tiered delete, action count) safely without executing closures.

From the studio menu you can choose between **3 workflows**:

### 1. Generate CRUD for an Existing Model
Walks through 6 focused steps (press Enter to keep clean package defaults; default keys are omitted from generated controllers to keep code minimal):

1. **Route & Page Prefixes** — Suggests kebab-plural route prefix and `Dashboard/{Plural}` page prefix (auto-detecting `resources/js/pages` vs `resources/js/Pages`).
2. **Database Columns & Sticky Pinning** — Inspects your live database table via `Schema::getColumns()`, picks visible index columns, and optionally pins a primary column (`'sticky' => 'left'`).
3. **Enabled Actions** — Select from `create`, `edit`, `duplicate`, `delete`, `show`, `export`, and `import`.
4. **Table, Form & Safety UX** — Customize `form_mode` (`page` | `modal` | `drawer`), `form_columns` (`1` | `2`), `row_selection`, `bulk_actions_style` (`inline` | `floating`), `row_actions_style` (`inline` | `dropdown`), `column_header_menu`, `sticky_actions`, `pagination_position` (`inline` | `sticky`), `per_page`, plus optional extras (`stats` KPI cards, auto-`filters`, tiered `delete_confirm`, CSV `import` schema, and `bulk_force_delete_confirm`).
5. **Artifacts & App Wiring** — Choose Controller, Policy, Inertia TSX pages (`Index.tsx`, `Form.tsx`, plus `Show.tsx` automatically when `'show'` is enabled), `config/crud.php` permissions, **auto-register `Route::crudResource(...)` in `routes/web.php`**, and optional **`HandleInertiaRequests.php` sidebar nav link**.

### 2. Update Features on an Existing CRUD (In-Place)
Select any `✓ CRUD Ready` model to inspect its current config and companion files, then choose:
- **Update features in-place (Recommended)** — Uses PHP's native tokenizer (`CrudConfigPatcher`) to update ONLY the targeted keys inside `resourceConfig()` while preserving custom `beforeSave()`/`afterSave()` hooks, custom `handler` & `display_format` closures, and comments (with automatic `php -l` syntax validation before saving). Also supports syncing newly migrated database columns into `columns`/`fields` and generating missing companion files (such as `Show.tsx` when enabling `'show'`).
- **Regenerate from scratch** — Re-runs the full wizard with `--force`.

### 3. Create a New Model (+ Migration / Factory / Seeder) & Generate CRUD
Create a new Eloquent model directly inside `crud:generate` (or jump straight in with `php artisan crud:generate --new-model`):

- Choose companion files: **Migration**, **SoftDeletes** (trait + `$table->softDeletes()`), **Factory**, and **Seeder**.
- Define columns interactively (`string`, `text`, `integer`, `bigInteger`, `decimal`, `boolean`, `date`, `datetime`, `json`, `foreignId` with automatic `belongsTo()` relationship methods, `casts()`, and Laravel 13 `#[Fillable]` vs classic `$fillable` matching).
- Optionally run `php artisan migrate` right away and flow straight into CRUD generation (or continue immediately using the in-memory column definitions if you prefer to edit the migration first).

---

## Non-Interactive Mode (CLI / CI / AI Agents)

Pass `--model` (or `-M`) for scriptable generation, and add `--update` to patch an existing controller in-place:

::: code-group

```bash [Generate Everything (Defaults)]
php artisan crud:generate --model=Product --all --register-route
```

```bash [Generate with Phase 1 Features]
php artisan crud:generate \
  --model=Billing/Invoice \
  --route-prefix=invoices \
  --page-prefix=Admin/Billing/Invoices \
  --actions=create,edit,duplicate,delete,show,export,import \
  --row-selection=true \
  --bulk-style=floating \
  --row-style=dropdown \
  --sticky-column=number \
  --sticky-actions \
  --form-mode=drawer \
  --form-columns=2 \
  --delete-confirm=field:number \
  --stats \
  --with-filters \
  --with-import \
  --register-route \
  --register-nav \
  --all
```

```bash [Update Existing CRUD In-Place]
php artisan crud:generate \
  --model=Post \
  --update \
  --bulk-style=floating \
  --row-style=dropdown \
  --sticky-column=title \
  --sticky-actions \
  --actions=create,edit,duplicate,delete,show,export,import \
  --sync-columns
```

:::

## CLI Options

| Option | Description |
| --- | --- |
| `--model`, `-M` | Model name relative to `app/Models` (e.g. `Product` or `Billing/Invoice`) |
| `--update` | Patch an existing CRUD controller in-place (preserves custom code, hooks & closures) |
| `--new-model` | Jump straight to the interactive new Model + Migration + CRUD builder |
| `--route-prefix` | Route prefix & permission key (defaults to kebab-plural model name) |
| `--page-prefix` | Inertia page directory (e.g. `Dashboard/Products`) |
| `--controller-namespace` | Target controller namespace override |
| `--actions` | Comma-separated actions (`create,edit,duplicate,delete,show,export,import`) |
| `--per-page` | Default rows per page (e.g. `15`) |
| `--form-mode` | Form UX mode: `page` (default), `modal`, or `drawer` |
| `--form-columns` | Form grid column count: `1` (default) or `2` |
| `--row-selection` | Enable multi-row selection checkboxes & bulk actions (`true` / `false`) |
| `--bulk-style` | Bulk toolbar style: `inline` (default) or `floating` |
| `--row-style` | Row actions style: `inline` (default) or `dropdown` |
| `--header-menu` | Sortable column header `Asc / Desc / Hide` menu (`true` default / `false`) |
| `--sticky-column` | Column key to pin on the left (`none` to clear when using `--update`) |
| `--sticky-actions` | Pin the trailing Actions column to the right edge |
| `--delete-confirm` | Tiered delete confirmation: literal (`DELETE`), record field (`field:email`), or `false` to disable |
| `--stats` | Scaffold a starter KPI `stats` closure |
| `--with-filters` | Auto-generate starter `filters` from column types |
| `--with-import` | Scaffold a starter CSV `import` schema when `import` action is enabled |
| `--sync-columns` | With `--update`, append newly migrated database columns to `columns` & `fields` |
| `--register-route` | Auto-register `Route::crudResource(...)` in `routes/web.php` |
| `--register-nav` | Auto-add sidebar nav link in `HandleInertiaRequests.php` `navGroups` |
| `--policy` | Generate a `BaseCrudPolicy` subclass |
| `--pages` | Generate normalized `Index.tsx`, `Form.tsx`, and `Show.tsx` (when `'show'` is in actions) |
| `--permissions` | Add resource entry to `config/crud.php` |
| `--all` | Generate controller, policy, pages, and config entry |
| `--force` | Overwrite existing files |

---

## Customizing Stubs

Publish the package stubs to `stubs/crud/`:

```bash
php artisan vendor:publish --tag=crud-stubs
```

The generator automatically checks `stubs/crud/` before falling back to package defaults:
- `stubs/crud/CrudController.stub`
- `stubs/crud/CrudPolicy.stub`
- `stubs/crud/IndexPage.stub`
- `stubs/crud/FormPage.stub`
- `stubs/crud/ShowPage.stub`

::: tip Verify After Scaffolding
Run `php artisan crud:doctor` after generating or updating a resource to verify policy registration, `config/crud.php` resource keys, routes, storage disks, and queue settings.
:::
