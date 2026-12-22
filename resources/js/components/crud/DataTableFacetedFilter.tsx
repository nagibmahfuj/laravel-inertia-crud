import { resolveLucideIcon } from '@/components/crud/icon-map';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { AlertCircle, Check, Loader2, PlusCircle, Search } from 'lucide-react';
import * as React from 'react';

export interface FacetedFilterOption {
    label: string;
    value: string | number;
    icon?: string | React.ComponentType<{ className?: string }> | null;
    count?: number | null;
}

interface DataTableFacetedFilterProps {
    title?: string;
    options: FacetedFilterOption[];
    selectedValues: Set<string>;
    onSelect: (value: string) => void;
    onClear: () => void;
    optionsEndpoint?: string;
    optionsConfig?: string;
}

function resolveOptionIcon(
    icon: FacetedFilterOption['icon'],
): React.ComponentType<{ className?: string }> | null {
    if (!icon) return null;
    if (typeof icon === 'string') {
        return resolveLucideIcon(icon) ?? null;
    }
    return icon;
}

export function DataTableFacetedFilter({
    title,
    options,
    selectedValues,
    onSelect,
    onClear,
    optionsEndpoint,
    optionsConfig,
}: DataTableFacetedFilterProps) {
    const isAsync = Boolean(optionsEndpoint && optionsConfig);
    const [search, setSearch] = React.useState('');
    const [open, setOpen] = React.useState(false);
    const [asyncOptions, setAsyncOptions] =
        React.useState<FacetedFilterOption[]>(options);
    const [loading, setLoading] = React.useState(false);
    const [fetchError, setFetchError] = React.useState<string | null>(null);
    const knownOptionsRef = React.useRef<Map<string, FacetedFilterOption>>(
        new Map(),
    );

    const inputRef = React.useRef<HTMLInputElement>(null);
    const itemsContainerRef = React.useRef<HTMLDivElement>(null);
    const searchInputId = React.useId();

    // Cache known options so selected badges retain labels across async searches
    React.useEffect(() => {
        for (const opt of options) {
            knownOptionsRef.current.set(String(opt.value), opt);
        }
        if (!isAsync) {
            setAsyncOptions(options);
        } else if (asyncOptions.length === 0 && options.length > 0) {
            setAsyncOptions(options);
        }
    }, [options, isAsync]);

    React.useEffect(() => {
        if (open) {
            const timer = window.setTimeout(() => {
                inputRef.current?.focus();
            }, 0);
            return () => window.clearTimeout(timer);
        } else {
            setSearch('');
            setFetchError(null);
        }
    }, [open]);

    // Debounced async search when `optionsEndpoint` + `optionsConfig` are provided
    React.useEffect(() => {
        if (!isAsync || !open || !optionsEndpoint || !optionsConfig) return;

        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            setLoading(true);
            setFetchError(null);

            try {
                const params = new URLSearchParams({
                    config: optionsConfig,
                });
                if (search.trim() !== '') {
                    params.set('search', search.trim());
                }
                if (selectedValues.size > 0) {
                    params.set(
                        'selected',
                        Array.from(selectedValues).join(','),
                    );
                }

                const sep = optionsEndpoint.includes('?') ? '&' : '?';
                const res = await fetch(
                    `${optionsEndpoint}${sep}${params.toString()}`,
                    {
                        headers: { Accept: 'application/json' },
                        credentials: 'same-origin',
                        signal: controller.signal,
                    },
                );

                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }

                const json = await res.json();
                const list: FacetedFilterOption[] = Array.isArray(json)
                    ? json
                    : Array.isArray(json?.options)
                      ? json.options
                      : [];

                for (const opt of list) {
                    knownOptionsRef.current.set(String(opt.value), opt);
                }

                setAsyncOptions(list);
            } catch (err: any) {
                if (err?.name !== 'AbortError') {
                    setFetchError('Failed to load options.');
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 250);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [isAsync, open, search, optionsEndpoint, optionsConfig, selectedValues]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            const firstItem = itemsContainerRef.current?.querySelector(
                '[role="menuitem"]',
            ) as HTMLElement | null;
            firstItem?.focus();
            return;
        }
        // Allow Escape, Tab, Arrow keys, and Enter to work naturally with DropdownMenu
        if (
            e.key !== 'ArrowDown' &&
            e.key !== 'ArrowUp' &&
            e.key !== 'Enter' &&
            e.key !== 'Escape' &&
            e.key !== 'Tab'
        ) {
            e.stopPropagation();
        }
    };

    const sourceOptions = isAsync ? asyncOptions : options;
    const filteredOptions = isAsync
        ? sourceOptions
        : sourceOptions.filter((option) =>
              option.label.toLowerCase().includes(search.toLowerCase()),
          );

    const hasSelection = selectedValues.size > 0;

    // Resolve selected badge labels even if options came from an async query
    const selectedBadges = React.useMemo(() => {
        const resolved: FacetedFilterOption[] = [];
        for (const val of selectedValues) {
            const match =
                options.find((o) => String(o.value) === val) ??
                asyncOptions.find((o) => String(o.value) === val) ??
                knownOptionsRef.current.get(val);
            resolved.push(match ?? { label: val, value: val });
        }
        return resolved;
    }, [selectedValues, options, asyncOptions]);

    return (
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn(
                        'h-8 cursor-pointer border-dashed',
                        hasSelection && 'border-primary/50 bg-primary/5',
                    )}
                >
                    <PlusCircle
                        className="mr-1.5 size-3.5 opacity-70"
                        aria-hidden="true"
                    />
                    <span
                        className={
                            hasSelection
                                ? 'text-foreground'
                                : 'text-muted-foreground'
                        }
                    >
                        {title}
                    </span>
                    {hasSelection && (
                        <>
                            <Separator
                                orientation="vertical"
                                className="mx-2 h-4"
                            />
                            <Badge
                                variant="secondary"
                                className="rounded-sm px-1 font-normal tabular-nums lg:hidden"
                            >
                                {selectedValues.size}
                            </Badge>
                            <div className="hidden space-x-1 lg:flex">
                                {selectedValues.size > 2 ? (
                                    <Badge
                                        variant="secondary"
                                        className="rounded-sm px-1 font-normal tabular-nums"
                                    >
                                        {selectedValues.size} selected
                                    </Badge>
                                ) : (
                                    selectedBadges.map((option) => (
                                        <Badge
                                            variant="secondary"
                                            key={String(option.value)}
                                            className="rounded-sm px-1 font-normal"
                                        >
                                            {option.label}
                                        </Badge>
                                    ))
                                )}
                            </div>
                        </>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                className="w-[240px]"
                onKeyDown={(e) => {
                    if (e.key === 'ArrowUp') {
                        const items =
                            itemsContainerRef.current?.querySelectorAll(
                                '[role="menuitem"]',
                            );
                        if (items && items[0] === document.activeElement) {
                            e.preventDefault();
                            inputRef.current?.focus();
                        }
                    }
                }}
            >
                <div className="flex items-center px-2 py-0.5">
                    {loading ? (
                        <Loader2
                            className="text-muted-foreground mr-2 h-4 w-4 shrink-0 animate-spin"
                            aria-hidden="true"
                        />
                    ) : (
                        <Search
                            className="mr-2 h-4 w-4 shrink-0 opacity-50"
                            aria-hidden="true"
                        />
                    )}
                    <Input
                        ref={inputRef}
                        id={searchInputId}
                        name={`filter_search_${title ?? 'facet'}`}
                        aria-label={`Filter ${title ?? 'options'}`}
                        placeholder={title ? `Search ${title}…` : 'Search…'}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={handleKeyDown}
                        className="h-8 w-full border-none p-0 shadow-none focus-visible:ring-0"
                    />
                </div>
                <DropdownMenuSeparator />
                <div
                    ref={itemsContainerRef}
                    className="max-h-[300px] overflow-y-auto"
                >
                    {fetchError ? (
                        <div className="text-destructive flex items-center justify-center gap-1.5 px-2 py-5 text-center text-xs">
                            <AlertCircle
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                            />
                            <span>{fetchError}</span>
                        </div>
                    ) : loading && filteredOptions.length === 0 ? (
                        <div className="text-muted-foreground flex items-center justify-center gap-2 py-6 text-xs">
                            <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                            />
                            <span>Searching…</span>
                        </div>
                    ) : filteredOptions.length === 0 ? (
                        <div className="text-muted-foreground py-6 text-center text-sm">
                            No results found.
                        </div>
                    ) : (
                        filteredOptions.map((option) => {
                            const valStr = String(option.value);
                            const isSelected = selectedValues.has(valStr);
                            const Icon = resolveOptionIcon(option.icon);
                            const hasCount =
                                option.count !== undefined &&
                                option.count !== null;
                            return (
                                <DropdownMenuItem
                                    key={valStr}
                                    onSelect={(e) => {
                                        e.preventDefault();
                                        onSelect(valStr);
                                    }}
                                    className="flex cursor-pointer items-center gap-2"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
                                            isSelected
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'border-muted-foreground/50 dark:border-foreground/30',
                                        )}
                                    >
                                        {isSelected && (
                                            <Check
                                                className="text-primary-foreground h-3 w-3"
                                                strokeWidth={2.75}
                                            />
                                        )}
                                    </span>
                                    {Icon && (
                                        <Icon
                                            className="text-muted-foreground h-4 w-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span className="min-w-0 flex-1 truncate">
                                        {option.label}
                                    </span>
                                    {hasCount && (
                                        <span className="text-muted-foreground ml-auto pl-2 font-mono text-xs tabular-nums">
                                            {option.count}
                                        </span>
                                    )}
                                </DropdownMenuItem>
                            );
                        })
                    )}
                </div>
                {hasSelection && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            onSelect={(e) => {
                                e.preventDefault();
                                onClear();
                            }}
                            className="cursor-pointer justify-center text-center font-medium"
                        >
                            Clear filters
                        </DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
