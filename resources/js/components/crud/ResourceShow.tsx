import { ActionFormDialog } from '@/components/crud/ActionFormDialog';
import { ConfirmDialog } from '@/components/crud/ConfirmDialog';
import { CopyButton } from '@/components/crud/CopyButton';
import { FilePreviewList } from '@/components/crud/FilePreviewList';
import { HtmlPreview } from '@/components/crud/HtmlPreview';
import { ImageGallery } from '@/components/crud/ImageLightbox';
import { LongText } from '@/components/crud/LongText';
import { PageHeader } from '@/components/crud/PageHeader';
import { StatusBadge } from '@/components/crud/StatusBadge';
import { resolveLucideIcon } from '@/components/crud/icon-map';
import type {
    CustomActionConfig,
    ResourceShowProps,
    RowPermissions,
    ShowFieldConfig,
} from '@/components/crud/types';
import {
    formatCurrencyValue,
    formatDisplayDate,
    formatDisplayDateTime,
    humanizeLabel,
    normalizeMediaItems,
    renderMarkdownSafe,
    resolveBooleanLabels,
    resolveConfirmText,
    resolveNestedValue,
    resolveRecordLabel,
    resolveStorageUrl,
    sanitizeUrl,
} from '@/components/crud/utils';
import {
    useCrudSettings,
    type CrudSettingsSharedProp,
} from '@/hooks/use-crud-settings';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { cn } from '@/lib/utils';
import { Head, Link, router } from '@inertiajs/react';
import {
    Check,
    ChevronDown,
    Copy,
    ExternalLink,
    MoreHorizontal,
    Pencil,
    RotateCcw,
    Trash2,
} from 'lucide-react';
import { useCallback, useState } from 'react';

export type { ResourceShowProps };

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

type ShowHeaderActionEntry =
    | {
          kind: 'custom';
          key: string;
          action: CustomActionConfig;
          isDestructive: boolean;
          isPrimary: boolean;
          pinned: boolean;
          forceMore: boolean;
      }
    | {
          kind: 'edit';
          key: '_edit';
          href: string;
          isDestructive: false;
          isPrimary: false;
          pinned: false;
          forceMore: false;
      }
    | {
          kind: 'duplicate';
          key: '_duplicate';
          isDestructive: false;
          isPrimary: false;
          pinned: false;
          forceMore: false;
      }
    | {
          kind: 'delete';
          key: '_delete';
          label: string;
          isDestructive: true;
          isPrimary: false;
          pinned: false;
          forceMore: false;
      }
    | {
          kind: 'restore';
          key: '_restore';
          isDestructive: false;
          isPrimary: true;
          pinned: false;
          forceMore: false;
      }
    | {
          kind: 'force_delete';
          key: '_force_delete';
          isDestructive: true;
          isPrimary: false;
          pinned: false;
          forceMore: false;
      };

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function ShowAvatarField({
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
        <div className="flex items-center gap-3">
            {avatar && !failed ? (
                <img
                    src={avatar}
                    alt={name}
                    width={40}
                    height={40}
                    loading="lazy"
                    onError={() => setFailed(true)}
                    className="h-10 w-10 shrink-0 rounded-full border object-cover"
                />
            ) : (
                <span
                    aria-hidden="true"
                    className="bg-primary/10 text-primary border-primary/20 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-xs font-semibold"
                >
                    {getInitials(name)}
                </span>
            )}
            <div className="min-w-0">
                <div className="truncate font-medium">{name}</div>
                {subtitle && (
                    <div className="text-muted-foreground truncate text-xs">
                        {subtitle}
                    </div>
                )}
            </div>
        </div>
    );
}

function isEmptyShowValue(val: unknown): boolean {
    if (val === null || val === undefined || val === '') return true;
    if (Array.isArray(val) && val.length === 0) return true;
    if (
        typeof val === 'object' &&
        !Array.isArray(val) &&
        Object.keys(val as Record<string, unknown>).length === 0
    ) {
        return true;
    }
    return false;
}

