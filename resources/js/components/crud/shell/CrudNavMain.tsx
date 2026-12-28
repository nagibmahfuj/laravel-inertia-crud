import { Badge } from '@/components/ui/badge';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    useSidebar,
} from '@/components/ui/sidebar';
import type { NavItem } from '@/hooks/use-nav-items';
import {
    useCrudPreferences,
    type CrudSidebarLayout,
    type CrudSidebarVariant,
} from '@/lib/crud-theme';
import { cn } from '@/lib/utils';
import { Link, usePage } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useOptionalCrudShell } from './CrudShellProvider';

export interface CrudNavMainProps {
    items: NavItem[];
    title?: string;
}

function normalizePath(url: string): string {
    const clean = url.split('?')[0].split('#')[0];
    if (clean === '/' || clean === '') return '/';
    return clean.replace(/\/+$/, '');
}

function isUrlActive(currentUrl: string, href?: string): boolean {
    if (!href || href === '#') return false;
    const current = normalizePath(currentUrl);
    const target = normalizePath(href);
    if (current === target) return true;
    if (target === '/' || target === '/dashboard') return false;
    return current.startsWith(`${target}/`);
}

function isExternalUrl(href: string, explicitExternal?: boolean): boolean {
    if (explicitExternal) return true;
    if (!/^https?:\/\//i.test(href)) return false;
    if (typeof window === 'undefined') return true;
    try {
        return new URL(href, window.location.origin).origin !== window.location.origin;
    } catch {
        return false;
    }
}

function hasActiveChild(currentUrl: string, items?: NavItem[]): boolean {
    if (!items || items.length === 0) return false;
    return items.some(
        (child) =>
            isUrlActive(currentUrl, child.href) ||
            hasActiveChild(currentUrl, child.items),
    );
}

function NavBadge({
    item,
    hideWhenCollapsed = false,
}: {
    item: NavItem;
    hideWhenCollapsed?: boolean;
}) {
    if (
        item.badge === undefined ||
        item.badge === null ||
        item.badge === ''
    ) {
        return null;
    }

    return (
        <Badge
            variant={item.badgeVariant ?? 'secondary'}
            className={
                hideWhenCollapsed
                    ? 'ml-auto rounded-full px-1.5 py-0 text-[10px] font-medium tabular-nums group-data-[collapsible=icon]:hidden'
                    : 'ml-auto rounded-full px-1.5 py-0 text-[10px] font-medium tabular-nums'
            }
        >
            {item.badge}
        </Badge>
    );
}

function AnimatedCollapsibleSubmenu({
    item,
    url,
    active,
    onNavigate,
    onSpecialAction,
}: {
    item: NavItem;
    url: string;
    active: boolean;
    onNavigate: () => void;
    onSpecialAction: (href?: string) => boolean;
}) {
    const [open, setOpen] = useState(active);
    const submenuId = useId();

    // Auto-expand when user navigates directly to a child route
    useEffect(() => {
        if (active) {
            setOpen(true);
        }
    }, [active]);

    return (
        <SidebarMenuItem>
            <SidebarMenuButton
                type="button"
                isActive={active}
                aria-expanded={open}
                aria-controls={submenuId}
                tooltip={{ children: item.title }}
                onClick={() => setOpen((prev) => !prev)}
                className="cursor-pointer"
            >
                {item.icon && <item.icon />}
                <span className="truncate">{item.title}</span>
                <NavBadge item={item} hideWhenCollapsed />
                <ChevronRight
                    className={cn(
                        'ml-auto h-4 w-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-[collapsible=icon]:hidden',
                        open && 'rotate-90',
                    )}
                    aria-hidden="true"
                />
            </SidebarMenuButton>
            <div
                id={submenuId}
                aria-hidden={!open}
                className={cn(
                    'grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:duration-0',
                    open
                        ? 'grid-rows-[1fr] opacity-100'
                        : 'pointer-events-none grid-rows-[0fr] opacity-0',
                )}
            >
                <div className="overflow-hidden">
                    <SidebarMenuSub>
                        {item.items?.map((sub) => {
                            const subActive = isUrlActive(url, sub.href);
                            const isSpecialSub =
                                sub.href === '#theme-settings' ||
                                sub.href === '#command-menu';

                            if (isSpecialSub) {
                                return (
                                    <SidebarMenuSubItem
                                        key={`${sub.title}-${sub.href}`}
                                    >
                                        <SidebarMenuSubButton
                                            asChild
                                            className="[&>svg]:text-current"
                                        >
                                            <button
                                                type="button"
                                                tabIndex={open ? undefined : -1}
                                                onClick={() =>
                                                    onSpecialAction(sub.href)
                                                }
                                                className="w-full cursor-pointer text-left"
                                            >
                                                {sub.icon && <sub.icon />}
                                                <span className="truncate">
                                                    {sub.title}
                                                </span>
                                                <NavBadge item={sub} />
                                            </button>
                                        </SidebarMenuSubButton>
                                    </SidebarMenuSubItem>
                                );
                            }

                            return (
                                <SidebarMenuSubItem
                                    key={`${sub.title}-${sub.href}`}
                                >
                                    <SidebarMenuSubButton
                                        asChild
                                        isActive={subActive}
                                        className="[&>svg]:text-current"
                                    >
                                        <Link
                                            href={sub.href}
                                            prefetch
                                            tabIndex={open ? undefined : -1}
                                            onClick={onNavigate}
                                        >
                                            {sub.icon && <sub.icon />}
                                            <span className="truncate">
                                                {sub.title}
                                            </span>
                                            <NavBadge item={sub} />
                                        </Link>
                                    </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                            );
                        })}
                    </SidebarMenuSub>
                </div>
            </div>
        </SidebarMenuItem>
    );
}

/**
 * Enhanced Sidebar navigation group supporting:
 * - Right-aligned Nav Badges
 * - Collapsible nested sub-menus when expanded
 * - Right-side (RTL-aware) DropdownMenu flyouts when collapsed to icon mode
 * - Automatic mobile drawer close on Inertia link navigation
 */
export function CrudNavMain({ items = [], title }: CrudNavMainProps) {
    const { url } = usePage();
    const { state, isMobile, setOpenMobile } = useSidebar();
    const { preferences } = useCrudPreferences();
    const shell = useOptionalCrudShell();
    const isCollapsedDesktop = state === 'collapsed' && !isMobile;
    const flyoutSide = preferences.dir === 'rtl' ? 'left' : 'right';

    const canShowItem = (entry: NavItem): boolean => {
        if (entry.href === '#theme-settings') {
            return Boolean(shell?.canCustomizeTheme);
        }
        return true;
    };

    const handleSpecialAction = (href?: string): boolean => {
        if (href === '#theme-settings') {
            setOpenMobile(false);
            shell?.openThemeDrawer();
            return true;
        }
        if (href === '#command-menu') {
            setOpenMobile(false);
            shell?.openCommandMenu();
            return true;
        }
        return false;
    };

    const visibleItems = items
        .filter(canShowItem)
        .map((item) =>
            item.items
                ? { ...item, items: item.items.filter(canShowItem) }
                : item,
        )
        .filter((item) => !item.items || item.items.length > 0 || (item.href && item.href !== '#'));

    if (visibleItems.length === 0) {
        return null;
    }

    return (
        <SidebarGroup className="px-2 py-0">
            {title && <SidebarGroupLabel>{title}</SidebarGroupLabel>}
            <SidebarMenu>
                {visibleItems.map((item) => {
                    const hasChildren = Boolean(
                        item.items && item.items.length > 0,
                    );
                    const active =
                        isUrlActive(url, item.href) ||
                        hasActiveChild(url, item.items);

                    if (!hasChildren) {
                        const isSpecial =
                            item.href === '#theme-settings' ||
                            item.href === '#command-menu';

                        if (isSpecial) {
                            return (
                                <SidebarMenuItem
                                    key={`${item.title}-${item.href}`}
                                >
                                    <SidebarMenuButton
                                        type="button"
                                        tooltip={{ children: item.title }}
                                        onClick={() =>
                                            handleSpecialAction(item.href)
                                        }
                                        className="cursor-pointer"
                                    >
                                        {item.icon && <item.icon />}
                                        <span className="truncate">
                                            {item.title}
                                        </span>
                                        <NavBadge
                                            item={item}
                                            hideWhenCollapsed
                                        />
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            );
                        }

                        const isExternal = isExternalUrl(
                            item.href,
                            item.external,
                        );

                        return (
                            <SidebarMenuItem key={`${item.title}-${item.href}`}>
                                <SidebarMenuButton
                                    asChild
                                    isActive={active}
                                    tooltip={{ children: item.title }}
                                >
                                    {isExternal ? (
                                        <a
                                            href={item.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            onClick={() => setOpenMobile(false)}
                                        >
                                            {item.icon && <item.icon />}
                                            <span className="truncate">
                                                {item.title}
                                            </span>
                                            <NavBadge item={item} hideWhenCollapsed />
                                        </a>
                                    ) : (
                                        <Link
                                            href={item.href}
                                            prefetch
                                            onClick={() => setOpenMobile(false)}
                                        >
                                            {item.icon && <item.icon />}
                                            <span className="truncate">
                                                {item.title}
                                            </span>
                                            <NavBadge item={item} hideWhenCollapsed />
                                        </Link>
                                    )}
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        );
                    }

                    // Collapsed Icon Rail → Flyout DropdownMenu for nested items
                    if (isCollapsedDesktop) {
                        return (
                            <SidebarMenuItem key={`${item.title}-${item.href}`}>
                                <DropdownMenu modal={false}>
                                    <DropdownMenuTrigger asChild>
                                        <SidebarMenuButton
                                            isActive={active}
                                            tooltip={{ children: item.title }}
                                            className="cursor-pointer"
                                        >
                                            {item.icon && <item.icon />}
                                            <span className="truncate">
                                                {item.title}
                                            </span>
                                            <NavBadge item={item} hideWhenCollapsed />
                                            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[collapsible=icon]:hidden" />
                                        </SidebarMenuButton>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                        side={flyoutSide}
                                        align="start"
                                        sideOffset={6}
                                        className="min-w-48"
                                    >
                                        <DropdownMenuLabel className="flex items-center gap-2 text-xs font-semibold">
                                            <span className="truncate">
                                                {item.title}
                                            </span>
                                            <NavBadge item={item} />
                                        </DropdownMenuLabel>
                                        <DropdownMenuSeparator />
                                        {item.items?.map((sub) => {
                                            const subActive = isUrlActive(
                                                url,
                                                sub.href,
                                            );
                                            const SubIcon = sub.icon;
                                            const isSpecialSub =
                                                sub.href === '#theme-settings' ||
                                                sub.href === '#command-menu';
                                            if (isSpecialSub) {
                                                return (
                                                    <DropdownMenuItem
                                                        key={`${sub.title}-${sub.href}`}
                                                        onSelect={() =>
                                                            handleSpecialAction(
                                                                sub.href,
                                                            )
                                                        }
                                                        className="flex w-full cursor-pointer items-center gap-2"
                                                    >
                                                        {SubIcon && (
                                                            <SubIcon
                                                                className={cn(
                                                                    'h-3.5 w-3.5 shrink-0',
                                                                    subActive
                                                                        ? 'text-accent-foreground'
                                                                        : 'text-muted-foreground',
                                                                )}
                                                                aria-hidden="true"
                                                            />
                                                        )}
                                                        <span className="flex-1 truncate">
                                                            {sub.title}
                                                        </span>
                                                        <NavBadge item={sub} />
                                                    </DropdownMenuItem>
                                                );
                                            }
                                            return (
                                                <DropdownMenuItem
                                                    key={`${sub.title}-${sub.href}`}
                                                    asChild
                                                >
                                                    <Link
                                                        href={sub.href}
                                                        className={
                                                            subActive
                                                                ? 'bg-accent text-accent-foreground flex w-full cursor-pointer items-center gap-2 font-medium'
                                                                : 'flex w-full cursor-pointer items-center gap-2'
                                                        }
                                                    >
                                                        {SubIcon && (
                                                            <SubIcon
                                                                className={cn(
                                                                    'h-3.5 w-3.5 shrink-0',
                                                                    subActive
                                                                        ? 'text-accent-foreground'
                                                                        : 'text-muted-foreground',
                                                                )}
                                                                aria-hidden="true"
                                                            />
                                                        )}
                                                        <span className="flex-1 truncate">
                                                            {sub.title}
                                                        </span>
                                                        <NavBadge item={sub} />
                                                    </Link>
                                                </DropdownMenuItem>
                                            );
                                        })}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </SidebarMenuItem>
                        );
                    }

                    // Expanded / Mobile → Smoothly animated collapsible submenu
                    return (
                        <AnimatedCollapsibleSubmenu
                            key={`${item.title}-${item.href}`}
                            item={item}
                            url={url}
                            active={active}
                            onNavigate={() => setOpenMobile(false)}
                            onSpecialAction={handleSpecialAction}
                        />
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}

/**
 * Helper hook for `<AppSidebar />` that reads reactive `variant`, `collapsible`, and `side`
 * from `useCrudPreferences()` and synchronizes Layout switches (`default` / `compact` / `full`)
 * cleanly with shadcn's `<SidebarProvider>`.
 */
export function useCrudSidebarProps(): {
    variant: CrudSidebarVariant;
    collapsible: 'icon' | 'offcanvas';
    side: 'left' | 'right';
} {
    const { preferences } = useCrudPreferences();
    const { setOpen } = useSidebar();
    const prevLayoutRef = useRef<CrudSidebarLayout | null>(null);

    useEffect(() => {
        const nextLayout = preferences.sidebarLayout;
        if (prevLayoutRef.current === null) {
            prevLayoutRef.current = nextLayout;
            if (nextLayout === 'compact' || nextLayout === 'full') {
                setOpen(false);
            }
            return;
        }

        if (prevLayoutRef.current !== nextLayout) {
            prevLayoutRef.current = nextLayout;
            setOpen(nextLayout === 'default');
        }
    }, [preferences.sidebarLayout, setOpen]);

    return {
        variant: preferences.sidebarVariant,
        collapsible:
            preferences.sidebarLayout === 'full' ? 'offcanvas' : 'icon',
        side: preferences.dir === 'rtl' ? 'right' : 'left',
    };
}
