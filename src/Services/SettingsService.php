<?php

namespace NagibMahfuj\Crud\Services;

use Carbon\CarbonInterface;
use DateTimeZone;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use NagibMahfuj\Crud\Contracts\RoleResolver;
use NagibMahfuj\Crud\Contracts\SettingsStore;
use NagibMahfuj\Crud\Contracts\ThemeStore;
use NagibMahfuj\Crud\Support\DatabaseSettingsStore;
use NagibMahfuj\Crud\Support\DatabaseThemeStore;
use NagibMahfuj\Crud\Support\FileSettingsStore;
use NagibMahfuj\Crud\Support\FileThemeStore;
use NagibMahfuj\Crud\Support\NavBuilder;

/**
 * Central App Settings engine powering the opt-in `/dashboard/settings/*` Hub,
 * runtime mail/timezone/CRUD defaults, safe encrypted secret storage, branding
 * uploads, and public Inertia shared props.
 */
class SettingsService
{
    public const EDITABLE_GROUPS = [
        'general',
        'branding',
        'seo',
        'crud_defaults',
        'uploads',
        'mail',
        'security',
        'system',
    ];

    public const DATE_FORMATS = [
        'd M, Y',
        'M d, Y',
        'Y-m-d',
        'd-m-Y',
        'd/m/Y',
        'm/d/Y',
        'm.d.y',
        'Y/m/d',
    ];

    public const TIME_FORMATS = [
        'h:i A',
        'h:i:s A',
        'H:i',
        'H:i:s',
    ];

    public const CURRENCY_POSITIONS = ['before', 'after'];

    public const AUTH_LAYOUTS = ['split-left', 'split-right', 'card', 'simple'];

    public const AUTH_FALLBACK_STYLES = [
        'gradient-brand',
        'gradient-dark',
        'mesh-subtle',
        'solid-primary',
    ];

    public const IMPORT_EXPORT_FORMATS = ['csv', 'xlsx'];

    public const BULK_ACTION_STYLES = ['inline', 'floating'];

    public const ROW_ACTION_STYLES = ['inline', 'dropdown'];

    public const PAGINATION_POSITIONS = ['inline', 'sticky'];

    public const TOGGLE_STYLES = ['checkbox', 'switch'];

    public const TOAST_POSITIONS = [
        'top-center',
        'top-right',
        'top-left',
        'bottom-right',
        'bottom-center',
        'bottom-left',
    ];

    public const IMPORT_MODES = ['auto', 'sync', 'queued'];

    public const MAILERS = [
        'smtp',
        'resend',
        'postmark',
        'mailgun',
        'ses',
        'sendmail',
        'log',
        'array',
    ];

    public const MAIL_ENCRYPTIONS = ['tls', 'ssl', 'none'];

    public const DELETE_CONFIRM_MODES = ['simple', 'typed_keyword', 'record_label'];

    public const ANNOUNCEMENT_VARIANTS = ['info', 'warning', 'success', 'destructive'];

    public const OG_TYPES = ['website', 'article', 'product', 'profile'];

    public const TWITTER_CARDS = ['summary_large_image', 'summary'];

    /**
     * Branding & Auth image slots mapped to `[storage_subdirectory, max_kb, allowed_mimes]`.
     *
     * @var array<string, array{dir: string, max_kb: int, mimes: string}>
     */
    public const IMAGE_SLOTS = [
        'logo_path'              => ['dir' => 'crud-branding', 'max_kb' => 2048, 'mimes' => 'jpg,jpeg,png,webp,svg'],
        'logo_dark_path'         => ['dir' => 'crud-branding', 'max_kb' => 2048, 'mimes' => 'jpg,jpeg,png,webp,svg'],
        'sidebar_icon_path'      => ['dir' => 'crud-branding', 'max_kb' => 2048, 'mimes' => 'jpg,jpeg,png,webp,svg'],
        'favicon_path'           => ['dir' => 'crud-branding', 'max_kb' => 2048, 'mimes' => 'ico,png,svg,jpg,jpeg,webp'],
        'notification_icon_path' => ['dir' => 'crud-branding', 'max_kb' => 1024, 'mimes' => 'png,jpg,jpeg,webp,ico'],
        'default_image_path'     => ['dir' => 'crud-branding', 'max_kb' => 2048, 'mimes' => 'jpg,jpeg,png,webp'],
        'auth_image_path'        => ['dir' => 'crud-auth',     'max_kb' => 2048, 'mimes' => 'jpg,jpeg,png,webp'],
    ];

    /**
     * SEO & Social Sharing image slots stored under the `seo` group.
     *
     * @var array<string, array{dir: string, max_kb: int, mimes: string}>
     */
    public const SEO_IMAGE_SLOTS = [
        'og_image_path' => ['dir' => 'crud-seo', 'max_kb' => 4096, 'mimes' => 'jpg,jpeg,png,webp'],
    ];

    /**
     * @deprecated Use SEO_IMAGE_SLOTS instead. Retained for backwards compatibility.
     *
     * @var array<string, array{dir: string, max_kb: int, mimes: string}>
     */
    public const SYSTEM_IMAGE_SLOTS = self::SEO_IMAGE_SLOTS;

    /**
     * Keys owned by the `seo` group (used for seamless fallback from legacy `system` entries).
     *
     * @var array<int, string>
     */
    protected const SEO_KEYS = [
        'meta_description',
        'og_title',
        'og_description',
        'og_image_path',
        'og_image_alt',
        'og_type',
        'og_site_name',
        'og_url',
        'twitter_card',
        'twitter_site',
        'robots_noindex',
    ];

    /**
     * Secret fields in the `mail` group: `plain_input_key => encrypted_storage_key`.
     *
     * @var array<string, string>
     */
    public const MAIL_SECRET_FIELDS = [
        'password'       => 'password_encrypted',
        'resend_key'     => 'resend_key_encrypted',
        'postmark_token' => 'postmark_token_encrypted',
        'mailgun_secret' => 'mailgun_secret_encrypted',
        'ses_secret'     => 'ses_secret_encrypted',
    ];

    protected ?string $appliedMailVersion = null;

    /** @var array<string, mixed>|null */
    protected ?array $baselineMailConfig = null;

    protected ?string $baselineAppTimezone = null;

    public function __construct(
        protected SettingsStore $store,
        protected RoleResolver $roles,
    ) {
    }

    public function isEnabled(): bool
    {
        return (bool) config('crud.settings.enabled', false);
    }

    public function routePrefix(): string
    {
        return '/' . trim((string) config('crud.settings.route_prefix', '/dashboard/settings'), '/');
    }

    public function disk(): string
    {
        return (string) config('crud.settings.disk', 'public');
    }

    /**
     * Whether the given user can manage global App Settings.
     */
    public function canManage(?Authenticatable $user): bool
    {
        if (!$user) {
            return false;
        }

        $ability = config('crud.settings.manage_ability');
        if (is_string($ability) && $ability !== '') {
            return Gate::forUser($user)->allows($ability);
        }

        $allowedRoles = (array) config('crud.settings.manage_roles', ['super_admin']);
        if (empty($allowedRoles)) {
            return false;
        }

        return $this->roles->hasRole($user, $allowedRoles);
    }

    /**
     * Dot-notation getter, e.g. `CrudSettings::get('general.site_name')`.
     */
    public function get(string $dotKey, mixed $default = null): mixed
    {
        if (!str_contains($dotKey, '.')) {
            return in_array($dotKey, self::EDITABLE_GROUPS, true)
                ? $this->group($dotKey)
                : $default;
        }

        [$group, $key] = explode('.', $dotKey, 2);
        $values        = $this->group($group);

        return array_key_exists($key, $values) ? $values[$key] : $default;
    }

    /**
     * Retrieve a single sanitized setting group (defaults merged with stored overrides).
     *
     * @return array<string, mixed>
     */
    public function group(string $group): array
    {
        $defaults = $this->groupDefaults($group);
        $stored   = $this->store->getGroup($group);

        // Seamless backwards-compatible fallback for legacy keys previously stored under `system`
        if ($group === 'seo' && empty($stored)) {
            $legacy = array_intersect_key($this->store->getGroup('system'), array_flip(self::SEO_KEYS));
            if (!empty($legacy)) {
                return $this->sanitizeGroup('seo', array_merge($defaults, $legacy));
            }
        } elseif ($group === 'general') {
            $legacyLinks = array_intersect_key($this->store->getGroup('system'), array_flip(['support_url', 'docs_url']));
            if (!empty($legacyLinks)) {
                $defaults = array_merge($defaults, $legacyLinks);
            }
        }

        if (empty($stored)) {
            return $defaults;
        }

        return $this->sanitizeGroup($group, array_merge($defaults, $stored));
    }

    /**
     * Retrieve all sanitized setting groups.
     *
     * @return array<string, array<string, mixed>>
     */
    public function all(): array
    {
        $out = [];
        foreach (self::EDITABLE_GROUPS as $group) {
            $out[$group] = $this->group($group);
        }

        return $out;
    }

    /**
     * Save validated input, optional uploaded image files, and optional remove flags for a group.
     *
     * @param  array<string, mixed>  $input
     * @param  array<string, UploadedFile>  $uploadedFiles
     * @param  array<string, bool>  $removeFlags
     * @return array<string, mixed>
     */
    public function saveGroup(
        string $group,
        array $input,
        array $uploadedFiles = [],
        array $removeFlags = []
    ): array {
        if (!in_array($group, self::EDITABLE_GROUPS, true)) {
            throw new \InvalidArgumentException("Unsupported settings group [{$group}].");
        }

        $current = $this->group($group);
        $merged  = array_merge($current, $input);

        if ($group === 'branding') {
            $merged = $this->processImageSlots(self::IMAGE_SLOTS, $current, $merged, $uploadedFiles, $removeFlags);
        } elseif ($group === 'seo') {
            $merged = $this->processImageSlots(self::SEO_IMAGE_SLOTS, $current, $merged, $uploadedFiles, $removeFlags);
        } elseif ($group === 'mail') {
            $merged = $this->processMailSecrets($current, $merged, $removeFlags);
        } elseif ($group === 'system') {
            $prevMsg = (string) ($current['announcement_message'] ?? '');
            $nextMsg = (string) ($merged['announcement_message'] ?? '');
            if ($nextMsg !== $prevMsg || empty($merged['announcement_id'])) {
                $merged['announcement_id'] = 'ann_' . substr(md5($nextMsg . '|' . microtime(true)), 0, 10);
            }
        }

        $sanitized = $this->sanitizeGroup($group, $merged);
        $this->store->putGroup($group, $sanitized);

        if ($group === 'mail') {
            $this->appliedMailVersion = null;
            $this->applyRuntimeMailConfig(force: true);
        } elseif ($group === 'general') {
            $this->applyRuntimeTimezoneIfEnabled();
        }

        return $sanitized;
    }