function renderShowValue(
    field: ShowFieldConfig,
    crudSettings?: CrudSettingsSharedProp,
) {
    const val = field.value;
    const settingsActive = Boolean(crudSettings?.enabled);
    const defaultImageUrl = settingsActive
        ? crudSettings?.branding.defaultImageUrl
        : null;

    if (
        field.type === 'image' &&
        (val === null || val === undefined || val === '') &&
        defaultImageUrl
    ) {
        return (
            <ImageGallery
                images={normalizeMediaItems(defaultImageUrl)}
                label={field.label}
                previewable={field.previewable !== false}
                downloadable={field.downloadable !== false}
                singleMode
            />
        );
    }

    if (
        field.type !== 'boolean' &&
        field.type !== 'toggle' &&
        field.type !== 'checkbox' &&
        isEmptyShowValue(val)
    ) {
        return <span className="text-muted-foreground">—</span>;
    }

    switch (field.type) {
        case 'boolean':
        case 'toggle':
        case 'checkbox': {
            const truthy = Boolean(val && val !== '0' && val !== 'false');
            const labels = resolveBooleanLabels(
                field.key,
                field.true_label,
                field.false_label,
            );
            return (
                <StatusBadge
                    status={truthy ? labels.trueLabel : labels.falseLabel}
                    variant={truthy ? 'success' : 'danger'}
                />
            );
        }

        case 'badge':
        case 'status':
            return <StatusBadge status={String(val)} />;

        case 'date':
            return (
                <span className="tabular-nums">
                    {formatDisplayDate(
                        val,
                        field.locale ??
                            (settingsActive
                                ? crudSettings?.general.numberLocale
                                : undefined),
                        settingsActive
                            ? {
                                  timeZone: crudSettings?.general.timezone,
                                  dateFormat: crudSettings?.general.dateFormat,
                              }
                            : undefined,
                    )}
                </span>
            );

        case 'datetime':
            return (
                <span className="tabular-nums">
                    {formatDisplayDateTime(
                        val,
                        field.locale ??
                            (settingsActive
                                ? crudSettings?.general.numberLocale
                                : undefined),
                        settingsActive
                            ? {
                                  timeZone: crudSettings?.general.timezone,
                                  dateFormat: crudSettings?.general.dateFormat,
                                  timeFormat: crudSettings?.general.timeFormat,
                              }
                            : undefined,
                    )}
                </span>
            );

        case 'number':
            return <span className="tabular-nums">{String(val)}</span>;

        case 'currency': {
            const num = Number(val);
            if (Number.isNaN(num)) return <span>{String(val)}</span>;
            return (
                <span className="font-mono font-medium tabular-nums">
                    {formatCurrencyValue(num, {
                        currency:
                            field.currency ||
                            (settingsActive
                                ? crudSettings?.general.currencyCode
                                : 'USD'),
                        locale:
                            field.locale ||
                            (settingsActive
                                ? crudSettings?.general.numberLocale
                                : undefined),
                        symbol:
                            !field.currency && settingsActive
                                ? crudSettings?.general.currencySymbol
                                : undefined,
                        position:
                            !field.currency && settingsActive
                                ? crudSettings?.general.currencyPosition
                                : undefined,
                    })}
                </span>
            );
        }

        case 'color': {
            const colorStr = String(val);
            return (
                <span className="inline-flex items-center gap-2 font-mono text-sm">
                    <span
                        className="h-4 w-4 shrink-0 rounded-xs border"
                        style={{ backgroundColor: colorStr }}
                        aria-hidden="true"
                    />
                    <span>{colorStr}</span>
                </span>
            );
        }

        case 'copyable':
            return (
                <CopyButton
                    text={String(val)}
                    label={field.label}
                    className="text-sm"
                />
            );

        case 'link':
        case 'url': {
            const rawHref = String(val);
            const safeHref = sanitizeUrl(rawHref);
            if (!safeHref) {
                return <span className="break-all">{rawHref}</span>;
            }
            const isExternal =
                safeHref.startsWith('http://') ||
                safeHref.startsWith('https://');
            return (
                <a
                    href={safeHref}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    className="text-primary inline-flex items-center gap-1 hover:underline"
                >
                    <span className="break-all">{rawHref}</span>
                    {isExternal && (
                        <ExternalLink
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                        />
                    )}
                </a>
            );
        }

        case 'tags': {
            const tags = Array.isArray(val)
                ? val
                : String(val)
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);
            if (tags.length === 0) {
                return <span className="text-muted-foreground">—</span>;
            }
            return (
                <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag, i) => (
                        <Badge
                            key={`${String(tag)}-${i}`}
                            variant="secondary"
                            className="font-normal"
                        >
                            {humanizeLabel(String(tag))}
                        </Badge>
                    ))}
                </div>
            );
        }

        case 'image': {
            const items = normalizeMediaItems(val);
            return (
                <ImageGallery
                    images={items}
                    label={field.label}
                    gridColumns={field.grid_columns ?? 4}
                    previewable={field.previewable !== false}
                    downloadable={field.downloadable !== false}
                    singleMode={!Array.isArray(val) && items.length === 1}
                />
            );
        }

        case 'images':
        case 'gallery': {
            const items = normalizeMediaItems(val);
            return (
                <ImageGallery
                    images={items}
                    label={field.label}
                    gridColumns={field.grid_columns ?? 4}
                    previewable={field.previewable !== false}
                    downloadable={field.downloadable !== false}
                />
            );
        }

        case 'file':
        case 'chunked-file':
        case 'files':
        case 'attachments': {
            const files = normalizeMediaItems(val);
            return (
                <FilePreviewList
                    files={files}
                    previewable={field.previewable !== false}
                    downloadable={field.downloadable !== false}
                />
            );
        }

        case 'html-preview':
            return (
                <HtmlPreview
                    html={String(val)}
                    subject={field.subject_value}
                    headers={field.preview_headers}
                    sampleData={field.sample_data}
                    placeholderPrefix={field.placeholder_prefix}
                    wrapperHtml={field.wrapper_html}
                    height={field.preview_height ?? 480}
                    sandbox={field.sandbox}
                    showSourceToggle={field.show_source !== false}
                    title={field.label}
                />
            );

        case 'key-value':
            if (typeof val === 'object' && !Array.isArray(val)) {
                const entries = Object.entries(val);
                if (entries.length === 0) {
                    return <span className="text-muted-foreground">—</span>;
                }
                return (
                    <div className="bg-muted/30 space-y-1 rounded-md border p-3 font-mono text-xs">
                        {entries.map(([k, v]) => (
                            <div key={k} className="flex gap-2">
                                <span className="text-muted-foreground font-semibold">
                                    {k}:
                                </span>
                                <span className="break-all">
                                    {String(v ?? '')}
                                </span>
                            </div>
                        ))}
                    </div>
                );
            }
            return <span>{String(val)}</span>;

        case 'rich-text':
            return (
                <div
                    className="prose-sm text-foreground max-w-none text-sm leading-relaxed"
                    dangerouslySetInnerHTML={{
                        __html: renderMarkdownSafe(String(val)),
                    }}
                />
            );

        case 'truncate':
            return (
                <LongText
                    text={String(val)}
                    maxLength={field.max_length ?? 80}
                    label={field.label}
                />
            );

        case 'string-list': {
            const items = Array.isArray(val) ? val : [val];
            if (items.length === 0) {
                return <span className="text-muted-foreground">—</span>;
            }
            return (
                <ul className="space-y-1 text-sm">
                    {items.map((item, idx) => {
                        const str = String(item ?? '');
                        const safe = sanitizeUrl(str);
                        const isExternal =
                            safe !== null &&
                            (safe.startsWith('http://') ||
                                safe.startsWith('https://'));
                        return (
                            <li key={`${str}-${idx}`} className="break-all">
                                {isExternal && safe ? (
                                    <a
                                        href={safe}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-primary inline-flex items-center gap-1 hover:underline"
                                    >
                                        <span>{str}</span>
                                        <ExternalLink
                                            className="h-3 w-3 shrink-0"
                                            aria-hidden="true"
                                        />
                                    </a>
                                ) : (
                                    <span>{str}</span>
                                )}
                            </li>
                        );
                    })}
                </ul>
            );
        }

        case 'avatar':
        case 'user':
            return (
                <ShowAvatarField
                    name={String(val)}
                    avatar={
                        field.avatar_value
                            ? resolveStorageUrl(String(field.avatar_value))
                            : null
                    }
                    subtitle={
                        field.subtitle_value
                            ? String(field.subtitle_value)
                            : null
                    }
                />
            );

        case 'textarea':
            return (
                <div className="text-sm leading-relaxed whitespace-pre-wrap">
                    {String(val)}
                </div>
            );

        default:
            if (typeof val === 'object') {
                return (
                    <pre className="bg-muted/30 overflow-x-auto rounded-md border p-3 font-mono text-xs">
                        {JSON.stringify(val, null, 2)}
                    </pre>
                );
            }
            if (
                field.prefix_badge_value !== null &&
                field.prefix_badge_value !== undefined &&
                String(field.prefix_badge_value).trim() !== ''
            ) {
                return (
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge
                            variant="outline"
                            className="shrink-0 text-xs font-medium"
                        >
                            {humanizeLabel(String(field.prefix_badge_value))}
                        </Badge>
                        <span className="break-words">{String(val)}</span>
                    </div>
                );
            }
            return <span className="break-words">{String(val)}</span>;
    }
}

