import { resolveLucideIcon } from '@/components/crud/icon-map';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    useSettingsNav,
    type CrudSettingsNavGroup,
} from '@/hooks/use-crud-settings';
import { cn } from '@/lib/utils';
import { Link, router, usePage } from '@inertiajs/react';
import { Info } from 'lucide-react';
import type { ReactNode } from 'react';

export interface CrudSettingsLayoutProps {
    /** Top hub title (e.g. `"App Settings"` or `"Account"`). */
    title?: string;
    /** Top hub subtitle. */
    description?: string;
    /** Categorized left nav groups. Defaults to shared `settingsNav` Inertia prop. */
    groups?: CrudSettingsNavGroup[];
    /** Right-pane section intro title (optional). */
    sectionTitle?: string;
    /** Right-pane section intro description (optional). */
    sectionDescription?: string;
    /** Optional Lucide icon name rendered next to the sub-header heading. */
    sectionIcon?: string;
    /** Optional Tailwind color class for the sub-header icon (e.g. `"text-primary"`). */
    sectionIconClass?: string;
    /** Optional sub-header title (falls back to `sectionTitle` when omitted). */
    sectionHeading?: string;
    /** Outlined category badge pill aligned right in the sub-header (e.g. `"System Configuration"`). */
    categoryBadge?: string;
    /** Optional soft blue/primary info callout title. */
    calloutTitle?: string;
    /** Optional soft blue/primary info callout body. */
    calloutDescription?: string;
    /** Optional Lucide icon name for the callout banner (defaults to `Info`). */
    calloutIcon?: string;
    /** Max width constraint for right content (defaults to `"max-w-4xl"`). */
    contentClassName?: string;
    children: ReactNode;
}

function normalizePath(url: string): string {
    const clean = url.split('?')[0]?.split('#')[0] ?? url;
    return clean.length > 1 ? clean.replace(/\/+$/, '') : clean;
}

/**
 * Reusable 2-column categorized Settings Hub layout powering BOTH the admin
 * App Settings Hub (`/dashboard/settings/*`) and the Personal Account Hub
 * (`/dashboard/account/*`), plus any custom host settings pages.
 *
 * - Desktop (`lg+`): sticky categorized left sidebar with active vertical accent bar.
 * - Mobile (`< lg`): collapses automatically into a grouped `<Select>` switcher.
 */
