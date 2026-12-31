<?php

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use NagibMahfuj\Crud\Contracts\SettingsStore;
use NagibMahfuj\Crud\CrudService;
use NagibMahfuj\Crud\Services\BrowserSessionService;
use NagibMahfuj\Crud\Services\SettingsService;
use NagibMahfuj\Crud\Support\DatabaseSettingsStore;
use NagibMahfuj\Crud\Support\FileSettingsStore;
use NagibMahfuj\Crud\Tests\Fixtures\Product;
use NagibMahfuj\Crud\Tests\Fixtures\ProductController;

beforeEach(function () {
    config()->set('crud.settings.enabled', true);
    config()->set('crud.settings.storage_path', 'test-crud-settings-' . uniqid() . '.json');
    config()->set('crud.settings.manage_roles', ['super_admin']);

    // Ensure routes are registered when tests toggle settings.enabled dynamically
    if (!\Illuminate\Support\Facades\Route::has('crud.settings.general')) {
        $provider = new \NagibMahfuj\Crud\CrudServiceProvider(app());
        $ref      = new ReflectionMethod($provider, 'registerSettingsRoutes');
        $ref->setAccessible(true);
        $ref->invoke($provider);
    }
});

afterEach(function () {
    if (app()->bound(SettingsStore::class)) {
        app(SettingsStore::class)->forgetAll();
    }

    File::deleteDirectory(app_path('Http/Middleware'));
    File::deleteDirectory(resource_path('js/pages'));
    File::deleteDirectory(resource_path('js/layouts'));
    File::deleteDirectory(resource_path('js/components'));
    File::delete(resource_path('js/app.tsx'));
    File::delete(config_path('crud.php'));
    File::delete(base_path('routes/settings.php'));
    Schema::dropIfExists('crud_settings');
    Schema::dropIfExists('sessions');
});

// ── 1. Authorization & General Settings ─────────────────────

it('enforces super_admin authorization on App Settings Hub and validates & saves General settings', function () {
    $admin  = $this->createUser('super_admin');
    $viewer = $this->createUser('viewer');

    // Viewer strictly blocked with 403
    $this->actingAs($viewer)->getJson('/dashboard/settings/general')->assertForbidden();
    $this->actingAs($viewer)->postJson('/dashboard/settings/general', ['site_name' => 'Hack'])->assertForbidden();
    $this->actingAs($viewer)->deleteJson('/dashboard/settings/general')->assertForbidden();

    // Invalid timezone & currency rejected with 422
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/general', [
            'site_name'         => 'Acme Workspace',
            'copyright_text'    => '© {year} {company_name}',
            'timezone'          => 'Mars/Olympus',
            'date_format'       => 'd M, Y',
            'time_format'       => 'h:i A',
            'currency_code'     => 'USD',
            'currency_symbol'   => '$',
            'currency_position' => 'before',
            'number_locale'     => 'en-US',
        ])
        ->assertUnprocessable();

    // Valid General settings persist & interpolate copyright
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/general', [
            'site_name'         => 'Acme Workspace',
            'copyright_text'    => '© {year} {company_name}. All rights reserved.',
            'site_email'        => 'ops@acme.test',
            'company_phone'     => '+880 1700-000000',
            'address'           => '100 Main St',
            'city'              => 'Dhaka',
            'postal_code'       => '1212',
            'support_url'       => 'https://support.acme.test',
            'docs_url'          => 'https://docs.acme.test',
            'timezone'          => 'Asia/Dhaka',
            'date_format'       => 'd M, Y',
            'time_format'       => 'H:i',
            'currency_code'     => 'BDT',
            'currency_symbol'   => '৳',
            'currency_position' => 'before',
            'number_locale'     => 'en-BD',
        ])
        ->assertOk()
        ->assertJsonPath('crudSettings.general.siteName', 'Acme Workspace')
        ->assertJsonPath('crudSettings.general.supportUrl', 'https://support.acme.test')
        ->assertJsonPath('crudSettings.general.docsUrl', 'https://docs.acme.test')
        ->assertJsonPath('crudSettings.meta.supportUrl', 'https://support.acme.test')
        ->assertJsonPath('crudSettings.general.timezone', 'Asia/Dhaka')
        ->assertJsonPath('crudSettings.general.currencyCode', 'BDT')
        ->assertJsonPath('crudSettings.general.currencySymbol', '৳');

    /** @var SettingsService $settings */
    $settings = app(SettingsService::class);
    expect($settings->sharedProps($viewer)['general']['copyrightRendered'])
        ->toContain('Acme Workspace')
        ->toContain(now('Asia/Dhaka')->format('Y'));

    // UTC storage preserved while dateFilterUtcBounds converts Asia/Dhaka (+06:00) cleanly to UTC
    [$startUtc, $endUtc] = $settings->dateFilterUtcBounds('2026-12-23');
    expect($startUtc)->toBe('2026-12-22 18:00:00')
        ->and($endUtc)->toBe('2026-12-23 17:59:59');

    // formatDateTime converts a UTC timestamp cleanly into Asia/Dhaka
    expect($settings->formatDateTime('2026-12-23 06:00:00 UTC'))->toBe('23 Dec, 2026 12:00');
});

// ── 2. Merged Branding & Identity (Logos + Auth Screen + @crudTheme Favicon) ──

