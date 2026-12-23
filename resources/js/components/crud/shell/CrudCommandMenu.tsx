import { resolveLucideIcon } from '@/components/crud/icon-map';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { useNavGroups, type NavItem } from '@/hooks/use-nav-items';
import { useCrudPreferences, type CrudAppearance } from '@/lib/crud-theme';
import { cn } from '@/lib/utils';
import { router } from '@inertiajs/react';
import {
    ArrowRight,
    Check,
    CornerDownLeft,
    FileText,
    Loader2,
    Monitor,
    Moon,
    Plus,
    Search,
    SlidersHorizontal,
    Sun,
    type LucideIcon,
} from 'lucide-react';
import {
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useOptionalCrudShell } from './CrudShellProvider';

export interface CrudCommandAction {
    id: string;
    group: string;
    label: string;
    subtitle?: string;
    badge?: string | number | null;
    icon?: LucideIcon | string | null;
    keywords?: string[];
    shortcut?: string;
    href?: string;
    external?: boolean;
    onSelect?: () => void;
    active?: boolean;
}

interface GlobalSearchItem {
    id: string;
    title: string;
    subtitle?: string;
    badge?: string;
    href: string;
}

interface GlobalSearchGroup {
    key: string;
    label: string;
    icon?: string | null;
    items: GlobalSearchItem[];
}

export interface CrudCommandMenuProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    searchEndpoint?: string | false | null;
    commands?: CrudCommandAction[];
    placeholder?: string;
}

function resolveActionIcon(
    icon?: LucideIcon | string | null,
): LucideIcon | null {
    if (!icon) return null;
    if (typeof icon === 'string') {
        return resolveLucideIcon(icon) ?? null;
    }
    return icon;
}

