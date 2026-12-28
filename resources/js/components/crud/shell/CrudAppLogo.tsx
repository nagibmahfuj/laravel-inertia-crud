import { useSidebar } from '@/components/ui/sidebar';
import { useCrudSettings } from '@/hooks/use-crud-settings';
import {
    contrastingForegroundForHex,
    isHexColor,
    useCrudPreferences,
} from '@/lib/crud-theme';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

export interface CrudAppLogoProps {
    /** Override collapsed detection (useful outside `<SidebarProvider>`). */
    collapsed?: boolean;
    /** Force dark-surface logo selection (e.g., on dark auth visual panels). */
    forceDark?: boolean;
    /** Optional fallback icon rendered when no brand logo/icon is uploaded. */
    fallbackIcon?: ReactNode;
    /** Optional override for the brand text label (defaults to `crudSettings.general.siteName`). */
    siteName?: string;
    className?: string;
}

function useSafeSidebarCollapsed(explicit?: boolean): boolean {
    if (explicit !== undefined) return explicit;
    try {
        const sidebar = useSidebar();
        return sidebar.state === 'collapsed' && !sidebar.isMobile;
    } catch {
        return false;
    }
}

/**
 * Dynamic Brand Logo for `AppSidebar`, headers, and `<CrudAuthLayout />`.
 *
 * - Expanded: renders `logoDarkUrl` on dark sidebars/dark mode (falling back to `logoUrl`),
 *   or `logoUrl` on light surfaces.
 * - Collapsed (icon mode): renders `sidebarIconUrl` (falling back to `logoUrl` or monogram badge).
 * - Zero uploads: gracefully renders the fallback icon + configured `siteName`.
 */
export function CrudAppLogo({
    collapsed,
    forceDark = false,
    fallbackIcon,
    siteName: siteNameProp,
    className,
}: CrudAppLogoProps) {
    const settings = useCrudSettings();
    const { preferences, resolvedAppearance } = useCrudPreferences();
    const isCollapsed = useSafeSidebarCollapsed(collapsed);

    const name = siteNameProp || settings.general.siteName || 'Laravel';
    const { logoUrl, logoDarkUrl, sidebarIconUrl } = settings.branding;

    const isDarkSurface =
        forceDark ||
        preferences.sidebarTheme === 'dark' ||
        preferences.sidebarTheme === 'brand' ||
        (isHexColor(preferences.sidebarTheme) &&
            contrastingForegroundForHex(preferences.sidebarTheme) ===
                'oklch(0.985 0 0)') ||
        (preferences.sidebarTheme === 'default' &&
            resolvedAppearance === 'dark');

    const activeExpandedLogo = isDarkSurface
        ? (logoDarkUrl ?? logoUrl)
        : (logoUrl ?? logoDarkUrl);

    if (isCollapsed) {
        const iconSrc = sidebarIconUrl ?? activeExpandedLogo;
        if (iconSrc) {
            return (
                <div
                    className={cn(
                        'flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md',
                        className,
                    )}
                >
                    <img
                        src={iconSrc}
                        alt={name}
                        className="h-7 w-7 object-contain"
                    />
                </div>
            );
        }

        return (
            <div
                className={cn(
                    'bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 shrink-0 items-center justify-center rounded-md text-xs font-bold [&_svg]:!text-sidebar-primary-foreground',
                    className,
                )}
            >
                {fallbackIcon ?? name.slice(0, 2).toUpperCase()}
            </div>
        );
    }

    if (activeExpandedLogo) {
        return (
            <div
                className={cn(
                    'flex min-w-0 items-center gap-2 py-0.5',
                    className,
                )}
            >
                <img
                    src={activeExpandedLogo}
                    alt={name}
                    className="h-8 max-w-[160px] object-contain object-left"
                />
            </div>
        );
    }

    return (
        <div className={cn('flex min-w-0 items-center gap-2', className)}>
            {sidebarIconUrl ? (
                <div className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-md">
                    <img
                        src={sidebarIconUrl}
                        alt={name}
                        className="h-7 w-7 object-contain"
                    />
                </div>
            ) : (
                <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 shrink-0 items-center justify-center rounded-md text-xs font-bold [&_svg]:!text-sidebar-primary-foreground">
                    {fallbackIcon ?? name.slice(0, 2).toUpperCase()}
                </div>
            )}
            <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{name}</span>
            </div>
        </div>
    );
}
