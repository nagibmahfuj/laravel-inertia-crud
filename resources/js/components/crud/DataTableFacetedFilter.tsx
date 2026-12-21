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
import { Check, PlusCircle, Search } from 'lucide-react';
import * as React from 'react';

interface DataTableFacetedFilterProps {
    title?: string;
    options: {
        label: string;
        value: string | number;
        icon?: React.ComponentType<{ className?: string }>;
    }[];
    selectedValues: Set<string>;
    onSelect: (value: string) => void;
    onClear: () => void;
}

export function DataTableFacetedFilter({
    title,
    options,
    selectedValues,
    onSelect,
    onClear,
}: DataTableFacetedFilterProps) {
    const [search, setSearch] = React.useState('');
    const [open, setOpen] = React.useState(false);
    const inputRef = React.useRef<HTMLInputElement>(null);
    const itemsContainerRef = React.useRef<HTMLDivElement>(null);
    const searchInputId = React.useId();

    React.useEffect(() => {
        if (open) {
            const timer = setTimeout(() => {
                inputRef.current?.focus();
            }, 0);
            return () => clearTimeout(timer);
        } else {
            setSearch('');
        }
    }, [open]);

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

    const filteredOptions = options.filter((option) =>
        option.label.toLowerCase().includes(search.toLowerCase()),
    );

    const hasSelection = selectedValues.size > 0;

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
                            hasSelection ? 'text-foreground' : 'text-muted-foreground'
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
                                    options
                                        .filter((option) =>
                                            selectedValues.has(
                                                String(option.value),
                                            ),
                                        )
                                        .map((option) => (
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
                className="w-[220px]"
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
                    <Search
                        className="mr-2 h-4 w-4 shrink-0 opacity-50"
                        aria-hidden="true"
                    />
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
                    {filteredOptions.length === 0 ? (
                        <div className="text-muted-foreground py-6 text-center text-sm">
                            No results found.
                        </div>
                    ) : (
                        filteredOptions.map((option) => {
                            const valStr = String(option.value);
                            const isSelected = selectedValues.has(valStr);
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
                                            'flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border',
                                            isSelected
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'border-muted-foreground/40',
                                        )}
                                    >
                                        {isSelected && (
                                            <Check className="h-3 w-3" />
                                        )}
                                    </span>
                                    {option.icon && (
                                        <option.icon
                                            className="text-muted-foreground h-4 w-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span className="truncate">
                                        {option.label}
                                    </span>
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
