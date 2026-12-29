import { cn } from '@/lib/utils';
import { Lock, Moon, Sun } from 'lucide-react';
import { useState } from 'react';

export const AUTH_FALLBACK_STYLES = [
    {
        value: 'gradient-brand',
        label: 'Brand Gradient',
        preview: 'bg-gradient-to-br from-primary via-primary/85 to-zinc-900',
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

export interface AuthScreenMiniPreviewProps {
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
}

/**
 * Interactive Light/Dark live mini-preview of `<CrudAuthLayout />`
 * used inside `<BrandingIdentityPanel />`.
 */
export function AuthScreenMiniPreview({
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
}: AuthScreenMiniPreviewProps) {
    const [darkPreview, setDarkPreview] = useState(false);

    const fallbackBg =
        AUTH_FALLBACK_STYLES.find((s) => s.value === fallbackStyle)?.preview ??
        AUTH_FALLBACK_STYLES[0].preview;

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
                    <p className="border-t border-white/15 pt-1.5 text-[8px] text-white/70 italic">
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
                        ? 'm-3 rounded-lg border border-zinc-800 bg-zinc-900 shadow-sm'
                        : 'm-3 rounded-lg border border-zinc-200 bg-white shadow-sm'),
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
                    <div className="flex min-h-[260px] flex-col justify-center">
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
