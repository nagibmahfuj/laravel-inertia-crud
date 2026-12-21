import { resolveLucideIcon } from '@/components/crud/icon-map';
import { usePage } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { useMemo } from 'react';

export interface NavItem {
    title: string;
    href: string;
    icon?: LucideIcon | null;
    items?: NavItem[];
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

interface NavItemData {
    title: string;
    href?: string;
    icon?: string;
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
        items: item.items ? item.items.map(mapNavItem) : undefined,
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
