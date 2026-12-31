---
name: laravel-inertia-crud
description: Build, customize, and troubleshoot config-driven CRUD resources using nagibmahfuj/laravel-inertia-crud v2 (Laravel + Inertia.js React/TypeScript). Use when creating or editing CrudController classes, BaseCrudPolicy policies, Index/Form/Show Inertia pages, chunked-file uploads, sync/queued CSV imports, SoftDeletes trash management, KPI stats, lazy/async relationship selects, or running crud:generate / crud:install / crud:doctor.
---

# Laravel Inertia CRUD (v2) Skill

Use this skill whenever working on CRUD resources powered by `nagibmahfuj/laravel-inertia-crud` v2.

## Quick Workflow

1. **Scaffold or update via the interactive CRUD studio (`crud:generate`):**
   ```bash
   # Interactive studio: inspect models & CRUD status, generate, update in-place, or create a new Model + Migration
   php artisan crud:generate

   # Scriptable full scaffold (with optional Phase 1 UX flags & auto-route wiring)
   php artisan crud:generate --model=Product --all --register-route --actions=create,edit,duplicate,delete,show,export,import

   # Safe in-place feature update on an existing CRUD controller (preserves custom code & closures)
   php artisan crud:generate --model=Product --update --bulk-style=floating --row-style=dropdown --sticky-column=name --sync-columns
   ```
2. **Register the route** in `routes/web.php`:
   ```php
   Route::crudResource('products', \App\Http\Controllers\Dashboard\ProductController::class);
   ```
3. **Register permissions** in `config/crud.php` under `resources.{route_prefix}` and bind a `BaseCrudPolicy` subclass if auto-discovery does not match.
4. **Verify wiring** with:
   ```bash
   php artisan crud:doctor
   ```

## Essential v2 Rules

- **Action-driven visibility:** Add `'export'` and `'import'` to `resourceConfig()['actions']` to show those buttons and allow access. Omitting `'export'` hides the button and returns `403` on `GET /{uri}/export`.
- **Zero-boilerplate TSX pages:** `Index.tsx`, `Form.tsx`, and `Show.tsx` pass `{...props}` directly to `<ResourceIndex />`, `<ResourceForm />`, and `<ResourceShow />`, with `AppLayout` breadcrumbs read from `page.props?.meta?.breadcrumbs ?? []`.
- **Override signatures:** Use `int|string $id` on `show()`, `edit()`, `update()`, `destroy()`, `restore()`, `forceDestroy()`, and keep `create()` parameterless.
- **Lazy options:** Wrap dynamic select queries in `'options' => fn () => ...` or use `'relationship' => ['model' => ..., 'async' => true]` (powered by native signed `GET /crud/options`).
- **Native chunked uploads:** Do NOT register custom chunk upload routes. Use `'type' => 'chunked-file'` in `fields` with `disk`, `directory`, `accept`, `chunk_size_mb`, `max_size_mb`, `path_column`, `name_column`, and `size_column`.
- **Auto-handled `file` & `image` fields:** Set `disk`, `directory`, `path_column`, and `delete_old` directly on `file`/`image` fields; omit `ignore_on_save` unless handling manually in `beforeSave()`.
- **Large CSV imports:** Configure `'import'` in `resourceConfig()` with `'mode' => 'auto'` (or `'queued'`), `'chunked_upload' => true`, `'strategy' => 'upsert'|'insert'|'insert_or_ignore'|'model'`, and `'columns'`. Progress polls `GET /crud/imports/{id}/status` and failed rows download from `GET /crud/imports/{id}/errors`.
- **SoftDeletes:** Models using `Illuminate\Database\Eloquent\SoftDeletes` automatically gain the trashed filter, `restore`, `forceDestroy`, `bulkRestore`, and `bulkForceDestroy`.
- **Opt-In Admin Shell & Theme Governance (`crud:install --shell`):** Wire `CrudShellProvider`, `CrudHeader` (TopNav Quick Actions + mobile dropdown, `Cmd+K` `CrudCommandMenu`, `CrudThemeSwitch`, two-tab `ThemeSettingsDrawer` / `ThemeSettingsPanel` with always-personal Appearance/Sidebar/Layout/RTL + role-gated Brand Theme Studio with Quick Presets, 10 Palettes, Custom Accent/Sidebar Hex, searchable 33+ Body & Heading Fonts incl. all shadcn/ui Create fonts + Urbanist & Bricolage Grotesque, Menu Surface, Menu Accent & Density, `CrudUserMenu`), `CrudNavMain` (lazy nav badges, animated submenus & collapsed icon flyouts), `@crudTheme` zero-FOUC Blade directive, `GET /crud/search` (`config('crud.global_search.resources')`), and `POST`/`DELETE /crud/theme` (`config('crud.theme.mode')` = `'global' | 'locked' | 'user'`, plus `crud:install --preset=<code>` for `ui.shadcn.com/create`). Never wrap `<AppLayout>` inside `ResourceIndex`/`ResourceForm`/`ResourceShow`.
- **Opt-In App Settings Hub & Browser Sessions (`crud:install --settings`):** Enables 9 admin settings pages at `/dashboard/settings/*` (General `[with Contact & Support/Docs URLs]`, Appearance, merged Branding & Identity `[Logos + Auth Screen]`, dedicated SEO & Social `[/dashboard/settings/seo — indexing, Meta Description, Canonical URL, Open Graph / X Card, OG image upload & live preview rendered server-side via @crudTheme or standalone @crudSeo]`, CRUD & Tables 3-tier defaults overridable per `resourceConfig()`, Uploads & Imports, encrypted Email & Mailer `[mirrors .env values by default with masked secret badges + opt-in runtime override & Test Email]`, Security & Access, and Announcements & System `[scheduled banners + live System Health & Cache Clear]`) plus `CrudAppLogo`, `CrudAuthLayout`, `CrudAnnouncementBanner`, `CrudSettings` facade, extensible `config('crud.settings.custom_groups')`, and `/dashboard/account/*` with Active Browser Sessions (`/dashboard/account/sessions`). Both App Settings and Global Theme Settings support `'driver' => 'file'` (`FileSettingsStore` / `FileThemeStore`, atomic JSON + `Cache::rememberForever`, zero migrations) OR `'driver' => 'database'` (`DatabaseSettingsStore` / `DatabaseThemeStore`, cached `crud_settings` table via `--storage=database` or `--tag=crud-settings-migration` + `CRUD_SETTINGS_STORE` / `CRUD_THEME_STORE`).

## Minimal Normalized Page Pattern

```tsx
// Index.tsx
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

## Detailed References

Read these reference files when configuring advanced options:
- [references/resource-config.md](references/resource-config.md) — All `resourceConfig()` keys, 18 column/show types (`url`, `images`/`gallery` Lightbox, `file`/`files`/`attachments` preview & download, `html-preview`), 25 field types, `sticky_first_column`, `show_actions_max_visible` header overflow, filters (with live `counts`, option icons & async search), sections/grid, `visible_when`/`disabled_when`, `show_fields`, `stats`, `form_mode`, `custom_actions`, and `SoftDeletes`.
- [references/uploads-and-imports.md](references/uploads-and-imports.md) — `chunked-file`, standard `file`/`image`, async `relationship` options, sync/queued CSV imports, events, and CLI commands.