    /**
     * Reset a group to defaults and clean up any stored files belonging to that group.
     *
     * @return array<string, mixed>
     */
    public function resetGroup(string $group): array
    {
        if (!in_array($group, self::EDITABLE_GROUPS, true)) {
            throw new \InvalidArgumentException("Unsupported settings group [{$group}].");
        }

        if ($group === 'branding') {
            $current = $this->group('branding');
            foreach (self::IMAGE_SLOTS as $slot => $meta) {
                $this->deleteManagedFile($current[$slot] ?? null, $meta['dir']);
            }
        } elseif ($group === 'seo') {
            $current = $this->group('seo');
            foreach (self::SEO_IMAGE_SLOTS as $slot => $meta) {
                $this->deleteManagedFile($current[$slot] ?? null, $meta['dir']);
            }
        }

        $this->store->forgetGroup($group);

        if ($group === 'mail') {
            $this->appliedMailVersion = null;
            $this->restoreBaselineMailConfig();
        } elseif ($group === 'general') {
            $this->applyRuntimeTimezoneIfEnabled();
        }

        return $this->group($group);
    }

    /**
     * Flush both App Settings and Global Theme caches cleanly.
     */
    public function clearAllCaches(): void
    {
        $this->store->flushCache();
        $this->appliedMailVersion = null;

        if (app()->bound(ThemeStore::class)) {
            $themeStore = app(ThemeStore::class);
            if (method_exists($themeStore, 'flushCache')) {
                $themeStore->flushCache();
            } else {
                // Fallback for older custom ThemeStore implementations
                $key = 'crud.global_theme.' . md5(
                    method_exists($themeStore, 'storageFilePath')
                        ? (string) $themeStore->storageFilePath()
                        : ''
                );
                \Illuminate\Support\Facades\Cache::forget($key);
            }
        }
    }

    // ── Timezone, Formatting & Currency Helpers ──────────────

    /**
     * Configured display timezone (always valid IANA identifier, defaults to UTC / app.timezone).
     */
    public function timezone(): string
    {
        $tz = (string) ($this->group('general')['timezone'] ?? 'UTC');

        return in_array($tz, DateTimeZone::listIdentifiers(), true) ? $tz : 'UTC';
    }

    /**
     * Format a date/timestamp in the configured App Timezone & Date Format.
     */
    public function formatDate(mixed $value, ?string $format = null): ?string
    {
        $carbon = $this->toCarbon($value);
        if (!$carbon) {
            return null;
        }

        $fmt = $format ?? (string) $this->group('general')['date_format'];

        return $carbon->copy()->timezone($this->timezone())->format($fmt);
    }

    /**
     * Format a datetime/timestamp in the configured App Timezone, Date Format & Time Format.
     */
    public function formatDateTime(mixed $value, ?string $format = null): ?string
    {
        $carbon = $this->toCarbon($value);
        if (!$carbon) {
            return null;
        }

        $general = $this->group('general');
        $fmt     = $format ?? ($general['date_format'] . ' ' . $general['time_format']);

        return $carbon->copy()->timezone($this->timezone())->format($fmt);
    }

    /**
     * Convert a local `YYYY-MM-DD` date string (in the configured App Timezone)
     * into `[startUtc, endUtc]` SQL datetime bounds for accurate date filtering.
     *
     * @return array{0: string, 1: string}
     */
    public function dateFilterUtcBounds(string $dateYmd): array
    {
        $tz         = $this->timezone();
        $storageTz  = (string) config('app.timezone', 'UTC');
        $startLocal = Carbon::createFromFormat('Y-m-d', $dateYmd, $tz)->startOfDay();
        $endLocal   = Carbon::createFromFormat('Y-m-d', $dateYmd, $tz)->endOfDay();

        return [
            $startLocal->copy()->timezone($storageTz)->format('Y-m-d H:i:s'),
            $endLocal->copy()->timezone($storageTz)->format('Y-m-d H:i:s'),
        ];
    }

    /**
     * Opt-in runtime PHP timezone application (OFF by default to keep DB timestamps in UTC).
     */
    public function applyRuntimeTimezoneIfEnabled(): void
    {
        if (!$this->isEnabled() || !config('crud.settings.apply_php_timezone', false)) {
            return;
        }

        $this->baselineAppTimezone ??= (string) config('app.timezone', 'UTC');

        $tz = $this->timezone();
        config(['app.timezone' => $tz]);
        @date_default_timezone_set($tz);
    }

    // ── 3-Tier CRUD Defaults Precedence Helpers ──────────────

    /**
     * Resolve a CRUD default following strict 3-tier precedence:
     *   1. Explicit controller `resourceConfig()` key (always wins)
     *   2. Saved App Settings (`crud_defaults` group)
     *   3. Static `config/crud.php` / fallback default
     */
    public function resolveCrudDefault(string $key, ?array $resourceConfig = null, mixed $fallback = null): mixed
    {
        if (is_array($resourceConfig) && array_key_exists($key, $resourceConfig) && $resourceConfig[$key] !== null) {
            return $resourceConfig[$key];
        }

        if ($this->isEnabled()) {
            $defaults = $this->group('crud_defaults');
            if (array_key_exists($key, $defaults) && $defaults[$key] !== null) {
                return $defaults[$key];
            }
        }

        return $fallback;
    }

    /**
     * Resolve Show-page max visible header actions (`resourceConfig()['show_actions_max_visible']` → App Settings → config).
     * Returns `null` when all actions should render inline without collapsing into a "More" dropdown.
     */
    public function resolveShowActionsMaxVisible(?array $resourceConfig = null): ?int
    {
        $normalize = static function (mixed $val): ?int {
            if ($val === null || $val === false || $val === '' || $val === 'all') {
                return null;
            }

            return is_numeric($val) ? max(0, min(10, (int) $val)) : 2;
        };

        if (is_array($resourceConfig) && array_key_exists('show_actions_max_visible', $resourceConfig)) {
            return $normalize($resourceConfig['show_actions_max_visible']);
        }

        if ($this->isEnabled()) {
            $defaults = $this->group('crud_defaults');
            if (array_key_exists('show_actions_max_visible', $defaults)) {
                return $normalize($defaults['show_actions_max_visible']);
            }
        }

        return $normalize(config('crud.show_actions_max_visible', 2));
    }

    /**
     * Resolve default import format (`resourceConfig()['import']['format']` → App Settings → config).
     */
    public function resolveImportFormat(?array $resourceConfig = null): string
    {
        $override = is_array($resourceConfig['import'] ?? null)
            ? ($resourceConfig['import']['format'] ?? null)
            : null;

        if (is_string($override) && in_array(strtolower($override), self::IMPORT_EXPORT_FORMATS, true)) {
            return strtolower($override);
        }

        if ($this->isEnabled()) {
            return (string) ($this->group('crud_defaults')['import_format'] ?? 'csv');
        }

        return (string) config('crud.default_import_format', 'csv');
    }

    /**
     * Resolve default export format (`resourceConfig()['export_format']` → App Settings → config).
     */
    public function resolveExportFormat(?array $resourceConfig = null): string
    {
        $override = $resourceConfig['export_format'] ?? null;

        if (is_string($override) && in_array(strtolower($override), self::IMPORT_EXPORT_FORMATS, true)) {
            return strtolower($override);
        }

        if ($this->isEnabled()) {
            return (string) ($this->group('crud_defaults')['export_format'] ?? 'csv');
        }

        return (string) config('crud.default_export_format', 'csv');
    }

    /**
     * Resolve destructive-delete confirmation defaults (`resourceConfig()['delete_confirm']` → Security Settings).
     *
     * @return array<string, mixed>|null
     */
    public function resolveDeleteConfirm(?array $resourceConfig = null): ?array
    {
        if (is_array($resourceConfig) && array_key_exists('delete_confirm', $resourceConfig)) {
            return is_array($resourceConfig['delete_confirm']) ? $resourceConfig['delete_confirm'] : null;
        }

        if (!$this->isEnabled()) {
            return null;
        }

        $sec  = $this->group('security');
        $mode = (string) ($sec['delete_confirm_mode'] ?? 'simple');

        if ($mode === 'typed_keyword') {
            $cfg = ['confirm_text' => (string) ($sec['delete_confirm_keyword'] ?: 'DELETE')];
            if (!empty($sec['delete_confirm_warning'])) {
                $cfg['warning'] = (string) $sec['delete_confirm_warning'];
            }

            return $cfg;
        }

        if ($mode === 'record_label') {
            $cfg = ['confirm_text' => '{label}'];
            if (!empty($sec['delete_confirm_warning'])) {
                $cfg['warning'] = (string) $sec['delete_confirm_warning'];
            }

            return $cfg;
        }

        return null;
    }

    /**
     * Reusable Laravel Password validation rule array honoring saved Security Settings.
     *
     * @return array<int, mixed>
     */
    public function passwordRules(): array
    {
        $sec  = $this->group('security');
        $rule = Password::min((int) ($sec['password_min_length'] ?? 8));

        if (!empty($sec['password_require_mixed_case'])) {
            $rule->mixedCase();
        }
        if (!empty($sec['password_require_numbers'])) {
            $rule->numbers();
        }
        if (!empty($sec['password_require_symbols'])) {
            $rule->symbols();
        }

        return ['required', 'string', $rule];
    }