function partitionShowHeaderActions(
    entries: ShowHeaderActionEntry[],
    maxVisible: number | null,
): {
    inlineEntries: ShowHeaderActionEntry[];
    overflowEntries: ShowHeaderActionEntry[];
} {
    if (entries.length === 0) {
        return { inlineEntries: [], overflowEntries: [] };
    }

    const hasForcedMore = entries.some((e) => e.forceMore);

    if (maxVisible === null) {
        return {
            inlineEntries: entries.filter((e) => !e.forceMore),
            overflowEntries: entries.filter((e) => e.forceMore),
        };
    }

    if (entries.length <= maxVisible && !hasForcedMore) {
        return { inlineEntries: entries, overflowEntries: [] };
    }

    if (maxVisible <= 0) {
        return { inlineEntries: [], overflowEntries: entries };
    }

    const chosenKeys = new Set<string>();
    const pick = (predicate: (e: ShowHeaderActionEntry) => boolean) => {
        for (const entry of entries) {
            if (chosenKeys.size >= maxVisible) break;
            if (chosenKeys.has(entry.key) || entry.forceMore) continue;
            if (predicate(entry)) {
                chosenKeys.add(entry.key);
            }
        }
    };

    // Priority: 1. Explicit show_pinned → 2. Primary CTA (variant: 'default' / Restore) → 3. Edit → 4. Other non-destructive
    pick((e) => e.pinned);
    pick((e) => e.isPrimary);
    pick((e) => e.kind === 'edit');
    pick((e) => !e.isDestructive);

    const inlineEntries: ShowHeaderActionEntry[] = [];
    const overflowEntries: ShowHeaderActionEntry[] = [];

    for (const entry of entries) {
        if (chosenKeys.has(entry.key)) {
            inlineEntries.push(entry);
        } else {
            overflowEntries.push(entry);
        }
    }

    return { inlineEntries, overflowEntries };
}

