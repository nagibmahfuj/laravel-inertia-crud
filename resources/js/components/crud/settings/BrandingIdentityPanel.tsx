import { CrudSwitch } from '@/components/crud/CrudSwitch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import {
    Check,
    Image as ImageIcon,
    Info,
    Lock,
    Moon,
    PanelLeft,
    Sun,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { SettingsCard, SettingsSaveBar } from './SettingsCard';
import { SettingsImageUploader } from './SettingsImageUploader';

export interface BrandingSettingsValues {
    logo_url: string | null;
    logo_dark_url: string | null;
    sidebar_icon_url: string | null;
    favicon_url: string | null;
    notification_icon_url: string | null;
    default_image_url: string | null;
    auth_layout: 'split-left' | 'split-right' | 'card' | 'simple' | string;
    auth_eyebrow: string;
    auth_heading: string;
    auth_description: string;
    auth_quote: string;
    auth_image_url: string | null;
    auth_fallback_style:
        | 'gradient-brand'
        | 'gradient-dark'
        | 'mesh-subtle'
        | 'solid-primary'
        | string;
    auth_overlay_opacity: number;
    auth_show_logo: boolean;
}

export interface BrandingIdentityPanelProps {
    values: BrandingSettingsValues;
    siteName?: string;
    settingsBaseUrl?: string;
}

interface BrandingFormData {
    logo: File | null;
    logo_dark: File | null;
    sidebar_icon: File | null;
    favicon: File | null;
    notification_icon: File | null;
    default_image: File | null;
    auth_image: File | null;
    remove_logo: boolean;
    remove_logo_dark: boolean;
    remove_sidebar_icon: boolean;
    remove_favicon: boolean;
    remove_notification_icon: boolean;
    remove_default_image: boolean;
    remove_auth_image: boolean;
    auth_layout: string;
    auth_eyebrow: string;
    auth_heading: string;
    auth_description: string;
    auth_quote: string;
    auth_fallback_style: string;
    auth_overlay_opacity: number;
    auth_show_logo: boolean;
}

const AUTH_LAYOUT_OPTIONS = [
    { value: 'split-left', label: 'Split Left', desc: 'Visual on left' },
    { value: 'split-right', label: 'Split Right', desc: 'Visual on right' },
    { value: 'card', label: 'Centered Card', desc: 'Elevated card' },
    { value: 'simple', label: 'Minimal', desc: 'Clean focused' },
] as const;

const FALLBACK_STYLES = [
    {
        value: 'gradient-brand',
        label: 'Brand Gradient',
        preview:
            'bg-gradient-to-br from-primary via-primary/85 to-zinc-900',
    },
    {
        value: 'gradient-dark',
        label: 'Obsidian Dark',
        preview: 'bg-gradient-to-br from-zinc-900 via-slate-900 to-zinc-950',
    },
    {
        value: 'mesh-subtle',
        label: 'Soft Mesh',
        preview:
            'bg-[radial-gradient(ellipse_at_top_right,var(--primary),transparent_65%),linear-gradient(135deg,#0f172a,#1e293b)]',
    },
    {
        value: 'solid-primary',
        label: 'Solid Primary',
        preview: 'bg-primary',
    },
] as const;