it('handles Branding & Identity multipart uploads, replacement cleanup, explicit removal, and @crudTheme favicon', function () {
    Storage::fake('public');
    $admin = $this->createUser('super_admin');

    $logo1   = UploadedFile::fake()->image('logo-v1.png', 200, 80);
    $favicon = UploadedFile::fake()->image('favicon.png', 32, 32);
    $authImg = UploadedFile::fake()->image('hero.png', 1200, 800);

    $res = $this->actingAs($admin)
        ->postJson('/dashboard/settings/branding', [
            'logo'                 => $logo1,
            'favicon'              => $favicon,
            'auth_image'           => $authImg,
            'auth_layout'          => 'split-right',
            'auth_eyebrow'         => 'Operations Console',
            'auth_heading'         => 'Run your business from one place',
            'auth_description'     => 'Unified dashboard for teams and workflows.',
            'auth_fallback_style'  => 'mesh-subtle',
            'auth_overlay_opacity' => 55,
            'auth_show_logo'       => true,
        ])
        ->assertOk()
        ->assertJsonPath('crudSettings.branding.authLayout', 'split-right')
        ->assertJsonPath('crudSettings.branding.authHeading', 'Run your business from one place')
        ->assertJsonPath('crudSettings.branding.authOverlayOpacity', 55);

    /** @var SettingsService $settings */
    $settings = app(SettingsService::class);
    $saved    = $settings->group('branding');

    expect($saved['logo_path'])->not->toBeNull()
        ->and($saved['favicon_path'])->not->toBeNull()
        ->and($saved['auth_image_path'])->not->toBeNull();

    Storage::disk('public')->assertExists($saved['logo_path']);
    Storage::disk('public')->assertExists($saved['favicon_path']);
    Storage::disk('public')->assertExists($saved['auth_image_path']);

    // @crudTheme automatically emits custom favicon link & robots noindex
    $head = Blade::render('@crudTheme');
    expect($head)
        ->toContain('data-crud-favicon="true"')
        ->toContain('name="robots" content="noindex, nofollow"');

    // Replacing logo deletes the old file cleanly
    $oldLogoPath = $saved['logo_path'];
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/branding', [
            'logo' => UploadedFile::fake()->image('logo-v2.png', 200, 80),
        ])
        ->assertOk();

    $afterReplace = $settings->group('branding');
    expect($afterReplace['logo_path'])->not->toBe($oldLogoPath);
    Storage::disk('public')->assertMissing($oldLogoPath);
    Storage::disk('public')->assertExists($afterReplace['logo_path']);

    // Explicit remove_logo deletes file & nulls path
    $v2LogoPath = $afterReplace['logo_path'];
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/branding', [
            'remove_logo' => true,
        ])
        ->assertOk();

    expect($settings->group('branding')['logo_path'])->toBeNull();
    Storage::disk('public')->assertMissing($v2LogoPath);

    // Rejects ICO / non-photo file on auth_image
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/branding', [
            'auth_image' => UploadedFile::fake()->create('bad.ico', 10, 'image/x-icon'),
        ])
        ->assertUnprocessable();
});

// ── 3. 3-Tier Precedence (resourceConfig > App Settings > config/crud.php) ──

it('applies 3-tier precedence for CRUD & Table defaults and Security delete confirmation', function () {
    $admin = $this->createUser('super_admin');

    $this->actingAs($admin)
        ->postJson('/dashboard/settings/crud-defaults', [
            'per_page'           => 25,
            'max_per_page'       => 200,
            'import_format'      => 'xlsx',
            'export_format'      => 'xlsx',
            'bulk_actions_style' => 'floating',
            'row_actions_style'  => 'dropdown',
            'column_header_menu'  => false,
            'sticky_actions'      => true,
            'pagination_position' => 'sticky',
            'toggle_style'        => 'switch',
            'date_field_picker'  => false,
            'toast_position'     => 'bottom-right',
            'toast_duration'     => 6000,
        ])
        ->assertOk();

    $this->actingAs($admin)
        ->postJson('/dashboard/settings/security', [
            'delete_confirm_mode'               => 'typed_keyword',
            'delete_confirm_keyword'            => 'CONFIRM',
            'delete_confirm_warning'            => 'Global warning.',
            'password_min_length'               => 12,
            'password_require_mixed_case'       => true,
            'password_require_numbers'          => true,
            'password_require_symbols'          => false,
            'allow_registration'                => false,
            'require_email_verification_banner' => true,
        ])
        ->assertOk();

    /** @var CrudService $crud */
    $crud = app(CrudService::class);

    // Controller omitting keys inherits App Settings
    $baseConfig = [
        'model'         => Product::class,
        'route_prefix'  => 'products',
        'resource_name' => 'Product',
        'columns'       => [['key' => 'name', 'label' => 'Name']],
        'actions'       => ['create', 'edit', 'delete'],
    ];

    $metaInherited = $crud->buildMeta($baseConfig, 'index');
    expect($metaInherited['per_page'])->toBe(25)
        ->and($metaInherited['max_per_page'])->toBe(200)
        ->and($metaInherited['export_format'])->toBe('xlsx')
        ->and($metaInherited['import_format'])->toBe('xlsx')
        ->and($metaInherited['bulk_actions_style'])->toBe('floating')
        ->and($metaInherited['row_actions_style'])->toBe('dropdown')
        ->and($metaInherited['sticky_actions'])->toBeTrue()
        ->and($metaInherited['pagination_position'])->toBe('sticky')
        ->and($metaInherited['toggle_style'])->toBe('switch')
        ->and($metaInherited['delete_confirm'])->toBe([
            'confirm_text' => 'CONFIRM',
            'warning'      => 'Global warning.',
        ]);

    // Explicit controller resourceConfig() ALWAYS overrides App Settings
    $overrideConfig = array_merge($baseConfig, [
        'per_page'           => 50,
        'export_format'      => 'csv',
        'import'             => ['format' => 'csv'],
        'bulk_actions_style'  => 'inline',
        'row_actions_style'   => 'inline',
        'pagination_position' => 'inline',
        'delete_confirm'      => ['confirm_text' => 'REMOVE'],
    ]);

    $metaOverridden = $crud->buildMeta($overrideConfig, 'index');
    expect($metaOverridden['per_page'])->toBe(50)
        ->and($metaOverridden['export_format'])->toBe('csv')
        ->and($metaOverridden['import_format'])->toBe('csv')
        ->and($metaOverridden['bulk_actions_style'])->toBe('inline')
        ->and($metaOverridden['row_actions_style'])->toBe('inline')
        ->and($metaOverridden['pagination_position'])->toBe('inline')
        ->and($metaOverridden['delete_confirm'])->toBe(['confirm_text' => 'REMOVE']);

    // Reusable Password policy helper honors Security Settings
    $pwValidator = \Illuminate\Support\Facades\Validator::make(
        ['password' => 'short'],
        ['password' => app(SettingsService::class)->passwordRules()]
    );
    expect($pwValidator->fails())->toBeTrue();
});

