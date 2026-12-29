import { ActionFormDialog } from '@/components/crud/ActionFormDialog';
import { BulkActions } from '@/components/crud/BulkActions';
import { ConfirmDialog } from '@/components/crud/ConfirmDialog';
import { CopyButton } from '@/components/crud/CopyButton';
import { CrudDrawer } from '@/components/crud/CrudDrawer';
import { CrudSwitch } from '@/components/crud/CrudSwitch';
import { DataTable, type DataTableColumn } from '@/components/crud/DataTable';
import { DataTableColumnHeader } from '@/components/crud/DataTableColumnHeader';
import { ExportButton } from '@/components/crud/ExportButton';
import { FileImport } from '@/components/crud/FileImport';
import { FilterBar } from '@/components/crud/FilterBar';
import { LongText } from '@/components/crud/LongText';
import { PageHeader, type PageHeaderAction } from '@/components/crud/PageHeader';
import ResourceForm from '@/components/crud/ResourceForm';
import { StatCard } from '@/components/crud/StatCard';
import { StatusBadge, autoStatusVariant } from '@/components/crud/StatusBadge';
import { resolveLucideIcon } from '@/components/crud/icon-map';
import type {
    ColumnConfig,
    CustomActionConfig,
    FieldConfig,
    ImportProgressState,
    ResourceIndexProps,
    ResourceMeta,
    RowPermissions,
} from '@/components/crud/types';
import {
    formatCurrencyValue,
    formatDisplayDate,
    formatDisplayDateTime,
    getCsrfToken,
    humanizeLabel,
    normalizeMediaItems,
    resolveBooleanLabels,
    resolveConfirmText,
    resolveNestedValue,
    resolveRecordLabel,
    resolveStorageUrl,
    sanitizeUrl,
} from '@/components/crud/utils';
import { useCrudSettings } from '@/hooks/use-crud-settings';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuPortal,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { Head, Link, router } from '@inertiajs/react';
import {
    Check,
    ChevronDown,
    ChevronsUpDown,
    Copy,
    Download,
    ExternalLink,
    Eye,
    FileText,
    ImageOff,
    Inbox,
    Loader2,
    Minus,
    MoreHorizontal,
    Pencil,
    Plus,
    RotateCcw,
    SearchX,
    Trash2,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

export type { ColumnConfig, ResourceIndexProps, ResourceMeta };

const ROW_ACTIONS = ['show', 'edit', 'duplicate', 'delete'] as const;

const TABLE_CHECKBOX_CLASS =
    'cursor-pointer rounded-xs data-[state=unchecked]:border-muted-foreground/45 data-[state=unchecked]:bg-background/80 dark:data-[state=unchecked]:border-muted-foreground/60 dark:data-[state=unchecked]:bg-background/50';

interface PendingConfirmState {
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'default' | 'destructive';
    confirmText?: string | null;
    confirmPlaceholder?: string;
    warning?: string | null;
    onConfirm: () => void | Promise<void>;
}

interface PendingActionFormState {
    action: CustomActionConfig;
    targetId?: string | number | null;
    selectedIds?: (string | number)[];
    recordLabel?: string | null;
}

const STATUS_DOT_MAP: Record<string, string> = {
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-red-500',
    info: 'bg-sky-500',
    default: 'bg-muted-foreground/50',
};

interface EmbeddedFormState {
    open: boolean;
    loading: boolean;
    mode: 'create' | 'edit';
    fields: FieldConfig[];
    record?: Record<string, any> | null;
    meta?: ResourceMeta;
}

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function AvatarCell({
    name,
    avatar,
    subtitle,
}: {
    name: string;
    avatar: string | null;
    subtitle: string | null;
}) {
    const [failed, setFailed] = useState(false);

    return (
        <div className="flex min-w-0 items-center gap-2.5">
            {avatar && !failed ? (
                <img
                    src={avatar}
                    alt={name}
                    width={32}
                    height={32}
                    loading="lazy"
                    onError={() => setFailed(true)}
                    className="h-8 w-8 shrink-0 rounded-full border object-cover"
                />
            ) : (
                <span
                    aria-hidden="true"
                    className="bg-primary/10 text-primary border-primary/20 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold"
                >
                    {getInitials(name)}
                </span>
            )}
            <div className="min-w-0">
                <div className="truncate text-sm font-medium">{name}</div>
                {subtitle && (
                    <div className="text-muted-foreground truncate text-xs">
                        {subtitle}
                    </div>
                )}
            </div>
        </div>
    );
}

function PrefixBadge({
    value,
    variant,
}: {
    value: string;
    variant?: ColumnConfig['prefix_badge_variant'];
}) {
    if (
        variant === 'success' ||
        variant === 'warning' ||
        variant === 'danger' ||
        variant === 'info'
    ) {
        return (
            <StatusBadge
                status={value}
                variant={variant}
                className="shrink-0 text-[11px]"
            />
        );
    }

    const badgeVariant: 'default' | 'secondary' | 'outline' =
        variant === 'default' || variant === 'secondary' ? variant : 'outline';

    return (
        <Badge
            variant={badgeVariant}
            className="shrink-0 text-[11px] font-medium"
        >
            {humanizeLabel(value)}
        </Badge>
    );
}

function ThumbnailImage({ src, alt }: { src: string; alt: string }) {
    const [failed, setFailed] = useState(false);

    if (failed) {
        return (
            <div
                className="bg-background/80 border-border/80 text-muted-foreground dark:bg-background/60 dark:border-foreground/15 flex h-10 w-10 items-center justify-center rounded-sm border"
                title={alt || 'Image unavailable'}
            >
                <ImageOff className="h-4 w-4" aria-hidden="true" />
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            width={40}
            height={40}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-10 w-10 rounded-sm border object-cover"
        />
    );
}

export default function ResourceIndex<T extends Record<string, any> = any>({
    data,
    meta,
    filters: rawFilters,
    stats,
    title,
    description,
    baseRoute,
    exportRoute,
    importRoute,
    importFormatUrl,
    importAccept,
    importMaxSizeMB,
    cellOverrides,
    rowActions,
    headerActions,
}: ResourceIndexProps<T>) {
    const crudSettings = useCrudSettings();
    const settingsActive = crudSettings.enabled;

    const [selectedIds, setSelectedIds] = useState<Set<string | number>>(
        new Set(),
    );
    const [isNavigating, setIsNavigating] = useState(false);
    const [mutatingCells, setMutatingCells] = useState<Set<string>>(
        () => new Set(),
    );
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [importError, setImportError] = useState<string | null>(null);
    const [importProgress, setImportProgress] =
        useState<ImportProgressState | null>(null);

    const [embeddedForm, setEmbeddedForm] = useState<EmbeddedFormState>({
        open: false,
        loading: false,
        mode: 'create',
        fields: [],
        record: null,
    });
    const [pendingConfirm, setPendingConfirm] =
        useState<PendingConfirmState | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [pendingActionForm, setPendingActionForm] =
        useState<PendingActionFormState | null>(null);
    const [actionFormOpen, setActionFormOpen] = useState(false);

    const openConfirm = useCallback((cfg: PendingConfirmState) => {
        setPendingConfirm(cfg);
        setConfirmOpen(true);
    }, []);

    const openActionForm = useCallback((state: PendingActionFormState) => {
        setPendingActionForm(state);
        setActionFormOpen(true);
    }, []);

    // Guard against empty PHP arrays (`[]`) serialized as JSON arrays (where `[].sort` is `Array.prototype.sort`)
    const currentFilters = useMemo<Record<string, string>>(() => {
        if (!rawFilters || Array.isArray(rawFilters)) {
            return {};
        }
        return rawFilters;
    }, [rawFilters]);

    // ── Normalized defaults from meta (overridable via props) ─
    const actions = meta.actions ?? [];
    const customActions = meta.custom_actions ?? [];
    const rowCustomActions = useMemo(
        () => customActions.filter((a) => a.scope === 'row'),
        [customActions],
    );
    const bulkCustomActions = useMemo(
        () => customActions.filter((a) => a.scope === 'bulk'),
        [customActions],
    );
    const headerCustomActions = useMemo(
        () => customActions.filter((a) => a.scope === 'header'),
        [customActions],
    );

    const resourceName =
        title ??
        meta.title ??
        meta.resource_plural ??
        meta.resource_name ??
        'Records';
    const singularName = meta.resource_name ?? 'Record';
    const pageDescription = description ?? meta.description ?? undefined;
    const effectiveBaseRoute =
        baseRoute ?? meta.routes?.index ?? meta.base_route;
    const formMode = meta.form_mode ?? 'page';
    const isEmbeddedFormMode = formMode === 'modal' || formMode === 'drawer';
    const softDeletes = Boolean(meta.soft_deletes);
    const isSearchable = meta.searchable !== false;
    const bulkActionsStyle = meta.bulk_actions_style ?? 'inline';
    const rowActionsStyle = meta.row_actions_style ?? 'inline';
    const columnHeaderMenu = meta.column_header_menu !== false;
    const stickyFirstColumn = Boolean(meta.sticky_first_column);
    const stickyActions = Boolean(meta.sticky_actions);
    const paginationPosition = meta.pagination_position ?? 'inline';

    const canCreate = actions.includes('create');
    const canShow = actions.includes('show');
    const canEdit = actions.includes('edit');
    const canDuplicate = actions.includes('duplicate');
    const canDelete = actions.includes('delete');
    const canRestore = meta.soft_delete_abilities?.restore ?? canDelete;
    const canForceDelete =
        meta.soft_delete_abilities?.force_delete ?? canDelete;
    const canExport = actions.includes('export');
    const canImport = actions.includes('import');

    const effectiveCreateRoute =
        meta.routes?.create ??
        (effectiveBaseRoute ? `${effectiveBaseRoute}/create` : undefined);

    const effectiveExportRoute = canExport
        ? (exportRoute ??
          meta.routes?.export ??
          (effectiveBaseRoute ? `${effectiveBaseRoute}/export` : undefined))
        : undefined;

    const effectiveImportRoute = canImport
        ? (importRoute ??
          meta.routes?.import ??
          meta.import_route ??
          (effectiveBaseRoute ? `${effectiveBaseRoute}/import` : undefined))
        : undefined;

    const effectiveBulkDestroyRoute =
        meta.routes?.bulk_destroy ??
        (effectiveBaseRoute ? `${effectiveBaseRoute}/bulk-destroy` : undefined);
    const effectiveBulkRestoreRoute =
        meta.routes?.bulk_restore ??
        (effectiveBaseRoute ? `${effectiveBaseRoute}/bulk-restore` : undefined);
    const effectiveBulkForceDestroyRoute =
        meta.routes?.bulk_force_destroy ??
        (effectiveBaseRoute
            ? `${effectiveBaseRoute}/bulk-force-destroy`
            : undefined);

    const effectiveImportFormatUrl =
        importFormatUrl ??
        meta.import_format_url ??
        meta.routes?.import_sample ??
        undefined;
    const effectiveImportAccept =
        importAccept ?? meta.import_accept ?? '.csv,.txt';
    const effectiveImportMaxSizeMB =
        importMaxSizeMB ?? meta.import_max_size_mb ?? 100;

    // Effective active sort (falls back to server default_sort / default_direction)
    const effectiveSort =
        typeof currentFilters.sort === 'string' && currentFilters.sort !== ''
            ? currentFilters.sort
            : meta.default_sort || undefined;
    const effectiveDirection: 'asc' | 'desc' =
        currentFilters.direction === 'asc' || currentFilters.direction === 'desc'
            ? currentFilters.direction
            : (meta.default_direction ?? 'desc');

    const hasActiveFilters = useMemo(
        () =>
            (isSearchable && Boolean(currentFilters.search)) ||
            Boolean(currentFilters.trashed) ||
            Object.entries(currentFilters).some(
                ([k, v]) => k.startsWith('filter_') && Boolean(v && v.length > 0),
            ),
        [currentFilters, isSearchable],
    );

    // ── Prevent cross-page selection leakage (F2) ─────────────
    const visibleRowIdsKey = useMemo(
        () => data.data.map((item: any) => String(item.id)).join(','),
        [data.data],
    );

    useEffect(() => {
        setSelectedIds(new Set());
    }, [visibleRowIdsKey, data.current_page]);

    // ── Track Inertia table navigation loading state ──────────
    useEffect(() => {
        const removeStart = router.on('start', () => setIsNavigating(true));
        const removeFinish = router.on('finish', () => setIsNavigating(false));
        return () => {
            removeStart();
            removeFinish();
        };
    }, []);

    // ── Escape key handler for drawer fallback (until Sheet in Phase 2) ─
    useEffect(() => {
        if (formMode !== 'drawer' || !embeddedForm.open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setEmbeddedForm((prev) => ({ ...prev, open: false }));
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [formMode, embeddedForm.open]);

    // ── Background import polling ─────────────────────────────
    useEffect(() => {
        if (
            !importProgress ||
            !importProgress.status_url ||
            (importProgress.status !== 'queued' &&
                importProgress.status !== 'processing')
        ) {
            return;
        }

        const timer = setInterval(async () => {
            try {
                const res = await fetch(importProgress.status_url!, {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                });
                if (!res.ok) return;
                const next: ImportProgressState = await res.json();
                setImportProgress(next);

                if (next.status === 'completed') {
                    router.reload({ only: ['data', 'stats'] });
                }
            } catch {
                // Retry on next tick
            }
        }, 2000);

        return () => clearInterval(timer);
    }, [importProgress?.id, importProgress?.status, importProgress?.status_url]);

    // ── Embedded Modal / Drawer form loader ───────────────────
    const openEmbeddedForm = useCallback(
        async (mode: 'create' | 'edit', itemId?: string | number) => {
            const url =
                mode === 'create'
                    ? effectiveCreateRoute
                    : effectiveBaseRoute && itemId !== undefined
                      ? `${effectiveBaseRoute}/${itemId}/edit`
                      : undefined;

            if (!url) return;

            setEmbeddedForm({
                open: true,
                loading: true,
                mode,
                fields: [],
                record: null,
            });

            try {
                const res = await fetch(url, {
                    headers: {
                        Accept: 'application/json',
                        'X-Crud-Form': '1',
                    },
                    credentials: 'same-origin',
                });
                if (!res.ok) {
                    setEmbeddedForm((prev) => ({
                        ...prev,
                        open: false,
                        loading: false,
                    }));
                    router.get(url);
                    return;
                }
                const payload = await res.json();
                setEmbeddedForm({
                    open: true,
                    loading: false,
                    mode: payload.mode ?? mode,
                    fields: payload.fields ?? [],
                    record: payload.record ?? null,
                    meta: payload.meta ?? meta,
                });
            } catch {
                setEmbeddedForm((prev) => ({
                    ...prev,
                    open: false,
                    loading: false,
                }));
                router.get(url);
            }
        },
        [effectiveCreateRoute, effectiveBaseRoute, meta],
    );

    const closeEmbeddedForm = useCallback(() => {
        setEmbeddedForm((prev) => ({ ...prev, open: false }));
    }, []);

    // ── Navigation helpers ────────────────────────────────────

    const navigateWithFilters = useCallback(
        (params: Record<string, string>) => {
            const next = { ...currentFilters, ...params };

            Object.keys(next).forEach((key) => {
                if (
                    next[key] === '' ||
                    next[key] === null ||
                    next[key] === undefined
                ) {
                    delete next[key];
                }
            });

            if (next.page === '1') {
                delete next.page;
            }

            router.get(window.location.pathname, next, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        },
        [currentFilters],
    );

    const handleSearch = useCallback(
        (query: string) => {
            navigateWithFilters({ search: query, page: '1' });
        },
        [navigateWithFilters],
    );

    const handlePerPageChange = useCallback(
        (perPage: string) => {
            navigateWithFilters({ per_page: perPage, page: '1' });
        },
        [navigateWithFilters],
    );

    const handleFilterChange = useCallback(
        (key: string, value: string) => {
            const val = value === 'all' ? '' : value;
            navigateWithFilters({ [key]: val, page: '1' });
        },
        [navigateWithFilters],
    );

    const handleFiltersChange = useCallback(
        (updates: Record<string, string>) => {
            navigateWithFilters({ ...updates, page: '1' });
        },
        [navigateWithFilters],
    );

    const handleFilterReset = useCallback(() => {
        const preserved: Record<string, string> = {};
        if (currentFilters.per_page)
            preserved.per_page = currentFilters.per_page;
        if (currentFilters.sort) preserved.sort = currentFilters.sort;
        if (currentFilters.direction)
            preserved.direction = currentFilters.direction;

        router.get(window.location.pathname, preserved, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }, [currentFilters]);

    const handleSort = useCallback(
        (key: string) => {
            const newDirection =
                effectiveSort === key && effectiveDirection === 'asc'
                    ? 'desc'
                    : 'asc';
            navigateWithFilters({ sort: key, direction: newDirection });
        },
        [effectiveSort, effectiveDirection, navigateWithFilters],
    );

    const handleSortDirection = useCallback(
        (key: string, direction: 'asc' | 'desc') => {
            navigateWithFilters({ sort: key, direction });
        },
        [navigateWithFilters],
    );

    // ── Row selection & bulk actions ──────────────────────────

    const toggleSelect = useCallback((id: string | number) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);

    const toggleSelectAll = useCallback(() => {
        const pageIds = data.data.map((item: any) => item.id);
        setSelectedIds((prev) => {
            if (
                pageIds.length > 0 &&
                pageIds.every((id: string | number) => prev.has(id))
            ) {
                return new Set();
            }
            return new Set(pageIds);
        });
    }, [data.data]);

    const handleBulkDelete = () => {
        if (effectiveBulkDestroyRoute && selectedIds.size > 0) {
            router.post(
                effectiveBulkDestroyRoute,
                { ids: Array.from(selectedIds) },
                {
                    preserveScroll: true,
                    onSuccess: () => setSelectedIds(new Set()),
                },
            );
        }
    };

    const handleBulkRestore = () => {
        if (effectiveBulkRestoreRoute && selectedIds.size > 0) {
            router.post(
                effectiveBulkRestoreRoute,
                { ids: Array.from(selectedIds) },
                {
                    preserveScroll: true,
                    onSuccess: () => setSelectedIds(new Set()),
                },
            );
        }
    };

    const handleBulkForceDelete = () => {
        if (effectiveBulkForceDestroyRoute && selectedIds.size > 0) {
            router.post(
                effectiveBulkForceDestroyRoute,
                { ids: Array.from(selectedIds) },
                {
                    preserveScroll: true,
                    onSuccess: () => setSelectedIds(new Set()),
                },
            );
        }
    };

    const handleBulkExport = useCallback(() => {
        if (!effectiveExportRoute || selectedIds.size === 0) return;
        const params = new URLSearchParams();
        params.set('ids', Array.from(selectedIds).join(','));
        if (currentFilters.trashed) {
            params.set('trashed', currentFilters.trashed);
        }
        const sep = effectiveExportRoute.includes('?') ? '&' : '?';
        window.location.assign(
            `${effectiveExportRoute}${sep}${params.toString()}`,
        );
    }, [effectiveExportRoute, selectedIds, currentFilters.trashed]);

    const openDeleteConfirm = useCallback(
        (item: T, rowLabel: string | null) => {
            if (!effectiveBaseRoute) return;
            const targetDisplay = rowLabel
                ? `"${rowLabel}"`
                : `this ${singularName.toLowerCase()}`;
            const cfg = meta.delete_confirm;

            openConfirm({
                title:
                    cfg?.title ??
                    (softDeletes
                        ? `Move ${targetDisplay} to trash?`
                        : `Delete ${targetDisplay}?`),
                description:
                    cfg?.description ??
                    (softDeletes
                        ? `This ${singularName.toLowerCase()} will be moved to trash and can be restored later.`
                        : 'This action cannot be undone.'),
                confirmLabel:
                    cfg?.confirmLabel ??
                    cfg?.confirm_label ??
                    (softDeletes ? 'Move to Trash' : 'Delete'),
                variant: 'destructive',
                confirmText: resolveConfirmText(cfg, item),
                confirmPlaceholder:
                    cfg?.confirm_placeholder ??
                    cfg?.confirmPlaceholder ??
                    undefined,
                warning: cfg?.warning ?? undefined,
                onConfirm: () =>
                    router.delete(`${effectiveBaseRoute}/${item.id}`, {
                        preserveScroll: true,
                    }),
            });
        },
        [effectiveBaseRoute, singularName, softDeletes, meta.delete_confirm, openConfirm],
    );

    const openForceDeleteConfirm = useCallback(
        (item: T, rowLabel: string | null) => {
            if (!effectiveBaseRoute) return;
            const targetDisplay = rowLabel
                ? `"${rowLabel}"`
                : `this ${singularName.toLowerCase()}`;
            const cfg = meta.delete_confirm;

            openConfirm({
                title: `Permanently delete ${targetDisplay}?`,
                description:
                    'This action cannot be undone and will delete associated files.',
                confirmLabel: 'Delete Permanently',
                variant: 'destructive',
                confirmText: resolveConfirmText(cfg, item),
                confirmPlaceholder:
                    cfg?.confirm_placeholder ??
                    cfg?.confirmPlaceholder ??
                    undefined,
                warning: cfg?.warning ?? undefined,
                onConfirm: () =>
                    router.delete(`${effectiveBaseRoute}/${item.id}/force`, {
                        preserveScroll: true,
                    }),
            });
        },
        [effectiveBaseRoute, singularName, meta.delete_confirm, openConfirm],
    );

    const executeCustomAction = useCallback(
        (
            action: CustomActionConfig,
            payload: Record<string, any>,
            itemId?: string | number,
        ) => {
            const resolvedUrl =
                itemId !== undefined
                    ? action.url.replace('{id}', String(itemId))
                    : action.url;
            const method = action.method ?? 'post';

            if (method === 'get') {
                router.get(resolvedUrl, payload, { preserveScroll: true });
            } else {
                router.visit(resolvedUrl, {
                    method: method as any,
                    data: payload,
                    preserveScroll: true,
                    onSuccess: () => {
                        if (action.scope === 'bulk') {
                            setSelectedIds(new Set());
                        }
                    },
                });
            }
        },
        [],
    );

    const triggerCustomAction = useCallback(
        (
            action: CustomActionConfig,
            options?: {
                item?: T;
                rowLabel?: string | null;
                selected?: (string | number)[];
                extraPayload?: Record<string, any>;
            },
        ) => {
            const hasFields =
                Array.isArray(action.fields) && action.fields.length > 0;
            const item = options?.item;
            const itemId = item ? item.id : undefined;

            if (hasFields) {
                openActionForm({
                    action,
                    targetId: itemId ?? null,
                    selectedIds: options?.selected,
                    recordLabel: options?.rowLabel ?? null,
                });
                return;
            }

            const payload: Record<string, any> = {
                ...(options?.extraPayload ?? {}),
            };
            if (action.scope === 'row' && itemId !== undefined) {
                payload.id = itemId;
            } else if (action.scope === 'bulk' && options?.selected) {
                payload.ids = options.selected;
            }

            const run = () => executeCustomAction(action, payload, itemId);

            if (action.confirm) {
                openConfirm({
                    title: action.confirm.title ?? `${action.label}?`,
                    description:
                        action.confirm.description ??
                        'Are you sure you want to continue?',
                    confirmLabel:
                        action.confirm.confirmLabel ??
                        action.confirm.confirm_label ??
                        action.label,
                    variant:
                        action.variant === 'destructive'
                            ? 'destructive'
                            : 'default',
                    confirmText: resolveConfirmText(action.confirm, item),
                    confirmPlaceholder:
                        action.confirm.confirm_placeholder ??
                        action.confirm.confirmPlaceholder ??
                        undefined,
                    warning: action.confirm.warning ?? undefined,
                    onConfirm: run,
                });
                return;
            }

            run();
        },
        [executeCustomAction, openActionForm, openConfirm],
    );

    const mutateInlineCell = useCallback(
        (itemId: string | number, fieldKey: string, value: unknown) => {
            if (!effectiveBaseRoute) return;
            const cellId = `${itemId}:${fieldKey}`;
            setMutatingCells((prev) => new Set(prev).add(cellId));

            router.post(
                `${effectiveBaseRoute}/${itemId}`,
                {
                    _method: 'patch',
                    [fieldKey]: value as any,
                },
                {
                    preserveScroll: true,
                    onFinish: () => {
                        setMutatingCells((prev) => {
                            const next = new Set(prev);
                            next.delete(cellId);
                            return next;
                        });
                    },
                },
            );
        },
        [effectiveBaseRoute],
    );

    // ── Build columns for DataTable (memoized) ────────────────

    const hasRowActions =
        Boolean(rowActions) ||
        rowCustomActions.length > 0 ||
        (Boolean(effectiveBaseRoute) &&
            (ROW_ACTIONS.some((a) => actions.includes(a)) ||
                (softDeletes && (canRestore || canForceDelete))));

    const renderBuiltInColumn = useCallback(
        (col: ColumnConfig) => {
            switch (col.type) {
                case 'serial':
                    return (_item: any, index: number) => (
                        <span className="text-muted-foreground tabular-nums">
                            {(data.current_page - 1) * data.per_page +
                                index +
                                1}
                        </span>
                    );

                case 'number':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        if (val === null || val === undefined || val === '') {
                            return <span className="text-muted-foreground">—</span>;
                        }
                        return <span className="tabular-nums">{String(val)}</span>;
                    };

                case 'boolean':
                    return (item: any) => {
                        const val = Boolean(resolveNestedValue(item, col.key));
                        const labels = resolveBooleanLabels(
                            col.key,
                            col.true_label,
                            col.false_label,
                        );
                        return (
                            <StatusBadge
                                status={val ? labels.trueLabel : labels.falseLabel}
                                variant={val ? 'success' : 'danger'}
                            />
                        );
                    };

                case 'toggle':
                    return (item: any) => {
                        const val = Boolean(resolveNestedValue(item, col.key));
                        const rowCanEdit =
                            (item._can as RowPermissions | undefined)?.update ??
                            canEdit;
                        const cellId = `${item.id}:${col.key}`;
                        const isBusy = mutatingCells.has(cellId);
                        const rowLabel =
                            resolveRecordLabel(item) ?? `${singularName} #${item.id}`;

                        if (!rowCanEdit || !effectiveBaseRoute || item.deleted_at) {
                            const labels = resolveBooleanLabels(
                                col.key,
                                col.true_label,
                                col.false_label,
                            );
                            return (
                                <StatusBadge
                                    status={
                                        val ? labels.trueLabel : labels.falseLabel
                                    }
                                    variant={val ? 'success' : 'danger'}
                                />
                            );
                        }

                        const useSwitch =
                            (col.toggle_style ??
                                meta.toggle_style ??
                                'checkbox') === 'switch';

                        return (
                            <div className="inline-flex items-center gap-1.5">
                                {useSwitch ? (
                                    <CrudSwitch
                                        size="sm"
                                        checked={val}
                                        disabled={isBusy}
                                        aria-label={`Toggle ${col.label} for ${rowLabel}`}
                                        onCheckedChange={(checked) =>
                                            mutateInlineCell(
                                                item.id,
                                                col.key,
                                                checked,
                                            )
                                        }
                                    />
                                ) : (
                                    <Checkbox
                                        checked={val}
                                        disabled={isBusy}
                                        aria-label={`Toggle ${col.label} for ${rowLabel}`}
                                        className={TABLE_CHECKBOX_CLASS}
                                        onCheckedChange={(checked) =>
                                            mutateInlineCell(
                                                item.id,
                                                col.key,
                                                Boolean(checked),
                                            )
                                        }
                                    />
                                )}
                                {isBusy && (
                                    <Loader2
                                        className="text-muted-foreground h-3.5 w-3.5 animate-spin"
                                        aria-hidden="true"
                                    />
                                )}
                            </div>
                        );
                    };

                case 'badge':
                    return (item: any) => (
                        <StatusBadge
                            status={String(
                                resolveNestedValue(item, col.key) ?? '',
                            )}
                        />
                    );

                case 'status':
                    return (item: any) => {
                        const sFilter = meta.filters.find(
                            (f) => f.key === col.key,
                        );
                        const rawVal = String(
                            resolveNestedValue(item, col.key) ?? '',
                        );
                        const rowCanEdit =
                            (item._can as RowPermissions | undefined)?.update ??
                            canEdit;
                        const cellId = `${item.id}:${col.key}`;
                        const isBusy = mutatingCells.has(cellId);

                        if (
                            sFilter &&
                            sFilter.options &&
                            rowCanEdit &&
                            effectiveBaseRoute &&
                            !item.deleted_at
                        ) {
                            const matchedOpt = sFilter.options.find(
                                (o) => String(o.value) === rawVal,
                            );
                            const displayLabel =
                                matchedOpt?.label ??
                                (rawVal ? humanizeLabel(rawVal) : '—');
                            const dotColor =
                                STATUS_DOT_MAP[autoStatusVariant(rawVal)] ??
                                STATUS_DOT_MAP.default;
                            const rowLabel =
                                resolveRecordLabel(item) ??
                                `${singularName} #${item.id}`;

                            return (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={isBusy}
                                            aria-label={`Change ${col.label} for ${rowLabel} (currently ${displayLabel})`}
                                            className="bg-background/80 border-border/80 dark:bg-background/55 dark:border-foreground/15 dark:hover:bg-background/80 h-7 cursor-pointer gap-1.5 px-2.5 text-xs font-medium"
                                        >
                                            {isBusy ? (
                                                <Loader2
                                                    className="h-3 w-3 animate-spin"
                                                    aria-hidden="true"
                                                />
                                            ) : (
                                                <span
                                                    className={cn(
                                                        'h-2 w-2 shrink-0 rounded-full',
                                                        dotColor,
                                                    )}
                                                    aria-hidden="true"
                                                />
                                            )}
                                            <span>{displayLabel}</span>
                                            <ChevronsUpDown
                                                className="text-muted-foreground ml-0.5 size-3.5"
                                                aria-hidden="true"
                                            />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start">
                                        {sFilter.options.map((opt) => {
                                            const optVal = String(opt.value);
                                            const isActive = optVal === rawVal;
                                            const optDot =
                                                STATUS_DOT_MAP[
                                                    autoStatusVariant(optVal)
                                                ] ?? STATUS_DOT_MAP.default;
                                            return (
                                                <DropdownMenuItem
                                                    key={optVal}
                                                    disabled={isActive || isBusy}
                                                    className="flex cursor-pointer items-center justify-between gap-3"
                                                    onClick={() =>
                                                        mutateInlineCell(
                                                            item.id,
                                                            col.key,
                                                            optVal,
                                                        )
                                                    }
                                                >
                                                    <span className="flex items-center gap-2">
                                                        <span
                                                            className={cn(
                                                                'h-2 w-2 shrink-0 rounded-full',
                                                                optDot,
                                                            )}
                                                            aria-hidden="true"
                                                        />
                                                        <span>{opt.label}</span>
                                                    </span>
                                                    {isActive && (
                                                        <Check
                                                            className="text-primary h-3.5 w-3.5 shrink-0"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </DropdownMenuItem>
                                            );
                                        })}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            );
                        }
                        return <StatusBadge status={rawVal} />;
                    };

                case 'copyable':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        return val ? (
                            <CopyButton text={String(val)} label={col.label} />
                        ) : (
                            <span className="text-muted-foreground">—</span>
                        );
                    };

                case 'currency':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        if (val === null || val === undefined || val === '') {
                            return (
                                <span className="text-muted-foreground">—</span>
                            );
                        }
                        const num = Number(val);
                        if (Number.isNaN(num)) return <span>{String(val)}</span>;
                        return (
                            <span className="font-mono text-sm font-medium tabular-nums">
                                {formatCurrencyValue(num, {
                                    currency:
                                        col.currency ||
                                        (settingsActive
                                            ? crudSettings.general.currencyCode
                                            : 'USD'),
                                    locale:
                                        col.locale ||
                                        (settingsActive
                                            ? crudSettings.general.numberLocale
                                            : undefined),
                                    symbol:
                                        !col.currency && settingsActive
                                            ? crudSettings.general
                                                  .currencySymbol
                                            : undefined,
                                    position:
                                        !col.currency && settingsActive
                                            ? crudSettings.general
                                                  .currencyPosition
                                            : undefined,
                                })}
                            </span>
                        );
                    };

                case 'link':
                case 'url':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        if (!val) {
                            return (
                                <span className="text-muted-foreground">—</span>
                            );
                        }
                        const rawHref = String(val);
                        const safeHref = sanitizeUrl(rawHref);
                        if (!safeHref) {
                            return (
                                <span className="text-muted-foreground max-w-[200px] truncate text-sm">
                                    {rawHref}
                                </span>
                            );
                        }
                        const isExternal =
                            safeHref.startsWith('http://') ||
                            safeHref.startsWith('https://');
                        return (
                            <a
                                href={safeHref}
                                target={isExternal ? '_blank' : undefined}
                                rel={
                                    isExternal
                                        ? 'noopener noreferrer'
                                        : undefined
                                }
                                className="text-primary inline-flex max-w-[200px] items-center gap-1 truncate text-sm hover:underline"
                            >
                                <span className="truncate">{rawHref}</span>
                                {isExternal && (
                                    <ExternalLink
                                        className="h-3 w-3 shrink-0"
                                        aria-hidden="true"
                                    />
                                )}
                            </a>
                        );
                    };

                case 'tags':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        const tags = Array.isArray(val)
                            ? val
                            : typeof val === 'string' && val.trim() !== ''
                              ? val
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                              : [];
                        if (tags.length === 0) {
                            return (
                                <span className="text-muted-foreground">—</span>
                            );
                        }
                        return (
                            <div className="flex flex-wrap gap-1">
                                {tags.slice(0, 3).map((tag, idx) => (
                                    <Badge
                                        key={`${String(tag)}-${idx}`}
                                        variant="secondary"
                                        className="text-xs font-normal"
                                    >
                                        {humanizeLabel(String(tag))}
                                    </Badge>
                                ))}
                                {tags.length > 3 && (
                                    <Badge
                                        variant="outline"
                                        className="text-xs tabular-nums"
                                    >
                                        +{tags.length - 3}
                                    </Badge>
                                )}
                            </div>
                        );
                    };

                case 'truncate':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        if (!val) {
                            return (
                                <span className="text-muted-foreground">—</span>
                            );
                        }
                        const str = String(val);
                        const prefixVal = col.prefix_badge_key
                            ? resolveNestedValue(item, col.prefix_badge_key)
                            : null;
                        const content = (
                            <LongText
                                text={str}
                                maxLength={col.max_length ?? 40}
                                label={col.label}
                            />
                        );
                        if (prefixVal !== null && prefixVal !== undefined && String(prefixVal).trim() !== '') {
                            return (
                                <div className="flex items-center gap-2">
                                    <PrefixBadge
                                        value={String(prefixVal)}
                                        variant={col.prefix_badge_variant}
                                    />
                                    {content}
                                </div>
                            );
                        }
                        return content;
                    };

                case 'avatar':
                case 'user':
                    return (item: any) => {
                        const nameVal = resolveNestedValue(item, col.key);
                        const avatarKey = col.avatar_key ?? col.image_key;
                        const avatarRaw = avatarKey
                            ? resolveNestedValue(item, avatarKey)
                            : null;
                        const subtitleRaw = col.subtitle_key
                            ? resolveNestedValue(item, col.subtitle_key)
                            : null;
                        if (!nameVal && !subtitleRaw) {
                            return (
                                <span className="text-muted-foreground">—</span>
                            );
                        }
                        return (
                            <AvatarCell
                                name={nameVal ? String(nameVal) : '—'}
                                avatar={
                                    avatarRaw
                                        ? resolveStorageUrl(String(avatarRaw))
                                        : null
                                }
                                subtitle={
                                    subtitleRaw ? String(subtitleRaw) : null
                                }
                            />
                        );
                    };

                case 'text':
                    if (col.prefix_badge_key) {
                        return (item: any) => {
                            const val = resolveNestedValue(item, col.key);
                            const prefixVal = resolveNestedValue(
                                item,
                                col.prefix_badge_key!,
                            );
                            if (
                                (val === null || val === undefined || val === '') &&
                                !prefixVal
                            ) {
                                return (
                                    <span className="text-muted-foreground">
                                        —
                                    </span>
                                );
                            }
                            return (
                                <div className="flex items-center gap-2">
                                    {prefixVal !== null &&
                                        prefixVal !== undefined &&
                                        String(prefixVal).trim() !== '' && (
                                            <PrefixBadge
                                                value={String(prefixVal)}
                                                variant={
                                                    col.prefix_badge_variant
                                                }
                                            />
                                        )}
                                    <span className="truncate text-sm">
                                        {val !== null && val !== undefined && val !== ''
                                            ? String(val)
                                            : '—'}
                                    </span>
                                </div>
                            );
                        };
                    }
                    return undefined;

                case 'date':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        return (
                            <span className="text-muted-foreground text-sm whitespace-nowrap tabular-nums">
                                {formatDisplayDate(
                                    val,
                                    col.locale ||
                                        (settingsActive
                                            ? crudSettings.general.numberLocale
                                            : undefined),
                                    settingsActive
                                        ? {
                                              timeZone:
                                                  crudSettings.general.timezone,
                                              dateFormat:
                                                  crudSettings.general
                                                      .dateFormat,
                                          }
                                        : undefined,
                                )}
                            </span>
                        );
                    };

                case 'datetime':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        return (
                            <span className="text-muted-foreground text-sm whitespace-nowrap tabular-nums">
                                {formatDisplayDateTime(
                                    val,
                                    col.locale ||
                                        (settingsActive
                                            ? crudSettings.general.numberLocale
                                            : undefined),
                                    settingsActive
                                        ? {
                                              timeZone:
                                                  crudSettings.general.timezone,
                                              dateFormat:
                                                  crudSettings.general
                                                      .dateFormat,
                                              timeFormat:
                                                  crudSettings.general
                                                      .timeFormat,
                                          }
                                        : undefined,
                                )}
                            </span>
                        );
                    };

                case 'image':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        const rowLabel =
                            resolveRecordLabel(item) ?? col.label ?? '';
                        if (!val) {
                            if (
                                settingsActive &&
                                crudSettings.branding.defaultImageUrl
                            ) {
                                return (
                                    <ThumbnailImage
                                        src={
                                            crudSettings.branding
                                                .defaultImageUrl
                                        }
                                        alt={rowLabel}
                                    />
                                );
                            }
                            return (
                                <div
                                    className="bg-background/80 border-border/80 text-muted-foreground/70 dark:bg-background/60 dark:border-foreground/15 flex h-10 w-10 items-center justify-center rounded-sm border"
                                    title="No image"
                                >
                                    <ImageOff
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                </div>
                            );
                        }
                        const src = resolveStorageUrl(String(val));
                        return <ThumbnailImage src={src} alt={rowLabel} />;
                    };

                case 'images':
                case 'gallery':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        const images = normalizeMediaItems(val);
                        if (images.length === 0) {
                            return (
                                <span className="text-muted-foreground">—</span>
                            );
                        }
                        return (
                            <div className="flex items-center">
                                <div className="flex -space-x-2">
                                    {images.slice(0, 3).map((img, idx) => (
                                        <img
                                            key={`${img.url}-${idx}`}
                                            src={img.url}
                                            alt={img.name}
                                            width={32}
                                            height={32}
                                            loading="lazy"
                                            className="border-background h-8 w-8 rounded-md border-2 object-cover shadow-xs"
                                        />
                                    ))}
                                </div>
                                {images.length > 3 && (
                                    <Badge
                                        variant="secondary"
                                        className="ml-2 text-[11px] tabular-nums"
                                    >
                                        +{images.length - 3}
                                    </Badge>
                                )}
                            </div>
                        );
                    };

                case 'file':
                case 'chunked-file':
                case 'files':
                case 'attachments':
                    return (item: any) => {
                        const val = resolveNestedValue(item, col.key);
                        const files = normalizeMediaItems(val);
                        if (files.length === 0) {
                            return (
                                <span className="text-muted-foreground">—</span>
                            );
                        }
                        if (files.length === 1) {
                            const f = files[0];
                            return (
                                <a
                                    href={f.downloadUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-primary inline-flex max-w-[180px] items-center gap-1.5 text-sm hover:underline"
                                    title={f.name}
                                >
                                    <FileText
                                        className="h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span className="truncate">{f.name}</span>
                                </a>
                            );
                        }
                        return (
                            <Badge
                                variant="secondary"
                                className="inline-flex items-center gap-1 font-normal tabular-nums"
                            >
                                <FileText
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                />
                                <span>{files.length} files</span>
                            </Badge>
                        );
                    };

                default:
                    return undefined;
            }
        },
        [
            data.current_page,
            data.per_page,
            canEdit,
            effectiveBaseRoute,
            settingsActive,
            crudSettings,
            meta.filters,
            meta.toggle_style,
            mutatingCells,
            mutateInlineCell,
            singularName,
        ],
    );

    const tableColumns = useMemo<DataTableColumn<T>[]>(() => {
        const cols: DataTableColumn<T>[] = [];
        const pageIds = data.data.map((item: any) => item.id);
        const selectedOnPage = pageIds.filter((id: string | number) =>
            selectedIds.has(id),
        ).length;
        const allSelected =
            pageIds.length > 0 && selectedOnPage === pageIds.length;
        const someSelected =
            selectedOnPage > 0 && selectedOnPage < pageIds.length;

        const hasExplicitLeftSticky = meta.columns.some(
            (c) => c.sticky === 'left',
        );
        const autoStickyFirstKey = (() => {
            if (!stickyFirstColumn || hasExplicitLeftSticky) return null;
            const preferred = meta.columns.find(
                (c) =>
                    c.sticky !== false &&
                    c.sticky !== 'right' &&
                    !c.default_hidden,
            );
            const fallback = meta.columns.find(
                (c) => c.sticky !== false && c.sticky !== 'right',
            );
            return (preferred ?? fallback)?.key ?? null;
        })();

        const hasLeftStickyColumn =
            hasExplicitLeftSticky || autoStickyFirstKey !== null;

        // Row selection checkbox column
        if (meta.row_selection) {
            cols.push({
                header: someSelected ? (
                    <button
                        type="button"
                        role="checkbox"
                        aria-checked="mixed"
                        aria-label="Select all rows on this page"
                        onClick={toggleSelectAll}
                        className="border-primary bg-primary text-primary-foreground focus-visible:border-ring focus-visible:ring-ring/50 inline-flex size-4 shrink-0 translate-y-[2px] cursor-pointer items-center justify-center rounded-xs border shadow-xs transition-shadow outline-none focus-visible:ring-[3px]"
                    >
                        <Minus
                            className="size-3"
                            strokeWidth={2.75}
                            aria-hidden="true"
                        />
                    </button>
                ) : (
                    <Checkbox
                        checked={allSelected}
                        aria-label="Select all rows on this page"
                        className={TABLE_CHECKBOX_CLASS}
                        onCheckedChange={toggleSelectAll}
                    />
                ),
                cell: (item: any) => {
                    const rowLabel =
                        resolveRecordLabel(item) ?? `${singularName} #${item.id}`;
                    return (
                        <Checkbox
                            checked={selectedIds.has(item.id)}
                            aria-label={`Select ${rowLabel}`}
                            className={TABLE_CHECKBOX_CLASS}
                            onCheckedChange={() => toggleSelect(item.id)}
                        />
                    );
                },
                className: 'w-[40px]',
                hideable: false,
                sticky: hasLeftStickyColumn ? 'left' : false,
            });
        }

        // Data columns from config
        for (const col of meta.columns) {
            const isSorted = effectiveSort === col.key;
            const colHideable = col.hideable !== false;

            cols.push({
                columnKey: col.key,
                columnLabel: col.label,
                hideable: colHideable,
                defaultHidden: Boolean(col.default_hidden),
                sticky:
                    col.sticky ??
                    (autoStickyFirstKey === col.key ? 'left' : false),
                sortDirection: col.sortable
                    ? isSorted
                        ? effectiveDirection === 'asc'
                            ? 'ascending'
                            : 'descending'
                        : 'none'
                    : undefined,
                header: col.sortable
                    ? ({ hideColumn }) => (
                          <DataTableColumnHeader
                              title={col.label}
                              sortable
                              sortDirection={
                                  isSorted ? effectiveDirection : null
                              }
                              hideable={colHideable}
                              menuEnabled={columnHeaderMenu}
                              onSort={(dir) =>
                                  handleSortDirection(col.key, dir)
                              }
                              onToggleSort={() => handleSort(col.key)}
                              onHide={hideColumn}
                          />
                      )
                    : col.label,
                accessorKey: col.key,
                className: col.className,
                cell: cellOverrides?.[col.key]
                    ? (item: T, index: number) =>
                          cellOverrides[col.key](item, index)
                    : renderBuiltInColumn(col),
            });
        }

        // Action column
        if (hasRowActions) {
            cols.push({
                header: <span className="sr-only sm:not-sr-only">Actions</span>,
                className: 'text-right',
                hideable: false,
                sticky: stickyActions ? 'right' : false,
                cell: (item: T) => {
                    const isTrashed = Boolean((item as any).deleted_at);
                    const rowCan = (item as any)._can as
                        | RowPermissions
                        | undefined;
                    const rowActionVis = (item as any)._actions as
                        | Record<string, boolean>
                        | undefined;
                    const rowLabel = resolveRecordLabel(item);

                    const allowShow =
                        canShow &&
                        (rowCan?.view ?? true) &&
                        Boolean(effectiveBaseRoute);
                    const allowEdit =
                        canEdit &&
                        (rowCan?.update ?? true) &&
                        Boolean(effectiveBaseRoute);
                    const allowDuplicate =
                        canDuplicate &&
                        (rowCan?.duplicate ?? true) &&
                        Boolean(effectiveBaseRoute);
                    const allowDelete =
                        canDelete &&
                        (rowCan?.delete ?? true) &&
                        Boolean(effectiveBaseRoute);
                    const allowRestore =
                        canRestore &&
                        (rowCan?.restore ?? true) &&
                        Boolean(effectiveBaseRoute);
                    const allowForceDelete =
                        canForceDelete &&
                        (rowCan?.force_delete ?? true) &&
                        Boolean(effectiveBaseRoute);

                    const visibleCustomRowActions = rowCustomActions.filter(
                        (action) => rowActionVis?.[action.key] !== false,
                    );

                    // ── Dropdown Row Actions Mode (`row_actions_style: 'dropdown'`) ─
                    if (rowActionsStyle === 'dropdown') {
                        const hasTrashedMenuItems =
                            allowShow || allowRestore || allowForceDelete;
                        const hasNonDestructiveActiveItems =
                            allowShow ||
                            allowEdit ||
                            allowDuplicate ||
                            visibleCustomRowActions.length > 0;
                        const hasActiveMenuItems =
                            hasNonDestructiveActiveItems || allowDelete;

                        const showMenu =
                            isTrashed && softDeletes
                                ? hasTrashedMenuItems
                                : hasActiveMenuItems;

                        return (
                            <div className="flex items-center justify-end gap-1">
                                {isTrashed && softDeletes && (
                                    <Badge
                                        variant="destructive"
                                        className="mr-1 text-[10px]"
                                    >
                                        Trashed
                                    </Badge>
                                )}
                                {!isTrashed && rowActions && rowActions(item)}
                                {showMenu && (
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                aria-label={`Open actions for ${rowLabel ?? singularName}`}
                                                className="data-[state=open]:bg-muted h-8 w-8 cursor-pointer"
                                            >
                                                <MoreHorizontal
                                                    className="h-4 w-4"
                                                    aria-hidden="true"
                                                />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                            align="end"
                                            className="w-48"
                                        >
                                            {isTrashed &&
                                            softDeletes &&
                                            effectiveBaseRoute ? (
                                                <>
                                                    {allowShow && (
                                                        <DropdownMenuItem
                                                            asChild
                                                            className="cursor-pointer gap-2"
                                                        >
                                                            <Link
                                                                href={`${effectiveBaseRoute}/${item.id}`}
                                                            >
                                                                <Eye
                                                                    className="h-4 w-4"
                                                                    aria-hidden="true"
                                                                />
                                                                <span>
                                                                    View
                                                                </span>
                                                            </Link>
                                                        </DropdownMenuItem>
                                                    )}
                                                    {allowRestore && (
                                                        <DropdownMenuItem
                                                            className="cursor-pointer gap-2"
                                                            onSelect={() =>
                                                                router.post(
                                                                    `${effectiveBaseRoute}/${item.id}/restore`,
                                                                    {},
                                                                    {
                                                                        preserveScroll: true,
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            <RotateCcw
                                                                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                                                                aria-hidden="true"
                                                            />
                                                            <span>Restore</span>
                                                        </DropdownMenuItem>
                                                    )}
                                                    {allowForceDelete && (
                                                        <>
                                                            {(allowShow ||
                                                                allowRestore) && (
                                                                <DropdownMenuSeparator />
                                                            )}
                                                            <DropdownMenuItem
                                                                className="text-destructive focus:text-destructive dark:text-red-400 dark:focus:text-red-400 cursor-pointer gap-2"
                                                                onSelect={() =>
                                                                    openForceDeleteConfirm(
                                                                        item,
                                                                        rowLabel,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2
                                                                    className="h-4 w-4"
                                                                    aria-hidden="true"
                                                                />
                                                                <span>
                                                                    Delete
                                                                    Permanently
                                                                </span>
                                                            </DropdownMenuItem>
                                                        </>
                                                    )}
                                                </>
                                            ) : (
                                                <>
                                                    {allowShow &&
                                                        effectiveBaseRoute && (
                                                            <DropdownMenuItem
                                                                asChild
                                                                className="cursor-pointer gap-2"
                                                            >
                                                                <Link
                                                                    href={`${effectiveBaseRoute}/${item.id}`}
                                                                >
                                                                    <Eye
                                                                        className="h-4 w-4"
                                                                        aria-hidden="true"
                                                                    />
                                                                    <span>
                                                                        View
                                                                    </span>
                                                                </Link>
                                                            </DropdownMenuItem>
                                                        )}
                                                    {allowEdit &&
                                                        effectiveBaseRoute &&
                                                        (isEmbeddedFormMode ? (
                                                            <DropdownMenuItem
                                                                className="cursor-pointer gap-2"
                                                                onSelect={() =>
                                                                    openEmbeddedForm(
                                                                        'edit',
                                                                        item.id,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil
                                                                    className="h-4 w-4"
                                                                    aria-hidden="true"
                                                                />
                                                                <span>
                                                                    Edit
                                                                </span>
                                                            </DropdownMenuItem>
                                                        ) : (
                                                            <DropdownMenuItem
                                                                asChild
                                                                className="cursor-pointer gap-2"
                                                            >
                                                                <Link
                                                                    href={`${effectiveBaseRoute}/${item.id}/edit`}
                                                                >
                                                                    <Pencil
                                                                        className="h-4 w-4"
                                                                        aria-hidden="true"
                                                                    />
                                                                    <span>
                                                                        Edit
                                                                    </span>
                                                                </Link>
                                                            </DropdownMenuItem>
                                                        ))}
                                                    {allowDuplicate &&
                                                        effectiveBaseRoute && (
                                                            <DropdownMenuItem
                                                                className="cursor-pointer gap-2"
                                                                onSelect={() =>
                                                                    router.post(
                                                                        `${effectiveBaseRoute}/${item.id}/duplicate`,
                                                                        {},
                                                                        {
                                                                            preserveScroll: true,
                                                                        },
                                                                    )
                                                                }
                                                            >
                                                                <Copy
                                                                    className="h-4 w-4"
                                                                    aria-hidden="true"
                                                                />
                                                                <span>
                                                                    Make a copy
                                                                </span>
                                                            </DropdownMenuItem>
                                                        )}

                                                    {visibleCustomRowActions.map(
                                                        (action) => {
                                                            const Icon =
                                                                resolveLucideIcon(
                                                                    action.icon,
                                                                );
                                                            const hasFields =
                                                                Array.isArray(
                                                                    action.fields,
                                                                ) &&
                                                                action.fields
                                                                    .length > 0;
                                                            const hasOptions =
                                                                !hasFields &&
                                                                Array.isArray(
                                                                    action.options,
                                                                ) &&
                                                                action.options
                                                                    .length > 0;

                                                            if (hasOptions) {
                                                                const currentVal =
                                                                    action.value_key
                                                                        ? String(
                                                                              resolveNestedValue(
                                                                                  item,
                                                                                  action.value_key,
                                                                              ) ??
                                                                                  '',
                                                                          )
                                                                        : null;
                                                                return (
                                                                    <DropdownMenuSub
                                                                        key={
                                                                            action.key
                                                                        }
                                                                    >
                                                                        <DropdownMenuSubTrigger className="cursor-pointer gap-2">
                                                                            {Icon && (
                                                                                <Icon
                                                                                    className="h-4 w-4"
                                                                                    aria-hidden="true"
                                                                                />
                                                                            )}
                                                                            <span>
                                                                                {
                                                                                    action.label
                                                                                }
                                                                            </span>
                                                                        </DropdownMenuSubTrigger>
                                                                        <DropdownMenuPortal>
                                                                            <DropdownMenuSubContent>
                                                                                {action.options!.map(
                                                                                    (
                                                                                        opt,
                                                                                    ) => {
                                                                                        const OptIcon =
                                                                                            resolveLucideIcon(
                                                                                                opt.icon,
                                                                                            );
                                                                                        const isCurrent =
                                                                                            currentVal !==
                                                                                                null &&
                                                                                            currentVal ===
                                                                                                opt.value;
                                                                                        return (
                                                                                            <DropdownMenuItem
                                                                                                key={
                                                                                                    opt.value
                                                                                                }
                                                                                                className="cursor-pointer gap-2"
                                                                                                onSelect={() =>
                                                                                                    triggerCustomAction(
                                                                                                        action,
                                                                                                        {
                                                                                                            item,
                                                                                                            rowLabel,
                                                                                                            extraPayload:
                                                                                                                {
                                                                                                                    value: opt.value,
                                                                                                                },
                                                                                                        },
                                                                                                    )
                                                                                                }
                                                                                            >
                                                                                                {OptIcon && (
                                                                                                    <OptIcon
                                                                                                        className="text-muted-foreground h-3.5 w-3.5"
                                                                                                        aria-hidden="true"
                                                                                                    />
                                                                                                )}
                                                                                                <span className="flex-1">
                                                                                                    {
                                                                                                        opt.label
                                                                                                    }
                                                                                                </span>
                                                                                                {isCurrent && (
                                                                                                    <Check
                                                                                                        className="text-primary h-3.5 w-3.5"
                                                                                                        aria-hidden="true"
                                                                                                    />
                                                                                                )}
                                                                                            </DropdownMenuItem>
                                                                                        );
                                                                                    },
                                                                                )}
                                                                            </DropdownMenuSubContent>
                                                                        </DropdownMenuPortal>
                                                                    </DropdownMenuSub>
                                                                );
                                                            }

                                                            return (
                                                                <DropdownMenuItem
                                                                    key={
                                                                        action.key
                                                                    }
                                                                    className={cn(
                                                                        'cursor-pointer gap-2',
                                                                        action.variant ===
                                                                            'destructive' &&
                                                                            'text-destructive focus:text-destructive dark:text-red-400 dark:focus:text-red-400',
                                                                    )}
                                                                    onSelect={() =>
                                                                        triggerCustomAction(
                                                                            action,
                                                                            {
                                                                                item,
                                                                                rowLabel,
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    {Icon && (
                                                                        <Icon
                                                                            className="h-4 w-4"
                                                                            aria-hidden="true"
                                                                        />
                                                                    )}
                                                                    <span>
                                                                        {
                                                                            action.label
                                                                        }
                                                                    </span>
                                                                </DropdownMenuItem>
                                                            );
                                                        },
                                                    )}

                                                    {allowDelete &&
                                                        effectiveBaseRoute && (
                                                            <>
                                                                {hasNonDestructiveActiveItems && (
                                                                    <DropdownMenuSeparator />
                                                                )}
                                                                <DropdownMenuItem
                                                                    className="text-destructive focus:text-destructive dark:text-red-400 dark:focus:text-red-400 cursor-pointer gap-2"
                                                                    onSelect={() =>
                                                                        openDeleteConfirm(
                                                                            item,
                                                                            rowLabel,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2
                                                                        className="h-4 w-4"
                                                                        aria-hidden="true"
                                                                    />
                                                                    <span>
                                                                        {softDeletes
                                                                            ? 'Move to Trash'
                                                                            : 'Delete'}
                                                                    </span>
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                </>
                                            )}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                )}
                            </div>
                        );
                    }

                    // ── Inline Row Actions Mode (`row_actions_style: 'inline'`, default) ─
                    if (isTrashed && softDeletes && effectiveBaseRoute) {
                        return (
                            <div className="flex items-center justify-end gap-1">
                                <Badge
                                    variant="destructive"
                                    className="mr-1 text-[10px]"
                                >
                                    Trashed
                                </Badge>
                                {allowShow && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        asChild
                                        className="h-8 w-8 cursor-pointer"
                                    >
                                        <Link
                                            href={`${effectiveBaseRoute}/${item.id}`}
                                            title="View"
                                            aria-label={`View ${rowLabel ?? singularName}`}
                                        >
                                            <Eye
                                                className="h-4 w-4"
                                                aria-hidden="true"
                                            />
                                        </Link>
                                    </Button>
                                )}
                                {allowRestore && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        title="Restore"
                                        aria-label={`Restore ${rowLabel ?? singularName}`}
                                        className="h-8 w-8 cursor-pointer"
                                        onClick={() =>
                                            router.post(
                                                `${effectiveBaseRoute}/${item.id}/restore`,
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        <RotateCcw
                                            className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                )}
                                {allowForceDelete && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        title="Delete Permanently"
                                        aria-label={`Permanently delete ${rowLabel ?? singularName}`}
                                        className="h-8 w-8 cursor-pointer"
                                        onClick={() =>
                                            openForceDeleteConfirm(
                                                item,
                                                rowLabel,
                                            )
                                        }
                                    >
                                        <Trash2
                                            className="text-destructive h-4 w-4"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                )}
                            </div>
                        );
                    }

                    return (
                        <div className="flex items-center justify-end gap-1">
                            {rowActions && rowActions(item)}

                            {visibleCustomRowActions.map((action) => {
                                const Icon = resolveLucideIcon(action.icon);
                                const hasFields =
                                    Array.isArray(action.fields) &&
                                    action.fields.length > 0;
                                const hasOptions =
                                    !hasFields &&
                                    Array.isArray(action.options) &&
                                    action.options.length > 0;

                                if (hasOptions) {
                                    const currentVal = action.value_key
                                        ? String(
                                              resolveNestedValue(
                                                  item,
                                                  action.value_key,
                                              ) ?? '',
                                          )
                                        : null;
                                    return (
                                        <DropdownMenu key={action.key}>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    type="button"
                                                    variant={
                                                        action.variant ?? 'ghost'
                                                    }
                                                    size="sm"
                                                    title={action.label}
                                                    aria-label={`${action.label} ${rowLabel ?? singularName}`}
                                                    className="h-8 cursor-pointer gap-1 px-2"
                                                >
                                                    {Icon ? (
                                                        <Icon
                                                            className="h-3.5 w-3.5"
                                                            aria-hidden="true"
                                                        />
                                                    ) : (
                                                        <span className="text-xs">
                                                            {action.label}
                                                        </span>
                                                    )}
                                                    <ChevronDown
                                                        className="h-3 w-3 opacity-60"
                                                        aria-hidden="true"
                                                    />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                {action.options!.map((opt) => {
                                                    const OptIcon =
                                                        resolveLucideIcon(
                                                            opt.icon,
                                                        );
                                                    const isCurrent =
                                                        currentVal !== null &&
                                                        currentVal === opt.value;
                                                    return (
                                                        <DropdownMenuItem
                                                            key={opt.value}
                                                            className="cursor-pointer gap-2"
                                                            onSelect={() =>
                                                                triggerCustomAction(
                                                                    action,
                                                                    {
                                                                        item,
                                                                        rowLabel,
                                                                        extraPayload:
                                                                            {
                                                                                value: opt.value,
                                                                            },
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            {OptIcon && (
                                                                <OptIcon
                                                                    className="text-muted-foreground h-3.5 w-3.5"
                                                                    aria-hidden="true"
                                                                />
                                                            )}
                                                            <span className="flex-1">
                                                                {opt.label}
                                                            </span>
                                                            {isCurrent && (
                                                                <Check
                                                                    className="text-primary h-3.5 w-3.5"
                                                                    aria-hidden="true"
                                                                />
                                                            )}
                                                        </DropdownMenuItem>
                                                    );
                                                })}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    );
                                }

                                return (
                                    <Button
                                        key={action.key}
                                        type="button"
                                        variant={action.variant ?? 'ghost'}
                                        size={Icon ? 'icon' : 'sm'}
                                        title={action.label}
                                        aria-label={`${action.label} ${rowLabel ?? singularName}`}
                                        className={cn(
                                            'cursor-pointer',
                                            Icon && 'h-8 w-8',
                                        )}
                                        onClick={() =>
                                            triggerCustomAction(action, {
                                                item,
                                                rowLabel,
                                            })
                                        }
                                    >
                                        {Icon ? (
                                            <Icon
                                                className="h-4 w-4"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            action.label
                                        )}
                                    </Button>
                                );
                            })}

                            {allowShow && effectiveBaseRoute && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    asChild
                                    className="h-8 w-8 cursor-pointer"
                                >
                                    <Link
                                        href={`${effectiveBaseRoute}/${item.id}`}
                                        title="View"
                                        aria-label={`View ${rowLabel ?? singularName}`}
                                    >
                                        <Eye
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                </Button>
                            )}

                            {allowEdit &&
                                effectiveBaseRoute &&
                                (isEmbeddedFormMode ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        title="Edit"
                                        aria-label={`Edit ${rowLabel ?? singularName}`}
                                        className="h-8 w-8 cursor-pointer"
                                        onClick={() =>
                                            openEmbeddedForm('edit', item.id)
                                        }
                                    >
                                        <Pencil
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        asChild
                                        className="h-8 w-8 cursor-pointer"
                                    >
                                        <Link
                                            href={`${effectiveBaseRoute}/${item.id}/edit`}
                                            title="Edit"
                                            aria-label={`Edit ${rowLabel ?? singularName}`}
                                        >
                                            <Pencil
                                                className="h-4 w-4"
                                                aria-hidden="true"
                                            />
                                        </Link>
                                    </Button>
                                ))}

                            {allowDuplicate && effectiveBaseRoute && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="Make a copy"
                                    aria-label={`Duplicate ${rowLabel ?? singularName}`}
                                    className="h-8 w-8 cursor-pointer"
                                    onClick={() =>
                                        router.post(
                                            `${effectiveBaseRoute}/${item.id}/duplicate`,
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    <Copy
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                </Button>
                            )}

                            {allowDelete && effectiveBaseRoute && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title={
                                        softDeletes
                                            ? 'Move to Trash'
                                            : 'Delete'
                                    }
                                    aria-label={`Delete ${rowLabel ?? singularName}`}
                                    className="h-8 w-8 cursor-pointer"
                                    onClick={() =>
                                        openDeleteConfirm(item, rowLabel)
                                    }
                                >
                                    <Trash2
                                        className="text-destructive h-4 w-4"
                                        aria-hidden="true"
                                    />
                                </Button>
                            )}
                        </div>
                    );
                },
            });
        }

        return cols;
    }, [
        data.data,
        selectedIds,
        meta.row_selection,
        meta.columns,
        effectiveSort,
        effectiveDirection,
        handleSort,
        handleSortDirection,
        columnHeaderMenu,
        stickyFirstColumn,
        stickyActions,
        rowActionsStyle,
        cellOverrides,
        renderBuiltInColumn,
        hasRowActions,
        canShow,
        canEdit,
        canDuplicate,
        canDelete,
        canRestore,
        canForceDelete,
        effectiveBaseRoute,
        softDeletes,
        singularName,
        rowActions,
        rowCustomActions,
        triggerCustomAction,
        openDeleteConfirm,
        openForceDeleteConfirm,
        isEmbeddedFormMode,
        openEmbeddedForm,
        toggleSelect,
        toggleSelectAll,
    ]);

    // ── Page header actions (secondary tools left, primary Add CTA far right) ─

    const headerActionsList: PageHeaderAction[] = [];
    if (canImport && effectiveImportRoute) {
        headerActionsList.push({
            label: 'Import',
            icon: 'import',
            onClick: () => {
                setImportError(null);
                setIsImportModalOpen(true);
            },
            variant: 'outline',
        });
    }
    if (canCreate && effectiveCreateRoute) {
        headerActionsList.push(
            isEmbeddedFormMode
                ? {
                      label: `Add ${singularName}`.trim(),
                      icon: 'add',
                      onClick: () => openEmbeddedForm('create'),
                  }
                : {
                      label: `Add ${singularName}`.trim(),
                      icon: 'add',
                      href: effectiveCreateRoute,
                  },
        );
    }

    const submitImportPayload = async (formData: FormData) => {
        if (!effectiveImportRoute) return;
        setIsUploading(true);
        setImportError(null);
        const csrfToken = getCsrfToken();

        try {
            const res = await fetch(effectiveImportRoute, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    ...(csrfToken
                        ? {
                              'X-CSRF-TOKEN': csrfToken,
                              'X-XSRF-TOKEN': csrfToken,
                          }
                        : {}),
                },
                body: formData,
                credentials: 'same-origin',
            });

            const contentType = res.headers.get('content-type') ?? '';
            const isJson = contentType.includes('application/json');

            if (res.ok && isJson) {
                const json = await res.json();
                if (json?.status) {
                    setImportProgress(json.status);
                    if (json.status.status === 'completed') {
                        router.reload({ only: ['data', 'stats'] });
                    }
                    setIsUploading(false);
                    return;
                }
            }

            if (!res.ok) {
                if (isJson) {
                    const errJson = await res.json().catch(() => null);
                    const firstFieldErr = errJson?.errors
                        ? Object.values(errJson.errors).flat()[0]
                        : null;
                    setImportError(
                        String(
                            firstFieldErr ??
                                errJson?.message ??
                                `Import failed (HTTP ${res.status}).`,
                        ),
                    );
                } else {
                    setImportError(
                        `Import failed with status ${res.status}. Please check the file and try again.`,
                    );
                }
                setIsUploading(false);
                return;
            }

            // Fallback to standard Inertia POST only when a custom controller returns non-JSON redirect
            router.post(effectiveImportRoute, formData, {
                onSuccess: () => {
                    setIsImportModalOpen(false);
                    setIsUploading(false);
                },
                onError: (errs) => {
                    setImportError(
                        String(
                            errs.file ??
                                Object.values(errs)[0] ??
                                'Import failed. Please check the file and try again.',
                        ),
                    );
                    setIsUploading(false);
                },
                onFinish: () => setIsUploading(false),
            });
        } catch {
            setImportError(
                'Network error while uploading the import file. Please check your connection and try again.',
            );
            setIsUploading(false);
        }
    };

    const handleImportUpload = (file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        submitImportPayload(formData);
    };

    const handleImportToken = (token: string, fileName: string) => {
        const formData = new FormData();
        formData.append('chunk_token', token);
        formData.append('file_name', fileName);
        submitImportPayload(formData);
    };

    const viewingTrashed =
        softDeletes &&
        (currentFilters.trashed === 'only' ||
            currentFilters.trashed === 'with');

    // Dynamic KPI grid columns matching exact card count (no orphan gaps!)
    const statGridClass = useMemo(() => {
        const count = stats?.length ?? 0;
        if (count <= 1) return 'grid-cols-1 sm:max-w-sm';
        if (count === 2) return 'grid-cols-2';
        if (count === 3) return 'grid-cols-2 lg:grid-cols-3';
        return 'grid-cols-2 lg:grid-cols-4';
    }, [stats?.length]);

    // Contextual empty state
    const emptyStateNode = (
        <div className="flex flex-col items-center justify-center gap-3 py-4 text-center">
            <div className="bg-muted/70 text-muted-foreground rounded-full p-3">
                {hasActiveFilters ? (
                    <SearchX className="h-5 w-5" aria-hidden="true" />
                ) : (
                    <Inbox className="h-5 w-5" aria-hidden="true" />
                )}
            </div>
            <div className="space-y-1">
                <p className="text-foreground text-sm font-medium">
                    {hasActiveFilters
                        ? `No matching ${resourceName.toLowerCase()}`
                        : `No ${resourceName.toLowerCase()} yet`}
                </p>
                <p className="text-muted-foreground max-w-sm text-xs">
                    {hasActiveFilters
                        ? 'Try adjusting or clearing your search and active filters.'
                        : `Get started by adding your first ${singularName.toLowerCase()}.`}
                </p>
            </div>
            {hasActiveFilters ? (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleFilterReset}
                    className="h-8 cursor-pointer"
                >
                    Reset filters
                </Button>
            ) : canCreate && effectiveCreateRoute ? (
                isEmbeddedFormMode ? (
                    <Button
                        type="button"
                        size="sm"
                        onClick={() => openEmbeddedForm('create')}
                        className="h-8 cursor-pointer"
                    >
                        <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Add {singularName}
                    </Button>
                ) : (
                    <Button
                        type="button"
                        size="sm"
                        asChild
                        className="h-8 cursor-pointer"
                    >
                        <Link href={effectiveCreateRoute}>
                            <Plus
                                className="mr-1.5 h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                            Add {singularName}
                        </Link>
                    </Button>
                )
            ) : null}
        </div>
    );

    // ── Render ────────────────────────────────────────────────

    return (
        <>
            <Head title={resourceName} />
            <div
                className={cn(
                    'flex flex-1 flex-col gap-4 p-4 sm:gap-6 sm:p-6',
                    paginationPosition === 'sticky' && 'pb-0 sm:pb-0',
                    bulkActionsStyle === 'floating' &&
                        selectedIds.size > 0 &&
                        paginationPosition !== 'sticky' &&
                        'pb-20',
                )}
            >
                <PageHeader
                    title={resourceName}
                    description={pageDescription}
                    actions={headerActionsList}
                >
                    {headerActions}
                    {headerCustomActions.map((action) => {
                        const Icon = resolveLucideIcon(action.icon);
                        const hasFields =
                            Array.isArray(action.fields) &&
                            action.fields.length > 0;
                        const hasOptions =
                            !hasFields &&
                            Array.isArray(action.options) &&
                            action.options.length > 0;

                        if (hasOptions) {
                            return (
                                <DropdownMenu key={action.key}>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            type="button"
                                            variant={action.variant ?? 'outline'}
                                            size="sm"
                                            className="cursor-pointer gap-1.5"
                                        >
                                            {Icon && (
                                                <Icon
                                                    className="h-4 w-4"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            <span>{action.label}</span>
                                            <ChevronDown
                                                className="h-3.5 w-3.5 opacity-60"
                                                aria-hidden="true"
                                            />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        {action.options!.map((opt) => {
                                            const OptIcon = resolveLucideIcon(
                                                opt.icon,
                                            );
                                            return (
                                                <DropdownMenuItem
                                                    key={opt.value}
                                                    className="cursor-pointer gap-2"
                                                    onSelect={() =>
                                                        triggerCustomAction(
                                                            action,
                                                            {
                                                                extraPayload: {
                                                                    value: opt.value,
                                                                },
                                                            },
                                                        )
                                                    }
                                                >
                                                    {OptIcon && (
                                                        <OptIcon
                                                            className="text-muted-foreground h-3.5 w-3.5"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    <span>{opt.label}</span>
                                                </DropdownMenuItem>
                                            );
                                        })}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            );
                        }

                        return (
                            <Button
                                key={action.key}
                                type="button"
                                variant={action.variant ?? 'outline'}
                                size="sm"
                                className="cursor-pointer"
                                onClick={() => triggerCustomAction(action)}
                            >
                                {Icon && (
                                    <Icon
                                        className="mr-1.5 h-4 w-4"
                                        aria-hidden="true"
                                    />
                                )}
                                {action.label}
                            </Button>
                        );
                    })}
                    {effectiveExportRoute && (
                        <ExportButton
                            href={effectiveExportRoute}
                            params={currentFilters}
                        />
                    )}
                </PageHeader>

                {/* KPI Stats Row */}
                {stats && stats.length > 0 && (
                    <div className={cn('grid gap-3 sm:gap-4', statGridClass)}>
                        {stats.map((stat, idx) => (
                            <StatCard
                                key={`${stat.title}-${idx}`}
                                title={stat.title}
                                value={stat.value}
                                change={stat.change}
                                description={stat.description}
                                icon={resolveLucideIcon(stat.icon)}
                            />
                        ))}
                    </div>
                )}

                {/* Background Import Progress Banner when dialog is closed */}
                {importProgress && !isImportModalOpen && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="bg-muted/40 flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                            {(importProgress.status === 'queued' ||
                                importProgress.status === 'processing') && (
                                <Loader2
                                    className="text-primary h-4 w-4 shrink-0 animate-spin"
                                    aria-hidden="true"
                                />
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-2 text-xs font-medium">
                                    <span className="truncate">
                                        Import ({importProgress.file_name}):{' '}
                                        <span className="capitalize">
                                            {importProgress.status}
                                        </span>
                                    </span>
                                    <span className="text-muted-foreground shrink-0 font-mono tabular-nums">
                                        {importProgress.progress}% (
                                        {importProgress.successful_rows} ok
                                        {importProgress.failed_rows > 0
                                            ? `, ${importProgress.failed_rows} failed`
                                            : ''}
                                        )
                                    </span>
                                </div>
                                <Progress
                                    value={importProgress.progress}
                                    className="h-1.5"
                                />
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                            {importProgress.error_report_url && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    asChild
                                    className="h-7 cursor-pointer text-xs"
                                >
                                    <a
                                        href={importProgress.error_report_url}
                                        download
                                    >
                                        <Download
                                            className="mr-1 h-3 w-3"
                                            aria-hidden="true"
                                        />
                                        Errors CSV
                                    </a>
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 cursor-pointer text-xs"
                                onClick={() => setIsImportModalOpen(true)}
                            >
                                Details
                            </Button>
                            {importProgress.status !== 'queued' &&
                                importProgress.status !== 'processing' && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label="Dismiss import progress banner"
                                        className="h-7 w-7 cursor-pointer"
                                        onClick={() => setImportProgress(null)}
                                    >
                                        <X
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                )}
                        </div>
                    </div>
                )}

                {meta.row_selection && (
                    <BulkActions
                        selectedCount={selectedIds.size}
                        selectedItems={data.data.filter((item: any) =>
                            selectedIds.has(item.id),
                        )}
                        variant={bulkActionsStyle}
                        floatingBottomClass={
                            paginationPosition === 'sticky'
                                ? 'bottom-20 sm:bottom-16'
                                : undefined
                        }
                        resourceLabel={
                            selectedIds.size === 1
                                ? singularName.toLowerCase()
                                : resourceName.toLowerCase()
                        }
                        softDeletes={softDeletes}
                        onClear={() => setSelectedIds(new Set())}
                        onDelete={
                            canDelete &&
                            effectiveBulkDestroyRoute &&
                            currentFilters.trashed !== 'only'
                                ? handleBulkDelete
                                : undefined
                        }
                        deleteConfirm={meta.delete_confirm}
                        onRestore={
                            canRestore &&
                            viewingTrashed &&
                            effectiveBulkRestoreRoute
                                ? handleBulkRestore
                                : undefined
                        }
                        onForceDelete={
                            canForceDelete &&
                            viewingTrashed &&
                            effectiveBulkForceDestroyRoute
                                ? handleBulkForceDelete
                                : undefined
                        }
                        forceDeleteConfirm={meta.bulk_force_delete_confirm}
                        onExport={
                            canExport && effectiveExportRoute
                                ? handleBulkExport
                                : undefined
                        }
                        customActions={bulkCustomActions}
                        onCustomAction={(action, extraPayload) =>
                            triggerCustomAction(action, {
                                selected: Array.from(selectedIds),
                                extraPayload,
                            })
                        }
                    />
                )}

                <DataTable
                    data={data.data}
                    columns={tableColumns}
                    storageKey={meta.route_prefix}
                    maxPerPage={meta.max_per_page}
                    paginationPosition={paginationPosition}
                    loading={isNavigating}
                    emptyState={emptyStateNode}
                    isRowSelected={(item: any) => selectedIds.has(item.id)}
                    rowClassName={(item: any) =>
                        item?.deleted_at
                            ? 'opacity-65 bg-destructive/5'
                            : undefined
                    }
                    pagination={{
                        current_page: data.current_page,
                        last_page: data.last_page,
                        per_page: data.per_page,
                        total: data.total,
                        from: data.from ?? 0,
                        to: data.to ?? 0,
                        first_page_url: data.first_page_url,
                        last_page_url: data.last_page_url,
                        prev_page_url: data.prev_page_url,
                        next_page_url: data.next_page_url,
                        links: data.links,
                    }}
                    onPerPageChange={handlePerPageChange}
                    filters={
                        <FilterBar
                            filters={meta.filters}
                            values={currentFilters}
                            onChange={handleFilterChange}
                            onChangeMany={handleFiltersChange}
                            onReset={handleFilterReset}
                            search={currentFilters.search ?? ''}
                            onSearch={handleSearch}
                            searchable={isSearchable}
                            defaultSeparator={meta.default_separator}
                            softDeletes={softDeletes}
                        />
                    }
                />
            </div>

            {/* Import Dialog */}
            {effectiveImportRoute && (
                <Dialog
                    open={isImportModalOpen}
                    onOpenChange={(open) => {
                        setIsImportModalOpen(open);
                        if (!open) setImportError(null);
                    }}
                >
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Import {resourceName}</DialogTitle>
                            <DialogDescription>
                                Upload a CSV file to batch import{' '}
                                {resourceName.toLowerCase()}.
                                {meta.import_mode !== 'sync' &&
                                    ' Large files are processed automatically in the background.'}
                            </DialogDescription>
                        </DialogHeader>
                        <div className="pt-2">
                            <FileImport
                                onUpload={handleImportUpload}
                                onUploadToken={handleImportToken}
                                onCancel={() => setIsImportModalOpen(false)}
                                uploading={isUploading}
                                externalError={importError}
                                accept={effectiveImportAccept}
                                maxSizeMB={effectiveImportMaxSizeMB}
                                formatDownloadUrl={effectiveImportFormatUrl}
                                chunked={Boolean(meta.import_chunked)}
                                chunkEndpoint={
                                    meta.routes?.chunk_upload ?? undefined
                                }
                                importProgress={importProgress}
                                onResetProgress={() => {
                                    setImportProgress(null);
                                    setImportError(null);
                                }}
                            />
                        </div>
                    </DialogContent>
                </Dialog>
            )}

            {/* Embedded Modal Form Mode */}
            {formMode === 'modal' && (
                <Dialog
                    open={embeddedForm.open}
                    onOpenChange={(open) =>
                        setEmbeddedForm((prev) => ({ ...prev, open }))
                    }
                >
                    <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:zoom-in-100 motion-reduce:zoom-out-100">
                        <DialogHeader>
                            <DialogTitle>
                                {embeddedForm.meta?.title ??
                                    `${embeddedForm.mode === 'create' ? 'Create' : 'Edit'} ${singularName}`}
                            </DialogTitle>
                            <DialogDescription className="sr-only">
                                {embeddedForm.mode === 'create'
                                    ? `Create a new ${singularName.toLowerCase()}`
                                    : `Edit ${singularName.toLowerCase()} details`}
                            </DialogDescription>
                        </DialogHeader>
                        {embeddedForm.loading ? (
                            <div
                                className="flex items-center justify-center py-12"
                                role="status"
                                aria-label="Loading form"
                            >
                                <Loader2
                                    className="text-primary h-6 w-6 animate-spin"
                                    aria-hidden="true"
                                />
                            </div>
                        ) : (
                            <ResourceForm
                                key={`${embeddedForm.mode}-${embeddedForm.record?.id ?? 'new'}`}
                                meta={embeddedForm.meta ?? meta}
                                fields={embeddedForm.fields}
                                record={embeddedForm.record}
                                mode={embeddedForm.mode}
                                embedded
                                onSuccess={closeEmbeddedForm}
                                onCancel={closeEmbeddedForm}
                            />
                        )}
                    </DialogContent>
                </Dialog>
            )}

            {/* Embedded Slide-Over Drawer Form Mode */}
            {formMode === 'drawer' && (
                <CrudDrawer
                    open={embeddedForm.open}
                    onOpenChange={(open) => {
                        if (!open) closeEmbeddedForm();
                    }}
                    title={
                        embeddedForm.meta?.title ??
                        `${embeddedForm.mode === 'create' ? 'Create' : 'Edit'} ${singularName}`
                    }
                    description={
                        embeddedForm.mode === 'create'
                            ? `Create a new ${singularName.toLowerCase()}`
                            : `Edit ${singularName.toLowerCase()} details`
                    }
                >
                    {embeddedForm.loading ? (
                        <div
                            className="flex items-center justify-center py-12"
                            role="status"
                            aria-label="Loading form"
                        >
                            <Loader2
                                className="text-primary h-6 w-6 animate-spin"
                                aria-hidden="true"
                            />
                        </div>
                    ) : (
                        <ResourceForm
                            key={`${embeddedForm.mode}-${embeddedForm.record?.id ?? 'new'}`}
                            meta={embeddedForm.meta ?? meta}
                            fields={embeddedForm.fields}
                            record={embeddedForm.record}
                            mode={embeddedForm.mode}
                            embedded
                            onSuccess={closeEmbeddedForm}
                            onCancel={closeEmbeddedForm}
                        />
                    )}
                </CrudDrawer>
            )}
            {/* Controlled Confirmation Dialog (kept mounted so close animations play smoothly) */}
            {pendingConfirm && (
                <ConfirmDialog
                    open={confirmOpen}
                    onOpenChange={setConfirmOpen}
                    title={pendingConfirm.title}
                    description={pendingConfirm.description}
                    confirmLabel={pendingConfirm.confirmLabel}
                    variant={pendingConfirm.variant}
                    confirmText={pendingConfirm.confirmText}
                    confirmPlaceholder={pendingConfirm.confirmPlaceholder}
                    warning={pendingConfirm.warning}
                    onConfirm={pendingConfirm.onConfirm}
                />
            )}

            {/* Controlled Action Form Modal (kept mounted so close animations play smoothly) */}
            <ActionFormDialog
                open={actionFormOpen}
                onOpenChange={setActionFormOpen}
                action={pendingActionForm?.action ?? null}
                targetId={pendingActionForm?.targetId ?? null}
                selectedIds={pendingActionForm?.selectedIds}
                recordLabel={pendingActionForm?.recordLabel ?? null}
                onSuccess={() => {
                    if (pendingActionForm?.action.scope === 'bulk') {
                        setSelectedIds(new Set());
                    }
                }}
            />
        </>
    );
}