function AuthScreenMiniPreview({
    layout,
    eyebrow,
    heading,
    description,
    quote,
    imageUrl,
    logoUrl,
    siteName,
    fallbackStyle,
    overlayOpacity,
    showLogo,
}: {
    layout: string;
    eyebrow: string;
    heading: string;
    description: string;
    quote: string;
    imageUrl: string | null;
    logoUrl: string | null;
    siteName: string;
    fallbackStyle: string;
    overlayOpacity: number;
    showLogo: boolean;
}) {
    const [darkPreview, setDarkPreview] = useState(false);

    const fallbackBg =
        FALLBACK_STYLES.find((s) => s.value === fallbackStyle)?.preview ??
        FALLBACK_STYLES[0].preview;

    const isSplit = layout === 'split-left' || layout === 'split-right';
    const visualFirst = layout === 'split-left';

    const visualPanel = (
        <div
            className={cn(
                'relative flex flex-col justify-between overflow-hidden p-4 text-white',
                !imageUrl && fallbackBg,
                isSplit ? 'min-h-[260px]' : 'min-h-[110px]',
            )}
        >
            {imageUrl && (
                <>
                    <img
                        src={imageUrl}
                        alt="Auth visual preview"
                        className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div
                        className="absolute inset-0 bg-black"
                        style={{ opacity: overlayOpacity / 100 }}
                    />
                </>
            )}

            <div className="relative z-10 flex items-center gap-1.5">
                {showLogo &&
                    (logoUrl ? (
                        <img
                            src={logoUrl}
                            alt={siteName}
                            className="max-h-5 max-w-[110px] object-contain"
                        />
                    ) : (
                        <span className="text-[11px] font-semibold tracking-tight">
                            {siteName}
                        </span>
                    ))}
            </div>

            <div className="relative z-10 space-y-1">
                {eyebrow && (
                    <span className="inline-block rounded-full bg-white/15 px-2 py-0.5 text-[8px] font-medium tracking-wider uppercase backdrop-blur-xs">
                        {eyebrow}
                    </span>
                )}
                <div className="line-clamp-2 text-xs leading-snug font-bold">
                    {heading || 'Welcome back'}
                </div>
                {description && (
                    <p className="line-clamp-3 text-[9px] leading-relaxed text-white/80">
                        {description}
                    </p>
                )}
                {quote && (
                    <p className="border-t border-white/15 pt-1.5 text-[8px] italic text-white/70">
                        {quote}
                    </p>
                )}
            </div>
        </div>
    );

    const formPanel = (
        <div
            className={cn(
                'flex flex-col justify-center p-4',
                layout === 'card' &&
                    (darkPreview
                        ? 'bg-zinc-900 border-zinc-800 m-3 rounded-lg border shadow-sm'
                        : 'bg-white border-zinc-200 m-3 rounded-lg border shadow-sm'),
            )}
        >
            {!isSplit && showLogo && (
                <div className="mb-2.5 flex justify-center">
                    {logoUrl ? (
                        <img
                            src={logoUrl}
                            alt={siteName}
                            className="max-h-5 max-w-[100px] object-contain"
                        />
                    ) : (
                        <span className="text-[11px] font-bold">
                            {siteName}
                        </span>
                    )}
                </div>
            )}
            <div className="mb-3 space-y-0.5 text-center">
                <div className="text-[11px] font-semibold">
                    {isSplit ? 'Sign in' : heading || 'Sign in'}
                </div>
                <div className="text-[9px] opacity-60">
                    {isSplit
                        ? 'Enter your email and password'
                        : description || 'Enter your credentials'}
                </div>
            </div>
            <div className="space-y-2">
                <div
                    className={cn(
                        'h-5 rounded-sm border px-2 text-[8px] leading-5 opacity-60',
                        darkPreview
                            ? 'border-zinc-700 bg-zinc-950'
                            : 'border-zinc-200 bg-zinc-50',
                    )}
                >
                    admin@example.com
                </div>
                <div
                    className={cn(
                        'h-5 rounded-sm border px-2 text-[8px] leading-5 opacity-60',
                        darkPreview
                            ? 'border-zinc-700 bg-zinc-950'
                            : 'border-zinc-200 bg-zinc-50',
                    )}
                >
                    ••••••••
                </div>
                <div className="bg-primary text-primary-foreground flex h-5 items-center justify-center rounded-sm text-[9px] font-medium">
                    <Lock className="mr-1 h-2.5 w-2.5" aria-hidden="true" />
                    Log in
                </div>
            </div>
        </div>
    );

    return (
        <div className="bg-card border-border rounded-xl border p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-foreground text-xs font-semibold">
                    Live Login Screen Preview
                </span>
                <div className="bg-muted inline-flex rounded-md p-0.5">
                    <button
                        type="button"
                        onClick={() => setDarkPreview(false)}
                        className={cn(
                            'inline-flex cursor-pointer items-center gap-1 rounded-xs px-1.5 py-0.5 text-[10px] font-medium',
                            !darkPreview
                                ? 'bg-background text-foreground shadow-xs'
                                : 'text-muted-foreground',
                        )}
                    >
                        <Sun className="h-2.5 w-2.5" aria-hidden="true" />
                        Light
                    </button>
                    <button
                        type="button"
                        onClick={() => setDarkPreview(true)}
                        className={cn(
                            'inline-flex cursor-pointer items-center gap-1 rounded-xs px-1.5 py-0.5 text-[10px] font-medium',
                            darkPreview
                                ? 'bg-background text-foreground shadow-xs'
                                : 'text-muted-foreground',
                        )}
                    >
                        <Moon className="h-2.5 w-2.5" aria-hidden="true" />
                        Dark
                    </button>
                </div>
            </div>

            <div
                className={cn(
                    'overflow-hidden rounded-lg border transition-colors',
                    darkPreview
                        ? 'border-zinc-800 bg-zinc-950 text-zinc-100'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-900',
                )}
            >
                {isSplit ? (
                    <div className="grid grid-cols-2">
                        {visualFirst ? (
                            <>
                                {visualPanel}
                                {formPanel}
                            </>
                        ) : (
                            <>
                                {formPanel}
                                {visualPanel}
                            </>
                        )}
                    </div>
                ) : (
                    <div className="min-h-[260px] flex flex-col justify-center">
                        {formPanel}
                    </div>
                )}
            </div>
            <p className="text-muted-foreground mt-2.5 text-[11px]">
                Updates live as you edit copy, upload an image, or switch auth
                layouts.
            </p>
        </div>
    );
}