// ── 4. Encrypted Email Settings, Masked Props, Runtime Override & Test Email ──

it('encrypts mail secrets at rest, masks them from frontend, applies runtime config, and sends test emails', function () {
    Mail::fake();
    $admin = $this->createUser('super_admin');

    $this->actingAs($admin)
        ->postJson('/dashboard/settings/mail', [
            'override_enabled' => true,
            'mailer'           => 'smtp',
            'host'             => 'smtp.acme.test',
            'port'             => 2525,
            'encryption'       => 'tls',
            'username'         => 'apikey-user',
            'password'         => 'super-secret-smtp-pass',
            'from_address'     => 'noreply@acme.test',
            'from_name'        => 'Acme Mailer',
            'reply_to_address' => 'help@acme.test',
        ])
        ->assertOk()
        ->assertJsonPath('values.has_password', true)
        ->assertJsonMissing(['super-secret-smtp-pass']);

    // Raw JSON file MUST NOT contain plaintext secret
    /** @var FileSettingsStore $fileStore */
    $fileStore = app(SettingsStore::class);
    $rawJson   = File::get($fileStore->storageFilePath());
    expect($rawJson)->not->toContain('super-secret-smtp-pass')
        ->and($rawJson)->toContain('password_encrypted');

    // Public sharedProps NEVER includes mail credentials
    $shared = app(SettingsService::class)->sharedProps($admin);
    expect($shared)->not->toHaveKey('mail');

    // Runtime Laravel mail config updated cleanly
    expect(config('mail.default'))->toBe('smtp')
        ->and(config('mail.mailers.smtp.host'))->toBe('smtp.acme.test')
        ->and(config('mail.mailers.smtp.port'))->toBe(2525)
        ->and(config('mail.mailers.smtp.password'))->toBe('super-secret-smtp-pass')
        ->and(config('mail.from.address'))->toBe('noreply@acme.test');

    // Saving again with blank password preserves existing encrypted secret
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/mail', [
            'override_enabled' => true,
            'mailer'           => 'smtp',
            'host'             => 'smtp2.acme.test',
            'port'             => 587,
            'encryption'       => 'tls',
            'username'         => 'apikey-user',
            'password'         => '',
            'from_address'     => 'noreply@acme.test',
            'from_name'        => 'Acme Mailer',
        ])
        ->assertOk()
        ->assertJsonPath('values.has_password', true);

    expect(config('mail.mailers.smtp.password'))->toBe('super-secret-smtp-pass');

    // Send test email succeeds
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/mail/test', ['recipient' => 'verify@acme.test'])
        ->assertOk()
        ->assertJsonPath('message', 'Test email sent to verify@acme.test.');

    // Resetting mail deletes stored secrets and restores .env baseline
    $this->actingAs($admin)
        ->deleteJson('/dashboard/settings/mail')
        ->assertOk()
        ->assertJsonPath('values.override_enabled', false)
        ->assertJsonPath('values.has_password', false);
});

