import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useTopNav, type TopNavItem } from '@/hooks/use-nav-items';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { CrudAnnouncementBanner } from './CrudAnnouncementBanner';
import { CrudSearchTrigger } from './CrudSearchTrigger';
import { CrudThemeSwitch } from './CrudThemeSwitch';
import {
    CrudTopNav,
    type CrudTopNavCollapseBreakpoint,
} from './CrudTopNav';
import { CrudUserMenu, type CrudUserMenuItem } from './CrudUserMenu';
import { ThemeSettingsTrigger } from './ThemeSettingsTrigger';

export interface CrudHeaderBreadcrumb {
    title: string;
    href?: string | { url: string } | null;
}

export type CrudHeaderNavigationDisplay =
    | 'topnav-and-breadcrumbs'
    | 'topnav'
    | 'breadcrumbs';

export interface CrudHeaderProps {
    breadcrumbs?: CrudHeaderBreadcrumb[];
    topNav?: TopNavItem[];
    /**
     * How Quick Actions (`CrudTopNav`) and Breadcrumbs coexist:
     * - `'topnav-and-breadcrumbs'` (default): TopNav in the main header bar + slim breadcrumb strip below when `breadcrumbs.length > 1` (or inline breadcrumbs when `topNav` is empty).
     * - `'topnav'`: Only TopNav in the header.
     * - `'breadcrumbs'`: Classic inline breadcrumbs only.
     */
    navigationDisplay?: CrudHeaderNavigationDisplay;
    /** Breakpoint below which `CrudTopNav` collapses into the compact Menu dropdown (default: `'xl'`). */
    topNavCollapseBelow?: CrudTopNavCollapseBreakpoint;
    /** Stick to the top of the viewport with subtle backdrop blur on scroll (default: true). */
    sticky?: boolean;
    showSidebarTrigger?: boolean;
    showSearch?: boolean;
    showThemeSwitch?: boolean;
    showThemeSettings?: boolean;
    showUserMenu?: boolean;
    /** Render the global Announcement Banner when active in App Settings (default: true). */
    showAnnouncement?: boolean;
    searchPlaceholder?: string;
    userMenuItems?: CrudUserMenuItem[];
    logoutHref?: string;
    confirmLogout?: boolean;
    /** Optional custom node rendered before the right-hand utility icons. */
    leftOfActions?: ReactNode;
    /** Optional custom node rendered after the right-hand utility icons. */
    rightSlot?: ReactNode;
    className?: string;
}

function resolveHrefString(
    href?: string | { url: string } | null,
): string | null {
    if (!href) return null;
    if (typeof href === 'string') return href;
    if (typeof href === 'object' && typeof href.url === 'string') {
        return href.url;
    }
    return null;
}

function InlineBreadcrumbs({
    breadcrumbs,
    compact = false,
}: {
    breadcrumbs: CrudHeaderBreadcrumb[];
    compact?: boolean;
}) {
    if (breadcrumbs.length === 0) return null;

    return (
        <nav aria-label="Breadcrumb" className="min-w-0">
            <ol
                className={cn(
                    'text-muted-foreground flex flex-wrap items-center gap-1.5',
                    compact ? 'text-xs' : 'text-sm',
                )}
            >
                {breadcrumbs.map((crumb, index) => {
                    const isLast = index === breadcrumbs.length - 1;
                    const href = resolveHrefString(crumb.href);

                    return (
                        <Fragment key={`${crumb.title}-${index}`}>
                            <li className="inline-flex min-w-0 items-center">
                                {isLast || !href ? (
                                    <span
                                        aria-current={isLast ? 'page' : undefined}
                                        className={cn(
                                            'truncate',
                                            isLast
                                                ? 'text-foreground font-medium'
                                                : 'text-muted-foreground',
                                        )}
                                    >
                                        {crumb.title}
                                    </span>
                                ) : (
                                    <Link
                                        href={href}
                                        className="hover:text-foreground truncate transition-colors"
                                    >
                                        {crumb.title}
                                    </Link>
                                )}
                            </li>
                            {!isLast && (
                                <li
                                    aria-hidden="true"
                                    className="text-muted-foreground/60 inline-flex items-center"
                                >
                                    <ChevronRight className="h-3.5 w-3.5" />
                                </li>
                            )}
                        </Fragment>
                    );
                })}
            </ol>
        </nav>
    );
}