export default function ResourceShow<
    T extends Record<string, any> = Record<string, any>,
>({
    meta,
    record,
    showFields,
    title,
    description,
    baseRoute,
    fieldOverrides,
    maxVisibleActions,
    headerActions,
    children,
}: ResourceShowProps<T>) {
    const resourceName = meta.resource_name ?? 'Record';
    const resourcePlural = meta.resource_plural ?? `${resourceName}s`;
    const recordLabel = meta.record_title ?? resolveRecordLabel(record);
    const pageTitle =
        title ?? recordLabel ?? meta.title ?? `${resourceName} Details`;
    // Do not repeat the resource index description verbatim on Show pages unless explicitly configured
    const pageDescription = description ?? meta.show_description ?? undefined;
    const crudSettings = useCrudSettings();
    const effectiveBaseRoute =
        baseRoute ?? meta.routes?.index ?? meta.base_route;
    const actions = meta.actions ?? [];
    const softDeletes = Boolean(meta.soft_deletes);
    const rowCan = (record as any)?._can as RowPermissions | undefined;
    const rowActionVis = (record as any)?._actions as
        | Record<string, boolean>
        | undefined;

    const [pendingActionForm, setPendingActionForm] =
        useState<CustomActionConfig | null>(null);
    const [actionFormOpen, setActionFormOpen] = useState(false);
    const [pendingConfirm, setPendingConfirm] =
        useState<PendingConfirmState | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);

    const openConfirm = useCallback((cfg: PendingConfirmState) => {
        setPendingConfirm(cfg);
        setConfirmOpen(true);
    }, []);

    const canEdit =
        actions.includes('edit') &&
        (rowCan?.update ?? true) &&
        Boolean(effectiveBaseRoute);
    const canDuplicate =
        actions.includes('duplicate') &&
        (rowCan?.duplicate ?? true) &&
        Boolean(effectiveBaseRoute);
    const canDelete =
        actions.includes('delete') &&
        (rowCan?.delete ?? true) &&
        Boolean(effectiveBaseRoute);
    const canRestore =
        (meta.soft_delete_abilities?.restore ?? actions.includes('delete')) &&
        (rowCan?.restore ?? true) &&
        Boolean(effectiveBaseRoute);
    const canForceDelete =
        (meta.soft_delete_abilities?.force_delete ??
            actions.includes('delete')) &&
        (rowCan?.force_delete ?? true) &&
        Boolean(effectiveBaseRoute);

    const rowCustomActions = (meta.custom_actions ?? []).filter(
        (a) => a.scope === 'row' && rowActionVis?.[a.key] !== false,
    );

    const isTrashed = Boolean((record as any)?.deleted_at);
    const targetDisplay = recordLabel
        ? `"${recordLabel}"`
        : `this ${resourceName.toLowerCase()}`;

    const executeCustomAction = useCallback(
        (action: CustomActionConfig, extraPayload?: Record<string, any>) => {
            const resolvedUrl = action.url.replace('{id}', String(record.id));
            const method = action.method ?? 'post';
            const payload = { id: record.id, ...(extraPayload ?? {}) };
            if (method === 'get') {
                router.get(resolvedUrl, payload, { preserveScroll: true });
            } else {
                router.visit(resolvedUrl, {
                    method: method as any,
                    data: payload,
                    preserveScroll: true,
                });
            }
        },
        [record.id],
    );

    const triggerCustomAction = useCallback(
        (
            action: CustomActionConfig,
            extraPayload?: Record<string, any>,
            optionLabel?: string,
        ) => {
            const hasFields =
                Array.isArray(action.fields) && action.fields.length > 0;
            if (hasFields) {
                setPendingActionForm(action);
                setActionFormOpen(true);
                return;
            }

            const run = () => executeCustomAction(action, extraPayload);

            if (action.confirm) {
                openConfirm({
                    title:
                        action.confirm.title ??
                        (optionLabel
                            ? `${action.label}: ${optionLabel}?`
                            : `${action.label}?`),
                    description:
                        action.confirm.description ??
                        'Are you sure you want to continue?',
                    confirmLabel:
                        action.confirm.confirmLabel ??
                        action.confirm.confirm_label ??
                        action.label,
                    confirmText: resolveConfirmText(action.confirm, record),
                    confirmPlaceholder:
                        action.confirm.confirm_placeholder ??
                        action.confirm.confirmPlaceholder ??
                        undefined,
                    warning: action.confirm.warning ?? undefined,
                    variant:
                        action.variant === 'destructive'
                            ? 'destructive'
                            : 'default',
                    onConfirm: run,
                });
                return;
            }

            run();
        },
        [executeCustomAction, openConfirm, record],
    );

    const triggerDelete = useCallback(() => {
        if (!effectiveBaseRoute) return;
        openConfirm({
            title:
                meta.delete_confirm?.title ??
                (softDeletes
                    ? `Move ${targetDisplay} to trash?`
                    : `Delete ${targetDisplay}?`),
            description:
                meta.delete_confirm?.description ??
                (softDeletes
                    ? `This ${resourceName.toLowerCase()} will be moved to trash and can be restored later.`
                    : 'This action cannot be undone.'),
            confirmLabel:
                meta.delete_confirm?.confirmLabel ??
                meta.delete_confirm?.confirm_label ??
                (softDeletes ? 'Move to Trash' : 'Delete'),
            confirmText: resolveConfirmText(meta.delete_confirm, record),
            confirmPlaceholder:
                meta.delete_confirm?.confirm_placeholder ??
                meta.delete_confirm?.confirmPlaceholder ??
                undefined,
            warning: meta.delete_confirm?.warning ?? undefined,
            variant: 'destructive',
            onConfirm: () =>
                router.delete(`${effectiveBaseRoute}/${record.id}`),
        });
    }, [
        effectiveBaseRoute,
        meta.delete_confirm,
        openConfirm,
        record,
        resourceName,
        softDeletes,
        targetDisplay,
    ]);

    const triggerForceDelete = useCallback(() => {
        if (!effectiveBaseRoute) return;
        openConfirm({
            title: `Permanently delete ${targetDisplay}?`,
            description:
                'This action cannot be undone and will delete associated files.',
            confirmLabel: 'Delete Permanently',
            confirmText: resolveConfirmText(meta.delete_confirm, record),
            confirmPlaceholder:
                meta.delete_confirm?.confirm_placeholder ??
                meta.delete_confirm?.confirmPlaceholder ??
                undefined,
            warning: meta.delete_confirm?.warning ?? undefined,
            variant: 'destructive',
            onConfirm: () =>
                router.delete(`${effectiveBaseRoute}/${record.id}/force`),
        });
    }, [
        effectiveBaseRoute,
        meta.delete_confirm,
        openConfirm,
        record,
        targetDisplay,
    ]);

    // Build normalized header actions list and partition into inline + "More" overflow
    const allHeaderEntries: ShowHeaderActionEntry[] = [];

    if (isTrashed && softDeletes && effectiveBaseRoute) {
        if (canRestore) {
            allHeaderEntries.push({
                kind: 'restore',
                key: '_restore',
                isDestructive: false,
                isPrimary: true,
                pinned: false,
                forceMore: false,
            });
        }
        if (canForceDelete) {
            allHeaderEntries.push({
                kind: 'force_delete',
                key: '_force_delete',
                isDestructive: true,
                isPrimary: false,
                pinned: false,
                forceMore: false,
            });
        }
    } else {
        for (const action of rowCustomActions) {
            allHeaderEntries.push({
                kind: 'custom',
                key: action.key,
                action,
                isDestructive: action.variant === 'destructive',
                isPrimary: action.variant === 'default',
                pinned: Boolean(action.show_pinned),
                forceMore: Boolean(action.show_in_more),
            });
        }
        if (canDuplicate && effectiveBaseRoute) {
            allHeaderEntries.push({
                kind: 'duplicate',
                key: '_duplicate',
                isDestructive: false,
                isPrimary: false,
                pinned: false,
                forceMore: false,
            });
        }
        if (canEdit && effectiveBaseRoute) {
            allHeaderEntries.push({
                kind: 'edit',
                key: '_edit',
                href: `${effectiveBaseRoute}/${record.id}/edit`,
                isDestructive: false,
                isPrimary: false,
                pinned: false,
                forceMore: false,
            });
        }
        if (canDelete && effectiveBaseRoute) {
            allHeaderEntries.push({
                kind: 'delete',
                key: '_delete',
                label: softDeletes ? 'Move to Trash' : 'Delete',
                isDestructive: true,
                isPrimary: false,
                pinned: false,
                forceMore: false,
            });
        }
    }

    const effectiveMaxVisible =
        maxVisibleActions !== undefined
            ? maxVisibleActions
            : meta.show_actions_max_visible !== undefined
              ? meta.show_actions_max_visible
              : 2;

    const { inlineEntries, overflowEntries } = partitionShowHeaderActions(
        allHeaderEntries,
        effectiveMaxVisible,
    );

    const overflowStandardEntries = overflowEntries.filter(
        (e) => !e.isDestructive,
    );
    const overflowDestructiveEntries = overflowEntries.filter(
        (e) => e.isDestructive,
    );

    const renderInlineEntry = (entry: ShowHeaderActionEntry) => {
        if (entry.kind === 'edit') {
            return (
                <Button
                    key={entry.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    asChild
                    className="cursor-pointer"
                >
                    <Link href={entry.href}>
                        <Pencil
                            className="mr-1.5 h-4 w-4"
                            aria-hidden="true"
                        />
                        Edit
                    </Link>
                </Button>
            );
        }

        if (entry.kind === 'duplicate') {
            return (
                <Button
                    key={entry.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="cursor-pointer"
                    onClick={() =>
                        effectiveBaseRoute &&
                        router.post(
                            `${effectiveBaseRoute}/${record.id}/duplicate`,
                        )
                    }
                >
                    <Copy className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    Make a copy
                </Button>
            );
        }

        if (entry.kind === 'delete') {
            return (
                <Button
                    key={entry.key}
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="cursor-pointer"
                    onClick={triggerDelete}
                >
                    <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {entry.label}
                </Button>
            );
        }

        if (entry.kind === 'restore') {
            return (
                <Button
                    key={entry.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="cursor-pointer"
                    onClick={() =>
                        effectiveBaseRoute &&
                        router.post(
                            `${effectiveBaseRoute}/${record.id}/restore`,
                            {},
                            { preserveScroll: true },
                        )
                    }
                >
                    <RotateCcw
                        className="mr-1.5 h-4 w-4 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                    />
                    Restore
                </Button>
            );
        }

        if (entry.kind === 'force_delete') {
            return (
                <Button
                    key={entry.key}
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="cursor-pointer"
                    onClick={triggerForceDelete}
                >
                    <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    Delete Permanently
                </Button>
            );
        }

        const { action } = entry;
        const Icon = resolveLucideIcon(action.icon);
        const hasFields =
            Array.isArray(action.fields) && action.fields.length > 0;
        const hasOptions =
            !hasFields &&
            Array.isArray(action.options) &&
            action.options.length > 0;

        if (hasOptions) {
            const currentVal = action.value_key
                ? String(resolveNestedValue(record, action.value_key) ?? '')
                : null;
            return (
                <DropdownMenu key={action.key}>
                    <DropdownMenuTrigger asChild>
                        <Button
                            type="button"
                            variant={
                                action.variant === 'ghost'
                                    ? 'outline'
                                    : (action.variant ?? 'outline')
                            }
                            size="sm"
                            className="cursor-pointer gap-1.5"
                        >
                            {Icon && (
                                <Icon className="h-4 w-4" aria-hidden="true" />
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
                            const OptIcon = resolveLucideIcon(opt.icon);
                            const isCurrent =
                                currentVal !== null && currentVal === opt.value;
                            return (
                                <DropdownMenuItem
                                    key={opt.value}
                                    className="cursor-pointer gap-2"
                                    onSelect={() =>
                                        triggerCustomAction(
                                            action,
                                            { value: opt.value },
                                            opt.label,
                                        )
                                    }
                                >
                                    {OptIcon && (
                                        <OptIcon
                                            className="text-muted-foreground h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span className="flex-1">{opt.label}</span>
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
                variant={
                    action.variant === 'ghost'
                        ? 'outline'
                        : (action.variant ?? 'outline')
                }
                size="sm"
                className="cursor-pointer"
                onClick={() => triggerCustomAction(action)}
            >
                {Icon && <Icon className="mr-1.5 h-4 w-4" aria-hidden="true" />}
                {action.label}
            </Button>
        );
    };

    const renderOverflowEntry = (entry: ShowHeaderActionEntry) => {
        if (entry.kind === 'edit') {
            return (
                <DropdownMenuItem
                    key={entry.key}
                    asChild
                    className="cursor-pointer gap-2"
                >
                    <Link href={entry.href}>
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        <span>Edit</span>
                    </Link>
                </DropdownMenuItem>
            );
        }

        if (entry.kind === 'duplicate') {
            return (
                <DropdownMenuItem
                    key={entry.key}
                    className="cursor-pointer gap-2"
                    onSelect={() =>
                        effectiveBaseRoute &&
                        router.post(
                            `${effectiveBaseRoute}/${record.id}/duplicate`,
                        )
                    }
                >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Make a copy</span>
                </DropdownMenuItem>
            );
        }

        if (entry.kind === 'delete') {
            return (
                <DropdownMenuItem
                    key={entry.key}
                    className="text-destructive focus:text-destructive dark:text-red-400 dark:focus:text-red-400 cursor-pointer gap-2"
                    onSelect={triggerDelete}
                >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>{entry.label}</span>
                </DropdownMenuItem>
            );
        }

        if (entry.kind === 'restore') {
            return (
                <DropdownMenuItem
                    key={entry.key}
                    className="cursor-pointer gap-2"
                    onSelect={() =>
                        effectiveBaseRoute &&
                        router.post(
                            `${effectiveBaseRoute}/${record.id}/restore`,
                            {},
                            { preserveScroll: true },
                        )
                    }
                >
                    <RotateCcw
                        className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                    />
                    <span>Restore</span>
                </DropdownMenuItem>
            );
        }

        if (entry.kind === 'force_delete') {
            return (
                <DropdownMenuItem
                    key={entry.key}
                    className="text-destructive focus:text-destructive dark:text-red-400 dark:focus:text-red-400 cursor-pointer gap-2"
                    onSelect={triggerForceDelete}
                >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Delete Permanently</span>
                </DropdownMenuItem>
            );
        }

        const { action } = entry;
        const Icon = resolveLucideIcon(action.icon);
        const hasFields =
            Array.isArray(action.fields) && action.fields.length > 0;
        const hasOptions =
            !hasFields &&
            Array.isArray(action.options) &&
            action.options.length > 0;

        if (hasOptions) {
            const currentVal = action.value_key
                ? String(resolveNestedValue(record, action.value_key) ?? '')
                : null;
            return (
                <DropdownMenuSub key={action.key}>
                    <DropdownMenuSubTrigger className="cursor-pointer gap-2">
                        {Icon && (
                            <Icon className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>{action.label}</span>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                        <DropdownMenuSubContent>
                            {action.options!.map((opt) => {
                                const OptIcon = resolveLucideIcon(opt.icon);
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
                                                { value: opt.value },
                                                opt.label,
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
                        </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                </DropdownMenuSub>
            );
        }

        return (
            <DropdownMenuItem
                key={action.key}
                className={cn(
                    'cursor-pointer gap-2',
                    action.variant === 'destructive' &&
                        'text-destructive focus:text-destructive dark:text-red-400 dark:focus:text-red-400',
                )}
                onSelect={() => triggerCustomAction(action)}
            >
                {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
                <span>{action.label}</span>
            </DropdownMenuItem>
        );
    };

    // Fall back to columns if showFields wasn't provided explicitly
    const fields: ShowFieldConfig[] =
        showFields && showFields.length > 0
            ? showFields
            : (meta.columns ?? []).map((col) => ({
                  key: col.key,
                  label: col.label,
                  type: col.type ?? 'text',
                  value: resolveNestedValue(record, col.key),
                  currency: col.currency,
                  locale: col.locale,
                  true_label: col.true_label,
                  false_label: col.false_label,
              }));

    // Group fields by section, omitting completely blank secondary sections
    const hasSections = fields.some((f) => Boolean(f.section));
    const groupedSections: { title: string; fields: ShowFieldConfig[] }[] = [];

    if (hasSections) {
        const map = new Map<string, ShowFieldConfig[]>();
        for (const f of fields) {
            const sec = f.section || 'Details';
            if (!map.has(sec)) map.set(sec, []);
            map.get(sec)!.push(f);
        }
        map.forEach((items, secTitle) => {
            groupedSections.push({ title: secTitle, fields: items });
        });
    } else {
        groupedSections.push({ title: `${resourceName} Information`, fields });
    }

    const visibleSections =
        groupedSections.length > 1
            ? groupedSections.filter((section) =>
                  section.fields.some(
                      (f) =>
                          Boolean(fieldOverrides?.[f.key]) ||
                          f.type === 'boolean' ||
                          f.type === 'toggle' ||
                          f.type === 'checkbox' ||
                          !isEmptyShowValue(f.value),
                  ),
              )
            : groupedSections;

    const renderedSections =
        visibleSections.length > 0 ? visibleSections : groupedSections;

    return (
        <>
            <Head title={pageTitle} />
            <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title={pageTitle}
                    description={pageDescription}
                    backHref={effectiveBaseRoute}
                    backLabel={`Back to ${resourcePlural}`}
                    badge={
                        isTrashed ? (
                            <Badge variant="destructive">Trashed</Badge>
                        ) : undefined
                    }
                >
                    {headerActions}

                    {inlineEntries.map(renderInlineEntry)}

                    {overflowEntries.length > 0 && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    aria-label="More actions"
                                    className="cursor-pointer gap-1.5"
                                >
                                    <MoreHorizontal
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                    <span className="hidden sm:inline">
                                        More
                                    </span>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                {overflowStandardEntries.map(
                                    renderOverflowEntry,
                                )}
                                {overflowStandardEntries.length > 0 &&
                                    overflowDestructiveEntries.length > 0 && (
                                        <DropdownMenuSeparator />
                                    )}
                                {overflowDestructiveEntries.map(
                                    renderOverflowEntry,
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </PageHeader>

                {renderedSections.map((section) => (
                    <Card key={section.title}>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                {section.title}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <dl className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
                                {section.fields.map((field) => (
                                    <div
                                        key={field.key}
                                        className={
                                            field.col_span === 2
                                                ? 'sm:col-span-2'
                                                : undefined
                                        }
                                    >
                                        <dt
                                            className={
                                                field.hide_label
                                                    ? 'sr-only'
                                                    : 'text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase'
                                            }
                                        >
                                            {field.label}
                                        </dt>
                                        <dd className="text-foreground text-sm">
                                            {fieldOverrides?.[field.key]
                                                ? fieldOverrides[field.key](
                                                      field.value,
                                                      record,
                                                  )
                                                : renderShowValue(
                                                      field,
                                                      crudSettings,
                                                  )}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </CardContent>
                    </Card>
                ))}

                {children}
            </div>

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

            <ActionFormDialog
                open={actionFormOpen}
                onOpenChange={setActionFormOpen}
                action={pendingActionForm}
                targetId={record.id}
                recordLabel={recordLabel}
            />
        </>
    );
}