it('mirrors .env mail & app defaults cleanly without leaking plaintext secrets and isolates SMTP password fallback by host', function () {
    $admin = $this->createUser('super_admin');

    config()->set('app.name', 'Env App Name');
    config()->set('app.url', 'https://env-app.test');
    config()->set('app.timezone', 'Asia/Dhaka');
    config()->set('app.faker_locale', 'en_GB');
    config()->set('app.env', 'production');
    config()->set('app.debug', true);
    config()->set('filesystems.default', 'public');
    config()->set('mail.default', 'smtp');
    config()->set('mail.from.address', 'env-sender@acme.test');
    config()->set('mail.from.name', 'Env Mailer');
    config()->set('mail.reply_to.address', 'env-reply@acme.test');
    config()->set('mail.mailers.smtp', [
        'transport' => 'smtp',
        'scheme'    => 'smtps',
        'host'      => 'smtp.env-host.test',
        'port'      => 465,
        'username'  => 'env-user',
        'password'  => 'env-super-secret-password',
    ]);
    config()->set('services.resend.key', 're_env_secret_key');
    config()->set('services.mailgun.domain', 'mg.env-host.test');
    config()->set('services.ses.region', 'ap-southeast-1');

    // GET /dashboard/settings/mail shows active .env defaults & masks all secrets
    $mailResponse = $this->actingAs($admin)
        ->getJson('/dashboard/settings/mail')
        ->assertOk()
        ->assertJsonPath('values.override_enabled', false)
        ->assertJsonPath('values.has_stored_override', false)
        ->assertJsonPath('values.mailer', 'smtp')
        ->assertJsonPath('values.host', 'smtp.env-host.test')
        ->assertJsonPath('values.port', 465)
        ->assertJsonPath('values.encryption', 'ssl')
        ->assertJsonPath('values.username', 'env-user')
        ->assertJsonPath('values.from_address', 'env-sender@acme.test')
        ->assertJsonPath('values.from_name', 'Env Mailer')
        ->assertJsonPath('values.reply_to_address', 'env-reply@acme.test')
        ->assertJsonPath('values.mailgun_domain', 'mg.env-host.test')
        ->assertJsonPath('values.ses_region', 'ap-southeast-1')
        ->assertJsonPath('values.has_password', false)
        ->assertJsonPath('values.env_defaults.has_password', true)
        ->assertJsonPath('values.env_defaults.has_resend_key', true);

    expect($mailResponse->getContent())
        ->not->toContain('env-super-secret-password')
        ->not->toContain('re_env_secret_key');

    // Overriding sender name on the SAME SMTP host/username preserves .env MAIL_PASSWORD
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/mail', [
            'override_enabled' => true,
            'mailer'           => 'smtp',
            'host'             => 'smtp.env-host.test',
            'port'             => 465,
            'encryption'       => 'ssl',
            'username'         => 'env-user',
            'password'         => '',
            'from_address'     => 'env-sender@acme.test',
            'from_name'        => 'Overridden Name',
        ])
        ->assertOk();

    expect(config('mail.from.name'))->toBe('Overridden Name')
        ->and(config('mail.mailers.smtp.password'))->toBe('env-super-secret-password');

    // Switching to a DIFFERENT SMTP host NEVER leaks the .env MAIL_PASSWORD
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/mail', [
            'override_enabled' => true,
            'mailer'           => 'smtp',
            'host'             => 'smtp.other-host.test',
            'port'             => 1025,
            'encryption'       => 'none',
            'username'         => '',
            'password'         => '',
            'from_address'     => 'env-sender@acme.test',
            'from_name'        => 'Other Host',
        ])
        ->assertOk();

    expect(config('mail.mailers.smtp.host'))->toBe('smtp.other-host.test')
        ->and(config('mail.mailers.smtp.password'))->toBeNull();

    // General, SEO, Uploads, and System Health surface .env defaults cleanly
    $this->actingAs($admin)
        ->getJson('/dashboard/settings/general')
        ->assertOk()
        ->assertJsonPath('values.site_name', 'Env App Name')
        ->assertJsonPath('values.site_email', 'env-sender@acme.test')
        ->assertJsonPath('values.timezone', 'Asia/Dhaka')
        ->assertJsonPath('values.number_locale', 'en-GB')
        ->assertJsonPath('envDefaults.site_name', 'Env App Name')
        ->assertJsonPath('envDefaults.site_email', 'env-sender@acme.test')
        ->assertJsonPath('envDefaults.timezone', 'Asia/Dhaka');

    $this->actingAs($admin)
        ->getJson('/dashboard/settings/seo')
        ->assertOk()
        ->assertJsonPath('appUrl', 'https://env-app.test');

    $this->actingAs($admin)
        ->getJson('/dashboard/settings/uploads')
        ->assertOk()
        ->assertJsonPath('defaultDisk', 'public');

    $health = collect(app(SettingsService::class)->systemHealth())->keyBy('label');
    expect($health['Environment & Debug']['status'])->toBe('warn')
        ->and($health['Environment & Debug']['value'])->toContain('production')
        ->and($health['Application URL']['value'])->toBe('https://env-app.test')
        ->and($health)->toHaveKey('Database Connection');
});

// ── 5. Announcements, System Health & DatabaseSettingsStore Parity ──

it('supports scheduled announcements, cache clearing, and DatabaseSettingsStore parity', function () {
    $admin = $this->createUser('super_admin');

    $this->actingAs($admin)
        ->postJson('/dashboard/settings/system', [
            'announcement_enabled'     => true,
            'announcement_message'     => 'Maintenance tonight at 23:00 UTC.',
            'announcement_variant'     => 'warning',
            'announcement_link_label'  => 'Status',
            'announcement_link_url'    => '/dashboard',
            'announcement_dismissible' => true,
        ])
        ->assertOk()
        ->assertJsonPath('crudSettings.announcement.message', 'Maintenance tonight at 23:00 UTC.')
        ->assertJsonPath('crudSettings.announcement.variant', 'warning');

    // Future-scheduled announcement is suppressed until starts_at
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/system', [
            'announcement_enabled'     => true,
            'announcement_message'     => 'Future release notice',
            'announcement_variant'     => 'info',
            'announcement_dismissible' => true,
            'announcement_starts_at'   => now()->addDays(2)->toDateTimeString(),
        ])
        ->assertOk()
        ->assertJsonPath('crudSettings.announcement', null);

    $this->actingAs($admin)
        ->postJson('/dashboard/settings/system/clear-cache')
        ->assertOk();

    // Run publishable migration stub & verify DatabaseSettingsStore parity
    $migration = require __DIR__ . '/../../stubs/migrations/create_crud_settings_table.php.stub';
    $migration->up();

    $dbStore = new DatabaseSettingsStore();
    $dbStore->putGroup('general', ['site_name' => 'DB Backed App', 'timezone' => 'UTC']);
    expect($dbStore->getGroup('general')['site_name'])->toBe('DB Backed App');

    $dbStore->flushCache();
    expect($dbStore->getGroup('general')['site_name'])->toBe('DB Backed App');

    $dbStore->forgetGroup('general');
    expect($dbStore->getGroup('general'))->toBe([]);
});

