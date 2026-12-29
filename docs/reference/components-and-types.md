# React Components & Types

All frontend assets are published to your application via `php artisan vendor:publish --tag=crud-assets` (or `php artisan crud:install`) so you fully own and customize them.

## Published Components (`resources/js/components/crud/`)

| File | Export(s) | Purpose |
| --- | --- | --- |
| `ResourceIndex.tsx` | `default` (`ResourceIndex`) | Full config-driven index with KPI stats, search, filters, SoftDeletes trash controls, custom actions, inline toggles, modal/drawer forms, CSV export, and background import polling |
| `ResourceForm.tsx` | `default` (`ResourceForm`) | Config-driven create/edit form supporting standalone pages, embedded modal/drawer mode, card sections, 2-column grid, conditional visibility, and concurrent uploads |
| `ResourceShow.tsx` | `default` (`ResourceShow`) | Config-driven detail view with grouped section cards, single/multi-photo Lightbox gallery, rich file list & media preview, sandboxed `html-preview`, smart `show_actions_max_visible` header overflow `"More"` dropdown, and `fieldOverrides` |
| `HtmlPreview.tsx` | `HtmlPreview`, `formatPlaceholderToken`, `interpolatePlaceholders` | Sandboxed `<iframe>` live HTML previewer with Desktop/Mobile viewport switcher, Sample Data / Raw Placeholders toggle, simulated headers, and raw source toggle |
| `ImageLightbox.tsx` | `ImageLightbox`, `ImageGallery` | Accessible modal lightbox with Zoom (1×/2×), Next/Prev buttons, keyboard arrows, thumbnail filmstrip, open original & download, plus responsive photo gallery grid |
| `FilePreviewList.tsx` | `FilePreviewList` | Single or multi-file attachment list with semantic type icons, image thumbnails opening `<ImageLightbox />`, inline PDF/video/audio modal previews, and direct download |
| `FormField.tsx` | `FormField`, `evaluateVisibleWhen`, `formatDateInput`, `formatDateTimeLocal`, `slugifyText` | Renders all 25 field types including `url`, revealable `password`, `disabled_when`, `<CrudSwitch />` `toggle` cards, Calendar `date`, `string-list`, `image`/`file` preview & remove, async `select`, `slug`, `tags`, `radio`, `color`, `key-value`, zero-dependency `rich-text`, `html-preview`, `repeater`, and `chunked-file` |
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
| `index.ts` | Barrel re-exports | Re-exports all components, shell widgets, helpers, and types from `@/components/crud` |

## Opt-In Admin Shell Components (`resources/js/components/crud/shell/`)

Published with `--tag=crud-assets` or selectively with `--tag=crud-shell`:

| File | Export(s) | Purpose |
| --- | --- | --- |
| `CrudShellProvider.tsx` | `CrudShellProvider`, `useCrudShell`, `useOptionalCrudShell` | Syncs server `crudTheme` props, listens for `Cmd+K` / `Ctrl+K`, and mounts `<CrudCommandMenu />` and role-gated `<ThemeSettingsDrawer />` |
| `CrudHeader.tsx` | `CrudHeader` | Composable sticky top header combining `<SidebarTrigger />`, `<CrudTopNav />` + slim sub-header breadcrumbs, `<CrudSearchTrigger />`, `<CrudThemeSwitch />`, `<ThemeSettingsTrigger />`, and `<CrudUserMenu />` |
| `CrudTopNav.tsx` | `CrudTopNav` | Header Quick Actions (desktop horizontal links collapsing to a compact dropdown below `xl` by default; configurable via `collapseBelow`) reading `useTopNav()` |
| `CrudSearchTrigger.tsx` | `CrudSearchTrigger` | Responsive `Search… ⌘K` / `Ctrl K` header pill opening `<CrudCommandMenu />` |
| `CrudCommandMenu.tsx` | `CrudCommandMenu` | Accessible keyboard-navigable command palette combining `useNavGroups()`, Quick Create actions, Theme switching, and debounced `GET /crud/search` record search |
| `CrudThemeSwitch.tsx` | `CrudThemeSwitch` | Header Light / Dark / System dropdown synchronized with Laravel's `appearance` cookie & `localStorage` |
| `ThemeSettingsTrigger.tsx` | `ThemeSettingsTrigger` | Header Settings gear button opening `<ThemeSettingsDrawer />` (shows Personal Preferences for all users and Brand Theme Studio for authorized admins) |
| `ThemeSettingsDrawer.tsx` | `ThemeSettingsDrawer` | Slide-over Theme Studio & Display Preferences drawer built on `<CrudDrawer />` wrapping `<ThemeSettingsPanel />` |
| `ThemeSettingsPanel.tsx` | `ThemeSettingsPanel`, `ThemeSettingsFooter` | Shared two-tab Theme Settings UI (`variant="drawer" \| "page"`): **Personal** tab (always editable for every user: Appearance, Sidebar Inset/Floating/Sidebar, Layout, LTR/RTL) + role-gated **Brand Theme** tab (Quick Style Presets `Nova`/`Vega`/`Maia`/`Lyra`/`Mira`, 10 Light+Dark Palettes, 9 Accents + Custom Hex, Sidebar Color + Custom Hex, 6 Radius presets, searchable grouped Body & Heading Font pickers with 33 built-in fonts incl. all `ui.shadcn.com/create` fonts + Urbanist & Bricolage Grotesque, Menu Surface, Menu Accent, UI Density, and Admin **"Save for All Users"** via `POST /crud/theme`) |
| `CrudUserMenu.tsx` | `CrudUserMenu` | Header circular avatar dropdown with initials fallback, role badges, settings links, auto-resolved Fortify logout URL (`crudAuth.logoutUrl`), and optional `confirmLogout` modal |
| `CrudNavMain.tsx` | `CrudNavMain`, `useCrudSidebarProps` | Sidebar nav group with right-aligned badges, expandable collapsible submenus, right-side icon-mode flyout `DropdownMenu`s, and reactive sidebar variant/layout/RTL sync |
| `CrudAppLogo.tsx` | `CrudAppLogo` | Dynamic sidebar & auth brand logo rendering Light/Dark logos, collapsed Sidebar Icon, or fallback monogram + Site Name from `useCrudSettings()` |
| `CrudAuthLayout.tsx` | `CrudAuthLayout` | Dynamic Login/Register/Reset/2FA layout (`split-left`, `split-right`, `card`, `simple`) driven by Branding & Identity → Auth Screen settings with automatic `crudTheme` synchronization |
| `CrudAnnouncementBanner.tsx` | `CrudAnnouncementBanner` | Dismissible, scheduled site-wide notice banner mounted inside `<CrudHeader />` |
| `SkipToMain.tsx` | `SkipToMain` | WCAG 2.2 AA keyboard skip-to-main-content link (`#main-content`) |

