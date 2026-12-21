import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { router } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Inbox,
    RotateCcw,
    SlidersHorizontal,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { resolveNestedValue } from './utils';

const DEFAULT_PER_PAGE_OPTIONS = [10, 15, 25, 50, 100];

export interface DataTableColumn<T> {
    header: React.ReactNode;
    accessorKey?: keyof T | string;
    cell?: (item: T, index: number) => React.ReactNode;
    className?: string;
    columnKey?: string;
    columnLabel?: string;
    hideable?: boolean;
    defaultHidden?: boolean;
    sortDirection?: 'ascending' | 'descending' | 'none';
}

interface DataTableProps<T> {
    data: T[];
    columns: DataTableColumn<T>[];
    pagination: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
        first_page_url?: string | null;
        last_page_url?: string | null;
        prev_page_url?: string | null;
        next_page_url?: string | null;
        links: {
            url: string | null;
            label: string;
            active: boolean;
        }[];
    };
    onPerPageChange?: (perPage: string) => void;
    filters?: React.ReactNode;
    storageKey?: string;
    maxPerPage?: number;
    loading?: boolean;
    emptyState?: React.ReactNode;
    getRowKey?: (item: T, index: number) => string | number;
    rowClassName?: (item: T) => string | undefined;
    // Retained optional props for backward compatibility with older host callers
    onSearch?: (query: string) => void;
    onPageChange?: (page: number) => void;
    initialSearch?: string;
    defaultPerPage?: number;
}

function readHiddenColumns(
    storageKey: string | undefined,
    defaultHiddenKeys: string[],
): Set<string> {
    if (storageKey && typeof window !== 'undefined') {
        try {
            const saved = window.localStorage.getItem(`crud:cols:${storageKey}`);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    return new Set(parsed.map(String));
                }
            }
        } catch {
            // Ignore storage errors
        }
    }
    return new Set(defaultHiddenKeys);
}

