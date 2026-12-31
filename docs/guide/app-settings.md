# App Settings Hub & Active Browser Sessions

Enable an extensible, role-gated **9-tab App Settings Hub** (`/dashboard/settings/*`) alongside a unified **Personal Account Hub** (`/dashboard/account/*`) with **Active Browser Sessions** management — zero database migrations required by default, with an opt-in database store for multi-server deployments.

## Quick Setup

```bash
php artisan crud:install --settings
php artisan storage:link
npm run build
```

Or combine with `--starter` and `--shell` on a fresh Laravel React app:

```bash
php artisan crud:install --starter --shell --settings --roles=spatie --examples=users,posts --wire-app --install-deps
```

`crud:install --settings` idempotently:
1. Sets `config('crud.settings.enabled') = true` in `config/crud.php`.
2. Publishes the 9 thin Inertia pages under `resources/js/pages/Dashboard/Settings/` (`General`, `Appearance`, `Branding`, `Seo`, `CrudDefaults`, `Uploads`, `Mail`, `Security`, `System`).
3. Shifts personal account routes (`profile`, `security`, `appearance`) from `/settings/*` to `/dashboard/account/*` while preserving all route names (`profile.edit`, `security.edit`, `appearance.edit`) and adding legacy redirects.
4. Scaffolds `resources/js/pages/settings/sessions.tsx` and upgrades `layouts/settings/layout.tsx` to `<CrudSettingsLayout />` (`Account`, `Sessions`, `Appearance`, `Security`).
5. Shares `crudSettings` in `HandleInertiaRequests.php`, wires `<CrudAppLogo />` in `app-logo.tsx`, and wires `<CrudAuthLayout />` in `layouts/auth-layout.tsx`.

---

## Global App Settings Hub (`/dashboard/settings/*`)

Strictly restricted to users passing `config('crud.settings.manage_roles')` (default `['super_admin']`) or `manage_ability`:

| Section | Route | Highlights |
| --- | --- | --- |
| **General** | `/dashboard/settings/general` | Site Name, Copyright (`{company_name}`, `{year}` live preview), Contact info & Support/Docs URLs, searchable IANA Timezone, Date/Time format with live clock preview, and Default Currency & Number Formatting (wired to `'currency'` columns) |
| **Appearance** | `/dashboard/settings/appearance` | Embeds the Phase 3 Global Theme Studio (`<ThemeSettingsPanel variant="page" />`) inside the Settings Hub |
| **Branding & Identity** | `/dashboard/settings/branding` | **2-tab Visual Studio**: **Logos & Assets** (Light & Dark Company Logo, Sidebar Icon, Favicon w/ mock browser tab, Notification Icon, Default Placeholder Image, Light/Dark/Grid preview toggle, Brand Guidelines) + **Auth & Login Screen** (`Split Left`, `Split Right`, `Centered Card`, `Minimal`, Eyebrow/Heading/Description/Quote, Visual Image or Gradient + Overlay Opacity + live interactive Login preview) |
| **SEO & Social** | `/dashboard/settings/seo` | Search Engine `noindex` toggle, Meta Description, Canonical URL, Open Graph (`og:title`, `og:description`, `og:image` uploader, `og:image:alt`, `og:type`, `og:site_name`), X/Twitter Card (`summary_large_image` \| `summary`, `@handle`), and live Facebook/LinkedIn + X share card preview |
| **CRUD & Tables** | `/dashboard/settings/crud-defaults` | Global defaults for `per_page`, `max_per_page`, `import_format`, `export_format`, `bulk_actions_style`, `row_actions_style`, `column_header_menu`, `sticky_first_column`, `sticky_actions`, `show_actions_max_visible`, `pagination_position` (`inline` \| `sticky`), `toggle_style`, `date_field_picker`, and Toast position/duration |
| **Uploads & Imports** | `/dashboard/settings/uploads` | Native chunked upload disk, chunk/max sizes, TTL, allowed extensions, CSV import `auto`/`sync`/`queued` threshold, and live `storage:link` & queue checks |
| **Email & Mailer** | `/dashboard/settings/mail` | Mirrors active `.env` mail config by default (with masked `From .env` secret badges); toggle **Enable Runtime Mail Override** to customize SMTP, Resend, Postmark, Mailgun, SES, Sendmail, Log, or Array with encrypted secrets and built-in **Send Test Email** |
| **Security & Access** | `/dashboard/settings/security` | Global destructive-delete confirmation default, Password Policy (`CrudSettings::passwordRules()`), Auth toggles, and read-only Role Resolver & Resource Permissions matrix |
| **Announcements & System** | `/dashboard/settings/system` | Scheduled dismissible site-wide Announcement Banner (`<CrudAnnouncementBanner />`) with live preview, and live System Health diagnostics + Cache Clear panel |