/**
 * Merged **Branding & Identity** studio uniting Logos & Assets + Auth Screen Visual
 * behind a clean 2-tab switcher inside `/dashboard/settings/branding`.
 */
export function BrandingIdentityPanel({
    values,
    siteName = 'Dashboard',
    settingsBaseUrl = '/dashboard/settings',
}: BrandingIdentityPanelProps) {
    const [tab, setTab] = useState<'logos' | 'auth'>('logos');

    const form = useForm<BrandingFormData>({
        logo: null,
        logo_dark: null,
        sidebar_icon: null,
        favicon: null,
        notification_icon: null,
        default_image: null,
        auth_image: null,
        remove_logo: false,
        remove_logo_dark: false,
        remove_sidebar_icon: false,
        remove_favicon: false,
        remove_notification_icon: false,
        remove_default_image: false,
        remove_auth_image: false,
        auth_layout: values.auth_layout || 'split-left',
        auth_eyebrow: values.auth_eyebrow || '',
        auth_heading: values.auth_heading || '',
        auth_description: values.auth_description || '',
        auth_quote: values.auth_quote || '',
        auth_fallback_style: values.auth_fallback_style || 'gradient-brand',
        auth_overlay_opacity: values.auth_overlay_opacity ?? 40,
        auth_show_logo: values.auth_show_logo ?? true,
    });

    const authImagePreviewUrl = useMemo(() => {
        if (form.data.remove_auth_image) return null;
        if (form.data.auth_image) {
            return URL.createObjectURL(form.data.auth_image);
        }
        return values.auth_image_url;
    }, [form.data.auth_image, form.data.remove_auth_image, values.auth_image_url]);

    const logoPreviewUrl = useMemo(() => {
        if (form.data.remove_logo_dark && form.data.remove_logo) return null;
        if (form.data.logo_dark) return URL.createObjectURL(form.data.logo_dark);
        if (!form.data.remove_logo_dark && values.logo_dark_url) {
            return values.logo_dark_url;
        }
        if (form.data.logo) return URL.createObjectURL(form.data.logo);
        if (!form.data.remove_logo && values.logo_url) return values.logo_url;
        return null;
    }, [
        form.data.logo,
        form.data.logo_dark,
        form.data.remove_logo,
        form.data.remove_logo_dark,
        values.logo_dark_url,
        values.logo_url,
    ]);

    useEffect(() => {
        return () => {
            if (authImagePreviewUrl?.startsWith('blob:')) {
                URL.revokeObjectURL(authImagePreviewUrl);
            }
        };
    }, [authImagePreviewUrl]);

    useEffect(() => {
        return () => {
            if (logoPreviewUrl?.startsWith('blob:')) {
                URL.revokeObjectURL(logoPreviewUrl);
            }
        };
    }, [logoPreviewUrl]);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post(`${settingsBaseUrl}/branding`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                form.setData((prev) => ({
                    ...prev,
                    logo: null,
                    logo_dark: null,
                    sidebar_icon: null,
                    favicon: null,
                    notification_icon: null,
                    default_image: null,
                    auth_image: null,
                    remove_logo: false,
                    remove_logo_dark: false,
                    remove_sidebar_icon: false,
                    remove_favicon: false,
                    remove_notification_icon: false,
                    remove_default_image: false,
                    remove_auth_image: false,
                }));
            },
        });
    };

    const handleReset = () => {
        router.delete(`${settingsBaseUrl}/branding`, {
            preserveScroll: true,
            preserveState: false,
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* 2-Tab Switcher: Logos & Assets | Auth Screen */}
            <div
                role="tablist"
                aria-label="Branding sections"
                className="bg-muted/70 border-border inline-grid grid-cols-2 gap-1 rounded-lg border p-1"
            >
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'logos'}
                    onClick={() => setTab('logos')}
                    className={cn(
                        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
                        tab === 'logos'
                            ? 'bg-background text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    Logos & Assets
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'auth'}
                    onClick={() => setTab('auth')}
                    className={cn(
                        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
                        tab === 'auth'
                            ? 'bg-background text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Auth & Login Screen
                </button>
            </div>

            {/* ── TAB 1: LOGOS & ASSETS ── */}
            {tab === 'logos' && (
                <div className="space-y-6">
                    <SettingsCard
                        title="Company Logo"
                        description="Primary brand logo displayed in navigation headers, expanded sidebar, and auth screens. Optionally upload a dedicated light/monochrome logo for dark sidebars."
                        icon="Image"
                        iconClassName="text-blue-500"
                        badge={values.logo_url ? 'Configured' : undefined}
                    >
                        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                            <SettingsImageUploader
                                label="Primary Logo (Light Surfaces)"
                                currentUrl={values.logo_url}
                                file={form.data.logo}
                                markedForRemoval={form.data.remove_logo}
                                onFileChange={(f) => form.setData('logo', f)}
                                onRemoveChange={(r) =>
                                    form.setData('remove_logo', r)
                                }
                                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                maxSizeMb={2}
                                previewMode="logo"
                                defaultSurface="light"
                                siteName={siteName}
                                helperText="Recommended: 200×80 px (transparent PNG or SVG). Up to 2 MB."
                                error={form.errors.logo}
                            />

                            <SettingsImageUploader
                                label="Dark / Dark-Sidebar Logo (Optional)"
                                currentUrl={values.logo_dark_url}
                                file={form.data.logo_dark}
                                markedForRemoval={form.data.remove_logo_dark}
                                onFileChange={(f) =>
                                    form.setData('logo_dark', f)
                                }
                                onRemoveChange={(r) =>
                                    form.setData('remove_logo_dark', r)
                                }
                                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                maxSizeMb={2}
                                previewMode="logo"
                                defaultSurface="dark"
                                siteName={siteName}
                                helperText="Shown in Dark Mode, dark sidebars, and auth visual panels. Falls back to Primary Logo when empty."
                                error={form.errors.logo_dark}
                            />
                        </div>
                    </SettingsCard>

                    <SettingsCard
                        title="Sidebar Icon"
                        icon="Sparkles"
                        iconClassName="text-violet-500"
                        badge={
                            values.sidebar_icon_url ? 'Configured' : undefined
                        }
                    >
                        <SettingsImageUploader
                            label="Upload Sidebar Icon"
                            currentUrl={values.sidebar_icon_url}
                            file={form.data.sidebar_icon}
                            markedForRemoval={form.data.remove_sidebar_icon}
                            onFileChange={(f) =>
                                form.setData('sidebar_icon', f)
                            }
                            onRemoveChange={(r) =>
                                form.setData('remove_sidebar_icon', r)
                            }
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            maxSizeMb={2}
                            previewMode="icon-dual"
                            helperText="Square mark displayed when the sidebar is collapsed to icon mode. Recommended: 128×128 px. PNG, SVG, WEBP, or JPEG up to 2 MB."
                            error={form.errors.sidebar_icon}
                        />
                    </SettingsCard>

                    <SettingsCard
                        title="Favicon"
                        icon="Globe"
                        iconClassName="text-emerald-500"
                        badge={values.favicon_url ? 'Configured' : undefined}
                    >
                        <SettingsImageUploader
                            label="Upload Favicon"
                            currentUrl={values.favicon_url}
                            file={form.data.favicon}
                            markedForRemoval={form.data.remove_favicon}
                            onFileChange={(f) => form.setData('favicon', f)}
                            onRemoveChange={(r) =>
                                form.setData('remove_favicon', r)
                            }
                            accept="image/x-icon,image/vnd.microsoft.icon,image/png,image/svg+xml,image/webp,image/jpeg"
                            maxSizeMb={2}
                            previewMode="favicon"
                            siteName={siteName}
                            helperText="Automatically injected via @crudTheme into browser tabs & bookmarks. Recommended: 32×32 px ICO, PNG, or SVG up to 2 MB."
                            error={form.errors.favicon}
                        />
                    </SettingsCard>

                    <SettingsCard
                        title="App & Notification Icon"
                        icon="Bell"
                        iconClassName="text-sky-500"
                        badge={
                            values.notification_icon_url
                                ? 'Configured'
                                : undefined
                        }
                    >
                        <SettingsImageUploader
                            label="Upload Notification Icon"
                            currentUrl={values.notification_icon_url}
                            file={form.data.notification_icon}
                            markedForRemoval={
                                form.data.remove_notification_icon
                            }
                            onFileChange={(f) =>
                                form.setData('notification_icon', f)
                            }
                            onRemoveChange={(r) =>
                                form.setData('remove_notification_icon', r)
                            }
                            accept="image/png,image/jpeg,image/webp,image/x-icon"
                            maxSizeMb={1}
                            previewMode="icon-dual"
                            helperText="Square emblem for web push notifications, PWA icons, and email headers. Recommended: 192×192 px PNG or WEBP, up to 1 MB."
                            error={form.errors.notification_icon}
                        />
                    </SettingsCard>

                    <SettingsCard
                        title="Default Placeholder Image"
                        icon="Image"
                        iconClassName="text-amber-500"
                        badge={
                            values.default_image_url ? 'Configured' : undefined
                        }
                    >
                        <SettingsImageUploader
                            label="Upload Default Image"
                            currentUrl={values.default_image_url}
                            file={form.data.default_image}
                            markedForRemoval={form.data.remove_default_image}
                            onFileChange={(f) =>
                                form.setData('default_image', f)
                            }
                            onRemoveChange={(r) =>
                                form.setData('remove_default_image', r)
                            }
                            accept="image/png,image/jpeg,image/webp"
                            maxSizeMb={2}
                            previewMode="square"
                            helperText="Displayed automatically across CRUD tables & show views wherever a record's image column is empty. Recommended: 512×512 px PNG, WEBP, or JPEG up to 2 MB."
                            error={form.errors.default_image}
                        />
                    </SettingsCard>

                    {/* Brand Guidelines Card */}
                    <div className="border-violet-500/20 bg-violet-500/5 rounded-xl border p-5">
                        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300">
                            <Info className="h-4 w-4" aria-hidden="true" />
                            Brand Guidelines
                        </div>
                        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <div className="text-foreground font-semibold">
                                    Logo Requirements
                                </div>
                                <ul className="text-muted-foreground list-disc space-y-1 pl-4">
                                    <li>Transparent background (PNG or SVG)</li>
                                    <li>Minimum 200px wide for crisp Retina rendering</li>
                                    <li>Upload a Dark variant for dark sidebars</li>
                                    <li>Use the Light / Dark / Grid surface preview above</li>
                                </ul>
                            </div>
                            <div className="space-y-1.5">
                                <div className="text-foreground font-semibold">
                                    Favicon & Icon Best Practices
                                </div>
                                <ul className="text-muted-foreground list-disc space-y-1 pl-4">
                                    <li>32×32 px ICO or SVG for universal tab support</li>
                                    <li>128×128 px square icon for collapsed sidebar</li>
                                    <li>192×192 px square PNG for notifications & PWA</li>
                                    <li>Keep marks simple and high-contrast at 16px</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── TAB 2: AUTH & LOGIN SCREEN ── */}
            {tab === 'auth' && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px] xl:items-start">
                    <div className="space-y-6">
                        <SettingsCard
                            title="Auth Screen Layout"
                            description="Controls the structure rendered by <CrudAuthLayout /> on Login, Register, Reset Password, and 2FA screens."
                            icon="LayoutGrid"
                            iconClassName="text-primary"
                        >
                            <div
                                role="radiogroup"
                                aria-label="Auth screen layout"
                                className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                            >
                                {AUTH_LAYOUT_OPTIONS.map((opt) => {
                                    const selected =
                                        form.data.auth_layout === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            role="radio"
                                            aria-checked={selected}
                                            onClick={() =>
                                                form.setData(
                                                    'auth_layout',
                                                    opt.value,
                                                )
                                            }
                                            className={cn(
                                                'relative flex cursor-pointer flex-col items-start rounded-lg border-2 p-3 text-left transition-colors',
                                                selected
                                                    ? 'border-primary bg-primary/5'
                                                    : 'border-border hover:border-muted-foreground/40',
                                            )}
                                        >
                                            {selected && (
                                                <span className="bg-primary text-primary-foreground absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full">
                                                    <Check
                                                        className="h-2.5 w-2.5"
                                                        strokeWidth={3}
                                                    />
                                                </span>
                                            )}
                                            <span className="text-foreground text-xs font-semibold">
                                                {opt.label}
                                            </span>
                                            <span className="text-muted-foreground text-[10px]">
                                                {opt.desc}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </SettingsCard>

                        <SettingsCard
                            title="Copy & Messaging"
                            icon="FileText"
                            iconClassName="text-blue-500"
                        >
                            <div className="space-y-2">
                                <Label htmlFor="crud-auth-eyebrow">
                                    Eyebrow Badge (Optional)
                                </Label>
                                <Input
                                    id="crud-auth-eyebrow"
                                    value={form.data.auth_eyebrow}
                                    onChange={(e) =>
                                        form.setData(
                                            'auth_eyebrow',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="e.g. Admin Workspace"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="crud-auth-heading">
                                    Heading{' '}
                                    <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="crud-auth-heading"
                                    value={form.data.auth_heading}
                                    onChange={(e) =>
                                        form.setData(
                                            'auth_heading',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Run your workspace from one place"
                                />
                                {form.errors.auth_heading && (
                                    <p className="text-destructive text-xs">
                                        {form.errors.auth_heading}
                                    </p>
                                )}
                                <p className="text-muted-foreground text-xs">
                                    Short headline displayed over the auth
                                    visual panel.
                                </p>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="crud-auth-description">
                                    Description{' '}
                                    <span className="text-destructive">*</span>
                                </Label>
                                <Textarea
                                    id="crud-auth-description"
                                    rows={3}
                                    value={form.data.auth_description}
                                    onChange={(e) =>
                                        form.setData(
                                            'auth_description',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Supporting copy shown below the heading."
                                />
                                {form.errors.auth_description && (
                                    <p className="text-destructive text-xs">
                                        {form.errors.auth_description}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="crud-auth-quote">
                                    Footer Quote / Caption (Optional)
                                </Label>
                                <Input
                                    id="crud-auth-quote"
                                    value={form.data.auth_quote}
                                    onChange={(e) =>
                                        form.setData(
                                            'auth_quote',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Trusted by operations teams worldwide."
                                />
                            </div>
                        </SettingsCard>

                        <SettingsCard
                            title="Visual Panel & Image"
                            icon="Image"
                            iconClassName="text-emerald-500"
                            badge={
                                values.auth_image_url ? 'Configured' : undefined
                            }
                        >
                            <SettingsImageUploader
                                label="Upload Visual Image (Optional)"
                                currentUrl={values.auth_image_url}
                                file={form.data.auth_image}
                                markedForRemoval={form.data.remove_auth_image}
                                onFileChange={(f) =>
                                    form.setData('auth_image', f)
                                }
                                onRemoveChange={(r) =>
                                    form.setData('remove_auth_image', r)
                                }
                                accept="image/png,image/jpeg,image/webp"
                                maxSizeMb={2}
                                previewMode="banner"
                                helperText="Optional background photo for split auth screens. Leave empty to use the fallback gradient below. JPEG, PNG, or WEBP up to 2 MB."
                                error={form.errors.auth_image}
                            />

                            <div className="space-y-2 pt-2">
                                <Label>Fallback Gradient Style</Label>
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                    {FALLBACK_STYLES.map((style) => {
                                        const selected =
                                            form.data.auth_fallback_style ===
                                            style.value;
                                        return (
                                            <button
                                                key={style.value}
                                                type="button"
                                                onClick={() =>
                                                    form.setData(
                                                        'auth_fallback_style',
                                                        style.value,
                                                    )
                                                }
                                                className={cn(
                                                    'flex cursor-pointer flex-col gap-1.5 rounded-lg border p-2 text-left transition-colors',
                                                    selected
                                                        ? 'border-primary ring-primary/20 ring-1'
                                                        : 'border-border hover:bg-muted/40',
                                                )}
                                            >
                                                <span
                                                    className={cn(
                                                        'block h-7 w-full rounded-sm',
                                                        style.preview,
                                                    )}
                                                />
                                                <span className="truncate text-[11px] font-medium">
                                                    {style.label}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="crud-auth-overlay">
                                        Image Overlay Opacity
                                    </Label>
                                    <span className="text-muted-foreground font-mono text-xs">
                                        {form.data.auth_overlay_opacity}%
                                    </span>
                                </div>
                                <input
                                    id="crud-auth-overlay"
                                    type="range"
                                    min={0}
                                    max={80}
                                    step={5}
                                    value={form.data.auth_overlay_opacity}
                                    onChange={(e) =>
                                        form.setData(
                                            'auth_overlay_opacity',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="accent-primary w-full cursor-pointer"
                                />
                                <p className="text-muted-foreground text-xs">
                                    Darkens background photos so white heading
                                    text remains WCAG-AA readable.
                                </p>
                            </div>

                            <div className="border-border flex items-center justify-between gap-4 rounded-lg border p-3.5">
                                <div className="space-y-0.5">
                                    <Label htmlFor="crud-auth-show-logo">
                                        Show Company Logo
                                    </Label>
                                    <p className="text-muted-foreground text-xs">
                                        Display your uploaded brand logo on the
                                        auth screen.
                                    </p>
                                </div>
                                <CrudSwitch
                                    id="crud-auth-show-logo"
                                    checked={form.data.auth_show_logo}
                                    onCheckedChange={(v) =>
                                        form.setData('auth_show_logo', v)
                                    }
                                />
                            </div>
                        </SettingsCard>
                    </div>

                    {/* Sticky Live Preview Sidebar */}
                    <div className="xl:sticky xl:top-20">
                        <AuthScreenMiniPreview
                            layout={form.data.auth_layout}
                            eyebrow={form.data.auth_eyebrow}
                            heading={form.data.auth_heading}
                            description={form.data.auth_description}
                            quote={form.data.auth_quote}
                            imageUrl={authImagePreviewUrl}
                            logoUrl={logoPreviewUrl}
                            siteName={siteName}
                            fallbackStyle={form.data.auth_fallback_style}
                            overlayOpacity={form.data.auth_overlay_opacity}
                            showLogo={form.data.auth_show_logo}
                        />
                    </div>
                </div>
            )}

            <SettingsSaveBar
                processing={form.processing}
                dirty={form.isDirty}
                onDiscard={() => form.reset()}
                onReset={handleReset}
                resetTitle="Reset Branding & Identity?"
                resetDescription="Uploaded logos, favicon, placeholder image, and auth screen copy will be reset to defaults and stored files deleted."
            />
        </form>
    );
}