export function DataTable<T>({
    data,
    columns,
    pagination,
    onPerPageChange,
    filters,
    storageKey,
    maxPerPage,
    loading = false,
    emptyState,
    getRowKey,
    rowClassName,
}: DataTableProps<T>) {
    const hideableColumns = useMemo(
        () => columns.filter((c) => c.columnKey && c.hideable !== false),
        [columns],
    );

    const defaultHiddenKeys = useMemo(
        () =>
            hideableColumns
                .filter((c) => c.defaultHidden)
                .map((c) => c.columnKey!),
        [hideableColumns],
    );

    const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(() =>
        readHiddenColumns(storageKey, defaultHiddenKeys),
    );

    // Reload persisted column visibility when navigating between distinct resources
    useEffect(() => {
        setHiddenColumns(readHiddenColumns(storageKey, defaultHiddenKeys));
    }, [storageKey]);

    const toggleColumn = (key: string) => {
        setHiddenColumns((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);

            if (storageKey && typeof window !== 'undefined') {
                try {
                    window.localStorage.setItem(
                        `crud:cols:${storageKey}`,
                        JSON.stringify(Array.from(next)),
                    );
                } catch {
                    // Ignore storage errors
                }
            }
            return next;
        });
    };

    const resetColumns = () => {
        const next = new Set(defaultHiddenKeys);
        setHiddenColumns(next);
        if (storageKey && typeof window !== 'undefined') {
            try {
                window.localStorage.removeItem(`crud:cols:${storageKey}`);
            } catch {
                // Ignore storage errors
            }
        }
    };

    const visibleColumns = useMemo(
        () =>
            columns.filter(
                (col) => !col.columnKey || !hiddenColumns.has(col.columnKey),
            ),
        [columns, hiddenColumns],
    );

    const perPageOptions = useMemo(() => {
        const limit =
            typeof maxPerPage === 'number' && maxPerPage > 0
                ? maxPerPage
                : Number.POSITIVE_INFINITY;
        const options = DEFAULT_PER_PAGE_OPTIONS.filter((n) => n <= limit);
        const current = Number(pagination.per_page);
        if (
            Number.isFinite(current) &&
            current > 0 &&
            current <= limit &&
            !options.includes(current)
        ) {
            options.push(current);
        }
        return options.sort((a, b) => a - b);
    }, [pagination.per_page, maxPerPage]);

    const handlePageChange = (url: string | null | undefined) => {
        if (!url || loading) return;
        router.visit(url, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const firstPageUrl =
        pagination.first_page_url ??
        pagination.links.find((l) => l.label.trim() === '1')?.url ??
        pagination.links[1]?.url ??
        null;

    const prevPageUrl =
        pagination.prev_page_url ??
        pagination.links.find((l) => l.label.includes('Previous'))?.url ??
        null;

    const nextPageUrl =
        pagination.next_page_url ??
        pagination.links.find((l) => l.label.includes('Next'))?.url ??
        null;

    const lastPageUrl =
        pagination.last_page_url ??
        pagination.links.find(
            (l) => l.label.trim() === String(pagination.last_page),
        )?.url ??
        (pagination.links.length >= 2
            ? pagination.links[pagination.links.length - 2]?.url
            : null) ??
        null;

    const hiddenCount = hideableColumns.filter((c) =>
        hiddenColumns.has(c.columnKey!),
    ).length;

    return (
        <div className="flex flex-col gap-4 max-sm:has-[div[role='toolbar']]:mb-16">
            {(filters || hideableColumns.length > 0) && (
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">{filters}</div>
                    {hideableColumns.length > 0 && (
                        <div className="flex shrink-0 items-center justify-end gap-2">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-8 cursor-pointer gap-1.5"
                                    >
                                        <SlidersHorizontal
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                        <span>Columns</span>
                                        {hiddenCount > 0 && (
                                            <span className="bg-muted text-muted-foreground rounded px-1 text-[11px] font-medium tabular-nums">
                                                {hideableColumns.length -
                                                    hiddenCount}
                                                /{hideableColumns.length}
                                            </span>
                                        )}
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                    <DropdownMenuLabel className="text-muted-foreground text-xs font-semibold">
                                        Toggle columns
                                    </DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    <div className="max-h-[260px] overflow-y-auto">
                                        {hideableColumns.map((col) => {
                                            const key = col.columnKey!;
                                            const isVisible =
                                                !hiddenColumns.has(key);
                                            return (
                                                <DropdownMenuCheckboxItem
                                                    key={key}
                                                    checked={isVisible}
                                                    onSelect={(e) => {
                                                        e.preventDefault();
                                                        toggleColumn(key);
                                                    }}
                                                    className="cursor-pointer"
                                                >
                                                    <span className="truncate">
                                                        {col.columnLabel ?? key}
                                                    </span>
                                                </DropdownMenuCheckboxItem>
                                            );
                                        })}
                                    </div>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onSelect={(e) => {
                                            e.preventDefault();
                                            resetColumns();
                                        }}
                                        className="text-muted-foreground focus:text-foreground cursor-pointer justify-center gap-1.5 text-xs font-medium"
                                    >
                                        <RotateCcw
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                        <span>Reset columns</span>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    )}
                </div>
            )}

            <div
                className="relative overflow-hidden rounded-md border"
                aria-busy={loading}
            >
                {loading && (
                    <div
                        className="bg-primary/80 absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse"
                        role="status"
                        aria-label="Loading table data"
                    />
                )}
                <Table
                    className={cn(
                        'transition-opacity duration-150',
                        loading && 'pointer-events-none opacity-60',
                    )}
                >
                    <TableHeader>
                        <TableRow>
                            {visibleColumns.map((column, index) => (
                                <TableHead
                                    key={column.columnKey ?? index}
                                    className={column.className}
                                    aria-sort={column.sortDirection}
                                >
                                    {column.header}
                                </TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {data.length > 0 ? (
                            data.map((item, rowIndex) => {
                                const rowKey = getRowKey
                                    ? getRowKey(item, rowIndex)
                                    : ((item as Record<string, unknown>)?.id as
                                          | string
                                          | number
                                          | undefined) ?? rowIndex;
                                return (
                                    <TableRow
                                        key={rowKey}
                                        className={rowClassName?.(item)}
                                    >
                                        {visibleColumns.map(
                                            (column, colIndex) => (
                                                <TableCell
                                                    key={
                                                        column.columnKey ??
                                                        colIndex
                                                    }
                                                    className={column.className}
                                                >
                                                    {column.cell
                                                        ? column.cell(
                                                              item,
                                                              rowIndex,
                                                          )
                                                        : column.accessorKey
                                                          ? (resolveNestedValue(
                                                                item,
                                                                column.accessorKey as string,
                                                            ) as React.ReactNode)
                                                          : null}
                                                </TableCell>
                                            ),
                                        )}
                                    </TableRow>
                                );
                            })
                        ) : (
                            <TableRow className="hover:bg-transparent">
                                <TableCell
                                    colSpan={visibleColumns.length}
                                    className="py-12 text-center"
                                >
                                    {emptyState ?? (
                                        <div className="flex flex-col items-center justify-center gap-2 text-center">
                                            <Inbox
                                                className="text-muted-foreground/60 h-8 w-8"
                                                aria-hidden="true"
                                            />
                                            <p className="text-muted-foreground text-sm">
                                                No results found.
                                            </p>
                                        </div>
                                    )}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="flex flex-col items-center justify-between gap-3 px-1 sm:flex-row">
                <div className="text-muted-foreground text-sm tabular-nums">
                    {pagination.total > 0 ? (
                        <>
                            Showing {pagination.from ?? 0} to{' '}
                            {pagination.to ?? 0} of{' '}
                            {new Intl.NumberFormat().format(pagination.total)}{' '}
                            {pagination.total === 1 ? 'entry' : 'entries'}
                        </>
                    ) : (
                        'Showing 0 entries'
                    )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
                    <div className="flex items-center gap-2">
                        <span className="text-muted-foreground text-sm whitespace-nowrap">
                            Rows per page
                        </span>
                        <Select
                            value={String(pagination.per_page)}
                            onValueChange={(value) => {
                                if (onPerPageChange) {
                                    onPerPageChange(value);
                                } else {
                                    router.get(
                                        window.location.pathname,
                                        { per_page: value },
                                        {
                                            preserveState: true,
                                            preserveScroll: true,
                                        },
                                    );
                                }
                            }}
                        >
                            <SelectTrigger
                                aria-label="Rows per page"
                                className="h-8 w-[72px] cursor-pointer data-[size=default]:h-8"
                            >
                                <SelectValue
                                    placeholder={String(pagination.per_page)}
                                />
                            </SelectTrigger>
                            <SelectContent side="top">
                                {perPageOptions.map((size) => (
                                    <SelectItem
                                        key={size}
                                        value={String(size)}
                                    >
                                        {size}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="text-muted-foreground text-sm font-medium whitespace-nowrap tabular-nums">
                        Page {pagination.current_page} of{' '}
                        {Math.max(1, pagination.last_page)}
                    </div>

                    <div className="flex items-center space-x-1.5">
                        <Button
                            type="button"
                            variant="outline"
                            className="h-8 w-8 cursor-pointer p-0"
                            aria-label="Go to first page"
                            onClick={() => handlePageChange(firstPageUrl)}
                            disabled={
                                loading ||
                                !firstPageUrl ||
                                pagination.current_page <= 1
                            }
                        >
                            <ChevronsLeft
                                className="h-4 w-4"
                                aria-hidden="true"
                            />
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-8 w-8 cursor-pointer p-0"
                            aria-label="Go to previous page"
                            onClick={() => handlePageChange(prevPageUrl)}
                            disabled={
                                loading ||
                                !prevPageUrl ||
                                pagination.current_page <= 1
                            }
                        >
                            <ChevronLeft
                                className="h-4 w-4"
                                aria-hidden="true"
                            />
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-8 w-8 cursor-pointer p-0"
                            aria-label="Go to next page"
                            onClick={() => handlePageChange(nextPageUrl)}
                            disabled={
                                loading ||
                                !nextPageUrl ||
                                pagination.current_page >= pagination.last_page
                            }
                        >
                            <ChevronRight
                                className="h-4 w-4"
                                aria-hidden="true"
                            />
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-8 w-8 cursor-pointer p-0"
                            aria-label="Go to last page"
                            onClick={() => handlePageChange(lastPageUrl)}
                            disabled={
                                loading ||
                                !lastPageUrl ||
                                pagination.current_page >= pagination.last_page
                            }
                        >
                            <ChevronsRight
                                className="h-4 w-4"
                                aria-hidden="true"
                            />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