## Opt-In App Settings Hub & Browser Sessions (`resources/js/components/crud/settings/`)

Published with `--tag=crud-assets` or selectively with `--tag=crud-settings`:

| File | Export(s) | Purpose |
| --- | --- | --- |
| `CrudSettingsLayout.tsx` | `CrudSettingsLayout` | Extensible 2-column categorized Settings Hub layout (sticky left nav → mobile grouped `<Select>`, sub-header badge & info callout) powering both `/dashboard/settings/*` and `/dashboard/account/*` |
| `SettingsCard.tsx` | `SettingsCard`, `SettingsSaveBar`, `SettingsSwitchRow` | Section card wrapper, Save / Discard / Confirmed Reset footer bar, and accessible switch-row primitive |
| `SettingsImageUploader.tsx` | `SettingsImageUploader` | Drag-and-drop uploader with Light/Dark/Grid preview surfaces, honest Saved/Unsaved/Remove+Undo states, and mock browser-tab favicon preview |
| `GeneralSettingsPanel.tsx` | `GeneralSettingsPanel` | Site Info, Copyright preview, Contact & Support/Docs URLs, searchable IANA Timezone, Date/Time & Currency formatting |
| `BrandingIdentityPanel.tsx` | `BrandingIdentityPanel` | Merged 2-tab visual studio: **Logos & Assets** + **Auth & Login Screen** paired with `<AuthScreenMiniPreview />` |
| `AuthScreenMiniPreview.tsx` | `AuthScreenMiniPreview`, `AUTH_FALLBACK_STYLES` | Interactive Light/Dark live mini-preview of `<CrudAuthLayout />` |
| `SeoSettingsPanel.tsx` | `SeoSettingsPanel` | Dedicated Search Indexing (`noindex`), Meta Description, Canonical URL, Open Graph (`og:*`), OG image upload, and X/Twitter Card settings |
| `SocialShareCardPreview.tsx` | `SocialShareCardPreview` | Live interactive Facebook/LinkedIn and X (Twitter) social share card preview (Large Image & Compact Summary layouts) |
| `CrudDefaultsSettingsPanel.tsx` | `CrudDefaultsSettingsPanel` | Workspace-wide table, pagination, import/export format, toggle, and toast defaults (overridable per controller) |
| `UploadsSettingsPanel.tsx` | `UploadsSettingsPanel` | Chunked upload & CSV import runtime settings + live `storage:link` & queue status |
| `MailSettingsPanel.tsx` | `MailSettingsPanel` | Encrypted runtime mail config for SMTP/Resend/Postmark/Mailgun/SES/Log + **Send Test Email** |
| `SecuritySettingsPanel.tsx` | `SecuritySettingsPanel` | Destructive-delete default, Password Policy controls, Auth toggles, and read-only Role Permissions Matrix |
| `SystemSettingsPanel.tsx` | `SystemSettingsPanel` | Scheduled Announcement Banner builder (w/ live preview) and live System Health & Cache Clear panel |
| `BrowserSessionsPanel.tsx` | `BrowserSessionsPanel` | Active Browser Sessions list with OS/Browser detection, per-device Revoke, and password-confirmed bulk logout |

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