    /**
     * Resolve effective runtime upload/import setting with `config/crud.php` ceiling guards.
     */
    public function uploadSetting(string $key, mixed $fallback = null): mixed
    {
        if ($this->isEnabled()) {
            $uploads = $this->group('uploads');
            if (array_key_exists($key, $uploads)) {
                return $uploads[$key];
            }
        }

        return $fallback;
    }

    // ── Encrypted Runtime Mail Override ──────────────────────

    /**
     * Apply saved Mail settings into Laravel's runtime config (never mutating `.env`).
     */
    public function applyRuntimeMailConfig(bool $force = false): void
    {
        if (!$this->isEnabled()) {
            return;
        }

        $version = $this->store->version();
        if (!$force && $this->appliedMailVersion === $version) {
            return;
        }

        $mail = $this->group('mail');

        if (empty($mail['override_enabled'])) {
            if ($force && $this->baselineMailConfig !== null) {
                $this->restoreBaselineMailConfig();
            }
            $this->appliedMailVersion = $version;

            return;
        }

        $this->captureBaselineMailConfig();
        $baseline = $this->currentBaselineMailConfig();

        $mailer = (string) $mail['mailer'];
        config(['mail.default' => $mailer]);

        if (!empty($mail['from_address'])) {
            config(['mail.from.address' => $mail['from_address']]);
        }
        if (!empty($mail['from_name'])) {
            config(['mail.from.name' => $mail['from_name']]);
        }
        if (!empty($mail['reply_to_address'])) {
            config(['mail.reply_to.address' => $mail['reply_to_address']]);
        }

        if ($mailer === 'smtp') {
            $enc              = $mail['encryption'] === 'none' ? null : $mail['encryption'];
            $baselineSmtp     = (array) ($baseline['smtp'] ?? []);
            $baselineHost     = $this->cleanEnvString($baselineSmtp['host'] ?? null);
            $baselineUsername = $this->cleanEnvString($baselineSmtp['username'] ?? null);
            $baselinePassword = $this->cleanEnvString($baselineSmtp['password'] ?? null);
            $overridePassword = $this->decryptSecret($mail['password_encrypted'] ?? null);

            // Preserve .env MAIL_PASSWORD when overriding other fields on the same SMTP server,
            // but never leak .env password to a different host or username.
            $effectivePassword = $overridePassword;
            if (
                $effectivePassword === null
                && $baselinePassword !== ''
                && $mail['host'] === $baselineHost
                && $mail['username'] === $baselineUsername
            ) {
                $effectivePassword = $baselinePassword;
            }

            config([
                'mail.mailers.smtp.host'       => $mail['host'] !== '' ? $mail['host'] : ($baselineHost !== '' ? $baselineHost : null),
                'mail.mailers.smtp.port'       => (int) ($mail['port'] ?: 587),
                'mail.mailers.smtp.encryption' => $enc,
                'mail.mailers.smtp.scheme'     => $enc === 'ssl' ? 'smtps' : ($enc === 'tls' ? 'smtp' : null),
                'mail.mailers.smtp.username'   => $mail['username'] !== '' ? $mail['username'] : null,
                'mail.mailers.smtp.password'   => $effectivePassword,
            ]);
        } elseif ($mailer === 'resend') {
            $key = $this->decryptSecret($mail['resend_key_encrypted'] ?? null);
            if ($key !== null && $key !== '') {
                config(['services.resend.key' => $key]);
            } elseif (isset($baseline['resend']['key'])) {
                config(['services.resend.key' => $baseline['resend']['key']]);
            }
        } elseif ($mailer === 'postmark') {
            $token = $this->decryptSecret($mail['postmark_token_encrypted'] ?? null);
            if ($token !== null && $token !== '') {
                config(['services.postmark.token' => $token, 'services.postmark.key' => $token]);
            } elseif (isset($baseline['postmark'])) {
                config(['services.postmark' => $baseline['postmark']]);
            }
        } elseif ($mailer === 'mailgun') {
            $baselineMg = (array) ($baseline['mailgun'] ?? []);
            $secret     = $this->decryptSecret($mail['mailgun_secret_encrypted'] ?? null);
            config([
                'services.mailgun.domain'   => $mail['mailgun_domain'] ?: ($baselineMg['domain'] ?? null),
                'services.mailgun.endpoint' => $mail['mailgun_endpoint'] ?: ($baselineMg['endpoint'] ?? 'api.mailgun.net'),
                'services.mailgun.secret'   => $secret ?? ($baselineMg['secret'] ?? null),
            ]);
        } elseif ($mailer === 'ses') {
            $baselineSes = (array) ($baseline['ses'] ?? []);
            $secret      = $this->decryptSecret($mail['ses_secret_encrypted'] ?? null);
            config([
                'services.ses.key'    => $mail['ses_key'] ?: ($baselineSes['key'] ?? null),
                'services.ses.secret' => $secret ?? ($baselineSes['secret'] ?? null),
                'services.ses.region' => $mail['ses_region'] ?: ($baselineSes['region'] ?? 'us-east-1'),
            ]);
        }

        // Purge resolved Laravel mailer instances so updated transport applies immediately
        try {
            if (app()->bound('mail.manager')) {
                Mail::purge($mailer);
            }
        } catch (\Throwable) {
            // Safe no-op during early boot or custom mail bindings
        }

        $this->appliedMailVersion = $version;
    }

    /**
     * Lightweight revision check called by Queue::before() so long-running workers pick up new mail credentials.
     */
    public function refreshRuntimeMailIfStale(): void
    {
        if (!$this->isEnabled()) {
            return;
        }

        if ($this->appliedMailVersion !== $this->store->version()) {
            $this->applyRuntimeMailConfig(force: true);
        }
    }

    /**
     * Masked mail representation sent ONLY to authorized admins on `/dashboard/settings/mail`.
     * NEVER includes plaintext or encrypted secrets.
     *
     * @return array<string, mixed>
     */
    public function maskedMailForFrontend(): array
    {
        $mail        = $this->group('mail');
        $envDefaults = $this->envMailDefaultsForFrontend();
        $hasStored   = !empty($this->store->getGroup('mail'));

        return [
            'override_enabled'    => (bool) $mail['override_enabled'],
            'has_stored_override' => $hasStored,
            'mailer'              => (string) $mail['mailer'],
            'host'                => (string) $mail['host'],
            'port'                => (int) $mail['port'],
            'encryption'          => (string) $mail['encryption'],
            'username'            => (string) $mail['username'],
            'has_password'        => !empty($mail['password_encrypted']),
            'from_address'        => (string) $mail['from_address'],
            'from_name'           => (string) $mail['from_name'],
            'reply_to_address'    => (string) $mail['reply_to_address'],
            'has_resend_key'      => !empty($mail['resend_key_encrypted']),
            'has_postmark_token'  => !empty($mail['postmark_token_encrypted']),
            'mailgun_domain'      => (string) $mail['mailgun_domain'],
            'mailgun_endpoint'    => (string) $mail['mailgun_endpoint'],
            'has_mailgun_secret'  => !empty($mail['mailgun_secret_encrypted']),
            'ses_key'             => (string) $mail['ses_key'],
            'has_ses_secret'      => !empty($mail['ses_secret_encrypted']),
            'ses_region'          => (string) $mail['ses_region'],
            'env_default_mailer'  => (string) $envDefaults['mailer'],
            'env_from_address'    => (string) $envDefaults['from_address'],
            'env_defaults'        => $envDefaults,
        ];
    }

    /**
     * Non-secret `.env` / Laravel config defaults for the `general` settings page.
     *
     * @return array<string, string>
     */
    public function generalEnvDefaults(): array
    {
        $baselineMail = $this->currentBaselineMailConfig();
        $rawLocale    = str_replace('_', '-', trim((string) config('app.faker_locale', 'en_US')));
        $numberLocale = preg_match('/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/', $rawLocale)
            ? $rawLocale
            : 'en-US';

        return [
            'site_name'     => (string) config('app.name', 'Laravel'),
            'site_email'    => $this->cleanEnvString($baselineMail['from_address'] ?? null),
            'timezone'      => $this->baselineAppTimezone ?? (string) config('app.timezone', 'UTC'),
            'number_locale' => $numberLocale,
        ];
    }

    // ── Diagnostics, Permissions Matrix & Navigation ─────────

    /**
     * Read-only summary of the active RoleResolver and configured `crud.resources` permission rules.
     *
     * @return array<string, mixed>
     */
    public function permissionsMatrix(): array
    {
        $resources = (array) config('crud.resources', []);
        $rows      = [];

        foreach ($resources as $key => $rules) {
            if (!is_array($rules)) {
                continue;
            }
            $rows[] = [
                'resource'    => (string) $key,
                'roles'       => array_values((array) ($rules['roles'] ?? [])),
                'read_only'   => array_values((array) ($rules['read_only'] ?? [])),
                'create_only' => array_values((array) ($rules['create_only'] ?? [])),
                'no_delete'   => is_bool($rules['no_delete'] ?? null)
                    ? ($rules['no_delete'] ? ['* (all)'] : [])
                    : array_values((array) ($rules['no_delete'] ?? [])),
            ];
        }

        return [
            'role_resolver'    => class_basename($this->roles),
            'manage_roles'     => array_values((array) config('crud.settings.manage_roles', ['super_admin'])),
            'read_only_roles'  => array_values((array) config('crud.read_only_roles', [])),
            'no_delete_roles'  => array_values((array) config('crud.no_delete_roles', [])),
            'resources'        => $rows,
        ];
    }

