<?php

namespace NagibMahfuj\Crud\Http\Controllers;

use DateTimeZone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Mail\Message;
use Illuminate\Routing\Controller;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use NagibMahfuj\Crud\Services\SettingsService;

/**
 * Native package controller for the opt-in `/dashboard/settings/*` App Settings Hub.
 * Strictly gated by `SettingsService::canManage($user)`.
 */
class CrudSettingsController extends Controller
{
    public function __construct(protected SettingsService $settings)
    {
    }

    protected function authorizeManager(Request $request): void
    {
        if (!$this->settings->isEnabled() || !$this->settings->canManage($request->user())) {
            abort(403, 'You are not authorized to manage application settings.');
        }
    }

    protected function pagePrefix(): string
    {
        return trim((string) config('crud.settings.page_prefix', 'Dashboard/Settings'), '/');
    }

    protected function isJsonApi(Request $request): bool
    {
        return $request->expectsJson() && !$request->header('X-Inertia');
    }

    protected function routeNamePrefix(): string
    {
        return (string) config('crud.settings.route_name', 'crud.settings');
    }

    /**
     * Common Inertia props shared across every App Settings Hub page.
     *
     * @return array<string, mixed>
     */
    protected function hubProps(Request $request, string $activeKey): array
    {
        return [
            'activeSection'   => $activeKey,
            'settingsBaseUrl' => $this->settings->routePrefix(),
            'settingsNav'     => $this->settings->settingsNav($request->user()),
        ];
    }

    public function index(Request $request): RedirectResponse
    {
        $this->authorizeManager($request);

        return redirect($this->settings->routePrefix() . '/general');
    }

    // ── 1. General Settings (/dashboard/settings/general) ────

    public function general(Request $request): InertiaResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $data = [
            ...$this->hubProps($request, 'general'),
            'values'       => $this->settings->group('general'),
            'envDefaults'  => $this->settings->generalEnvDefaults(),
            'timezones'    => DateTimeZone::listIdentifiers(),
            'dateFormats'  => SettingsService::DATE_FORMATS,
            'timeFormats'  => SettingsService::TIME_FORMATS,
        ];