/**
 * Composable Admin Shell Header combining:
 * 1. SidebarTrigger + Quick Actions TopNav (desktop links / mobile dropdown) + Breadcrumbs
 * 2. Global Cmd+K Search Trigger
 * 3. Header Light / Dark / System Theme Switcher
 * 4. Role-gated Theme Settings Studio Trigger
 * 5. Header User Avatar Dropdown
 */
export function CrudHeader({
    breadcrumbs = [],
    topNav,
    navigationDisplay = 'topnav-and-breadcrumbs',
    topNavCollapseBelow = 'xl',
    sticky = true,
    showSidebarTrigger = true,
    showSearch = true,
    showThemeSwitch = true,
    showThemeSettings = true,
    showUserMenu = true,
    showAnnouncement = true,
    searchPlaceholder,
    userMenuItems,
    logoutHref,
    confirmLogout = false,
    leftOfActions,
    rightSlot,
    className,
}: CrudHeaderProps) {
    const sharedTopNav = useTopNav();
    const resolvedTopNav = topNav ?? sharedTopNav;
    const hasTopNav = resolvedTopNav.length > 0;

    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        if (!sticky || typeof window === 'undefined') return;
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, [sticky]);

    const showTopNavInBar =
        hasTopNav && navigationDisplay !== 'breadcrumbs';
    const showBreadcrumbsInBar =
        !showTopNavInBar &&
        breadcrumbs.length > 0 &&
        navigationDisplay !== 'topnav';
    const showSubHeaderBreadcrumbs =
        navigationDisplay === 'topnav-and-breadcrumbs' &&
        showTopNavInBar &&
        breadcrumbs.length > 1;

    return (
        <div
            className={cn(
                'w-full',
                sticky && 'sticky top-0 z-30',
                !scrolled &&
                    'md:group-has-data-[variant=inset]/sidebar-wrapper:rounded-t-xl',
            )}
        >
            <header
                className={cn(
                    'border-border/80 bg-background flex h-14 shrink-0 items-center gap-2 border-b px-4 transition-[width,height,box-shadow,background-color,border-radius] ease-linear md:px-6',
                    !scrolled &&
                        'md:group-has-data-[variant=inset]/sidebar-wrapper:rounded-t-xl',
                    sticky && scrolled && 'shadow-xs',
                    className,
                )}
            >
                <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    {showSidebarTrigger && (
                        <SidebarTrigger className="-ml-1 shrink-0 cursor-pointer" />
                    )}

                    {showSidebarTrigger &&
                        (showTopNavInBar || showBreadcrumbsInBar) && (
                            <Separator
                                orientation="vertical"
                                className="h-4 shrink-0"
                            />
                        )}

                    {showTopNavInBar && (
                        <CrudTopNav
                            items={resolvedTopNav}
                            collapseBelow={topNavCollapseBelow}
                        />
                    )}

                    {showBreadcrumbsInBar && (
                        <InlineBreadcrumbs breadcrumbs={breadcrumbs} />
                    )}
                </div>

                <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
                    {leftOfActions}

                    {showSearch && (
                        <CrudSearchTrigger placeholder={searchPlaceholder} />
                    )}

                    {showThemeSwitch && <CrudThemeSwitch />}

                    {showThemeSettings && <ThemeSettingsTrigger />}

                    {showUserMenu && (
                        <CrudUserMenu
                            items={userMenuItems}
                            logoutHref={logoutHref}
                            confirmLogout={confirmLogout}
                        />
                    )}

                    {rightSlot}
                </div>
            </header>

            {showSubHeaderBreadcrumbs && (
                <div className="border-border/60 bg-background border-b">
                    <div className="bg-muted/25 flex items-center px-4 py-1.5 md:px-6">
                        <InlineBreadcrumbs breadcrumbs={breadcrumbs} compact />
                    </div>
                </div>
            )}

            {showAnnouncement && <CrudAnnouncementBanner />}
        </div>
    );
}
