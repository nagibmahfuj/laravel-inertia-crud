import { ActionFormDialog } from '@/components/crud/ActionFormDialog';
import { ConfirmDialog } from '@/components/crud/ConfirmDialog';
import { CopyButton } from '@/components/crud/CopyButton';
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
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Head, Link, router } from '@inertiajs/react';
import {
    Check,
    ChevronDown,
    Copy,
    Download,
    ExternalLink,
    ImageOff,
    Pencil,
    RotateCcw,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';

export type { ResourceShowProps };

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

function ShowImage({ src, alt }: { src: string; alt: string }) {
    const [failed, setFailed] = useState(false);

    if (failed) {
        return (
            <div className="bg-muted/40 text-muted-foreground inline-flex items-center gap-2 rounded-lg border px-4 py-3 text-xs">
                <ImageOff className="h-4 w-4" aria-hidden="true" />
                <span>Image unavailable</span>
            </div>
        );
    }

    return (
        <a href={src} target="_blank" rel="noopener noreferrer">
            <img
                src={src}
                alt={alt}
                loading="lazy"
                onError={() => setFailed(true)}
                className="max-h-48 rounded-lg border object-cover"
            />
        </a>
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
        return <ShowImage src={defaultImageUrl} alt={field.label} />;
    }

    if (
        field.type !== 'boolean' &&
        field.type !== 'toggle' &&
        field.type !== 'checkbox' &&
        (val === null || val === undefined || val === '')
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

        case 'link': {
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
            const src = resolveStorageUrl(String(val));
            return <ShowImage src={src} alt={field.label} />;
        }

        case 'file':
        case 'chunked-file': {
            const str = String(val);
            const href = resolveStorageUrl(str);
            return (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    asChild
                    className="cursor-pointer"
                >
                    <a href={href} target="_blank" rel="noopener noreferrer">
                        <Download
                            className="mr-2 h-4 w-4"
                            aria-hidden="true"
                        />
                        {str.split('/').pop() || 'Download File'}
                    </a>
                </Button>
            );
        }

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
    const [pendingOptionConfirm, setPendingOptionConfirm] = useState<{
        action: CustomActionConfig;
        value: string;
        optionLabel: string;
    } | null>(null);
    const [optionConfirmOpen, setOptionConfirmOpen] = useState(false);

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

    const executeCustomAction = (
        action: CustomActionConfig,
        extraPayload?: Record<string, any>,
    ) => {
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

    const isTrashed = Boolean((record as any)?.deleted_at);
    const targetDisplay = recordLabel
        ? `"${recordLabel}"`
        : `this ${resourceName.toLowerCase()}`;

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

                    {!isTrashed &&
                        rowCustomActions.map((action) => {
                            const Icon = resolveLucideIcon(action.icon);
                            const hasFields =
                                Array.isArray(action.fields) &&
                                action.fields.length > 0;
                            const hasOptions =
                                !hasFields &&
                                Array.isArray(action.options) &&
                                action.options.length > 0;

                            if (hasFields) {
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
                                        onClick={() => {
                                            setPendingActionForm(action);
                                            setActionFormOpen(true);
                                        }}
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
                            }

                            if (hasOptions) {
                                const currentVal = action.value_key
                                    ? String(
                                          resolveNestedValue(
                                              record,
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
                                                    action.variant === 'ghost'
                                                        ? 'outline'
                                                        : (action.variant ??
                                                          'outline')
                                                }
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
                                                const OptIcon =
                                                    resolveLucideIcon(opt.icon);
                                                const isCurrent =
                                                    currentVal !== null &&
                                                    currentVal === opt.value;
                                                return (
                                                    <DropdownMenuItem
                                                        key={opt.value}
                                                        className="cursor-pointer gap-2"
                                                        onSelect={() => {
                                                            if (action.confirm) {
                                                                setPendingOptionConfirm(
                                                                    {
                                                                        action,
                                                                        value: opt.value,
                                                                        optionLabel:
                                                                            opt.label,
                                                                    },
                                                                );
                                                                setOptionConfirmOpen(
                                                                    true,
                                                                );
                                                            } else {
                                                                executeCustomAction(
                                                                    action,
                                                                    {
                                                                        value: opt.value,
                                                                    },
                                                                );
                                                            }
                                                        }}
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

                            const trigger = (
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
                                    onClick={
                                        action.confirm
                                            ? undefined
                                            : () => executeCustomAction(action)
                                    }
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

                            if (action.confirm) {
                                return (
                                    <ConfirmDialog
                                        key={action.key}
                                        trigger={trigger}
                                        title={
                                            action.confirm.title ??
                                            `${action.label}?`
                                        }
                                        description={
                                            action.confirm.description ??
                                            'Are you sure you want to continue?'
                                        }
                                        confirmLabel={
                                            action.confirm.confirmLabel ??
                                            action.confirm.confirm_label ??
                                            action.label
                                        }
                                        confirmText={resolveConfirmText(
                                            action.confirm,
                                            record,
                                        )}
                                        confirmPlaceholder={
                                            action.confirm
                                                .confirm_placeholder ??
                                            action.confirm.confirmPlaceholder ??
                                            undefined
                                        }
                                        warning={
                                            action.confirm.warning ?? undefined
                                        }
                                        variant={
                                            action.variant === 'destructive'
                                                ? 'destructive'
                                                : 'default'
                                        }
                                        onConfirm={() =>
                                            executeCustomAction(action)
                                        }
                                    />
                                );
                            }

                            return trigger;
                        })}

                    {isTrashed && softDeletes && effectiveBaseRoute ? (
                        <>
                            {canRestore && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="cursor-pointer"
                                    onClick={() =>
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
                            )}
                            {canForceDelete && (
                                <ConfirmDialog
                                    trigger={
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            size="sm"
                                            className="cursor-pointer"
                                        >
                                            <Trash2
                                                className="mr-1.5 h-4 w-4"
                                                aria-hidden="true"
                                            />
                                            Delete Permanently
                                        </Button>
                                    }
                                    title={`Permanently delete ${targetDisplay}?`}
                                    description="This action cannot be undone and will delete associated files."
                                    confirmLabel="Delete Permanently"
                                    confirmText={resolveConfirmText(
                                        meta.delete_confirm,
                                        record,
                                    )}
                                    confirmPlaceholder={
                                        meta.delete_confirm
                                            ?.confirm_placeholder ??
                                        meta.delete_confirm
                                            ?.confirmPlaceholder ??
                                        undefined
                                    }
                                    warning={
                                        meta.delete_confirm?.warning ??
                                        undefined
                                    }
                                    onConfirm={() =>
                                        router.delete(
                                            `${effectiveBaseRoute}/${record.id}/force`,
                                        )
                                    }
                                />
                            )}
                        </>
                    ) : (
                        <>
                            {canDuplicate && effectiveBaseRoute && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="cursor-pointer"
                                    onClick={() =>
                                        router.post(
                                            `${effectiveBaseRoute}/${record.id}/duplicate`,
                                        )
                                    }
                                >
                                    <Copy
                                        className="mr-1.5 h-4 w-4"
                                        aria-hidden="true"
                                    />
                                    Make a copy
                                </Button>
                            )}
                            {canEdit && effectiveBaseRoute && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    asChild
                                    className="cursor-pointer"
                                >
                                    <Link
                                        href={`${effectiveBaseRoute}/${record.id}/edit`}
                                    >
                                        <Pencil
                                            className="mr-1.5 h-4 w-4"
                                            aria-hidden="true"
                                        />
                                        Edit
                                    </Link>
                                </Button>
                            )}
                            {canDelete && effectiveBaseRoute && (
                                <ConfirmDialog
                                    trigger={
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            size="sm"
                                            className="cursor-pointer"
                                        >
                                            <Trash2
                                                className="mr-1.5 h-4 w-4"
                                                aria-hidden="true"
                                            />
                                            {softDeletes
                                                ? 'Move to Trash'
                                                : 'Delete'}
                                        </Button>
                                    }
                                    title={
                                        meta.delete_confirm?.title ??
                                        (softDeletes
                                            ? `Move ${targetDisplay} to trash?`
                                            : `Delete ${targetDisplay}?`)
                                    }
                                    description={
                                        meta.delete_confirm?.description ??
                                        (softDeletes
                                            ? `This ${resourceName.toLowerCase()} will be moved to trash and can be restored later.`
                                            : 'This action cannot be undone.')
                                    }
                                    confirmLabel={
                                        meta.delete_confirm?.confirmLabel ??
                                        meta.delete_confirm?.confirm_label ??
                                        (softDeletes
                                            ? 'Move to Trash'
                                            : 'Delete')
                                    }
                                    confirmText={resolveConfirmText(
                                        meta.delete_confirm,
                                        record,
                                    )}
                                    confirmPlaceholder={
                                        meta.delete_confirm
                                            ?.confirm_placeholder ??
                                        meta.delete_confirm
                                            ?.confirmPlaceholder ??
                                        undefined
                                    }
                                    warning={
                                        meta.delete_confirm?.warning ??
                                        undefined
                                    }
                                    onConfirm={() =>
                                        router.delete(
                                            `${effectiveBaseRoute}/${record.id}`,
                                        )
                                    }
                                />
                            )}
                        </>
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
                                        <dt className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">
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

            {pendingOptionConfirm && (
                <ConfirmDialog
                    open={optionConfirmOpen}
                    onOpenChange={setOptionConfirmOpen}
                    title={
                        pendingOptionConfirm.action.confirm?.title ??
                        `${pendingOptionConfirm.action.label}: ${pendingOptionConfirm.optionLabel}?`
                    }
                    description={
                        pendingOptionConfirm.action.confirm?.description ??
                        'Are you sure you want to continue?'
                    }
                    confirmLabel={
                        pendingOptionConfirm.action.confirm?.confirmLabel ??
                        pendingOptionConfirm.action.confirm?.confirm_label ??
                        pendingOptionConfirm.action.label
                    }
                    confirmText={resolveConfirmText(
                        pendingOptionConfirm.action.confirm,
                        record,
                    )}
                    confirmPlaceholder={
                        pendingOptionConfirm.action.confirm
                            ?.confirm_placeholder ??
                        pendingOptionConfirm.action.confirm
                            ?.confirmPlaceholder ??
                        undefined
                    }
                    warning={
                        pendingOptionConfirm.action.confirm?.warning ??
                        undefined
                    }
                    variant={
                        pendingOptionConfirm.action.variant === 'destructive'
                            ? 'destructive'
                            : 'default'
                    }
                    onConfirm={() =>
                        executeCustomAction(pendingOptionConfirm.action, {
                            value: pendingOptionConfirm.value,
                        })
                    }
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