---

## 3-Tier Precedence for CRUD Defaults

Every overlapping CRUD setting (`per_page`, `max_per_page`, `import_format`, `export_format`, `bulk_actions_style`, `row_actions_style`, `column_header_menu`, `sticky_first_column`, `sticky_actions`, `show_actions_max_visible`, `toggle_style`, `date_field_picker`, `delete_confirm`, `currency`, `date_format`) follows strict 3-tier precedence:

1. **Controller `resourceConfig()`** — always wins when explicitly defined.
2. **Saved App Settings** (`CrudSettings`) — applies globally when omitted on a controller.
3. **`config/crud.php` static default** — fallback when no App Setting is stored.

---

## Storage Backends (JSON + Cache vs. Database + Cache)

Both **App Settings Hub** and **Global Theme Settings** support the same two cached storage backends — and `php artisan crud:install --starter` prompts you to choose between them (or pass `--storage=file` / `--storage=database`):

- **Default — JSON File + Cache (`file`):** Writes atomically to `storage/app/crud-settings.json` and `storage/app/crud-theme.json` with Laravel `Cache::rememberForever()` read-through (**zero database migrations**). Ideal for single-server apps.
- **Multi-Server — Database + Cache (`database`):** Stores both App Settings (`group = general|branding|mail|...`) and Global Theme Settings (`group = theme`) inside a single shared `crud_settings` table — also read-through cached via `Cache::rememberForever()` (zero DB queries on warm cache, automatic cache refresh on save/reset, and instant invalidation from **Announcements & System → Clear Settings & Theme Cache**).

Switch during installation:

```bash
php artisan crud:install --starter --shell --settings --storage=database
php artisan migrate
```

Or switch any existing project via `.env` / `config/crud.php`:

```bash
php artisan vendor:publish --tag=crud-settings-migration
php artisan migrate
```

```dotenv
CRUD_SETTINGS_STORE=database
CRUD_THEME_STORE=database
```

*(You can also bind any custom `SettingsStore` or `ThemeStore` class via `config('crud.settings.store')` / `config('crud.theme.store')`.)*

---

## Encrypted Email Settings & Runtime Override

Email settings **never mutate `.env`**. Instead:
- **Live `.env` Mirroring by Default:** When **Enable Runtime Mail Override** is off, `/dashboard/settings/mail` displays your active `.env` / `config/mail.php` & `config/services.php` values (supporting both Laravel 11 `MAIL_ENCRYPTION` and Laravel 12/13 `MAIL_SCHEME`) in read-only mode so admins can verify the running configuration before overriding. Secrets configured in `.env` are masked with a **`From .env`** badge and never sent to the browser.
- **Encrypted Runtime Overrides:** Enabling the override toggle unlocks every field pre-populated with your `.env` defaults so you only change what you want. Credentials (`password`, `resend_key`, `postmark_token`, `mailgun_secret`, `ses_secret`) are encrypted at rest via `Crypt::encryptString()` (`APP_KEY`) and **never sent back to the browser** (masked as `has_password: true`; leaving a password input blank preserves the saved override secret or, for same-host SMTP overrides, your `.env` password — never leaking `.env` credentials to a different host).
- When **Enable Runtime Mail Override** is active, `CrudServiceProvider::boot()` applies runtime `config('mail.*')` overrides cleanly (even with `php artisan config:cache`), purges cached mailer instances on save, and keeps long-running `queue:work` daemons synced via a lightweight `Queue::before()` cache-version check.
- Disabling the toggle or clicking **Restore .env Defaults** reverts seamlessly to your stock `.env` / `config/mail.php`.
- Other `.env`-backed settings also surface their source clearly: **General** shows `From .env` / `Overridden` badges for `APP_NAME`, `MAIL_FROM_ADDRESS`, and `APP_TIMEZONE` (and derives default `number_locale` from `APP_FAKER_LOCALE`), **SEO & Social** uses `APP_URL` for its preview/placeholder domain, **Uploads & Imports** surfaces `FILESYSTEM_DISK` alongside `QUEUE_CONNECTION`, and **Announcements & System** diagnostics include `APP_ENV` / `APP_DEBUG`, `APP_URL`, and `DB_CONNECTION`.

