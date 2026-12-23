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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveNestedValue } from './utils';

const DEFAULT_PER_PAGE_OPTIONS = [10, 15, 25, 50, 100];

export interface DataTableColumnHeaderContext {
    hideColumn: () => void;
}

export interface DataTableColumn<T> {
    header:
        | React.ReactNode
        | ((ctx: DataTableColumnHeaderContext) => React.ReactNode);
    accessorKey?: keyof T | string;
    cell?: (item: T, index: number) => React.ReactNode;
    className?: string;
    columnKey?: string;
    columnLabel?: string;
    hideable?: boolean;
    defaultHidden?: boolean;
    sticky?: 'left' | 'right' | false;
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
    isRowSelected?: (item: T) => boolean;
    /** Pagination bar placement: `'inline'` (below table, default) or `'sticky'` (pinned to viewport bottom). */
    paginationPosition?: 'inline' | 'sticky';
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

function buildPaginationRange(
    currentPage: number,
    lastPage: number,
): (number | 'ellipsis')[] {
    if (lastPage <= 1) return [1];
    if (lastPage <= 5) {
        return Array.from({ length: lastPage }, (_, i) => i + 1);
    }

    if (currentPage <= 3) {
        return [1, 2, 3, 4, 'ellipsis', lastPage];
    }

    if (currentPage >= lastPage - 2) {
        return [1, 'ellipsis', lastPage - 3, lastPage - 2, lastPage - 1, lastPage];
    }

    return [
        1,
        'ellipsis',
        currentPage - 1,
        currentPage,
        currentPage + 1,
        'ellipsis',
        lastPage,
    ];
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
    isRowSelected,
    paginationPosition = 'inline',
}: DataTableProps<T>) {
    const tableWrapperRef = useRef<HTMLDivElement>(null);
    const headerCellRefs = useRef<(HTMLTableCellElement | null)[]>([]);
    const [stickyOffsets, setStickyOffsets] = useState<Record<number, number>>(
        {},
    );
    const [scrollEdges, setScrollEdges] = useState<{
        left: boolean;
        right: boolean;
    }>({ left: false, right: false });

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

    const toggleColumn = useCallback(
        (key: string) => {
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
        },
        [storageKey],
    );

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

    const hasStickyColumns = useMemo(
        () =>
            visibleColumns.some(
                (col) => col.sticky === 'left' || col.sticky === 'right',
            ),
        [visibleColumns],
    );

    const lastStickyLeftIndex = useMemo(() => {
        let last = -1;
        visibleColumns.forEach((col, i) => {
            if (col.sticky === 'left') last = i;
        });
        return last;
    }, [visibleColumns]);

    const firstStickyRightIndex = useMemo(() => {
        return visibleColumns.findIndex((col) => col.sticky === 'right');
    }, [visibleColumns]);

    // Measure sticky column pixel offsets & horizontal scroll state dynamically
    useEffect(() => {
        if (!hasStickyColumns || typeof window === 'undefined') {
            setStickyOffsets({});
            setScrollEdges({ left: false, right: false });
            return;
        }

        const measure = () => {
            const nextOffsets: Record<number, number> = {};
            let leftAcc = 0;

            visibleColumns.forEach((col, idx) => {
                if (col.sticky === 'left') {
                    nextOffsets[idx] = leftAcc;
                    const el = headerCellRefs.current[idx];
                    if (el) {
                        leftAcc += Math.round(
                            el.getBoundingClientRect().width,
                        );
                    }
                }
            });

            let rightAcc = 0;
            for (let idx = visibleColumns.length - 1; idx >= 0; idx--) {
                if (visibleColumns[idx].sticky === 'right') {
                    nextOffsets[idx] = rightAcc;
                    const el = headerCellRefs.current[idx];
                    if (el) {
                        rightAcc += Math.round(
                            el.getBoundingClientRect().width,
                        );
                    }
                }
            }

            setStickyOffsets(nextOffsets);
        };

        const container = tableWrapperRef.current?.querySelector(
            '[data-slot="table-container"]',
        ) as HTMLElement | null;

        const updateScrollEdges = () => {
            if (!container) return;
            const left = container.scrollLeft > 1;
            const right =
                container.scrollWidth -
                    container.clientWidth -
                    container.scrollLeft >
                1;
            setScrollEdges((prev) =>
                prev.left === left && prev.right === right
                    ? prev
                    : { left, right },
            );
        };

        measure();
        updateScrollEdges();

        let ro: ResizeObserver | null = null;
        if (typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(() => {
                measure();
                updateScrollEdges();
            });
            if (container) ro.observe(container);
            headerCellRefs.current.forEach((el, idx) => {
                if (el && visibleColumns[idx]?.sticky) {
                    ro!.observe(el);
                }
            });
        }

        container?.addEventListener('scroll', updateScrollEdges, {
            passive: true,
        });
        window.addEventListener('resize', measure);

        return () => {
            ro?.disconnect();
            container?.removeEventListener('scroll', updateScrollEdges);
            window.removeEventListener('resize', measure);
        };
    }, [hasStickyColumns, visibleColumns, data.length]);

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

    const resolvePageUrl = (pageNumber: number): string | null => {
        const matched = pagination.links.find(
            (l) => l.label.trim() === String(pageNumber),
        );
        if (matched?.url) return matched.url;

        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.set('page', String(pageNumber));
            return `${url.pathname}${url.search}`;
        }

        return null;
    };

    const pageItems = useMemo(
        () =>
            buildPaginationRange(
                pagination.current_page,
                Math.max(1, pagination.last_page),
            ),
        [pagination.current_page, pagination.last_page],
    );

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

    const getStickyCellProps = (
        col: DataTableColumn<T>,
        colIndex: number,
        isHeader: boolean,
    ): { className?: string; style?: React.CSSProperties } => {
        if (col.sticky !== 'left' && col.sticky !== 'right') {
            return {};
        }

        const offset = stickyOffsets[colIndex] ?? 0;
        const isLastLeft =
            col.sticky === 'left' &&
            colIndex === lastStickyLeftIndex &&
            scrollEdges.left;
        const isFirstRight =
            col.sticky === 'right' &&
            colIndex === firstStickyRightIndex &&
            scrollEdges.right;

        return {
            style:
                col.sticky === 'left'
                    ? { left: `${offset}px` }
                    : { right: `${offset}px` },
            className: cn(
                'sticky bg-background',
                isHeader
                    ? 'z-20'
                    : 'z-10 transition-colors group-hover/row:bg-[color-mix(in_oklab,var(--background)_55%,var(--muted))] group-has-aria-expanded/row:bg-[color-mix(in_oklab,var(--background)_55%,var(--muted))] group-has-[[data-state=open]]/row:bg-[color-mix(in_oklab,var(--background)_55%,var(--muted))] group-data-[state=selected]/row:bg-muted group-data-[state=selected]/row:group-hover/row:bg-muted group-data-[state=selected]/row:group-has-aria-expanded/row:bg-muted group-data-[state=selected]/row:group-has-[[data-state=open]]/row:bg-muted',
                isLastLeft &&
                    'shadow-[inset_-1px_0_0_var(--border),6px_0_10px_-6px_rgb(0_0_0_/_0.14)] dark:shadow-[inset_-1px_0_0_var(--border),6px_0_12px_-6px_rgb(0_0_0_/_0.5)]',
                isFirstRight &&
                    'shadow-[inset_1px_0_0_var(--border),-6px_0_10px_-6px_rgb(0_0_0_/_0.14)] dark:shadow-[inset_1px_0_0_var(--border),-6px_0_12px_-6px_rgb(0_0_0_/_0.5)]',
            ),
        };
    };

    const isStickyPagination = paginationPosition === 'sticky';

    return (
        <div
            className={cn(
                'flex flex-col gap-4 max-sm:has-[div[role="toolbar"]]:mb-16',
                isStickyPagination && 'flex-1',
            )}
        >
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
                                            <span className="bg-muted text-muted-foreground rounded-xs px-1 text-[11px] font-medium tabular-nums">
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
                ref={tableWrapperRef}
                className="relative overflow-hidden rounded-md border"
                aria-busy={loading}
            >
                {loading && (
                    <div
                        className="bg-primary/80 absolute inset-x-0 top-0 z-30 h-0.5 animate-pulse"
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
                        <TableRow className="group/row hover:bg-transparent">
                            {visibleColumns.map((column, index) => {
                                const stickyProps = getStickyCellProps(
                                    column,
                                    index,
                                    true,
                                );
                                const renderedHeader =
                                    typeof column.header === 'function'
                                        ? column.header({
                                              hideColumn: () => {
                                                  if (column.columnKey) {
                                                      toggleColumn(
                                                          column.columnKey,
                                                      );
                                                  }
                                              },
                                          })
                                        : column.header;

                                return (
                                    <TableHead
                                        key={column.columnKey ?? index}
                                        ref={(el) => {
                                            headerCellRefs.current[index] = el;
                                        }}
                                        style={stickyProps.style}
                                        className={cn(
                                            column.className,
                                            stickyProps.className,
                                        )}
                                        aria-sort={column.sortDirection}
                                    >
                                        {renderedHeader}
                                    </TableHead>
                                );
                            })}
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
                                const selected = Boolean(isRowSelected?.(item));

                                return (
                                    <TableRow
                                        key={rowKey}
                                        data-state={
                                            selected ? 'selected' : undefined
                                        }
                                        className={cn(
                                            'group/row hover:bg-[color-mix(in_oklab,var(--background)_55%,var(--muted))] has-aria-expanded:bg-[color-mix(in_oklab,var(--background)_55%,var(--muted))] has-[[data-state=open]]:bg-[color-mix(in_oklab,var(--background)_55%,var(--muted))] data-[state=selected]:bg-muted data-[state=selected]:hover:bg-muted data-[state=selected]:has-aria-expanded:bg-muted data-[state=selected]:has-[[data-state=open]]:bg-muted',
                                            rowClassName?.(item),
                                        )}
                                    >
                                        {visibleColumns.map(
                                            (column, colIndex) => {
                                                const stickyProps =
                                                    getStickyCellProps(
                                                        column,
                                                        colIndex,
                                                        false,
                                                    );
                                                const cellContent = column.cell
                                                    ? column.cell(
                                                          item,
                                                          rowIndex,
                                                      )
                                                    : column.accessorKey
                                                      ? (resolveNestedValue(
                                                            item,
                                                            column.accessorKey as string,
                                                        ) as React.ReactNode)
                                                      : null;
                                                const constrainMobileSticky =
                                                    column.sticky === 'left' &&
                                                    Boolean(column.columnKey);

                                                return (
                                                    <TableCell
                                                        key={
                                                            column.columnKey ??
                                                            colIndex
                                                        }
                                                        style={
                                                            stickyProps.style
                                                        }
                                                        className={cn(
                                                            column.className,
                                                            stickyProps.className,
                                                        )}
                                                    >
                                                        {constrainMobileSticky ? (
                                                            <div className="max-w-[136px] truncate sm:max-w-[220px] lg:max-w-none [&>*]:max-w-full [&>*]:truncate">
                                                                {cellContent}
                                                            </div>
                                                        ) : (
                                                            cellContent
                                                        )}
                                                    </TableCell>
                                                );
                                            },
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

            <div
                className={cn(
                    'flex flex-col items-center justify-between gap-3 sm:flex-row',
                    isStickyPagination
                        ? 'border-border bg-background sticky bottom-0 z-20 mt-auto -mx-4 border-t px-4 py-3 sm:-mx-6 sm:px-6'
                        : 'px-1',
                )}
            >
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

                <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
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
                                className="h-8 w-auto min-w-[82px] cursor-pointer whitespace-nowrap tabular-nums data-[size=default]:h-8"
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

                    <nav
                        aria-label="Pagination"
                        className="flex items-center gap-1"
                    >
                        <Button
                            type="button"
                            variant="outline"
                            className="hidden h-8 w-8 cursor-pointer p-0 sm:inline-flex"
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

                        {pagination.last_page > 1 &&
                            pageItems.map((item, idx) => {
                                if (item === 'ellipsis') {
                                    return (
                                        <span
                                            key={`ellipsis-${idx}`}
                                            aria-hidden="true"
                                            className="text-muted-foreground inline-flex h-8 w-6 items-center justify-center text-sm select-none"
                                        >
                                            …
                                        </span>
                                    );
                                }

                                const isCurrent =
                                    item === pagination.current_page;
                                return (
                                    <Button
                                        key={item}
                                        type="button"
                                        variant={
                                            isCurrent ? 'default' : 'outline'
                                        }
                                        className={cn(
                                            'h-8 min-w-8 cursor-pointer px-2 text-xs tabular-nums',
                                            isCurrent && 'pointer-events-none',
                                        )}
                                        aria-label={`Go to page ${item}`}
                                        aria-current={
                                            isCurrent ? 'page' : undefined
                                        }
                                        disabled={loading}
                                        onClick={() => {
                                            if (!isCurrent) {
                                                handlePageChange(
                                                    resolvePageUrl(item),
                                                );
                                            }
                                        }}
                                    >
                                        {item}
                                    </Button>
                                );
                            })}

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
                            className="hidden h-8 w-8 cursor-pointer p-0 sm:inline-flex"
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
                    </nav>
                </div>
            </div>
        </div>
    );
}