    /**
     * Live web-UI companion to `php artisan crud:doctor` displayed in Announcements & System.
     *
     * @return array<int, array{label: string, status: 'ok'|'warn'|'error', value: string, hint?: string}>
     */
    public function systemHealth(): array
    {
        $diskName       = $this->disk();
        $publicLinked   = file_exists(public_path('storage'));
        $diskConfigured = array_key_exists($diskName, (array) config('filesystems.disks', []));
        $diskWritable   = false;
        if ($diskConfigured) {
            try {
                $root         = config("filesystems.disks.{$diskName}.root");
                $diskWritable = is_string($root) ? (is_dir($root) ? is_writable($root) : is_writable(dirname($root))) : true;
            } catch (\Throwable) {
                $diskWritable = false;
            }
        }

        $mail       = $this->group('mail');
        $storeLabel = $this->store instanceof DatabaseSettingsStore
            ? 'Database + Cache (' . $this->store->table() . ')'
            : ($this->store instanceof FileSettingsStore
                ? 'JSON File + Cache'
                : class_basename($this->store));

        $themeStoreLabel = 'JSON File + Cache';
        if (app()->bound(ThemeStore::class)) {
            $themeStore      = app(ThemeStore::class);
            $themeStoreLabel = $themeStore instanceof DatabaseThemeStore
                ? 'Database + Cache (' . $themeStore->table() . ')'
                : ($themeStore instanceof FileThemeStore
                    ? 'JSON File + Cache'
                    : class_basename($themeStore));
        }

        $queueDriver = (string) config('queue.default', 'sync');
        $appEnv      = (string) config('app.env', 'production');
        $appDebug    = (bool) config('app.debug', false);
        $debugRisk   = $appEnv === 'production' && $appDebug;
        $envMail     = $this->envMailDefaultsForFrontend();

        return [
            [
                'label'  => 'PHP & Laravel',
                'status' => 'ok',
                'value'  => 'PHP ' . PHP_VERSION . ' • Laravel ' . app()->version(),
            ],
            [
                'label'  => 'Environment & Debug',
                'status' => $debugRisk ? 'warn' : 'ok',
                'value'  => $appEnv . ' • Debug ' . ($appDebug ? 'ON' : 'OFF'),
                'hint'   => $debugRisk ? 'Set APP_DEBUG=false in production.' : null,
            ],
            [
                'label'  => 'Application URL',
                'status' => 'ok',
                'value'  => (string) config('app.url', 'Not configured'),
            ],
            [
                'label'  => 'Database Connection',
                'status' => 'ok',
                'value'  => (string) config('database.default', 'sqlite'),
            ],
            [
                'label'  => 'Settings Store',
                'status' => 'ok',
                'value'  => $storeLabel,
            ],
            [
                'label'  => 'Theme Store',
                'status' => 'ok',
                'value'  => $themeStoreLabel,
            ],
            [
                'label'  => 'Public Storage Symlink',
                'status' => $publicLinked ? 'ok' : 'warn',
                'value'  => $publicLinked ? 'Linked (public/storage)' : 'Not linked',
                'hint'   => $publicLinked ? null : 'Run: php artisan storage:link',
            ],
            [
                'label'  => "Upload Disk ({$diskName})",
                'status' => ($diskConfigured && $diskWritable) ? 'ok' : 'error',
                'value'  => ($diskConfigured && $diskWritable) ? 'Configured & writable' : 'Unavailable or not writable',
            ],
            [
                'label'  => 'Active Mail Source',
                'status' => 'ok',
                'value'  => !empty($mail['override_enabled'])
                    ? 'App Settings (' . strtoupper((string) $mail['mailer']) . ')'
                    : '.env (' . strtoupper((string) $envMail['mailer']) . ')',
            ],
            [
                'label'  => 'Queue Connection',
                'status' => $queueDriver === 'sync' ? 'warn' : 'ok',
                'value'  => $queueDriver,
                'hint'   => $queueDriver === 'sync' ? 'Use database or redis queue for large background CSV imports.' : null,
            ],
            [
                'label'  => 'Cache Store',
                'status' => 'ok',
                'value'  => (string) config('cache.default', 'database'),
            ],
            [
                'label'  => 'Session Driver',
                'status' => config('session.driver') === 'database' ? 'ok' : 'warn',
                'value'  => (string) config('session.driver', 'file'),
                'hint'   => config('session.driver') === 'database' ? null : 'Set SESSION_DRIVER=database for multi-device Browser Sessions.',
            ],
        ];
    }

    /**
     * Build policy-filtered navigation groups for `<CrudSettingsLayout />`
     * combining built-in App Settings tabs + optional host `config('crud.settings.custom_groups')`.
     *
     * @return array<int, array<string, mixed>>
     */
    public function settingsNav(?Authenticatable $user): array
    {
        $prefix = $this->routePrefix();

        $builtIn = [
            [
                'title' => 'General',
                'items' => [
                    ['title' => 'General',             'href' => "{$prefix}/general",    'icon' => 'SlidersHorizontal'],
                    ['title' => 'Appearance',          'href' => "{$prefix}/appearance", 'icon' => 'Palette'],
                    ['title' => 'Branding & Identity', 'href' => "{$prefix}/branding",   'icon' => 'Image'],
                    ['title' => 'SEO & Social',        'href' => "{$prefix}/seo",        'icon' => 'Globe'],
                ],
            ],
            [
                'title' => 'Workspace',
                'items' => [
                    ['title' => 'CRUD & Tables',     'href' => "{$prefix}/crud-defaults", 'icon' => 'Table'],
                    ['title' => 'Uploads & Imports', 'href' => "{$prefix}/uploads",       'icon' => 'Upload'],
                    ['title' => 'Email & Mailer',    'href' => "{$prefix}/mail",          'icon' => 'Mail'],
                ],
            ],
            [
                'title' => 'Security & System',
                'items' => [
                    ['title' => 'Security & Access',      'href' => "{$prefix}/security", 'icon' => 'Shield'],
                    ['title' => 'Announcements & System', 'href' => "{$prefix}/system",   'icon' => 'Megaphone'],
                ],
            ],
        ];

        $customGroups = (array) config('crud.settings.custom_groups', []);
        $merged       = array_merge($builtIn, $customGroups);

        return NavBuilder::filter($merged, $user);
    }

    // ── Head SSR & Public Shared Inertia Props ───────────────

    /**
     * Render zero-FOUC `<head>` tags for custom Favicon, Admin SEO `robots_noindex`,
     * Meta Description, Open Graph (`og:*`), and Twitter/X Card (`twitter:*`) social sharing tags.
     * Automatically appended by `@crudTheme` when App Settings are enabled.
     */
    public function renderHeadHtml(): string
    {
        if (!$this->isEnabled()) {
            return '';
        }

        $tags     = [];
        $branding = $this->group('branding');

        $faviconUrl = $this->resolveFileUrl($branding['favicon_path'] ?? null);
        if ($faviconUrl !== null) {
            $safeUrl = htmlspecialchars($faviconUrl, ENT_QUOTES, 'UTF-8');
            $tags[]  = "<link rel=\"icon\" data-crud-favicon=\"true\" href=\"{$safeUrl}\">";
            $tags[]  = "<link rel=\"shortcut icon\" data-crud-favicon=\"true\" href=\"{$safeUrl}\">";
        }

        $seoHtml = $this->renderSeoHeadHtml();
        if ($seoHtml !== '') {
            $tags[] = $seoHtml;
        }

        return implode("\n", $tags);
    }

    /**
     * Render server-side SEO & Social Sharing `<meta>` tags (Meta Description, Robots,
     * Canonical URL, Open Graph `og:*`, and Twitter/X Card `twitter:*`).
     * Usable standalone via `@crudSeo` or automatically via `@crudTheme`.
     */
    public function renderSeoHeadHtml(): string
    {
        if (!$this->isEnabled()) {
            return '';
        }

        $escape  = static fn (string $v): string => htmlspecialchars($v, ENT_QUOTES, 'UTF-8');
        $general = $this->group('general');
        $seo     = $this->group('seo');
        $tags    = [];

        if (!empty($seo['robots_noindex'])) {
            $tags[] = '<meta name="robots" content="noindex, nofollow">';
        }

        $metaDesc = trim((string) ($seo['meta_description'] ?? ''));
        if ($metaDesc !== '') {
            $tags[] = '<meta name="description" content="' . $escape($metaDesc) . '">';
        }

        $ogTitle       = trim((string) ($seo['og_title'] ?? ''));
        $ogDescription = trim((string) ($seo['og_description'] ?? ''));
        $ogImageUrl    = $this->resolveAbsoluteFileUrl($seo['og_image_path'] ?? null);
        $ogImageAlt    = trim((string) ($seo['og_image_alt'] ?? ''));
        $ogType        = trim((string) ($seo['og_type'] ?? 'website')) ?: 'website';
        $ogSiteName    = trim((string) ($seo['og_site_name'] ?? ''));
        $ogUrl         = trim((string) ($seo['og_url'] ?? ''));
        $twitterCard   = trim((string) ($seo['twitter_card'] ?? 'summary_large_image')) ?: 'summary_large_image';
        $twitterSite   = trim((string) ($seo['twitter_site'] ?? ''));

        if ($ogUrl !== '') {
            $tags[] = '<link rel="canonical" href="' . $escape($ogUrl) . '">';
        }

        $hasSocialMeta = $ogTitle !== ''
            || $ogDescription !== ''
            || $ogImageUrl !== null
            || $ogSiteName !== ''
            || $ogUrl !== ''
            || $twitterSite !== '';

        if ($hasSocialMeta) {
            $siteName           = trim((string) ($general['site_name'] ?: config('app.name', 'Laravel')));
            $effectiveTitle     = $ogTitle !== '' ? $ogTitle : $siteName;
            $effectiveDesc      = $ogDescription !== '' ? $ogDescription : $metaDesc;
            $effectiveSiteName  = $ogSiteName !== '' ? $ogSiteName : $siteName;
            $effectiveUrl       = $ogUrl !== ''
                ? $ogUrl
                : (app()->runningInConsole() ? rtrim((string) config('app.url', ''), '/') : url()->current());

            $tags[] = '<meta property="og:type" content="' . $escape($ogType) . '">';
            if ($effectiveSiteName !== '') {
                $tags[] = '<meta property="og:site_name" content="' . $escape($effectiveSiteName) . '">';
            }
            if ($effectiveTitle !== '') {
                $tags[] = '<meta property="og:title" content="' . $escape($effectiveTitle) . '">';
            }
            if ($effectiveDesc !== '') {
                $tags[] = '<meta property="og:description" content="' . $escape($effectiveDesc) . '">';
            }
            if ($effectiveUrl !== '') {
                $tags[] = '<meta property="og:url" content="' . $escape($effectiveUrl) . '">';
            }
            if ($ogImageUrl !== null) {
                $tags[] = '<meta property="og:image" content="' . $escape($ogImageUrl) . '">';
                if ($ogImageAlt !== '') {
                    $tags[] = '<meta property="og:image:alt" content="' . $escape($ogImageAlt) . '">';
                }
            }

            $tags[] = '<meta name="twitter:card" content="' . $escape($twitterCard) . '">';
            if ($twitterSite !== '') {
                $tags[] = '<meta name="twitter:site" content="' . $escape($twitterSite) . '">';
            }
            if ($effectiveTitle !== '') {
                $tags[] = '<meta name="twitter:title" content="' . $escape($effectiveTitle) . '">';
            }
            if ($effectiveDesc !== '') {
                $tags[] = '<meta name="twitter:description" content="' . $escape($effectiveDesc) . '">';
            }
            if ($ogImageUrl !== null) {
                $tags[] = '<meta name="twitter:image" content="' . $escape($ogImageUrl) . '">';
                if ($ogImageAlt !== '') {
                    $tags[] = '<meta name="twitter:image:alt" content="' . $escape($ogImageAlt) . '">';
                }
            }
        }

        return implode("\n", $tags);
    }