---

## SEO & Social Sharing (Open Graph / X Card)

Configure default search metadata and social share cards directly from **SEO & Social** (`/dashboard/settings/seo`):

- **Fields:** Search Engine `noindex` toggle, Meta Description, Canonical / Share URL, OG Title, OG Description, OG Share Image upload (recommended `1200×630`, JPG/PNG/WebP up to 4 MB, stored under `crud-seo/`), Image Alt Text, OG Type (`website`, `article`, `product`, `profile`), OG Site Name, X/Twitter Card (`summary_large_image` \| `summary`), and X/Twitter `@handle`.
- **Live Share Card Preview:** Interactive **Facebook / LinkedIn** and **X (Twitter)** preview tabs (`<SocialShareCardPreview />`) inside `<SeoSettingsPanel />` update in real time as you edit text or drop a new image.
- **Server-Rendered `<head>` Tags:** Social crawlers (Facebook, WhatsApp, X, LinkedIn) read raw HTML without running JavaScript. `@crudTheme` automatically renders all configured `<meta name="description">`, `<link rel="canonical">`, `og:*`, and `twitter:*` tags (with absolute `http(s)://...` URLs for `og:image` and `twitter:image`). If a layout does not include `@crudTheme`, place `@crudSeo` inside `<head>`.
- **Host Defaults:** Seed default social copy and fallback images in `config/crud.php` under `settings.defaults.seo` (host-seeded paths outside `crud-seo/` are never deleted when an admin uploads or resets a custom share image; legacy `settings.defaults.system` SEO keys are also read automatically as a fallback).

---

## App Timezone Strategy (UTC-Safe by Default)

By default (`'apply_php_timezone' => false`), database timestamps stay stored safely in **UTC**, while `CrudSettings::timezone()` automatically drives:
- Frontend `Intl.DateTimeFormat` rendering in `ResourceIndex` & `ResourceShow`
- Backend formatting helpers (`CrudSettings::formatDate()` / `CrudSettings::formatDateTime()`)
- `CrudService` `date` & `date_range` SQL filter UTC boundary conversion (`CrudSettings::dateFilterUtcBounds()`)

If a single-region app explicitly wants PHP's global `date_default_timezone_set()` applied at boot, set `'apply_php_timezone' => true` in `config/crud.php`.

---

## Active Browser Sessions (`/dashboard/account/sessions`)

Available to **every signed-in user** under `/dashboard/account/sessions`:
- Zero-dependency PHP User-Agent parser (identifies macOS, Windows, Linux, iOS, Android, ChromeOS + Chrome, Edge, Safari, Firefox, Opera, Brave + Desktop/Mobile/Tablet icon).
- Reads Laravel's default `sessions` table (`SESSION_DRIVER=database`) and gracefully degrades to a current-device view when using `file`, `cookie`, or `redis`.
- Supports both **per-device Revoke** and **Log Out Other Browser Sessions** (`Auth::logoutOtherDevices()` + DB delete) behind a password-confirmation modal (auto-skipped for passwordless/OAuth accounts).

---

## Plugging Custom Host Settings Tabs Into `<CrudSettingsLayout />`

Register your own app-specific settings pages (e.g. SMS Gateway, Maps, Payments, Mobile App) under `config/crud.php`:

```php
'settings' => [
    'enabled' => true,
    'custom_groups' => [
        [
            'title' => 'Integrations',
            'items' => [
                [
                    'title'      => 'SMS Gateway',
                    'href'       => '/dashboard/settings/sms',
                    'icon'       => 'MessageSquare',
                    'permission' => fn ($user) => $user->hasRole('super_admin'),
                ],
                [
                    'title' => 'Map Config',
                    'href'  => '/dashboard/settings/maps',
                    'icon'  => 'Map',
                ],
            ],
        ],
    ],
],
```

Then wrap your custom Inertia page in `<CrudSettingsLayout>` to inherit the categorized sticky sidebar, mobile `<Select>` switcher, callouts, and cards automatically.
