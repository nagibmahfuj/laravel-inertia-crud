import { useCrudSettings } from '@/hooks/use-crud-settings';
import {
    initializeCrudPreferences,
    syncServerTheme,
    type CrudThemeSharedProp,
} from '@/lib/crud-theme';
import { cn } from '@/lib/utils';
import { Link, usePage } from '@inertiajs/react';
import { useEffect, type ReactNode } from 'react';
import { CrudAppLogo } from './CrudAppLogo';

export interface CrudAuthLayoutProps {
    title?: string;
    description?: string;
    homeHref?: string;
    children: ReactNode;
}

const FALLBACK_GRADIENT_CLASSES: Record<string, string> = {
    'gradient-brand':
        'bg-gradient-to-br from-primary via-primary/85 to-zinc-950',
    'gradient-dark': 'bg-gradient-to-br from-zinc-900 via-slate-900 to-zinc-950',
    'mesh-subtle':
        'bg-[radial-gradient(ellipse_at_top_right,var(--primary),transparent_65%),linear-gradient(135deg,#0f172a,#1e293b)]',
    'solid-primary': 'bg-primary',
};

/**
 * Dynamic Auth Layout driven live by **Branding & Identity → Auth Screen** settings.
 * Drop-in replacement for `resources/js/layouts/auth-layout.tsx` supporting
 * `split-left`, `split-right`, `card`, and `simple` layouts across Login,
 * Register, Password Reset, Email Verification, and 2FA screens.
 */
export function CrudAuthLayout({
    title = '',
    description = '',
    homeHref = '/',
    children,
}: CrudAuthLayoutProps) {
    const page = usePage<{ crudTheme?: CrudThemeSharedProp }>();
    const sharedTheme = page.props.crudTheme;

    // Keep global brand theme synced across guest/auth pages (Login, Register, Reset, 2FA)
    useEffect(() => {
        initializeCrudPreferences(sharedTheme);
    }, []);

    useEffect(() => {
        if (sharedTheme) {
            syncServerTheme(sharedTheme);
        }
    }, [sharedTheme]);

    const settings = useCrudSettings();
    const { branding, general } = settings;

    const layout = branding.authLayout || 'split-left';
    const isSplit = layout === 'split-left' || layout === 'split-right';
    const visualFirst = layout === 'split-left';
    const fallbackClass =
        FALLBACK_GRADIENT_CLASSES[branding.authFallbackStyle] ??
        FALLBACK_GRADIENT_CLASSES['gradient-brand'];

    if (!isSplit) {
        return (
            <div className="bg-muted/40 flex min-h-dvh flex-col items-center justify-center p-6 md:p-10">
                <div className="flex w-full max-w-md flex-col gap-6">
                    {branding.authShowLogo && (
                        <Link
                            href={homeHref}
                            className="flex items-center justify-center gap-2 font-medium"
                        >
                            <CrudAppLogo collapsed={false} />
                        </Link>
                    )}

                    <div
                        className={cn(
                            'flex flex-col gap-6',
                            layout === 'card' &&
                                'bg-card text-card-foreground border-border rounded-xl border p-6 shadow-sm sm:p-8',
                        )}
                    >
                        {(title || description) && (
                            <div className="space-y-1.5 text-center">
                                {title && (
                                    <h1 className="text-xl font-semibold tracking-tight">
                                        {title}
                                    </h1>
                                )}
                                {description && (
                                    <p className="text-muted-foreground text-sm text-balance">
                                        {description}
                                    </p>
                                )}
                            </div>
                        )}
                        {children}
                    </div>

                    {general.copyrightRendered && (
                        <p className="text-muted-foreground text-center text-xs">
                            {general.copyrightRendered}
                        </p>
                    )}
                </div>
            </div>
        );
    }

    const visualPanel = (
        <div
            className={cn(
                'relative hidden h-full flex-col justify-between overflow-hidden p-10 text-white lg:flex',
                !branding.authImageUrl && fallbackClass,
            )}
        >
            {branding.authImageUrl && (
                <>
                    <img
                        src={branding.authImageUrl}
                        alt={branding.authHeading || general.siteName}
                        className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div
                        className="absolute inset-0 bg-black"
                        style={{
                            opacity: Math.max(
                                0,
                                Math.min(80, branding.authOverlayOpacity ?? 40),
                            ) / 100,
                        }}
                    />
                </>
            )}

            <div className="relative z-10">
                {branding.authShowLogo && (
                    <Link
                        href={homeHref}
                        className="inline-flex items-center text-lg font-medium text-white"
                    >
                        <CrudAppLogo collapsed={false} forceDark />
                    </Link>
                )}
            </div>

            <div className="relative z-10 max-w-lg space-y-4">
                {branding.authEyebrow && (
                    <span className="inline-block rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium tracking-wider uppercase backdrop-blur-xs">
                        {branding.authEyebrow}
                    </span>
                )}
                <h2 className="text-3xl leading-tight font-bold tracking-tight text-balance">
                    {branding.authHeading || general.siteName}
                </h2>
                {branding.authDescription && (
                    <p className="text-sm leading-relaxed text-white/85">
                        {branding.authDescription}
                    </p>
                )}
                {branding.authQuote && (
                    <blockquote className="border-t border-white/15 pt-4 text-xs italic text-white/75">
                        {branding.authQuote}
                    </blockquote>
                )}
            </div>

            <div className="relative z-10 text-xs text-white/65">
                {general.copyrightRendered}
            </div>
        </div>
    );

    const formColumn = (
        <div className="bg-background flex min-h-dvh w-full flex-col items-center justify-center p-6 sm:p-8">
            <div className="mx-auto flex w-full max-w-[380px] flex-col justify-center space-y-6">
                {branding.authShowLogo && (
                    <Link
                        href={homeHref}
                        className="flex items-center justify-center lg:hidden"
                    >
                        <CrudAppLogo collapsed={false} />
                    </Link>
                )}

                {(title || description) && (
                    <div className="flex flex-col items-start gap-1.5 text-left sm:items-center sm:text-center">
                        {title && (
                            <h1 className="text-xl font-semibold tracking-tight">
                                {title}
                            </h1>
                        )}
                        {description && (
                            <p className="text-muted-foreground text-sm text-balance">
                                {description}
                            </p>
                        )}
                    </div>
                )}

                {children}
            </div>
        </div>
    );

    return (
        <div className="relative grid min-h-dvh lg:grid-cols-2">
            {visualFirst ? (
                <>
                    {visualPanel}
                    {formColumn}
                </>
            ) : (
                <>
                    {formColumn}
                    {visualPanel}
                </>
            )}
        </div>
    );
}