function flattenNavForCommands(
    items: NavItem[],
    groupTitle: string,
    parentTrail: string[] = [],
): { navActions: CrudCommandAction[]; createActions: CrudCommandAction[] } {
    const navActions: CrudCommandAction[] = [];
    const createActions: CrudCommandAction[] = [];

    for (const item of items) {
        if (item.disabled) continue;

        const trail = [...parentTrail, item.title];
        const displayLabel = trail.join(' → ');

        if (item.href && item.href !== '#' && !item.href.startsWith('#')) {
            navActions.push({
                id: `nav:${groupTitle}:${displayLabel}:${item.href}`,
                group: groupTitle,
                label: displayLabel,
                badge: item.badge,
                icon: item.icon ?? ArrowRight,
                keywords: [
                    groupTitle,
                    ...trail,
                    ...(item.keywords ?? []),
                ],
                shortcut: item.shortcut,
                href: item.href,
                external: item.external,
            });
        }

        if (item.createHref) {
            createActions.push({
                id: `create:${item.title}:${item.createHref}`,
                group: 'Quick Create',
                label: `New ${item.title}`,
                subtitle: item.createHref,
                icon: Plus,
                keywords: ['create', 'add', 'new', item.title, ...(item.keywords ?? [])],
                href: item.createHref,
            });
        }

        if (item.items && item.items.length > 0) {
            const nested = flattenNavForCommands(item.items, groupTitle, trail);
            navActions.push(...nested.navActions);
            createActions.push(...nested.createActions);
        }
    }

    return { navActions, createActions };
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

export function CrudCommandMenu({
    open,
    onOpenChange,
    searchEndpoint = '/crud/search',
    commands = [],
    placeholder = 'Type a command or search…',
}: CrudCommandMenuProps) {
    const navGroups = useNavGroups();
    const { preferences, setAppearance } = useCrudPreferences();
    const shell = useOptionalCrudShell();

    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);
    const [remoteGroups, setRemoteGroups] = useState<GlobalSearchGroup[]>([]);
    const [searchingRemote, setSearchingRemote] = useState(false);

    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const listboxId = useId();

    // Reset query & focus input on open/close
    useEffect(() => {
        if (open) {
            setActiveIndex(0);
            const timer = window.setTimeout(() => {
                inputRef.current?.focus();
            }, 20);
            return () => window.clearTimeout(timer);
        }

        setQuery('');
        setRemoteGroups([]);
        setSearchingRemote(false);
        setActiveIndex(0);
    }, [open]);

    // Debounced live record search via GET /crud/search?q=...
    useEffect(() => {
        if (!open || !searchEndpoint) return;

        const trimmed = query.trim();
        if (trimmed.length < 2) {
            setRemoteGroups([]);
            setSearchingRemote(false);
            return;
        }

        const controller = new AbortController();
        setSearchingRemote(true);

        const timer = window.setTimeout(async () => {
            try {
                const sep = searchEndpoint.includes('?') ? '&' : '?';
                const url = `${searchEndpoint}${sep}q=${encodeURIComponent(trimmed)}`;
                const res = await fetch(url, {
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    signal: controller.signal,
                });

                if (!res.ok) {
                    setRemoteGroups([]);
                    return;
                }

                const json = await res.json();
                const groups = Array.isArray(json?.groups) ? json.groups : [];
                setRemoteGroups(groups);
            } catch (err: unknown) {
                if ((err as { name?: string })?.name !== 'AbortError') {
                    setRemoteGroups([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setSearchingRemote(false);
                }
            }
        }, 250);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [open, query, searchEndpoint]);

    // Build all static + remote actions grouped cleanly
    const groupedActions = useMemo(() => {
        const needle = query.trim().toLowerCase();

        const matchesNeedle = (action: CrudCommandAction): boolean => {
            if (!needle) return true;
            const haystack = [
                action.label,
                action.subtitle ?? '',
                action.group,
                ...(action.keywords ?? []),
            ]
                .join(' ')
                .toLowerCase();

            return needle
                .split(/\s+/)
                .every((part) => haystack.includes(part));
        };

        const sections: Array<{ title: string; items: CrudCommandAction[] }> = [];

        // 1. Live remote database results first when typing
        for (const group of remoteGroups) {
            if (!group.items || group.items.length === 0) continue;
            const groupIcon = resolveActionIcon(group.icon) ?? FileText;
            sections.push({
                title: group.label,
                items: group.items.map((rec) => ({
                    id: `remote:${group.key}:${rec.id}`,
                    group: group.label,
                    label: rec.title,
                    subtitle: rec.subtitle,
                    badge: rec.badge,
                    icon: groupIcon,
                    href: rec.href,
                })),
            });
        }

        // 2. Navigation groups from NavBuilder
        const quickCreateItems: CrudCommandAction[] = [];
        for (const group of navGroups) {
            const { navActions, createActions } = flattenNavForCommands(
                group.items,
                group.title,
            );
            quickCreateItems.push(...createActions);

            const matched = navActions.filter(matchesNeedle);
            if (matched.length > 0) {
                sections.push({ title: group.title, items: matched });
            }
        }

        // 3. Quick Create actions
        const matchedCreate = quickCreateItems.filter(matchesNeedle);
        if (matchedCreate.length > 0) {
            sections.push({ title: 'Quick Create', items: matchedCreate });
        }

        // 4. Custom host-supplied commands
        if (commands.length > 0) {
            const byGroup = new Map<string, CrudCommandAction[]>();
            for (const cmd of commands) {
                if (!matchesNeedle(cmd)) continue;
                const list = byGroup.get(cmd.group) ?? [];
                list.push(cmd);
                byGroup.set(cmd.group, list);
            }
            byGroup.forEach((items, title) => {
                sections.push({ title, items });
            });
        }

        // 5. Theme commands (Light / Dark / System)
        const themeChoices: Array<{
            mode: CrudAppearance;
            label: string;
            icon: LucideIcon;
            keywords: string[];
        }> = [
            {
                mode: 'light',
                label: 'Light Theme',
                icon: Sun,
                keywords: ['theme', 'appearance', 'light', 'bright', 'day'],
            },
            {
                mode: 'dark',
                label: 'Dark Theme',
                icon: Moon,
                keywords: ['theme', 'appearance', 'dark', 'night'],
            },
            {
                mode: 'system',
                label: 'System Theme',
                icon: Monitor,
                keywords: ['theme', 'appearance', 'system', 'auto', 'os'],
            },
        ];

        const themeActions: CrudCommandAction[] = themeChoices.map(
            (choice) => ({
                id: `theme:${choice.mode}`,
                group: 'Theme',
                label: choice.label,
                icon: choice.icon,
                keywords: choice.keywords,
                active: preferences.appearance === choice.mode,
                onSelect: () => setAppearance(choice.mode),
            }),
        );

        if (shell?.enableThemeDrawer) {
            themeActions.push({
                id: 'theme:open-settings',
                group: 'Theme',
                label: shell.canCustomizeTheme
                    ? 'Open Theme Settings'
                    : 'Open Display Preferences',
                subtitle: shell.canCustomizeTheme
                    ? 'Presets, palette, accent, sidebar, radius, fonts & layout'
                    : 'Appearance, sidebar style, layout & LTR/RTL direction',
                icon: SlidersHorizontal,
                keywords: [
                    'theme',
                    'settings',
                    'preferences',
                    'palette',
                    'color',
                    'accent',
                    'font',
                    'radius',
                    'rtl',
                    'sidebar',
                    'customize',
                ],
                onSelect: () => shell.openThemeDrawer(),
            });
        }

        const matchedTheme = themeActions.filter(matchesNeedle);

        if (matchedTheme.length > 0) {
            sections.push({ title: 'Theme', items: matchedTheme });
        }

        return sections;
    }, [query, remoteGroups, navGroups, commands, preferences.appearance, setAppearance, shell]);

    const flatItems = useMemo(
        () => groupedActions.flatMap((section) => section.items),
        [groupedActions],
    );

    // Keep activeIndex in bounds whenever results change
    useEffect(() => {
        setActiveIndex((prev) => {
            if (flatItems.length === 0) return 0;
            return prev >= flatItems.length ? 0 : prev;
        });
    }, [flatItems.length]);

    // Scroll active item smoothly into view
    useEffect(() => {
        if (!open || flatItems.length === 0) return;
        const activeId = flatItems[activeIndex]?.id;
        if (!activeId) return;
        const el = listRef.current?.querySelector(
            `[data-command-id="${CSS.escape(activeId)}"]`,
        ) as HTMLElement | null;
        el?.scrollIntoView({ block: 'nearest' });
    }, [open, activeIndex, flatItems]);

    const executeAction = useCallback(
        (action: CrudCommandAction) => {
            onOpenChange(false);

            if (action.onSelect) {
                action.onSelect();
                return;
            }

            if (action.href) {
                if (isExternalUrl(action.href, action.external)) {
                    window.open(action.href, '_blank', 'noopener,noreferrer');
                } else {
                    router.visit(action.href);
                }
            }
        },
        [onOpenChange],
    );

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (flatItems.length === 0) {
            if (e.key === 'Escape') {
                e.preventDefault();
                onOpenChange(false);
            }
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) => (prev + 1) % flatItems.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex(
                (prev) => (prev - 1 + flatItems.length) % flatItems.length,
            );
        } else if (e.key === 'Home') {
            e.preventDefault();
            setActiveIndex(0);
        } else if (e.key === 'End') {
            e.preventDefault();
            setActiveIndex(flatItems.length - 1);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const target = flatItems[activeIndex];
            if (target) executeAction(target);
        }
    };

    const activeItem = flatItems[activeIndex];

    let runningIndex = -1;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                showCloseButton={false}
                className="gap-0 overflow-hidden p-0 sm:max-w-lg"
            >
                <DialogTitle className="sr-only">Command Menu</DialogTitle>
                <DialogDescription className="sr-only">
                    Search navigation, records, quick actions, and theme settings.
                </DialogDescription>

                {/* Search Input Header */}
                <div className="flex items-center border-b px-3">
                    {searchingRemote ? (
                        <Loader2
                            className="text-muted-foreground mr-2 h-4 w-4 shrink-0 animate-spin"
                            aria-hidden="true"
                        />
                    ) : (
                        <Search
                            className="text-muted-foreground mr-2 h-4 w-4 shrink-0"
                            aria-hidden="true"
                        />
                    )}
                    <input
                        ref={inputRef}
                        id={`${listboxId}-input`}
                        name="crud_command_search"
                        type="text"
                        role="combobox"
                        aria-expanded={open}
                        aria-controls={listboxId}
                        aria-activedescendant={
                            activeItem ? `${listboxId}-${activeIndex}` : undefined
                        }
                        aria-autocomplete="list"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setActiveIndex(0);
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder={placeholder}
                        className="placeholder:text-muted-foreground flex h-12 w-full bg-transparent py-3 text-sm outline-none"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => {
                                setQuery('');
                                setActiveIndex(0);
                                inputRef.current?.focus();
                            }}
                            className="text-muted-foreground hover:text-foreground cursor-pointer rounded-xs px-1.5 py-0.5 text-xs"
                        >
                            Clear
                        </button>
                    )}
                </div>

                {/* Results List */}
                <div
                    ref={listRef}
                    id={listboxId}
                    role="listbox"
                    className="max-h-[340px] overflow-y-auto p-1.5"
                >
                    {groupedActions.length === 0 ? (
                        <div className="text-muted-foreground py-10 text-center text-sm">
                            {searchingRemote
                                ? 'Searching records…'
                                : 'No results found.'}
                        </div>
                    ) : (
                        groupedActions.map((section, sectionIdx) => (
                            <div
                                key={`${section.title}-${sectionIdx}`}
                                role="group"
                                aria-label={section.title}
                                className={cn(sectionIdx > 0 && 'mt-2')}
                            >
                                <div className="text-muted-foreground px-2 py-1.5 text-[11px] font-medium tracking-wide uppercase">
                                    {section.title}
                                </div>
                                <div className="flex flex-col gap-0.5">
                                    {section.items.map((item) => {
                                        runningIndex += 1;
                                        const idx = runningIndex;
                                        const isActive = idx === activeIndex;
                                        const Icon = resolveActionIcon(item.icon);

                                        return (
                                            <button
                                                key={item.id}
                                                id={`${listboxId}-${idx}`}
                                                data-command-id={item.id}
                                                type="button"
                                                role="option"
                                                aria-selected={isActive}
                                                onMouseEnter={() =>
                                                    setActiveIndex(idx)
                                                }
                                                onClick={() =>
                                                    executeAction(item)
                                                }
                                                className={cn(
                                                    'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                                                    isActive
                                                        ? 'bg-accent text-accent-foreground'
                                                        : 'text-foreground hover:bg-accent/60',
                                                )}
                                            >
                                                {Icon && (
                                                    <Icon
                                                        className={cn(
                                                            'h-4 w-4 shrink-0',
                                                            isActive
                                                                ? 'text-accent-foreground'
                                                                : 'text-muted-foreground',
                                                        )}
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <div className="truncate font-medium">
                                                        {item.label}
                                                    </div>
                                                    {item.subtitle && (
                                                        <div className="text-muted-foreground truncate text-xs">
                                                            {item.subtitle}
                                                        </div>
                                                    )}
                                                </div>
                                                {item.badge !== undefined &&
                                                    item.badge !== null &&
                                                    item.badge !== '' && (
                                                        <Badge
                                                            variant="secondary"
                                                            className="shrink-0 rounded-full px-1.5 py-0 text-[10px] font-medium tabular-nums"
                                                        >
                                                            {item.badge}
                                                        </Badge>
                                                    )}
                                                {item.active && (
                                                    <Check
                                                        className="text-primary h-4 w-4 shrink-0"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                {item.shortcut && (
                                                    <kbd className="bg-muted text-muted-foreground shrink-0 rounded-xs border px-1.5 py-0.5 font-mono text-[10px]">
                                                        {item.shortcut}
                                                    </kbd>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Keyboard Hint Footer */}
                <div className="bg-muted/30 text-muted-foreground flex items-center justify-between border-t px-3 py-2 text-[11px]">
                    <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                            <kbd className="bg-background rounded-xs border px-1 font-mono text-[10px]">
                                ↑↓
                            </kbd>
                            Navigate
                        </span>
                        <span className="inline-flex items-center gap-1">
                            <kbd className="bg-background inline-flex items-center rounded-xs border px-1 py-0.5 font-mono text-[10px]">
                                <CornerDownLeft className="h-2.5 w-2.5" />
                            </kbd>
                            Open
                        </span>
                        <span className="inline-flex items-center gap-1">
                            <kbd className="bg-background rounded-xs border px-1 font-mono text-[10px]">
                                Esc
                            </kbd>
                            Close
                        </span>
                    </div>
                    {searchEndpoint && (
                        <span className="hidden sm:inline">
                            {searchingRemote
                                ? 'Searching…'
                                : 'Records & Navigation'}
                        </span>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