    /**
     * Public, safe-to-share Inertia prop (`crudSettings`) consumed by `<CrudAppLogo />`,
     * `<CrudAuthLayout />`, `<CrudAnnouncementBanner />`, `ResourceIndex`, `ResourceShow`,
     * and `useCrudSettings()`. NEVER exposes mail secrets or private server details.
     *
     * @return array<string, mixed>
     */
    public function sharedProps(?Authenticatable $user = null): array
    {
        $general      = $this->group('general');
        $branding     = $this->group('branding');
        $seo          = $this->group('seo');
        $crudDefaults = $this->group('crud_defaults');
        $security     = $this->group('security');
        $system       = $this->group('system');

        $siteName = (string) ($general['site_name'] ?: config('app.name', 'Laravel'));

        return [
            'enabled'         => $this->isEnabled(),
            'canManage'       => $this->canManage($user),
            'settingsBaseUrl' => $this->routePrefix(),
            'general'         => [
                'siteName'          => $siteName,
                'copyrightText'     => (string) $general['copyright_text'],
                'copyrightRendered' => $this->renderCopyright((string) $general['copyright_text'], $siteName),
                'siteEmail'         => (string) $general['site_email'],
                'companyPhone'      => (string) $general['company_phone'],
                'address'           => (string) $general['address'],
                'city'              => (string) $general['city'],
                'postalCode'        => (string) $general['postal_code'],
                'supportUrl'        => (string) $general['support_url'],
                'docsUrl'           => (string) $general['docs_url'],
                'timezone'          => (string) $general['timezone'],
                'dateFormat'        => (string) $general['date_format'],
                'timeFormat'        => (string) $general['time_format'],
                'currencyCode'      => (string) $general['currency_code'],
                'currencySymbol'    => (string) $general['currency_symbol'],
                'currencyPosition'  => (string) $general['currency_position'],
                'numberLocale'      => (string) $general['number_locale'],
            ],
            'branding'        => [
                'logoUrl'             => $this->resolveFileUrl($branding['logo_path'] ?? null),
                'logoDarkUrl'         => $this->resolveFileUrl($branding['logo_dark_path'] ?? null),
                'sidebarIconUrl'      => $this->resolveFileUrl($branding['sidebar_icon_path'] ?? null),
                'faviconUrl'          => $this->resolveFileUrl($branding['favicon_path'] ?? null),
                'notificationIconUrl' => $this->resolveFileUrl($branding['notification_icon_path'] ?? null),
                'defaultImageUrl'     => $this->resolveFileUrl($branding['default_image_path'] ?? null),
                'authLayout'          => (string) $branding['auth_layout'],
                'authEyebrow'         => (string) $branding['auth_eyebrow'],
                'authHeading'         => (string) $branding['auth_heading'],
                'authDescription'     => (string) $branding['auth_description'],
                'authQuote'           => (string) $branding['auth_quote'],
                'authImageUrl'        => $this->resolveFileUrl($branding['auth_image_path'] ?? null),
                'authFallbackStyle'   => (string) $branding['auth_fallback_style'],
                'authOverlayOpacity'  => (int) $branding['auth_overlay_opacity'],
                'authShowLogo'        => (bool) $branding['auth_show_logo'],
            ],
            'crudDefaults'    => [
                'perPage'          => (int) $crudDefaults['per_page'],
                'maxPerPage'       => (int) $crudDefaults['max_per_page'],
                'importFormat'     => (string) $crudDefaults['import_format'],
                'exportFormat'     => (string) $crudDefaults['export_format'],
                'bulkActionsStyle' => (string) $crudDefaults['bulk_actions_style'],
                'rowActionsStyle'  => (string) $crudDefaults['row_actions_style'],
                'columnHeaderMenu'      => (bool) $crudDefaults['column_header_menu'],
                'stickyFirstColumn'     => (bool) $crudDefaults['sticky_first_column'],
                'stickyActions'         => (bool) $crudDefaults['sticky_actions'],
                'showActionsMaxVisible' => $crudDefaults['show_actions_max_visible'],
                'paginationPosition'    => (string) $crudDefaults['pagination_position'],
                'toggleStyle'        => (string) $crudDefaults['toggle_style'],
                'dateFieldPicker'  => (bool) $crudDefaults['date_field_picker'],
                'toastPosition'    => (string) $crudDefaults['toast_position'],
                'toastDuration'    => (int) $crudDefaults['toast_duration'],
            ],
            'security'        => [
                'allowRegistration'              => (bool) $security['allow_registration'],
                'requireEmailVerificationBanner' => (bool) $security['require_email_verification_banner'],
            ],
            'announcement'    => $this->resolveActiveAnnouncement($system),
            'meta'            => [
                'metaDescription' => (string) $seo['meta_description'],
                'ogTitle'         => (string) $seo['og_title'],
                'ogDescription'   => (string) $seo['og_description'],
                'ogImageUrl'      => $this->resolveFileUrl($seo['og_image_path'] ?? null),
                'ogImageAlt'      => (string) $seo['og_image_alt'],
                'ogType'          => (string) $seo['og_type'],
                'ogSiteName'      => (string) $seo['og_site_name'],
                'ogUrl'           => (string) $seo['og_url'],
                'twitterCard'     => (string) $seo['twitter_card'],
                'twitterSite'     => (string) $seo['twitter_site'],
                'robotsNoindex'   => (bool) $seo['robots_noindex'],
                'supportUrl'      => (string) $general['support_url'],
                'docsUrl'         => (string) $general['docs_url'],
            ],
        ];
    }

    /**
     * Render copyright template replacing `{company_name}` and `{year}`.
     */
    public function renderCopyright(string $template, string $companyName): string
    {
        return str_replace(
            ['{company_name}', '{year}'],
            [$companyName, now()->timezone($this->timezone())->format('Y')],
            $template
        );
    }

    /**
     * Resolve a stored disk path to a public URL, or null when empty.
     */
    public function resolveFileUrl(?string $path): ?string
    {
        if (!$path || trim($path) === '') {
            return null;
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://') || str_starts_with($path, '/')) {
            return $path;
        }

        try {
            return Storage::disk($this->disk())->url($path);
        } catch (\Throwable) {
            return '/storage/' . ltrim($path, '/');
        }
    }

    /**
     * Resolve a stored file path into an absolute `http(s)://` URL required by
     * Open Graph and Twitter/X social media crawlers.
     */
    public function resolveAbsoluteFileUrl(?string $path): ?string
    {
        $resolved = $this->resolveFileUrl($path);
        if ($resolved === null) {
            return null;
        }

        if (str_starts_with($resolved, 'http://') || str_starts_with($resolved, 'https://')) {
            return $resolved;
        }

        $relative = '/' . ltrim($resolved, '/');
        if (!app()->runningInConsole()) {
            try {
                $host = request()->getSchemeAndHttpHost();
                if ($host !== '') {
                    return rtrim($host, '/') . $relative;
                }
            } catch (\Throwable) {
                // Fall back to app.url below
            }
        }

        $appUrl = rtrim((string) config('app.url', ''), '/');

        return $appUrl !== '' ? $appUrl . $relative : $relative;
    }

    // ── Defaults & Sanitization ──────────────────────────────