// ── 5b. Dedicated SEO & Social Sharing (`/dashboard/settings/seo`) ──

it('saves Open Graph & Twitter Card settings under /seo, preserves legacy fallbacks, isolates resets, and renders @crudSeo / @crudTheme tags', function () {
    Storage::fake('public');
    $admin = $this->createUser('super_admin');

    // Seed a host default image outside `crud-seo/` to verify it is NEVER deleted on replace/remove/reset
    Storage::disk('public')->put('seed/default-og.webp', 'seeded-image-bytes');

    // Legacy `defaults.system` SEO keys remain seamlessly supported as fallback
    config()->set('crud.settings.defaults.system', [
        'og_site_name' => 'Legacy Site Name',
    ]);
    config()->set('crud.settings.defaults.seo', [
        'robots_noindex' => false,
        'og_title'       => 'Default Campaign Share',
        'og_description' => 'Default campaign share description.',
        'og_image_path'  => 'seed/default-og.webp',
        'og_image_alt'   => 'Default Campaign Poster',
        'og_type'        => 'website',
        'twitter_card'   => 'summary_large_image',
    ]);

    // GET /dashboard/settings/seo returns hydrated values + og_image_url
    $this->actingAs($admin)
        ->getJson('/dashboard/settings/seo')
        ->assertOk()
        ->assertJsonPath('activeSection', 'seo')
        ->assertJsonPath('values.og_title', 'Default Campaign Share')
        ->assertJsonPath('values.og_site_name', 'Legacy Site Name');

    // Defaults render cleanly via @crudSeo with absolute og:image / twitter:image URLs
    $defaultSeo = Blade::render('@crudSeo');
    expect($defaultSeo)
        ->not->toContain('name="robots"')
        ->toContain('<meta property="og:type" content="website">')
        ->toContain('<meta property="og:site_name" content="Legacy Site Name">')
        ->toContain('<meta property="og:title" content="Default Campaign Share">')
        ->toContain('<meta property="og:description" content="Default campaign share description.">')
        ->toContain('property="og:image" content="http')
        ->toContain('seed/default-og.webp')
        ->toContain('<meta property="og:image:alt" content="Default Campaign Poster">')
        ->toContain('<meta name="twitter:card" content="summary_large_image">')
        ->toContain('<meta name="twitter:image" content="http');

    // Uploading a custom OG image under /seo replaces the stored path WITHOUT deleting the seeded default image
    $ogFile1 = UploadedFile::fake()->image('share-v1.png', 1200, 630);
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/seo', [
            'robots_noindex'   => false,
            'meta_description' => 'SEO search snippet description.',
            'og_title'         => 'Custom Social Title',
            'og_description'   => 'Custom social description for Facebook & X.',
            'og_image'         => $ogFile1,
            'og_image_alt'     => 'Custom Social Banner',
            'og_type'          => 'article',
            'og_site_name'     => 'Acme News',
            'og_url'           => 'https://acme.test/launch',
            'twitter_card'     => 'summary',
            'twitter_site'     => 'acmehqs', // should auto-normalize to @acmehqs
        ])
        ->assertOk()
        ->assertJsonPath('crudSettings.meta.ogTitle', 'Custom Social Title')
        ->assertJsonPath('crudSettings.meta.ogDescription', 'Custom social description for Facebook & X.')
        ->assertJsonPath('crudSettings.meta.ogImageAlt', 'Custom Social Banner')
        ->assertJsonPath('crudSettings.meta.ogType', 'article')
        ->assertJsonPath('crudSettings.meta.ogSiteName', 'Acme News')
        ->assertJsonPath('crudSettings.meta.ogUrl', 'https://acme.test/launch')
        ->assertJsonPath('crudSettings.meta.twitterCard', 'summary')
        ->assertJsonPath('crudSettings.meta.twitterSite', '@acmehqs');

    /** @var SettingsService $settings */
    $settings = app(SettingsService::class);
    $saved1   = $settings->group('seo');

    expect($saved1['og_image_path'])->toStartWith('crud-seo/');
    Storage::disk('public')->assertExists($saved1['og_image_path']);
    Storage::disk('public')->assertExists('seed/default-og.webp');

    // Resetting /system announcements MUST NOT touch /seo settings or uploaded OG image
    $this->actingAs($admin)
        ->deleteJson('/dashboard/settings/system')
        ->assertOk();

    expect($settings->group('seo')['og_title'])->toBe('Custom Social Title')
        ->and($settings->group('seo')['og_image_path'])->toBe($saved1['og_image_path']);
    Storage::disk('public')->assertExists($saved1['og_image_path']);

    // Both @crudTheme and @crudSeo emit the updated Open Graph + Twitter + Canonical tags
    $themeHead = Blade::render('@crudTheme');
    expect($themeHead)
        ->toContain('<meta name="description" content="SEO search snippet description.">')
        ->toContain('<link rel="canonical" href="https://acme.test/launch">')
        ->toContain('<meta property="og:type" content="article">')
        ->toContain('<meta property="og:site_name" content="Acme News">')
        ->toContain('<meta property="og:title" content="Custom Social Title">')
        ->toContain('<meta property="og:description" content="Custom social description for Facebook &amp; X.">')
        ->toContain('<meta property="og:url" content="https://acme.test/launch">')
        ->toContain($saved1['og_image_path'])
        ->toContain('<meta name="twitter:card" content="summary">')
        ->toContain('<meta name="twitter:site" content="@acmehqs">');

    // Replacing OG image deletes the previous managed upload under crud-seo/
    $oldOgPath = $saved1['og_image_path'];
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/seo', [
            'robots_noindex' => false,
            'og_image'       => UploadedFile::fake()->image('share-v2.png', 1200, 630),
        ])
        ->assertOk();

    $saved2 = $settings->group('seo');
    expect($saved2['og_image_path'])->not->toBe($oldOgPath);
    Storage::disk('public')->assertMissing($oldOgPath);
    Storage::disk('public')->assertExists($saved2['og_image_path']);

    // Explicit remove_og_image clears og_image_path and deletes the managed file
    $v2OgPath = $saved2['og_image_path'];
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/seo', [
            'robots_noindex'  => false,
            'remove_og_image' => true,
        ])
        ->assertOk()
        ->assertJsonPath('values.og_image_url', null);

    expect($settings->group('seo')['og_image_path'])->toBeNull();
    Storage::disk('public')->assertMissing($v2OgPath);

    // Resetting /seo restores the config default OG image without deleting seed/default-og.webp
    $this->actingAs($admin)
        ->deleteJson('/dashboard/settings/seo')
        ->assertOk()
        ->assertJsonPath('values.og_title', 'Default Campaign Share');

    expect($settings->group('seo')['og_image_path'])->toBe('seed/default-og.webp');
    Storage::disk('public')->assertExists('seed/default-og.webp');

    // Rejects invalid og_type or non-image og_image upload
    $this->actingAs($admin)
        ->postJson('/dashboard/settings/seo', [
            'og_type' => 'invalid_type',
        ])
        ->assertUnprocessable();

    $this->actingAs($admin)
        ->postJson('/dashboard/settings/seo', [
            'og_image' => UploadedFile::fake()->create('doc.pdf', 100, 'application/pdf'),
        ])
        ->assertUnprocessable();
});

