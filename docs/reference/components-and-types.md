# React Components & Types

All frontend assets are published to your application via `php artisan vendor:publish --tag=crud-assets` (or `php artisan crud:install`) so you fully own and customize them.

## Published Components (`resources/js/components/crud/`)

| File | Export(s) | Purpose |
| --- | --- | --- |
| `ResourceIndex.tsx` | `default` (`ResourceIndex`) | Full config-driven index with KPI stats, search, filters, SoftDeletes trash controls, custom actions, inline toggles, modal/drawer forms, CSV export, and background import polling |
| `ResourceForm.tsx` | `default` (`ResourceForm`) | Config-driven create/edit form supporting standalone pages, embedded modal/drawer mode, card sections, 2-column grid, conditional visibility, and concurrent uploads |
| `ResourceShow.tsx` | `default` (`ResourceShow`) | Config-driven detail view with grouped section cards, formatted field rendering, Edit/Delete header actions, and `fieldOverrides` |
| `FormField.tsx` | `FormField`, `evaluateVisibleWhen`, `formatDateInput`, `formatDateTimeLocal`, `slugifyText` | Renders all 23 field types including revealable `password`, `disabled_when`, `<CrudSwitch />` `toggle` cards, Calendar `date`, `string-list`, `image`/`file` preview & remove, async `select`, `slug`, `tags`, `radio`, `color`, `key-value`, zero-dependency `rich-text`, `repeater`, and `chunked-file` |
| `CrudDrawer.tsx` | `CrudDrawer` | Accessible focus-trapped, scroll-locked slide-over drawer with `Escape` dismissal, return-focus, sticky header/footer, and smooth `380ms` Tailwind v4 slide transitions |
| `CrudSwitch.tsx` | `CrudSwitch` | Zero-dependency accessible switch control (`role="switch"`) styled to match shadcn/ui tokens for `toggle` form cards & opt-in inline table toggles |
| `LongText.tsx` | `LongText` | Accessible click/focus Popover viewer + Copy button for `truncate` table & detail cells (works on desktop & touch) |
| `ChunkedFileInput.tsx` | `default` (`ChunkedFileInput`) | Drag-and-drop chunked uploader with retry logic, progress bar, cancel cleanup, and edit-mode preview |
| `DataTable.tsx` | `DataTable` | Paginated shadcn/ui table with `localStorage`-persisted column visibility toggle, opt-in sticky columns with scroll-edge shadows, selected-row highlight, numbered ellipsis pagination, bottom per-page selector, contextual empty states, and loading bar |
| `DataTableColumnHeader.tsx` | `DataTableColumnHeader` | Sortable column header dropdown (`Asc` / `Desc` / `Hide`) with optional 1-click toggle mode |
| `ActionFormDialog.tsx` | `ActionFormDialog` | Inertia-powered modal dialog for `custom_actions` declaring `fields` across `header`, `row`, and `bulk` scopes |
| `FilterBar.tsx` | `FilterBar` | Debounced search, SoftDeletes trashed selector, select/faceted multi-select, boolean, text, date, and date-range filters |
| `FileImport.tsx` | `FileImport` | Standard & chunked CSV uploader with sample template link, live background polling progress, error sample preview, and failed-row CSV download |
| `BulkActions.tsx` | `BulkActions` | Configurable `inline` (default) or `floating` bottom selection toolbar with `Esc`/clear button, bulk delete, restore, tiered force-delete, selected-row export, option dropdown actions, and custom modal actions |
| `icon-map.ts` | `crudIconMap`, `resolveLucideIcon` | Shared string-to-`LucideIcon` resolver for stats and custom actions |
| `DataTableFacetedFilter.tsx` | `DataTableFacetedFilter` | Searchable multi-select dropdown filter with Lucide option icons, live counts, and debounced async remote search |
| `DatePicker.tsx` / `DatePickerWithRange.tsx` | `DatePicker`, `DatePickerWithRange` | `react-day-picker` v9/v10 compatible date pickers |
| `PageHeader.tsx`, `ExportButton.tsx`, `ConfirmDialog.tsx`, `CopyButton.tsx`, `StatusBadge.tsx`, `StatCard.tsx` | Named exports | Reusable dashboard building blocks (`ConfirmDialog` supports uncontrolled/controlled modes + `confirmText` & `warning` callouts) |
| `utils.ts` | Pure TS helpers | Zero-dependency nested value resolver (`resolveNestedValue`), local date parser/formatters, URL sanitizer, Markdown renderer, `humanizeLabel`, `containsFile`, `resolveConfirmText`, and CSRF helper |
| `types.ts` | Shared TypeScript interfaces | `ResourceMeta`, `ResourceRoutes`, `ResourceIndexProps`, `ResourceFormProps`, `ResourceShowProps`, `RowPermissions`, `SoftDeleteAbilities`, `ConfirmConfig`, `ActionOptionConfig`, `ShowFieldConfig`, `StatItem`, `CustomActionConfig`, `ImportProgressState`, `ColumnConfig`, `FilterConfig`, `FieldConfig`, `VisibleWhenRule`, `FormSectionConfig`, `ChunkedUploadedFile`, `ExistingFile`, `CrudBreadcrumbItem`, `PaginatedData` |
| `index.ts` | Barrel re-exports | Re-exports all components, helpers, and types from `@/components/crud` |

## Barrel Import Example

```tsx
import {
    ResourceIndex,
    ResourceForm,
    ResourceShow,
    ChunkedFileInput,
    type ResourceIndexProps,
    type ResourceFormProps,
    type ResourceShowProps,
} from '@/components/crud';
```