export function CrudSettingsLayout({
    title = 'App Settings',
    description = 'Manage your system settings and preferences.',
    groups: providedGroups,
    sectionTitle,
    sectionDescription,
    sectionIcon,
    sectionIconClass = 'text-primary',
    sectionHeading,
    categoryBadge,
    calloutTitle,
    calloutDescription,
    calloutIcon,
    contentClassName,
    children,
}: CrudSettingsLayoutProps) {
    const sharedGroups = useSettingsNav();
    const groups = providedGroups ?? sharedGroups;
    const currentUrl = normalizePath(usePage().url || '/');

    const allItems = groups.flatMap((g) => g.items);
    const activeItem =
        allItems.find((item) => normalizePath(item.href) === currentUrl) ??
        allItems.find(
            (item) =>
                normalizePath(item.href) !== '/' &&
                currentUrl.startsWith(normalizePath(item.href) + '/'),
        );

    const SectionIconComp = sectionIcon ? resolveLucideIcon(sectionIcon) : null;
    const CalloutIconComp = calloutIcon
        ? resolveLucideIcon(calloutIcon)
        : Info;

    const showSubHeader = Boolean(sectionHeading || categoryBadge || SectionIconComp);

    return (
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            {/* Hub Header */}
            <div className="space-y-1">
                <h1 className="text-foreground text-2xl font-bold tracking-tight">
                    {title}
                </h1>
                {description && (
                    <p className="text-muted-foreground text-sm">
                        {description}
                    </p>
                )}
            </div>

            <div className="border-border my-6 border-t" />

            {/* Mobile Categorized Select Switcher (< lg) */}
            {groups.length > 0 && (
                <div className="mb-6 lg:hidden">
                    <Select
                        value={activeItem?.href ?? allItems[0]?.href ?? ''}
                        onValueChange={(href) => {
                            if (href && normalizePath(href) !== currentUrl) {
                                router.visit(href);
                            }
                        }}
                    >
                        <SelectTrigger
                            aria-label={`Select ${title.toLowerCase()} section`}
                            className="w-full sm:max-w-xs"
                        >
                            <SelectValue placeholder="Choose section..." />
                        </SelectTrigger>
                        <SelectContent>
                            {groups.map((group) => (
                                <SelectGroup key={group.title}>
                                    <SelectLabel className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
                                        {group.title}
                                    </SelectLabel>
                                    {group.items.map((item) => (
                                        <SelectItem
                                            key={item.href}
                                            value={item.href}
                                        >
                                            {item.title}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            )}

            {/* 2-Column Body */}
            <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-10">
                {/* Sticky Categorized Desktop Sidebar */}
                {groups.length > 0 && (
                    <aside className="hidden w-56 shrink-0 lg:sticky lg:top-32 lg:block">
                        <nav
                            aria-label={`${title} navigation`}
                            className="space-y-5"
                        >
                            {groups.map((group) => (
                                <div key={group.title} className="space-y-1">
                                    <div className="text-muted-foreground px-3 pb-1 text-[11px] font-semibold tracking-wider uppercase">
                                        {group.title}
                                    </div>
                                    <ul className="space-y-0.5">
                                        {group.items.map((item) => {
                                            const itemPath = normalizePath(
                                                item.href,
                                            );
                                            const isActive =
                                                activeItem?.href === item.href ||
                                                itemPath === currentUrl;
                                            const IconComp = item.icon
                                                ? resolveLucideIcon(item.icon)
                                                : null;

                                            return (
                                                <li key={item.href}>
                                                    <Link
                                                        href={item.href}
                                                        aria-current={
                                                            isActive
                                                                ? 'page'
                                                                : undefined
                                                        }
                                                        className={cn(
                                                            'relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors',
                                                            isActive
                                                                ? 'bg-primary/10 text-primary font-medium before:bg-primary before:absolute before:inset-y-1.5 before:start-0 before:w-[3px] before:rounded-full'
                                                                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                                                        )}
                                                    >
                                                        {IconComp && (
                                                            <IconComp
                                                                className={cn(
                                                                    'h-4 w-4 shrink-0',
                                                                    isActive
                                                                        ? 'text-primary'
                                                                        : 'text-muted-foreground',
                                                                )}
                                                                aria-hidden="true"
                                                            />
                                                        )}
                                                        <span className="truncate">
                                                            {item.title}
                                                        </span>
                                                        {item.badge !==
                                                            undefined && (
                                                            <Badge
                                                                variant="secondary"
                                                                className="ms-auto rounded-full px-1.5 py-0 text-[10px]"
                                                            >
                                                                {item.badge}
                                                            </Badge>
                                                        )}
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                            ))}
                        </nav>
                    </aside>
                )}

                {/* Right Content Column */}
                <div
                    className={cn(
                        'min-w-0 flex-1 space-y-6',
                        contentClassName ?? 'max-w-4xl',
                    )}
                >
                    {(sectionTitle || sectionDescription || showSubHeader) && (
                        <>
                            <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        {SectionIconComp && (
                                            <SectionIconComp
                                                className={cn(
                                                    'h-5 w-5 shrink-0',
                                                    sectionIconClass,
                                                )}
                                                aria-hidden="true"
                                            />
                                        )}
                                        {(sectionTitle || sectionHeading) && (
                                            <h2 className="text-foreground text-xl font-bold tracking-tight">
                                                {sectionTitle ?? sectionHeading}
                                            </h2>
                                        )}
                                    </div>
                                    {categoryBadge && (
                                        <Badge
                                            variant="outline"
                                            className="rounded-full px-2.5 py-0.5 text-xs font-medium"
                                        >
                                            {categoryBadge}
                                        </Badge>
                                    )}
                                </div>
                                {sectionDescription && (
                                    <p className="text-muted-foreground text-sm">
                                        {sectionDescription}
                                    </p>
                                )}
                            </div>
                            <div className="border-border border-t" />
                        </>
                    )}

                    {(calloutTitle || calloutDescription) && (
                        <div
                            role="note"
                            className="border-primary/20 bg-primary/5 flex items-start gap-3 rounded-xl border p-4"
                        >
                            {CalloutIconComp && (
                                <CalloutIconComp
                                    className="text-primary mt-0.5 h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                />
                            )}
                            <div className="min-w-0 space-y-0.5">
                                {calloutTitle && (
                                    <div className="text-foreground text-sm font-semibold">
                                        {calloutTitle}
                                    </div>
                                )}
                                {calloutDescription && (
                                    <p className="text-muted-foreground text-xs leading-relaxed">
                                        {calloutDescription}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {children}
                </div>
            </div>
        </div>
    );
}
