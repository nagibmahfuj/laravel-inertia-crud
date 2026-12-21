# Local Development & Testing

Test local changes to `nagibmahfuj/laravel-inertia-crud` inside any host Laravel application using a Composer `path` repository with symlinks, alongside the package's Pest test suite and VitePress docs.

---

## 1. Recommended Directory Layout

Clone this package next to a host Laravel application (for example, a fresh `laravel new laravel-inertia-crud-example --react` project):

```text
Projects/
├── laravel-inertia-crud/          # Package repository (your local edits)
└── laravel-inertia-crud-example/  # Host Laravel app used for testing
```

---

## 2. Link the Local Package in `composer.json`

Configure Composer in your **host Laravel app** to resolve `nagibmahfuj/laravel-inertia-crud` from the local sibling directory with `"symlink": true`.

::: code-group

```json [Host App composer.json]
{
    "repositories": {
        "local-crud": {
            "type": "path",
            "url": "../laravel-inertia-crud",
            "options": {
                "symlink": true
            }
        }
    },
    "minimum-stability": "dev",
    "prefer-stable": true
}
```

```bash [CLI Equivalent]
# 1. Register the local path repository
composer config repositories.local-crud '{"type":"path","url":"../laravel-inertia-crud","options":{"symlink":true}}'

# 2. Require the local package at @dev
composer require nagibmahfuj/laravel-inertia-crud:@dev

# 3. Optional: install Spatie Permission if testing Spatie role resolution
composer require spatie/laravel-permission
```

:::

::: tip Notes on `spatie/laravel-permission` & Stability
- **`spatie/laravel-permission`** is optional — include it only when testing Spatie `HasRoles` integration (or let `php artisan crud:install --starter --roles=spatie --install-deps` install the version compatible with your Laravel release automatically).
- **`"minimum-stability": "dev"` + `"prefer-stable": true`** is already present in standard Laravel apps; keep it so Composer accepts the `@dev` constraint while keeping all other dependencies stable.
- Adjust `"url"` if your package clone lives elsewhere (relative paths like `"../laravel-inertia-crud"` or absolute paths both work).
:::

If you edited `composer.json` directly instead of using `composer require`, update the lockfile and symlink the package:

```bash
composer update nagibmahfuj/laravel-inertia-crud
```

Verify Composer created a live symlink rather than a copied archive:

```bash
ls -la vendor/nagibmahfuj/laravel-inertia-crud
# Expected: vendor/nagibmahfuj/laravel-inertia-crud -> ../../../laravel-inertia-crud
```

---

## 3. Bootstrap the Test App

On a fresh Laravel React Starter Kit app, run the turnkey starter installer to publish assets, wire layouts/sidebar/toasts, and scaffold starter CRUDs:

```bash
# If the host app includes Laravel Boost, initialize it once first:
# php artisan boost:install

php artisan crud:install --starter \
  --roles=spatie \
  --examples=users,posts \
  --wire-app \
  --install-deps \
  --ai \
  --no-interaction

php artisan migrate
php artisan db:seed --class=CrudAdminSeeder
php artisan crud:doctor
```

Then start the app (or build production assets):

```bash
npm run build
php artisan serve
# Default seeded credentials: admin@example.com / password
```

See [Installation & Setup](/guide/getting-started) for all `--roles` (`column`, `spatie`, `none`) and `--examples` (`users`, `posts`, `none`) options.

---

## 4. Iterating Locally: PHP vs Frontend Changes

Because Composer symlinks the package into `vendor/nagibmahfuj/laravel-inertia-crud/`, PHP and frontend changes behave differently during local development:

| What You Edited in the Package | Takes Effect Immediately? | What to Run in the Host App |
| --- | --- | --- |
| PHP classes (`src/`), default stubs (`stubs/`) | **Yes** (live symlink) | `php artisan optimize:clear` if routes, config, or service providers changed |
| React / TypeScript (`resources/js/`) | **No** (published copies) | `php artisan vendor:publish --tag=crud-assets --force` + `npm run build` (or keep `npm run dev` running) |
| Config defaults (`config/crud.php`) | Only if not published yet | `php artisan vendor:publish --tag=crud-config --force` |
| Published stubs (`stubs/crud/`) | Only if not published yet | `php artisan vendor:publish --tag=crud-stubs --force` |
| AI Agent Skill (`resources/boost/skills/`) | Only if not published yet | `php artisan vendor:publish --tag=crud-ai --force` |

### Quick Frontend Refresh Loop

Whenever you edit files under `laravel-inertia-crud/resources/js/`, re-publish them into your host app and check TypeScript compilation:

```bash
# Inside your host Laravel app
php artisan vendor:publish --tag=crud-assets --force
npx tsc --noEmit
npm run build
```

::: warning Watch Out for Stale `public/hot`
If you stop `npm run dev` and switch to `npm run build` + `php artisan serve`, Laravel will still try to load assets from the dead Vite dev server if `public/hot` exists. Remove it with `rm -f public/hot`.
:::

---

## 5. Running Package Tests & Docs Locally

Run these commands inside the **`laravel-inertia-crud/`** package repository itself before opening a pull request:

```bash
# Install package dev dependencies (Pest + Orchestra Testbench)
composer install

# Run the full unit & feature test suite (SQLite in-memory)
composer test

# Lint all PHP files
find src config tests -name '*.php' -exec php -l {} +

# Preview the VitePress documentation site locally
cd docs && npm install && npm run dev

# Build docs (verifies zero dead links & regenerates llms.txt / llms-full.txt)
cd docs && npm run build
```

---

## 6. Switching Back to Packagist

When you are finished testing locally in your host app and want to switch back to a published Packagist release:

```bash
# Remove the local path repository from the host app's composer.json
composer config --unset repositories.local-crud

# Require the latest stable v2 release from Packagist
composer require nagibmahfuj/laravel-inertia-crud:^2.0

# Re-publish assets matching the released version
php artisan vendor:publish --tag=crud-assets --force
npm run build
```