    /**
     * @return array<string, mixed>
     */
    public function groupDefaults(string $group): array
    {
        $cfg          = (array) config("crud.settings.defaults.{$group}", []);
        $legacySystem = (array) config('crud.settings.defaults.system', []);

        return match ($group) {
            'general' => (function () use ($legacySystem, $cfg): array {
                $envGeneral = $this->generalEnvDefaults();

                return array_merge(
                    [
                        'site_name'         => $envGeneral['site_name'],
                        'copyright_text'    => '© {year} {company_name}. All rights reserved.',
                        'site_email'        => $envGeneral['site_email'],
                        'company_phone'     => '',
                        'address'           => '',
                        'city'              => '',
                        'postal_code'       => '',
                        'support_url'       => '',
                        'docs_url'          => '',
                        'timezone'          => $envGeneral['timezone'],
                        'date_format'       => 'M d, Y',
                        'time_format'       => 'h:i A',
                        'currency_code'     => 'USD',
                        'currency_symbol'   => '$',
                        'currency_position' => 'before',
                        'number_locale'     => $envGeneral['number_locale'],
                    ],
                    array_intersect_key($legacySystem, array_flip(['support_url', 'docs_url'])),
                    $cfg,
                );
            })(),

            'seo' => array_merge(
                [
                    'meta_description' => '',
                    'og_title'         => '',
                    'og_description'   => '',
                    'og_image_path'    => null,
                    'og_image_alt'     => '',
                    'og_type'          => 'website',
                    'og_site_name'     => '',
                    'og_url'           => '',
                    'twitter_card'     => 'summary_large_image',
                    'twitter_site'     => '',
                    'robots_noindex'   => true,
                ],
                array_intersect_key($legacySystem, array_flip(self::SEO_KEYS)),
                $cfg,
            ),

            'branding' => array_merge([
                'logo_path'              => null,
                'logo_dark_path'         => null,
                'sidebar_icon_path'      => null,
                'favicon_path'           => null,
                'notification_icon_path' => null,
                'default_image_path'     => null,
                'auth_layout'            => 'split-left',
                'auth_eyebrow'           => '',
                'auth_heading'           => 'Run your workspace from one place',
                'auth_description'       => 'Manage records, roles, imports, and settings seamlessly with a unified admin workspace.',
                'auth_quote'             => '',
                'auth_image_path'        => null,
                'auth_fallback_style'    => 'gradient-brand',
                'auth_overlay_opacity'   => 40,
                'auth_show_logo'         => true,
            ], $cfg),

            'crud_defaults' => array_merge([
                'per_page'           => 15,
                'max_per_page'       => (int) config('crud.max_per_page', 100),
                'import_format'      => (string) config('crud.default_import_format', 'csv'),
                'export_format'      => (string) config('crud.default_export_format', 'csv'),
                'bulk_actions_style' => (string) config('crud.bulk_actions_style', 'inline'),
                'row_actions_style'  => (string) config('crud.row_actions_style', 'inline'),
                'column_header_menu'       => (bool) config('crud.column_header_menu', true),
                'sticky_first_column'      => (bool) config('crud.sticky_first_column', false),
                'sticky_actions'           => (bool) config('crud.sticky_actions', false),
                'show_actions_max_visible' => config('crud.show_actions_max_visible', 2),
                'pagination_position'      => (string) config('crud.pagination_position', 'inline'),
                'toggle_style'        => (string) config('crud.toggle_style', 'checkbox'),
                'date_field_picker'  => (bool) config('crud.date_field_picker', true),
                'toast_position'     => 'top-center',
                'toast_duration'     => 4000,
            ], $cfg),

            'uploads' => array_merge([
                'disk'               => (string) config('crud.chunk_upload.disk', 'public'),
                'chunk_size_mb'      => (int) config('crud.chunk_upload.chunk_size_mb', 5),
                'max_file_size_mb'   => (int) config('crud.chunk_upload.max_file_size_mb', 512),
                'ttl_hours'          => (int) config('crud.chunk_upload.ttl_hours', 6),
                'allowed_extensions' => (array) config('crud.chunk_upload.allowed_extensions', []),
                'import_mode'        => (string) config('crud.import.mode', 'auto'),
                'queue_threshold_kb' => (int) config('crud.import.queue_threshold_kb', 1024),
                'import_chunk_size'  => (int) config('crud.import.chunk_size', 500),
                'max_errors_sample'  => (int) config('crud.import.max_errors_sample', 50),
            ], $cfg),

            'mail' => array_merge($this->baselineMailDefaults(), $cfg),

            'security' => array_merge([
                'delete_confirm_mode'               => 'simple',
                'delete_confirm_keyword'            => 'DELETE',
                'delete_confirm_warning'            => '',
                'password_min_length'               => 8,
                'password_require_mixed_case'       => false,
                'password_require_numbers'          => false,
                'password_require_symbols'          => false,
                'allow_registration'                => true,
                'require_email_verification_banner' => false,
            ], $cfg),

            'system' => array_merge([
                'announcement_enabled'     => false,
                'announcement_id'          => 'ann_default',
                'announcement_message'     => '',
                'announcement_variant'     => 'info',
                'announcement_link_label'  => '',
                'announcement_link_url'    => '',
                'announcement_dismissible' => true,
                'announcement_starts_at'   => null,
                'announcement_ends_at'     => null,
            ], $cfg),

            default => [],
        };
    }