// ── 6. Active Browser Sessions (`/dashboard/account/sessions`) ──

it('parses user agents, lists database sessions, enforces password confirmation, and revokes sessions cleanly', function () {
    /** @var BrowserSessionService $svc */
    $svc = app(BrowserSessionService::class);

    expect($svc->parseUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'))
        ->toBe(['platform' => 'macOS', 'browser' => 'Chrome', 'device_type' => 'desktop'])
        ->and($svc->parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'))
        ->toBe(['platform' => 'iOS', 'browser' => 'Safari', 'device_type' => 'mobile'])
        ->and($svc->parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'))
        ->toBe(['platform' => 'Windows', 'browser' => 'Edge', 'device_type' => 'desktop']);

    // Non-database driver degrades gracefully
    $user = $this->createUser('viewer');
    $user->forceFill(['password' => Hash::make('secret123')])->save();

    config()->set('session.driver', 'array');
    $this->actingAs($user)
        ->getJson('/dashboard/account/sessions')
        ->assertOk()
        ->assertJsonPath('supportsMultiSession', false)
        ->assertJsonCount(1, 'sessions');

    // Database session driver with multiple active devices
    Schema::create('sessions', function ($table) {
        $table->string('id')->primary();
        $table->foreignId('user_id')->nullable()->index();
        $table->string('ip_address', 45)->nullable();
        $table->text('user_agent')->nullable();
        $table->longText('payload');
        $table->integer('last_activity')->index();
    });
    config()->set('session.driver', 'database');
    app('session')->forgetDrivers();

    $currentId = \Illuminate\Support\Str::random(40);
    $mobileId  = \Illuminate\Support\Str::random(40);
    $laptopId  = \Illuminate\Support\Str::random(40);
    $cookie    = (string) config('session.cookie', 'laravel_session');
    $payload   = base64_encode(serialize([]));

    DB::table('sessions')->insert([
        [
            'id'            => $currentId,
            'user_id'       => $user->id,
            'ip_address'    => '10.0.0.1',
            'user_agent'    => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0 Safari/537.36',
            'payload'       => $payload,
            'last_activity' => time(),
        ],
        [
            'id'            => $mobileId,
            'user_id'       => $user->id,
            'ip_address'    => '10.0.0.2',
            'user_agent'    => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile Safari/604.1',
            'payload'       => $payload,
            'last_activity' => time() - 120,
        ],
        [
            'id'            => $laptopId,
            'user_id'       => $user->id,
            'ip_address'    => '10.0.0.3',
            'user_agent'    => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/132.0',
            'payload'       => $payload,
            'last_activity' => time() - 360,
        ],
    ]);

    $this->actingAs($user)
        ->withCredentials()
        ->withCookie($cookie, $currentId)
        ->getJson('/dashboard/account/sessions')
        ->assertOk()
        ->assertJsonPath('supportsMultiSession', true)
        ->assertJsonCount(3, 'sessions')
        ->assertJsonPath('sessions.0.is_current_device', true);

    // Wrong password rejected with 422
    $this->actingAs($user)
        ->withCredentials()
        ->withCookie($cookie, $currentId)
        ->deleteJson("/dashboard/account/sessions/{$mobileId}", ['password' => 'wrong'])
        ->assertUnprocessable();

    // Revoking current device blocked with 422
    $this->actingAs($user)
        ->withCredentials()
        ->withCookie($cookie, $currentId)
        ->deleteJson("/dashboard/account/sessions/{$currentId}", ['password' => 'secret123'])
        ->assertUnprocessable();

    // Single-session revoke removes mobile session cleanly
    $this->actingAs($user)
        ->withCredentials()
        ->withCookie($cookie, $currentId)
        ->deleteJson("/dashboard/account/sessions/{$mobileId}", ['password' => 'secret123'])
        ->assertOk()
        ->assertJsonPath('revoked', true);

    expect(DB::table('sessions')->where('id', $mobileId)->exists())->toBeFalse()
        ->and(DB::table('sessions')->where('id', $laptopId)->exists())->toBeTrue();

    // Bulk logout other sessions removes remaining non-current devices
    $this->actingAs($user)
        ->withCredentials()
        ->withCookie($cookie, $currentId)
        ->deleteJson('/dashboard/account/sessions', ['password' => 'secret123'])
        ->assertOk()
        ->assertJsonPath('revoked', 1);

    expect(DB::table('sessions')->where('id', $laptopId)->exists())->toBeFalse()
        ->and(DB::table('sessions')->where('id', $currentId)->exists())->toBeTrue();
});

// ── 7. CLI Installer (`crud:install --settings`) & `crud:doctor` ──

it('wires Phase 4 App Settings Hub, account route shift, sessions page, logo & auth layout idempotently', function () {
    File::ensureDirectoryExists(app_path('Http/Middleware'));
    File::ensureDirectoryExists(base_path('routes'));
    File::ensureDirectoryExists(resource_path('js/layouts/settings'));
    File::ensureDirectoryExists(resource_path('js/components'));
    File::ensureDirectoryExists(resource_path('js/pages/settings'));

    File::put(app_path('Http/Middleware/HandleInertiaRequests.php'), <<<'PHP'
<?php
namespace App\Http\Middleware;
use Illuminate\Http\Request;
use Inertia\Middleware;
use NagibMahfuj\Crud\Support\NavBuilder;
class HandleInertiaRequests extends Middleware {
    public function share(Request $request): array {
        return [
            ...parent::share($request),
            'navGroups' => fn () => NavBuilder::filter([
                [
                    'title' => 'Settings',
                    'items' => [
                        [
                            'title' => 'Settings',
                            'icon'  => 'Settings',
                            'items' => [
                                ['title' => 'Profile',    'href' => '/settings/profile',    'icon' => 'User'],
                                ['title' => 'Security',   'href' => '/settings/security',   'icon' => 'Shield'],
                                ['title' => 'Appearance', 'href' => '/settings/appearance', 'icon' => 'Sparkles'],
                            ],
                        ],
                    ],
                ],
            ], $request->user()),
        ];
    }
}
PHP);

    File::put(base_path('routes/settings.php'), <<<'PHP'
<?php
use Illuminate\Support\Facades\Route;
Route::redirect('settings', '/settings/profile');
Route::get('settings/profile', fn () => 'profile')->name('profile.edit');
Route::get('settings/security', fn () => 'security')->name('security.edit');
Route::inertia('settings/appearance', 'settings/appearance')->name('appearance.edit');
PHP);

    File::put(resource_path('js/layouts/settings/layout.tsx'), "const sidebarNavItems = [];\nexport default function SettingsLayout({ children }: any) { return <div>{children}</div>; }\n");
    File::ensureDirectoryExists(resource_path('js/components/ui'));
    File::put(resource_path('js/components/app-logo.tsx'), "import AppLogoIcon from '@/components/app-logo-icon';\nexport default function AppLogo() { return <AppLogoIcon />; }\n");
    File::put(resource_path('js/components/ui/sonner.tsx'), "import { Toaster as Sonner, type ToasterProps } from 'sonner';\nexport function Toaster({ ...props }: ToasterProps) {\n    return <Sonner position=\"bottom-right\" {...props} />;\n}\n");
    File::put(resource_path('js/layouts/auth-layout.tsx'), "import AuthLayoutTemplate from '@/layouts/auth/auth-simple-layout';\nexport default function AuthLayout({ children }: any) { return <AuthLayoutTemplate>{children}</AuthLayoutTemplate>; }\n");
    File::put(resource_path('js/app.tsx'), "import { createInertiaApp } from '@inertiajs/react';\ncreateInertiaApp({ layout: (name) => name.startsWith('settings/') ? [] : null });\n");

    $this->artisan('crud:install', [
        '--settings'  => true,
        '--no-assets' => true,
        '--force'     => true,
    ])->assertSuccessful();

    expect(File::exists(resource_path('js/pages/Dashboard/Settings/General.tsx')))->toBeTrue()
        ->and(File::exists(resource_path('js/pages/Dashboard/Settings/Branding.tsx')))->toBeTrue()
        ->and(File::exists(resource_path('js/pages/Dashboard/Settings/Seo.tsx')))->toBeTrue()
        ->and(File::exists(resource_path('js/pages/Dashboard/Settings/Mail.tsx')))->toBeTrue()
        ->and(File::exists(resource_path('js/pages/Dashboard/Settings/System.tsx')))->toBeTrue()
        ->and(File::exists(resource_path('js/pages/settings/sessions.tsx')))->toBeTrue()
        ->and(File::get(config_path('crud.php')))->toContain("'enabled'            => true")
        ->and(File::get(base_path('routes/settings.php')))
            ->toContain("Route::get('dashboard/account/profile'")
            ->toContain("Route::redirect('settings/profile', '/dashboard/account/profile')")
        ->and(File::get(resource_path('js/layouts/settings/layout.tsx')))->toContain('CrudSettingsLayout')
        ->and(File::get(resource_path('js/components/app-logo.tsx')))->toContain('CrudAppLogo')
        ->and(File::get(resource_path('js/layouts/auth-layout.tsx')))->toContain('CrudAuthLayout')
        ->and(File::get(resource_path('js/components/ui/sonner.tsx')))
            ->toContain('useCrudToastConfig')
            ->toContain('position={toastConfig.position}')
            ->toContain('duration={toastConfig.duration}')
        ->and(File::get(app_path('Http/Middleware/HandleInertiaRequests.php')))
            ->toContain("'crudSettings'")
            ->toContain('/dashboard/settings/general')
            ->toContain('/dashboard/account/sessions');

    // Doctor reports App Settings Hub & Browser Sessions routes
    $this->artisan('crud:doctor')
        ->assertSuccessful()
        ->expectsOutputToContain('App Settings Hub')
        ->expectsOutputToContain('Browser Sessions Route');
});

// ── 8. Cached DatabaseThemeStore + Unified `--storage=database` Installer ──

it('caches DatabaseThemeStore reads, clears cache without deleting rows, and shares crud_settings table cleanly', function () {
    if (!Schema::hasTable('crud_settings')) {
        Schema::create('crud_settings', function ($table) {
            $table->id();
            $table->string('group', 64)->index();
            $table->string('key', 128);
            $table->longText('value')->nullable();
            $table->timestamps();
            $table->unique(['group', 'key']);
        });
    }

    $themeStore = new \NagibMahfuj\Crud\Support\DatabaseThemeStore();
    $themeStore->put(['palette' => 'ocean', 'color_preset' => 'emerald', 'font' => 'urbanist']);

    expect(DB::table('crud_settings')->where('group', 'theme')->count())->toBe(3);

    // Warm cache should serve reads with ZERO database queries
    DB::flushQueryLog();
    DB::enableQueryLog();
    $cached = $themeStore->get();
    $queries = DB::getQueryLog();
    DB::disableQueryLog();

    expect($cached)->toBe(['palette' => 'ocean', 'color_preset' => 'emerald', 'font' => 'urbanist'])
        ->and($queries)->toHaveCount(0);

    // Direct DB change is invisible until flushCache(), then immediately visible
    DB::table('crud_settings')
        ->where('group', 'theme')
        ->where('key', 'palette')
        ->update(['value' => json_encode('midnight')]);

    expect($themeStore->get()['palette'])->toBe('ocean');

    // SettingsService::clearAllCaches() flushes BOTH DatabaseSettingsStore and DatabaseThemeStore caches
    app()->instance(\NagibMahfuj\Crud\Contracts\ThemeStore::class, $themeStore);
    app(SettingsService::class)->clearAllCaches();

    expect($themeStore->get()['palette'])->toBe('midnight');

    // System health reports Database + Cache for Theme Store
    $health = collect(app(SettingsService::class)->systemHealth())->keyBy('label');
    expect($health['Theme Store']['value'])->toContain('Database + Cache');

    // Forget removes DB rows + cache
    $themeStore->forget();
    expect(DB::table('crud_settings')->where('group', 'theme')->count())->toBe(0)
        ->and($themeStore->get())->toBe([]);
});

it('wires --storage=database in crud:install for both Theme & App Settings and publishes crud_settings migration idempotently', function () {
    // Clean any previously published crud_settings migration in testbench skeleton
    foreach (glob(database_path('migrations/*_create_crud_settings_table.php')) ?: [] as $m) {
        File::delete($m);
    }

    $this->artisan('crud:install', [
        '--shell'     => true,
        '--settings'  => true,
        '--storage'   => 'database',
        '--no-assets' => true,
        '--force'     => true,
    ])->assertSuccessful();

    $configContent = File::get(config_path('crud.php'));
    $migrations    = glob(database_path('migrations/*_create_crud_settings_table.php')) ?: [];

    expect($configContent)
        ->toContain("env('CRUD_THEME_STORE', 'database')")
        ->toContain("env('CRUD_SETTINGS_STORE', 'database')")
        ->and($migrations)->toHaveCount(1);

    // Running again without --force stays idempotent (no duplicate migration file)
    $this->artisan('crud:install', [
        '--shell'     => true,
        '--settings'  => true,
        '--storage'   => 'database',
        '--no-assets' => true,
    ])->assertSuccessful();

    expect(glob(database_path('migrations/*_create_crud_settings_table.php')) ?: [])->toHaveCount(1);

    // Cleanup testbench migration
    foreach (glob(database_path('migrations/*_create_crud_settings_table.php')) ?: [] as $m) {
        File::delete($m);
    }
});
