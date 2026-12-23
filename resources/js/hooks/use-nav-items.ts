import { resolveLucideIcon } from '@/components/crud/icon-map';
import { usePage } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { useMemo } from 'react';

export type NavBadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline';

export interface NavItem {
    title: string;
    href: string;
    icon?: LucideIcon | null;
    badge?: string | number | null;
    badgeVariant?: NavBadgeVariant;
    createHref?: string;
    keywords?: string[];
    shortcut?: string;
    disabled?: boolean;
    external?: boolean;
    items?: NavItem[];
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

export interface TopNavItem {
    title: string;
    href: string;
    icon?: LucideIcon | null;
    badge?: string | number | null;
    badgeVariant?: NavBadgeVariant;
    disabled?: boolean;
    external?: boolean;
}

interface NavItemData {
    title: string;
    href?: string;
    icon?: string;
    badge?: string | number | null;
    badge_variant?: NavBadgeVariant;
    badgeVariant?: NavBadgeVariant;
    create_href?: string;
    createHref?: string;
    keywords?: string[];
    shortcut?: string;
    disabled?: boolean;
    external?: boolean;
    items?: NavItemData[];
}

interface NavGroupData {
    title: string;
    items: NavItemData[];
}

/**
 * Converts backend NavItemData (with icon as string) to frontend NavItem (with icon as LucideIcon).
 * Uses the unified package icon registry in `@/components/crud/icon-map`.
 */
function mapNavItem(item: NavItemData): NavItem {
    return {
        title: item.title,
        href: item.href ?? '#',
        icon: item.icon ? (resolveLucideIcon(item.icon) ?? null) : null,
        badge: item.badge ?? null,
        badgeVariant: item.badge_variant ?? item.badgeVariant,
        createHref: item.create_href ?? item.createHref,
        keywords: Array.isArray(item.keywords) ? item.keywords : undefined,
        shortcut: item.shortcut,
        disabled: Boolean(item.disabled),
        external: Boolean(item.external),
        items: item.items ? item.items.map(mapNavItem) : undefined,
    };
}

function mapTopNavItem(item: NavItemData): TopNavItem {
    return {
        title: item.title,
        href: item.href ?? '#',
        icon: item.icon ? (resolveLucideIcon(item.icon) ?? null) : null,
        badge: item.badge ?? null,
        badgeVariant: item.badge_variant ?? item.badgeVariant,
        disabled: Boolean(item.disabled),
        external: Boolean(item.external),
    };
}

/**
 * Reads from Inertia shared data and converts to frontend structures.
 * Expects 'navGroups' to be shared in HandleInertiaRequests.
 */
export function useNavGroups(): NavGroup[] {
    const { navGroups } = usePage<{ navGroups?: NavGroupData[] }>().props;

    return useMemo(() => {
        if (!navGroups || !Array.isArray(navGroups)) {
            return [];
        }

        return navGroups.map((group) => ({
            title: group.title,
            items: (group.items ?? []).map(mapNavItem),
        }));
    }, [navGroups]);
}

/**
 * Reads permission-filtered header Quick Actions from Inertia shared data (`topNav`).
 */
export function useTopNav(): TopNavItem[] {
    const { topNav } = usePage<{ topNav?: NavItemData[] }>().props;

    return useMemo(() => {
        if (!topNav || !Array.isArray(topNav)) {
            return [];
        }

        return topNav.map(mapTopNavItem);
    }, [topNav]);
}

/**
 * Returns a flat list of all navigation items that have an href.
 */
export function useNavItems(): NavItem[] {
    const groups = useNavGroups();

    return useMemo(() => {
        const flattenItems = (items: NavItem[]): NavItem[] => {
            return items.reduce<NavItem[]>((acc, item) => {
                if (item.href && item.href !== '#') {
                    acc.push(item);
                }
                if (item.items) {
                    acc.push(...flattenItems(item.items));
                }
                return acc;
            }, []);
        };

        return flattenItems(groups.flatMap((group) => group.items));
    }, [groups]);
}