    /**
     * Clamp every group's values strictly to safe types & allowlists.
     *
     * @param  array<string, mixed>  $values
     * @return array<string, mixed>
     */
    protected function sanitizeGroup(string $group, array $values): array
    {
        $pick = static function (mixed $val, array $allowed, string $fallback): string {
            $str = is_scalar($val) ? trim((string) $val) : '';

            return in_array($str, $allowed, true) ? $str : $fallback;
        };

        $str = static fn (mixed $val, string $fallback = ''): string => is_scalar($val) ? trim((string) $val) : $fallback;
        $bool = static fn (mixed $val, bool $fallback = false): bool => is_bool($val)
            ? $val
            : (is_scalar($val) ? filter_var($val, FILTER_VALIDATE_BOOLEAN) : $fallback);
        $clampInt = static fn (mixed $val, int $min, int $max, int $fallback): int => is_numeric($val)
            ? max($min, min($max, (int) $val))
            : $fallback;

        return match ($group) {
            'general' => [
                'site_name'         => $str($values['site_name'] ?? null, (string) config('app.name', 'Laravel')) ?: 'Laravel',
                'copyright_text'    => $str($values['copyright_text'] ?? null, '© {year} {company_name}. All rights reserved.'),
                'site_email'        => $str($values['site_email'] ?? null),
                'company_phone'     => $str($values['company_phone'] ?? null),
                'address'           => $str($values['address'] ?? null),
                'city'              => $str($values['city'] ?? null),
                'postal_code'       => $str($values['postal_code'] ?? null),
                'support_url'       => $this->sanitizeSafeUrl($str($values['support_url'] ?? null)),
                'docs_url'          => $this->sanitizeSafeUrl($str($values['docs_url'] ?? null)),
                'timezone'          => in_array($str($values['timezone'] ?? null, 'UTC'), DateTimeZone::listIdentifiers(), true)
                    ? $str($values['timezone'], 'UTC')
                    : 'UTC',
                'date_format'       => $pick($values['date_format'] ?? null, self::DATE_FORMATS, 'M d, Y'),
                'time_format'       => $pick($values['time_format'] ?? null, self::TIME_FORMATS, 'h:i A'),
                'currency_code'     => strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $str($values['currency_code'] ?? null, 'USD')) ?: 'USD', 0, 3)),
                'currency_symbol'   => mb_substr($str($values['currency_symbol'] ?? null, '$') ?: '$', 0, 6),
                'currency_position' => $pick($values['currency_position'] ?? null, self::CURRENCY_POSITIONS, 'before'),
                'number_locale'     => preg_match('/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/', $str($values['number_locale'] ?? null, 'en-US'))
                    ? $str($values['number_locale'], 'en-US')
                    : 'en-US',
            ],

            'seo' => (function () use ($values, $pick, $str, $bool): array {
                $rawTwitterSite = $str($values['twitter_site'] ?? null);
                if ($rawTwitterSite !== '' && !str_starts_with($rawTwitterSite, '@')) {
                    $rawTwitterSite = '@' . ltrim($rawTwitterSite, '@');
                }

                return [
                    'meta_description' => mb_substr($str($values['meta_description'] ?? null), 0, 260),
                    'og_title'         => mb_substr($str($values['og_title'] ?? null), 0, 160),
                    'og_description'   => mb_substr($str($values['og_description'] ?? null), 0, 320),
                    'og_image_path'    => $this->nullablePath($values['og_image_path'] ?? null),
                    'og_image_alt'     => mb_substr($str($values['og_image_alt'] ?? null), 0, 160),
                    'og_type'          => $pick($values['og_type'] ?? null, self::OG_TYPES, 'website'),
                    'og_site_name'     => mb_substr($str($values['og_site_name'] ?? null), 0, 120),
                    'og_url'           => $this->sanitizeSafeUrl($str($values['og_url'] ?? null)),
                    'twitter_card'     => $pick($values['twitter_card'] ?? null, self::TWITTER_CARDS, 'summary_large_image'),
                    'twitter_site'     => mb_substr($rawTwitterSite, 0, 60),
                    'robots_noindex'   => $bool($values['robots_noindex'] ?? true, true),
                ];
            })(),

            'branding' => [
                'logo_path'              => $this->nullablePath($values['logo_path'] ?? null),
                'logo_dark_path'         => $this->nullablePath($values['logo_dark_path'] ?? null),
                'sidebar_icon_path'      => $this->nullablePath($values['sidebar_icon_path'] ?? null),
                'favicon_path'           => $this->nullablePath($values['favicon_path'] ?? null),
                'notification_icon_path' => $this->nullablePath($values['notification_icon_path'] ?? null),
                'default_image_path'     => $this->nullablePath($values['default_image_path'] ?? null),
                'auth_layout'            => $pick($values['auth_layout'] ?? null, self::AUTH_LAYOUTS, 'split-left'),
                'auth_eyebrow'           => mb_substr($str($values['auth_eyebrow'] ?? null), 0, 60),
                'auth_heading'           => mb_substr($str($values['auth_heading'] ?? null, 'Run your workspace from one place'), 0, 140),
                'auth_description'       => mb_substr($str($values['auth_description'] ?? null), 0, 400),
                'auth_quote'             => mb_substr($str($values['auth_quote'] ?? null), 0, 260),
                'auth_image_path'        => $this->nullablePath($values['auth_image_path'] ?? null),
                'auth_fallback_style'    => $pick($values['auth_fallback_style'] ?? null, self::AUTH_FALLBACK_STYLES, 'gradient-brand'),
                'auth_overlay_opacity'   => $clampInt($values['auth_overlay_opacity'] ?? null, 0, 80, 40),
                'auth_show_logo'         => $bool($values['auth_show_logo'] ?? true, true),
            ],

            'crud_defaults' => (function () use ($values, $pick, $bool, $clampInt): array {
                $maxPerPage = $clampInt($values['max_per_page'] ?? null, 10, 1000, 100);

                return [
                    'max_per_page'       => $maxPerPage,
                    'per_page'           => $clampInt($values['per_page'] ?? null, 5, $maxPerPage, 15),
                    'import_format'      => $pick($values['import_format'] ?? null, self::IMPORT_EXPORT_FORMATS, 'csv'),
                    'export_format'      => $pick($values['export_format'] ?? null, self::IMPORT_EXPORT_FORMATS, 'csv'),
                    'bulk_actions_style' => $pick($values['bulk_actions_style'] ?? null, self::BULK_ACTION_STYLES, 'inline'),
                    'row_actions_style'  => $pick($values['row_actions_style'] ?? null, self::ROW_ACTION_STYLES, 'inline'),
                    'column_header_menu'       => $bool($values['column_header_menu'] ?? true, true),
                    'sticky_first_column'      => $bool($values['sticky_first_column'] ?? false, false),
                    'sticky_actions'           => $bool($values['sticky_actions'] ?? false, false),
                    'show_actions_max_visible' => !array_key_exists('show_actions_max_visible', $values)
                        ? 2
                        : (($values['show_actions_max_visible'] === null || $values['show_actions_max_visible'] === '' || $values['show_actions_max_visible'] === false || $values['show_actions_max_visible'] === 'all')
                            ? null
                            : $clampInt($values['show_actions_max_visible'], 0, 10, 2)),
                    'pagination_position'      => $pick($values['pagination_position'] ?? null, self::PAGINATION_POSITIONS, 'inline'),
                    'toggle_style'        => $pick($values['toggle_style'] ?? null, self::TOGGLE_STYLES, 'checkbox'),
                    'date_field_picker'  => $bool($values['date_field_picker'] ?? true, true),
                    'toast_position'     => $pick($values['toast_position'] ?? null, self::TOAST_POSITIONS, 'top-center'),
                    'toast_duration'     => $clampInt($values['toast_duration'] ?? null, 1500, 15000, 4000),
                ];
            })(),

            'uploads' => (function () use ($values, $pick, $str, $clampInt): array {
                $disks         = array_keys((array) config('filesystems.disks', ['public' => []]));
                $disk          = $pick($values['disk'] ?? null, $disks, (string) config('crud.chunk_upload.disk', 'public'));
                $maxChunkCeil  = max(1, (int) config('crud.chunk_upload.max_chunk_size_mb', 25));
                $rawExtensions = $values['allowed_extensions'] ?? [];
                if (is_string($rawExtensions)) {
                    $rawExtensions = array_filter(array_map('trim', explode(',', $rawExtensions)));
                }
                $extensions = [];
                foreach ((array) $rawExtensions as $ext) {
                    $clean = strtolower(ltrim(trim((string) $ext), '.'));
                    if ($clean !== '' && preg_match('/^[a-z0-9]{1,12}$/', $clean)) {
                        $extensions[] = $clean;
                    }
                }

                return [
                    'disk'               => $disk,
                    'chunk_size_mb'      => $clampInt($values['chunk_size_mb'] ?? null, 1, $maxChunkCeil, 5),
                    'max_file_size_mb'   => $clampInt($values['max_file_size_mb'] ?? null, 1, 4096, 512),
                    'ttl_hours'          => $clampInt($values['ttl_hours'] ?? null, 1, 168, 6),
                    'allowed_extensions' => array_values(array_unique($extensions)),
                    'import_mode'        => $pick($values['import_mode'] ?? null, self::IMPORT_MODES, 'auto'),
                    'queue_threshold_kb' => $clampInt($values['queue_threshold_kb'] ?? null, 64, 51200, 1024),
                    'import_chunk_size'  => $clampInt($values['import_chunk_size'] ?? null, 50, 5000, 500),
                    'max_errors_sample'  => $clampInt($values['max_errors_sample'] ?? null, 10, 500, 50),
                ];
            })(),

            'mail' => [
                'override_enabled'         => $bool($values['override_enabled'] ?? false, false),
                'mailer'                   => $pick($values['mailer'] ?? null, self::MAILERS, 'smtp'),
                'host'                     => $str($values['host'] ?? null),
                'port'                     => $clampInt($values['port'] ?? null, 1, 65535, 587),
                'encryption'               => $pick($values['encryption'] ?? null, self::MAIL_ENCRYPTIONS, 'tls'),
                'username'                 => $str($values['username'] ?? null),
                'password_encrypted'       => $this->nullableString($values['password_encrypted'] ?? null),
                'from_address'             => $str($values['from_address'] ?? null),
                'from_name'                => $str($values['from_name'] ?? null),
                'reply_to_address'         => $str($values['reply_to_address'] ?? null),
                'resend_key_encrypted'     => $this->nullableString($values['resend_key_encrypted'] ?? null),
                'postmark_token_encrypted' => $this->nullableString($values['postmark_token_encrypted'] ?? null),
                'mailgun_domain'           => $str($values['mailgun_domain'] ?? null),
                'mailgun_endpoint'         => $str($values['mailgun_endpoint'] ?? null, 'api.mailgun.net') ?: 'api.mailgun.net',
                'mailgun_secret_encrypted' => $this->nullableString($values['mailgun_secret_encrypted'] ?? null),
                'ses_key'                  => $str($values['ses_key'] ?? null),
                'ses_secret_encrypted'     => $this->nullableString($values['ses_secret_encrypted'] ?? null),
                'ses_region'               => $str($values['ses_region'] ?? null, 'us-east-1') ?: 'us-east-1',
            ],

            'security' => [
                'delete_confirm_mode'               => $pick($values['delete_confirm_mode'] ?? null, self::DELETE_CONFIRM_MODES, 'simple'),
                'delete_confirm_keyword'            => mb_substr($str($values['delete_confirm_keyword'] ?? null, 'DELETE') ?: 'DELETE', 0, 32),
                'delete_confirm_warning'            => mb_substr($str($values['delete_confirm_warning'] ?? null), 0, 260),
                'password_min_length'               => $clampInt($values['password_min_length'] ?? null, 6, 64, 8),
                'password_require_mixed_case'       => $bool($values['password_require_mixed_case'] ?? false, false),
                'password_require_numbers'          => $bool($values['password_require_numbers'] ?? false, false),
                'password_require_symbols'          => $bool($values['password_require_symbols'] ?? false, false),
                'allow_registration'                => $bool($values['allow_registration'] ?? true, true),
                'require_email_verification_banner' => $bool($values['require_email_verification_banner'] ?? false, false),
            ],

            'system' => [
                'announcement_enabled'     => $bool($values['announcement_enabled'] ?? false, false),
                'announcement_id'          => $str($values['announcement_id'] ?? null, 'ann_default') ?: 'ann_default',
                'announcement_message'     => mb_substr($str($values['announcement_message'] ?? null), 0, 300),
                'announcement_variant'     => $pick($values['announcement_variant'] ?? null, self::ANNOUNCEMENT_VARIANTS, 'info'),
                'announcement_link_label'  => mb_substr($str($values['announcement_link_label'] ?? null), 0, 60),
                'announcement_link_url'    => $this->sanitizeSafeUrl($str($values['announcement_link_url'] ?? null)),
                'announcement_dismissible' => $bool($values['announcement_dismissible'] ?? true, true),
                'announcement_starts_at'   => $this->nullableString($values['announcement_starts_at'] ?? null),
                'announcement_ends_at'     => $this->nullableString($values['announcement_ends_at'] ?? null),
            ],

            default => [],
        };
    }

    // ── Internal Helpers ─────────────────────────────────────

    /**
     * Store uploaded image slots, clean up replaced/removed managed files, and preserve untouched paths.
     *
     * @param  array<string, array{dir: string, max_kb: int, mimes: string}>  $slots
     * @param  array<string, mixed>  $current
     * @param  array<string, mixed>  $merged
     * @param  array<string, UploadedFile>  $uploadedFiles
     * @param  array<string, bool>  $removeFlags
     * @return array<string, mixed>
     */
    protected function processImageSlots(
        array $slots,
        array $current,
        array $merged,
        array $uploadedFiles,
        array $removeFlags
    ): array {
        $disk = $this->disk();

        foreach ($slots as $slot => $meta) {
            $oldPath = $current[$slot] ?? null;
            $file    = $uploadedFiles[$slot] ?? null;

            if ($file instanceof UploadedFile) {
                $ext      = strtolower($file->getClientOriginalExtension() ?: $file->extension() ?: 'png');
                $filename = str_replace('_path', '', $slot) . '-' . Str::random(12) . '.' . $ext;
                $stored   = $file->storeAs($meta['dir'], $filename, $disk);

                if (is_string($stored) && $stored !== '') {
                    $this->deleteManagedFile($oldPath, $meta['dir']);
                    $merged[$slot] = $stored;
                }
            } elseif (!empty($removeFlags[$slot])) {
                $this->deleteManagedFile($oldPath, $meta['dir']);
                $merged[$slot] = null;
            } else {
                // Preserve existing stored path when neither uploaded nor removed
                $merged[$slot] = $oldPath;
            }
        }

        return $merged;
    }

    /**
     * Delete a stored file only when it belongs to this slot's managed upload directory
     * (prevents accidentally deleting host-seeded or external default images).
     */
    protected function deleteManagedFile(mixed $path, string $managedDir): void
    {
        if (!is_string($path) || trim($path) === '') {
            return;
        }
        $normalized = ltrim(trim($path), '/');
        if (!str_starts_with($normalized, trim($managedDir, '/') . '/')) {
            return;
        }

        $this->deleteStoredFile($normalized);
    }

    /**
     * Encrypt newly provided mail secrets, clear explicitly removed ones, and preserve unchanged secrets.
     *
     * @param  array<string, mixed>  $current
     * @param  array<string, mixed>  $merged
     * @param  array<string, bool>  $removeFlags
     * @return array<string, mixed>
     */
    protected function processMailSecrets(array $current, array $merged, array $removeFlags): array
    {
        foreach (self::MAIL_SECRET_FIELDS as $plainKey => $encryptedKey) {
            $incoming = $merged[$plainKey] ?? null;
            unset($merged[$plainKey]);

            if (!empty($removeFlags[$plainKey])) {
                $merged[$encryptedKey] = null;
            } elseif (is_string($incoming) && $incoming !== '') {
                $merged[$encryptedKey] = Crypt::encryptString($incoming);
            } else {
                $merged[$encryptedKey] = $current[$encryptedKey] ?? null;
            }
        }

        return $merged;
    }

    protected function decryptSecret(mixed $encrypted): ?string
    {
        if (!is_string($encrypted) || $encrypted === '') {
            return null;
        }

        try {
            return Crypt::decryptString($encrypted);
        } catch (\Throwable) {
            return null;
        }
    }

    protected function deleteStoredFile(mixed $path): void
    {
        if (!is_string($path) || trim($path) === '') {
            return;
        }
        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return;
        }

        try {
            $disk = Storage::disk($this->disk());
            if ($disk->exists($path)) {
                $disk->delete($path);
            }
        } catch (\Throwable) {
            // Never fail a save/reset if old file was already removed externally
        }
    }

    /**
     * Snapshot Laravel's current mail & services config.
     *
     * @return array<string, mixed>
     */
    protected function snapshotCurrentMailConfig(): array
    {
        return [
            'default'      => config('mail.default'),
            'from_address' => config('mail.from.address'),
            'from_name'    => config('mail.from.name'),
            'reply_to'     => config('mail.reply_to'),
            'smtp'         => config('mail.mailers.smtp'),
            'resend'       => config('services.resend'),
            'postmark'     => config('services.postmark'),
            'mailgun'      => config('services.mailgun'),
            'ses'          => config('services.ses'),
        ];
    }

    /**
     * Return the frozen `.env` mail baseline when an override has been applied,
     * or a fresh live snapshot when no runtime override is active.
     *
     * @return array<string, mixed>
     */
    protected function currentBaselineMailConfig(): array
    {
        return $this->baselineMailConfig ?? $this->snapshotCurrentMailConfig();
    }

    /**
     * Map Laravel's pristine `.env` / `config/mail.php` & `config/services.php` baseline
     * into the `mail` settings group defaults (never storing plaintext secrets).
     *
     * @return array<string, mixed>
     */
    protected function baselineMailDefaults(): array
    {
        $baseline   = $this->currentBaselineMailConfig();
        $smtp       = (array) ($baseline['smtp'] ?? []);
        $mailgun    = (array) ($baseline['mailgun'] ?? []);
        $ses        = (array) ($baseline['ses'] ?? []);
        $replyTo    = (array) ($baseline['reply_to'] ?? []);
        $rawMailer  = strtolower($this->cleanEnvString($baseline['default'] ?? null));
        $mailer     = in_array($rawMailer, self::MAILERS, true) ? $rawMailer : 'smtp';
        $rawPort    = $smtp['port'] ?? null;
        $port       = is_numeric($rawPort) ? max(1, min(65535, (int) $rawPort)) : 587;
        $fromName   = $this->cleanEnvString($baseline['from_name'] ?? null);

        return [
            'override_enabled'         => false,
            'mailer'                   => $mailer,
            'host'                     => $this->cleanEnvString($smtp['host'] ?? null),
            'port'                     => $port,
            'encryption'               => $this->normalizeBaselineEncryption($smtp),
            'username'                 => $this->cleanEnvString($smtp['username'] ?? null),
            'password_encrypted'       => null,
            'from_address'             => $this->cleanEnvString($baseline['from_address'] ?? null),
            'from_name'                => $fromName !== '' ? $fromName : (string) config('app.name', 'Laravel'),
            'reply_to_address'         => $this->cleanEnvString($replyTo['address'] ?? null),
            'resend_key_encrypted'     => null,
            'postmark_token_encrypted' => null,
            'mailgun_domain'           => $this->cleanEnvString($mailgun['domain'] ?? null),
            'mailgun_endpoint'         => $this->cleanEnvString($mailgun['endpoint'] ?? null) ?: 'api.mailgun.net',
            'mailgun_secret_encrypted' => null,
            'ses_key'                  => $this->cleanEnvString($ses['key'] ?? null),
            'ses_secret_encrypted'     => null,
            'ses_region'               => $this->cleanEnvString($ses['region'] ?? null) ?: 'us-east-1',
        ];
    }

    /**
     * Safe, masked `.env` mail representation sent to authorized admins so the UI can
     * display active `.env` values by default and indicate which `.env` secrets are set.
     *
     * @return array<string, mixed>
     */
    protected function envMailDefaultsForFrontend(): array
    {
        $baseline = $this->currentBaselineMailConfig();
        $defaults = $this->baselineMailDefaults();
        $smtp     = (array) ($baseline['smtp'] ?? []);
        $resend   = (array) ($baseline['resend'] ?? []);
        $postmark = (array) ($baseline['postmark'] ?? []);
        $mailgun  = (array) ($baseline['mailgun'] ?? []);
        $ses      = (array) ($baseline['ses'] ?? []);

        return [
            'mailer'             => (string) $defaults['mailer'],
            'host'               => (string) $defaults['host'],
            'port'               => (int) $defaults['port'],
            'encryption'         => (string) $defaults['encryption'],
            'username'           => (string) $defaults['username'],
            'has_password'       => $this->cleanEnvString($smtp['password'] ?? null) !== '',
            'from_address'       => (string) $defaults['from_address'],
            'from_name'          => (string) $defaults['from_name'],
            'reply_to_address'   => (string) $defaults['reply_to_address'],
            'has_resend_key'     => $this->cleanEnvString($resend['key'] ?? null) !== '',
            'has_postmark_token' => $this->cleanEnvString($postmark['token'] ?? $postmark['key'] ?? null) !== '',
            'mailgun_domain'     => (string) $defaults['mailgun_domain'],
            'mailgun_endpoint'   => (string) $defaults['mailgun_endpoint'],
            'has_mailgun_secret' => $this->cleanEnvString($mailgun['secret'] ?? null) !== '',
            'ses_key'            => (string) $defaults['ses_key'],
            'has_ses_secret'     => $this->cleanEnvString($ses['secret'] ?? null) !== '',
            'ses_region'         => (string) $defaults['ses_region'],
        ];
    }

    /**
     * Normalize Laravel 11 `encryption` and Laravel 12/13 `scheme` (`smtp`/`smtps`) values.
     *
     * @param  array<string, mixed>  $smtp
     */
    protected function normalizeBaselineEncryption(array $smtp): string
    {
        $enc    = strtolower($this->cleanEnvString($smtp['encryption'] ?? null));
        $scheme = strtolower($this->cleanEnvString($smtp['scheme'] ?? null));

        if (in_array($enc, ['tls', 'ssl'], true)) {
            return $enc;
        }
        if ($scheme === 'smtps') {
            return 'ssl';
        }
        if ($scheme === 'smtp') {
            return 'tls';
        }

        return 'none';
    }

    protected function cleanEnvString(mixed $val): string
    {
        if (!is_scalar($val)) {
            return '';
        }
        $clean = trim((string) $val);

        return strtolower($clean) === 'null' ? '' : $clean;
    }

    protected function captureBaselineMailConfig(): void
    {
        if ($this->baselineMailConfig !== null) {
            return;
        }

        $this->baselineMailConfig = $this->snapshotCurrentMailConfig();
    }

    protected function restoreBaselineMailConfig(): void
    {
        if ($this->baselineMailConfig === null) {
            return;
        }

        config([
            'mail.default'      => $this->baselineMailConfig['default'],
            'mail.from.address' => $this->baselineMailConfig['from_address'],
            'mail.from.name'    => $this->baselineMailConfig['from_name'],
            'mail.reply_to'     => $this->baselineMailConfig['reply_to'],
            'mail.mailers.smtp' => $this->baselineMailConfig['smtp'],
            'services.resend'   => $this->baselineMailConfig['resend'],
            'services.postmark' => $this->baselineMailConfig['postmark'],
            'services.mailgun'  => $this->baselineMailConfig['mailgun'],
            'services.ses'      => $this->baselineMailConfig['ses'],
        ]);

        try {
            if (app()->bound('mail.manager')) {
                Mail::purge();
            }
        } catch (\Throwable) {
            // Ignore
        }
    }

    /**
     * Evaluate whether the global Announcement Banner is currently active & within its schedule window.
     *
     * @param  array<string, mixed>  $system
     * @return array<string, mixed>|null
     */
    protected function resolveActiveAnnouncement(array $system): ?array
    {
        if (empty($system['announcement_enabled']) || trim((string) ($system['announcement_message'] ?? '')) === '') {
            return null;
        }

        $tz  = $this->timezone();
        $now = now()->timezone($tz);

        if (!empty($system['announcement_starts_at'])) {
            $starts = $this->toCarbon($system['announcement_starts_at'], $tz);
            if ($starts && $now->lt($starts)) {
                return null;
            }
        }

        if (!empty($system['announcement_ends_at'])) {
            $ends = $this->toCarbon($system['announcement_ends_at'], $tz);
            if ($ends && $now->gt($ends)) {
                return null;
            }
        }

        return [
            'id'          => (string) $system['announcement_id'],
            'message'     => (string) $system['announcement_message'],
            'variant'     => (string) $system['announcement_variant'],
            'linkLabel'   => (string) $system['announcement_link_label'],
            'linkUrl'     => (string) $system['announcement_link_url'],
            'dismissible' => (bool) $system['announcement_dismissible'],
        ];
    }

    protected function toCarbon(mixed $value, ?string $parseTz = null): ?Carbon
    {
        if ($value === null || $value === '') {
            return null;
        }

        if ($value instanceof CarbonInterface) {
            return Carbon::instance($value);
        }

        try {
            return is_numeric($value)
                ? Carbon::createFromTimestamp((int) $value)
                : Carbon::parse((string) $value, $parseTz);
        } catch (\Throwable) {
            return null;
        }
    }

    protected function nullablePath(mixed $val): ?string
    {
        if (!is_string($val)) {
            return null;
        }
        $clean = trim($val);
        if ($clean === '' || str_contains($clean, '..')) {
            return null;
        }

        return $clean;
    }

    protected function nullableString(mixed $val): ?string
    {
        if (!is_string($val)) {
            return null;
        }
        $clean = trim($val);

        return $clean === '' ? null : $clean;
    }

    protected function sanitizeSafeUrl(string $url): string
    {
        $url = trim($url);
        if ($url === '') {
            return '';
        }

        if (str_starts_with($url, '/')) {
            return $url;
        }

        $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));

        return in_array($scheme, ['http', 'https', 'mailto'], true) ? $url : '';
    }
}
