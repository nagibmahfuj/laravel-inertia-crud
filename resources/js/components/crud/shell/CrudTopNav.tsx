import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTopNav, type TopNavItem } from '@/hooks/use-nav-items';
import { cn } from '@/lib/utils';
import { Link, usePage } from '@inertiajs/react';
import { Check, ChevronDown, Menu } from 'lucide-react';

export type CrudTopNavCollapseBreakpoint = 'lg' | 'xl' | '2xl';

export interface CrudTopNavProps {
    /** Override Inertia shared `topNav` items. */
    items?: TopNavItem[];
    /** Viewport breakpoint below which horizontal links collapse into the compact Menu dropdown (default: `'xl'`). */
    collapseBelow?: CrudTopNavCollapseBreakpoint;
    className?: string;
}

const COMPACT_TRIGGER_CLASSES: Record<CrudTopNavCollapseBreakpoint, string> = {
    lg: 'lg:hidden',
    xl: 'xl:hidden',
    '2xl': '2xl:hidden',
};

const DESKTOP_NAV_CLASSES: Record<CrudTopNavCollapseBreakpoint, string> = {
    lg: 'hidden items-center gap-4 lg:flex xl:gap-5',
    xl: 'hidden items-center gap-4 xl:flex 2xl:gap-5',
    '2xl': 'hidden items-center gap-4 2xl:flex 2xl:gap-5',
};

function normalizePath(url: string): string {
    const clean = url.split('?')[0].split('#')[0];
    if (clean === '/' || clean === '') return '/';
    return clean.replace(/\/+$/, '');
}

function isTopNavItemActive(currentUrl: string, itemHref: string): boolean {
    if (!itemHref || itemHref === '#') return false;
    const current = normalizePath(currentUrl);
    const target = normalizePath(itemHref);

    if (current === target) return true;
    // Root or top-level `/dashboard` should match exact only so it doesn't stay active on `/dashboard/users`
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

export function CrudTopNav({
    items,
    collapseBelow = 'xl',
    className,
}: CrudTopNavProps) {
    const sharedItems = useTopNav();
    const { url } = usePage();
    const resolvedItems = items ?? sharedItems;

    if (!resolvedItems || resolvedItems.length === 0) {
        return null;
    }

    const activeItem = resolvedItems.find(
        (item) => !item.disabled && isTopNavItemActive(url, item.href),
    );

    return (
        <>
            {/* Mobile / Compact Dropdown Button */}
            <div className={cn(COMPACT_TRIGGER_CLASSES[collapseBelow], className)}>
                <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label="Quick navigation"
                            className="h-8 cursor-pointer gap-1.5 px-2.5 text-xs font-medium"
                        >
                            <Menu className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="max-w-[110px] truncate">
                                {activeItem?.title ?? 'Menu'}
                            </span>
                            <ChevronDown
                                className="text-muted-foreground h-3 w-3"
                                aria-hidden="true"
                            />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-48">
                        {resolvedItems.map((item) => {
                            const active = isTopNavItemActive(url, item.href);
                            const Icon = item.icon;
                            const isExternal = isExternalUrl(
                                item.href,
                                item.external,
                            );

                            if (item.disabled) {
                                return (
                                    <DropdownMenuItem
                                        key={`${item.title}-${item.href}`}
                                        disabled
                                        className="flex items-center gap-2 opacity-50"
                                    >
                                        {Icon && (
                                            <Icon
                                                className="text-muted-foreground h-4 w-4 shrink-0"
                                                aria-hidden="true"
                                            />
                                        )}
                                        <span className="flex-1 truncate">
                                            {item.title}
                                        </span>
                                    </DropdownMenuItem>
                                );
                            }

                            const inner = (
                                <>
                                    {Icon && (
                                        <Icon
                                            className={cn(
                                                'h-4 w-4 shrink-0',
                                                active
                                                    ? 'text-foreground'
                                                    : 'text-muted-foreground',
                                            )}
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span className="flex-1 truncate">
                                        {item.title}
                                    </span>
                                    {item.badge !== undefined &&
                                        item.badge !== null &&
                                        item.badge !== '' && (
                                            <Badge
                                                variant={
                                                    item.badgeVariant ??
                                                    'secondary'
                                                }
                                                className="rounded-full px-1.5 py-0 text-[10px] tabular-nums"
                                            >
                                                {item.badge}
                                            </Badge>
                                        )}
                                    {active && (
                                        <Check
                                            className="text-primary h-3.5 w-3.5 shrink-0"
                                            aria-hidden="true"
                                        />
                                    )}
                                </>
                            );

                            return (
                                <DropdownMenuItem
                                    key={`${item.title}-${item.href}`}
                                    asChild
                                >
                                    {isExternal ? (
                                        <a
                                            href={item.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex w-full cursor-pointer items-center gap-2"
                                        >
                                            {inner}
                                        </a>
                                    ) : (
                                        <Link
                                            href={item.href}
                                            className="flex w-full cursor-pointer items-center gap-2"
                                        >
                                            {inner}
                                        </Link>
                                    )}
                                </DropdownMenuItem>
                            );
                        })}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            {/* Desktop Horizontal Quick Actions */}
            <nav
                aria-label="Quick navigation"
                className={cn(DESKTOP_NAV_CLASSES[collapseBelow], className)}
            >
                {resolvedItems.map((item) => {
                    const active = isTopNavItemActive(url, item.href);
                    const isExternal = isExternalUrl(item.href, item.external);

                    const classes = cn(
                        'inline-flex items-center gap-1.5 text-sm whitespace-nowrap transition-colors',
                        item.disabled
                            ? 'text-muted-foreground/50 pointer-events-none cursor-not-allowed'
                            : active
                              ? 'text-foreground font-medium'
                              : 'text-muted-foreground hover:text-primary',
                    );

                    const content = (
                        <>
                            <span>{item.title}</span>
                            {item.badge !== undefined &&
                                item.badge !== null &&
                                item.badge !== '' && (
                                    <Badge
                                        variant={
                                            item.badgeVariant ?? 'secondary'
                                        }
                                        className="rounded-full px-1.5 py-0 text-[10px] font-medium tabular-nums"
                                    >
                                        {item.badge}
                                    </Badge>
                                )}
                        </>
                    );

                    if (item.disabled) {
                        return (
                            <span
                                key={`${item.title}-${item.href}`}
                                aria-disabled="true"
                                className={classes}
                            >
                                {content}
                            </span>
                        );
                    }

                    if (isExternal) {
                        return (
                            <a
                                key={`${item.title}-${item.href}`}
                                href={item.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={classes}
                            >
                                {content}
                            </a>
                        );
                    }

                    return (
                        <Link
                            key={`${item.title}-${item.href}`}
                            href={item.href}
                            aria-current={active ? 'page' : undefined}
                            className={classes}
                        >
                            {content}
                        </Link>
                    );
                })}
            </nav>
        </>
    );
}