        return $this->isJsonApi($request)
            ? response()->json($data)
            : Inertia::render($this->pagePrefix() . '/General', $data);
    }

    public function updateGeneral(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $validator = Validator::make($request->all(), [
            'site_name'         => ['required', 'string', 'max:120'],
            'copyright_text'    => ['required', 'string', 'max:240'],
            'site_email'        => ['nullable', 'email', 'max:160'],
            'company_phone'     => ['nullable', 'string', 'max:40'],
            'address'           => ['nullable', 'string', 'max:255'],
            'city'              => ['nullable', 'string', 'max:100'],
            'postal_code'       => ['nullable', 'string', 'max:32'],
            'support_url'       => ['sometimes', 'nullable', 'string', 'max:255'],
            'docs_url'          => ['sometimes', 'nullable', 'string', 'max:255'],
            'timezone'          => ['required', 'string', 'timezone:all'],
            'date_format'       => ['required', 'string', Rule::in(SettingsService::DATE_FORMATS)],
            'time_format'       => ['required', 'string', Rule::in(SettingsService::TIME_FORMATS)],
            'currency_code'     => ['required', 'string', 'size:3', 'alpha'],
            'currency_symbol'   => ['required', 'string', 'max:6'],
            'currency_position' => ['required', 'string', Rule::in(SettingsService::CURRENCY_POSITIONS)],
            'number_locale'     => ['required', 'string', 'max:20', 'regex:/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/'],
        ]);

        if ($validator->fails()) {
            return $this->validationErrorResponse($request, $validator);
        }

        $saved = $this->settings->saveGroup('general', $validator->validated());

        return $this->successResponse($request, 'General settings saved.', ['values' => $saved]);
    }

    // ── 2. Appearance (/dashboard/settings/appearance) ───────

    public function appearance(Request $request): InertiaResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $data = $this->hubProps($request, 'appearance');

        return $this->isJsonApi($request)
            ? response()->json($data)
            : Inertia::render($this->pagePrefix() . '/Appearance', $data);
    }

    // ── 3. Branding & Identity (/dashboard/settings/branding) ─

    public function branding(Request $request): InertiaResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $raw = $this->settings->group('branding');

        $data = [
            ...$this->hubProps($request, 'branding'),
            'values' => [
                'logo_url'              => $this->settings->resolveFileUrl($raw['logo_path'] ?? null),
                'logo_dark_url'         => $this->settings->resolveFileUrl($raw['logo_dark_path'] ?? null),
                'sidebar_icon_url'      => $this->settings->resolveFileUrl($raw['sidebar_icon_path'] ?? null),
                'favicon_url'           => $this->settings->resolveFileUrl($raw['favicon_path'] ?? null),
                'notification_icon_url' => $this->settings->resolveFileUrl($raw['notification_icon_path'] ?? null),
                'default_image_url'     => $this->settings->resolveFileUrl($raw['default_image_path'] ?? null),
                'auth_layout'           => (string) $raw['auth_layout'],
                'auth_eyebrow'          => (string) $raw['auth_eyebrow'],
                'auth_heading'          => (string) $raw['auth_heading'],
                'auth_description'      => (string) $raw['auth_description'],
                'auth_quote'            => (string) $raw['auth_quote'],
                'auth_image_url'        => $this->settings->resolveFileUrl($raw['auth_image_path'] ?? null),
                'auth_fallback_style'   => (string) $raw['auth_fallback_style'],
                'auth_overlay_opacity'  => (int) $raw['auth_overlay_opacity'],
                'auth_show_logo'        => (bool) $raw['auth_show_logo'],
            ],
            'siteName' => (string) $this->settings->get('general.site_name', config('app.name', 'Laravel')),
            'appUrl'   => (string) config('app.url', ''),
        ];

        return $this->isJsonApi($request)
            ? response()->json($data)
            : Inertia::render($this->pagePrefix() . '/Branding', $data);
    }

    public function updateBranding(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $rules = [
            'auth_layout'          => ['sometimes', 'string', Rule::in(SettingsService::AUTH_LAYOUTS)],
            'auth_eyebrow'         => ['sometimes', 'nullable', 'string', 'max:60'],
            'auth_heading'         => ['sometimes', 'required', 'string', 'max:140'],
            'auth_description'     => ['sometimes', 'required', 'string', 'max:400'],
            'auth_quote'           => ['sometimes', 'nullable', 'string', 'max:260'],
            'auth_fallback_style'  => ['sometimes', 'string', Rule::in(SettingsService::AUTH_FALLBACK_STYLES)],
            'auth_overlay_opacity' => ['sometimes', 'integer', 'min:0', 'max:80'],
            'auth_show_logo'       => ['sometimes', 'boolean'],
        ];

        // Map friendly upload field keys (`logo` -> `logo_path`, `auth_image` -> `auth_image_path`, etc.)
        $uploadFieldMap = [
            'logo'              => 'logo_path',
            'logo_dark'         => 'logo_dark_path',
            'sidebar_icon'      => 'sidebar_icon_path',
            'favicon'           => 'favicon_path',
            'notification_icon' => 'notification_icon_path',
            'default_image'     => 'default_image_path',
            'auth_image'        => 'auth_image_path',
        ];

        foreach ($uploadFieldMap as $inputKey => $slot) {
            $meta = SettingsService::IMAGE_SLOTS[$slot];
            if ($request->hasFile($inputKey)) {
                $rules[$inputKey] = ['file', 'max:' . $meta['max_kb'], 'mimes:' . $meta['mimes']];
            }
            $rules["remove_{$inputKey}"] = ['sometimes', 'boolean'];
        }

        $validator = Validator::make($request->all(), $rules);
        if ($validator->fails()) {
            return $this->validationErrorResponse($request, $validator);
        }

        $uploadedFiles = [];
        $removeFlags   = [];
        foreach ($uploadFieldMap as $inputKey => $slot) {
            if ($request->hasFile($inputKey)) {
                $uploadedFiles[$slot] = $request->file($inputKey);
            }
            if ($request->boolean("remove_{$inputKey}")) {
                $removeFlags[$slot] = true;
            }
        }

        $textInput = array_intersect_key($validator->validated(), array_flip([
            'auth_layout',
            'auth_eyebrow',
            'auth_heading',
            'auth_description',
            'auth_quote',
            'auth_fallback_style',
            'auth_overlay_opacity',
            'auth_show_logo',
        ]));

        $saved = $this->settings->saveGroup('branding', $textInput, $uploadedFiles, $removeFlags);

        return $this->successResponse($request, 'Branding & Identity settings saved.', [
            'values' => [
                ...$saved,
                'logo_url'              => $this->settings->resolveFileUrl($saved['logo_path'] ?? null),
                'logo_dark_url'         => $this->settings->resolveFileUrl($saved['logo_dark_path'] ?? null),
                'sidebar_icon_url'      => $this->settings->resolveFileUrl($saved['sidebar_icon_path'] ?? null),
                'favicon_url'           => $this->settings->resolveFileUrl($saved['favicon_path'] ?? null),
                'notification_icon_url' => $this->settings->resolveFileUrl($saved['notification_icon_path'] ?? null),
                'default_image_url'     => $this->settings->resolveFileUrl($saved['default_image_path'] ?? null),
                'auth_image_url'        => $this->settings->resolveFileUrl($saved['auth_image_path'] ?? null),
            ],
        ]);
    }

    // ── 4. SEO & Social Sharing (/dashboard/settings/seo) ────

    public function seo(Request $request): InertiaResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $raw = $this->settings->group('seo');

        $data = [
            ...$this->hubProps($request, 'seo'),
            'values' => [
                ...$raw,
                'og_image_url' => $this->settings->resolveFileUrl($raw['og_image_path'] ?? null),
            ],
            'siteName' => (string) $this->settings->get('general.site_name', config('app.name', 'Laravel')),
            'appUrl'   => (string) config('app.url', ''),
        ];

        return $this->isJsonApi($request)
            ? response()->json($data)
            : Inertia::render($this->pagePrefix() . '/Seo', $data);
    }

    public function updateSeo(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $ogMeta = SettingsService::SEO_IMAGE_SLOTS['og_image_path'];
        $rules  = [
            'meta_description' => ['sometimes', 'nullable', 'string', 'max:260'],
            'og_title'         => ['sometimes', 'nullable', 'string', 'max:160'],
            'og_description'   => ['sometimes', 'nullable', 'string', 'max:320'],
            'og_image_alt'     => ['sometimes', 'nullable', 'string', 'max:160'],
            'og_type'          => ['sometimes', 'string', Rule::in(SettingsService::OG_TYPES)],
            'og_site_name'     => ['sometimes', 'nullable', 'string', 'max:120'],
            'og_url'           => ['sometimes', 'nullable', 'string', 'max:255'],
            'twitter_card'     => ['sometimes', 'string', Rule::in(SettingsService::TWITTER_CARDS)],
            'twitter_site'     => ['sometimes', 'nullable', 'string', 'max:60'],
            'remove_og_image'  => ['sometimes', 'boolean'],
            'robots_noindex'   => ['sometimes', 'boolean'],
        ];

        if ($request->hasFile('og_image')) {
            $rules['og_image'] = ['file', 'max:' . $ogMeta['max_kb'], 'mimes:' . $ogMeta['mimes']];
        }

        $validator = Validator::make($request->all(), $rules);
        if ($validator->fails()) {
            return $this->validationErrorResponse($request, $validator);
        }

        $uploadedFiles = [];
        $removeFlags   = [];
        if ($request->hasFile('og_image')) {
            $uploadedFiles['og_image_path'] = $request->file('og_image');
        }
        if ($request->boolean('remove_og_image')) {
            $removeFlags['og_image_path'] = true;
        }

        $textInput = array_diff_key($validator->validated(), array_flip(['og_image', 'remove_og_image']));
        $saved     = $this->settings->saveGroup('seo', $textInput, $uploadedFiles, $removeFlags);

        return $this->successResponse($request, 'SEO & Social Sharing settings saved.', [
            'values' => [
                ...$saved,
                'og_image_url' => $this->settings->resolveFileUrl($saved['og_image_path'] ?? null),
            ],
        ]);
    }

    // ── 5. CRUD & Table Defaults (/dashboard/settings/crud-defaults) ─

    public function crudDefaults(Request $request): InertiaResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $data = [
            ...$this->hubProps($request, 'crud-defaults'),
            'values' => $this->settings->group('crud_defaults'),
        ];

        return $this->isJsonApi($request)
            ? response()->json($data)
            : Inertia::render($this->pagePrefix() . '/CrudDefaults', $data);
    }

    public function updateCrudDefaults(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $validator = Validator::make($request->all(), [
            'max_per_page'       => ['required', 'integer', 'min:10', 'max:1000'],
            'per_page'           => ['required', 'integer', 'min:5', 'lte:max_per_page'],
            'import_format'      => ['required', 'string', Rule::in(SettingsService::IMPORT_EXPORT_FORMATS)],
            'export_format'      => ['required', 'string', Rule::in(SettingsService::IMPORT_EXPORT_FORMATS)],
            'bulk_actions_style' => ['required', 'string', Rule::in(SettingsService::BULK_ACTION_STYLES)],
            'row_actions_style'  => ['required', 'string', Rule::in(SettingsService::ROW_ACTION_STYLES)],
            'column_header_menu'       => ['required', 'boolean'],
            'sticky_first_column'      => ['sometimes', 'boolean'],
            'sticky_actions'           => ['required', 'boolean'],
            'show_actions_max_visible' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:10'],
            'pagination_position'      => ['sometimes', 'string', Rule::in(SettingsService::PAGINATION_POSITIONS)],
            'toggle_style'        => ['required', 'string', Rule::in(SettingsService::TOGGLE_STYLES)],
            'date_field_picker'  => ['required', 'boolean'],
            'toast_position'     => ['required', 'string', Rule::in(SettingsService::TOAST_POSITIONS)],
            'toast_duration'     => ['required', 'integer', 'min:1500', 'max:15000'],
        ]);

        if ($validator->fails()) {
            return $this->validationErrorResponse($request, $validator);
        }

        $saved = $this->settings->saveGroup('crud_defaults', $validator->validated());

        return $this->successResponse($request, 'CRUD & Table defaults saved.', ['values' => $saved]);
    }

    // ── 5. Uploads & Imports (/dashboard/settings/uploads) ───

    public function uploads(Request $request): InertiaResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $availableDisks = array_keys((array) config('filesystems.disks', ['public' => []]));

        $data = [
            ...$this->hubProps($request, 'uploads'),
            'values'           => $this->settings->group('uploads'),
            'availableDisks'   => $availableDisks,
            'defaultDisk'      => (string) config('filesystems.default', 'local'),
            'maxChunkCeiling'  => max(1, (int) config('crud.chunk_upload.max_chunk_size_mb', 25)),
            'storageLinked'    => file_exists(public_path('storage')),
            'queueConnection'  => (string) config('queue.default', 'sync'),
        ];

        return $this->isJsonApi($request)
            ? response()->json($data)
            : Inertia::render($this->pagePrefix() . '/Uploads', $data);
    }

    public function updateUploads(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $disks        = array_keys((array) config('filesystems.disks', ['public' => []]));
        $maxChunkCeil = max(1, (int) config('crud.chunk_upload.max_chunk_size_mb', 25));

        $validator = Validator::make($request->all(), [
            'disk'               => ['required', 'string', Rule::in($disks)],
            'chunk_size_mb'      => ['required', 'integer', 'min:1', "max:{$maxChunkCeil}"],
            'max_file_size_mb'   => ['required', 'integer', 'min:1', 'max:4096'],
            'ttl_hours'          => ['required', 'integer', 'min:1', 'max:168'],
            'allowed_extensions' => ['nullable'],
            'import_mode'        => ['required', 'string', Rule::in(SettingsService::IMPORT_MODES)],
            'queue_threshold_kb' => ['required', 'integer', 'min:64', 'max:51200'],
            'import_chunk_size'  => ['required', 'integer', 'min:50', 'max:5000'],
            'max_errors_sample'  => ['required', 'integer', 'min:10', 'max:500'],
        ]);

        if ($validator->fails()) {
            return $this->validationErrorResponse($request, $validator);
        }

        $saved = $this->settings->saveGroup('uploads', $validator->validated());

        return $this->successResponse($request, 'Upload & CSV import settings saved.', ['values' => $saved]);
    }

    // ── 6. Email & Mailer (/dashboard/settings/mail) ─────────

    public function mail(Request $request): InertiaResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $data = [
            ...$this->hubProps($request, 'mail'),
            'values'           => $this->settings->maskedMailForFrontend(),
            'mailers'          => SettingsService::MAILERS,
            'defaultTestEmail' => (string) ($request->user()?->email ?? ''),
        ];

        return $this->isJsonApi($request)
            ? response()->json($data)
            : Inertia::render($this->pagePrefix() . '/Mail', $data);
    }

    public function updateMail(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $validator = Validator::make($request->all(), [
            'override_enabled'     => ['required', 'boolean'],
            'mailer'               => ['required', 'string', Rule::in(SettingsService::MAILERS)],
            'host'                 => ['nullable', 'string', 'max:255'],
            'port'                 => ['required', 'integer', 'min:1', 'max:65535'],
            'encryption'           => ['required', 'string', Rule::in(SettingsService::MAIL_ENCRYPTIONS)],
            'username'             => ['nullable', 'string', 'max:255'],
            'password'             => ['nullable', 'string', 'max:512'],
            'clear_password'       => ['sometimes', 'boolean'],
            'from_address'         => ['nullable', 'email', 'max:160'],
            'from_name'            => ['nullable', 'string', 'max:120'],
            'reply_to_address'     => ['nullable', 'email', 'max:160'],
            'resend_key'           => ['nullable', 'string', 'max:512'],
            'clear_resend_key'     => ['sometimes', 'boolean'],
            'postmark_token'       => ['nullable', 'string', 'max:512'],
            'clear_postmark_token' => ['sometimes', 'boolean'],
            'mailgun_domain'       => ['nullable', 'string', 'max:255'],
            'mailgun_endpoint'     => ['nullable', 'string', 'max:255'],
            'mailgun_secret'       => ['nullable', 'string', 'max:512'],
            'clear_mailgun_secret' => ['sometimes', 'boolean'],
            'ses_key'              => ['nullable', 'string', 'max:255'],
            'ses_secret'           => ['nullable', 'string', 'max:512'],
            'clear_ses_secret'     => ['sometimes', 'boolean'],
            'ses_region'           => ['nullable', 'string', 'max:64'],
        ]);

        if ($validator->fails()) {
            return $this->validationErrorResponse($request, $validator);
        }

        $removeFlags = [];
        foreach (array_keys(SettingsService::MAIL_SECRET_FIELDS) as $plainKey) {
            if ($request->boolean("clear_{$plainKey}")) {
                $removeFlags[$plainKey] = true;
            }
        }

        $this->settings->saveGroup('mail', $validator->validated(), [], $removeFlags);

        return $this->successResponse($request, 'Email & Mailer settings saved.', [
            'values' => $this->settings->maskedMailForFrontend(),
        ]);
    }

    public function sendTestMail(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $validator = Validator::make($request->all(), [
            'recipient' => ['required', 'email', 'max:160'],
        ]);

        if ($validator->fails()) {
            return $this->validationErrorResponse($request, $validator);
        }

        $recipient = (string) $validator->validated()['recipient'];
        $siteName  = (string) $this->settings->get('general.site_name', config('app.name', 'Laravel'));
        $mailCfg   = $this->settings->group('mail');

        // Ensure latest saved runtime mail config is active before sending
        $this->settings->applyRuntimeMailConfig(force: true);

        try {
            Mail::raw(
                "This is a test email sent from {$siteName} App Settings at " .
                ($this->settings->formatDateTime(now()) ?? now()->toDateTimeString()) .
                " ({$this->settings->timezone()}).\n\nYour mail configuration is working properly.",
                function (Message $message) use ($recipient, $siteName, $mailCfg): void {
                    $message->to($recipient)
                        ->subject("[{$siteName}] Test Email — Mail Configuration Verified");

                    if (!empty($mailCfg['override_enabled']) && !empty($mailCfg['reply_to_address'])) {
                        $message->replyTo((string) $mailCfg['reply_to_address']);
                    }
                }
            );
        } catch (\Throwable $e) {
            $errMsg = 'Failed to send test email: ' . $e->getMessage();

            return $this->isJsonApi($request)
                ? response()->json(['message' => $errMsg], 422)
                : back()->with('error', $errMsg);
        }

        return $this->successResponse($request, "Test email sent to {$recipient}.");
    }

    // ── 7. Security & Access (/dashboard/settings/security) ──

    public function security(Request $request): InertiaResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $data = [
            ...$this->hubProps($request, 'security'),
            'values'            => $this->settings->group('security'),
            'permissionsMatrix' => $this->settings->permissionsMatrix(),
        ];

        return $this->isJsonApi($request)
            ? response()->json($data)
            : Inertia::render($this->pagePrefix() . '/Security', $data);
    }

    public function updateSecurity(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $validator = Validator::make($request->all(), [
            'delete_confirm_mode'               => ['required', 'string', Rule::in(SettingsService::DELETE_CONFIRM_MODES)],
            'delete_confirm_keyword'            => ['nullable', 'string', 'max:32'],
            'delete_confirm_warning'            => ['nullable', 'string', 'max:260'],
            'password_min_length'               => ['required', 'integer', 'min:6', 'max:64'],
            'password_require_mixed_case'       => ['required', 'boolean'],
            'password_require_numbers'          => ['required', 'boolean'],
            'password_require_symbols'          => ['required', 'boolean'],
            'allow_registration'                => ['required', 'boolean'],
            'require_email_verification_banner' => ['required', 'boolean'],
        ]);

        if ($validator->fails()) {
            return $this->validationErrorResponse($request, $validator);
        }

        $saved = $this->settings->saveGroup('security', $validator->validated());

        return $this->successResponse($request, 'Security & Access settings saved.', ['values' => $saved]);
    }

    // ── 9. Announcements & System (/dashboard/settings/system) ─

    public function system(Request $request): InertiaResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $data = [
            ...$this->hubProps($request, 'system'),
            'values'       => $this->settings->group('system'),
            'systemHealth' => $this->settings->systemHealth(),
        ];

        return $this->isJsonApi($request)
            ? response()->json($data)
            : Inertia::render($this->pagePrefix() . '/System', $data);
    }

    public function updateSystem(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $validator = Validator::make($request->all(), [
            'announcement_enabled'     => ['required', 'boolean'],
            'announcement_message'     => ['nullable', 'string', 'max:300'],
            'announcement_variant'     => ['required', 'string', Rule::in(SettingsService::ANNOUNCEMENT_VARIANTS)],
            'announcement_link_label'  => ['nullable', 'string', 'max:60'],
            'announcement_link_url'    => ['nullable', 'string', 'max:255'],
            'announcement_dismissible' => ['required', 'boolean'],
            'announcement_starts_at'   => ['nullable', 'date'],
            'announcement_ends_at'     => ['nullable', 'date', 'after_or_equal:announcement_starts_at'],
        ]);

        if ($validator->fails()) {
            return $this->validationErrorResponse($request, $validator);
        }

        $saved = $this->settings->saveGroup('system', $validator->validated());

        return $this->successResponse($request, 'Announcements & System settings saved.', [
            'values' => $saved,
        ]);
    }

    public function clearCache(Request $request): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $this->settings->clearAllCaches();

        return $this->successResponse($request, 'Settings & Theme caches cleared.');
    }

    // ── Reset Any Group to Defaults ──────────────────────────

    public function reset(Request $request, string $group): RedirectResponse|JsonResponse
    {
        $this->authorizeManager($request);

        $normalized = str_replace('-', '_', strtolower($group));
        if (!in_array($normalized, SettingsService::EDITABLE_GROUPS, true)) {
            abort(404, "Unknown settings group [{$group}].");
        }

        $defaults = $this->settings->resetGroup($normalized);
        $payload  = match ($normalized) {
            'mail' => ['values' => $this->settings->maskedMailForFrontend()],
            'seo'  => ['values' => [...$defaults, 'og_image_url' => $this->settings->resolveFileUrl($defaults['og_image_path'] ?? null)]],
            default => ['values' => $defaults],
        };

        return $this->successResponse($request, 'Section reset to defaults.', $payload);
    }

    // ── Response Helpers ─────────────────────────────────────

    protected function validationErrorResponse(
        Request $request,
        \Illuminate\Contracts\Validation\Validator $validator
    ): RedirectResponse|JsonResponse {
        if ($this->isJsonApi($request)) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors'  => $validator->errors(),
            ], 422);
        }

        return back()->withErrors($validator)->withInput();
    }

    /**
     * @param  array<string, mixed>  $extra
     */
    protected function successResponse(
        Request $request,
        string $message,
        array $extra = []
    ): RedirectResponse|JsonResponse {
        if ($this->isJsonApi($request)) {
            return response()->json([
                'message'      => $message,
                'crudSettings' => $this->settings->sharedProps($request->user()),
                ...$extra,
            ]);
        }

        return back()->with('success', $message);
    }
}
