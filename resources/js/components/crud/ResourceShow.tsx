import { ConfirmDialog } from '@/components/crud/ConfirmDialog';
import { CopyButton } from '@/components/crud/CopyButton';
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
    formatDisplayDate,
    formatDisplayDateTime,
    humanizeLabel,
    renderMarkdownSafe,
    resolveBooleanLabels,
    resolveNestedValue,
    resolveRecordLabel,
    resolveStorageUrl,
    sanitizeUrl,
} from '@/components/crud/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Head, Link, router } from '@inertiajs/react';
import {
    Download,
    ExternalLink,
    ImageOff,
    Pencil,
    RotateCcw,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';

export type { ResourceShowProps };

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

function renderShowValue(field: ShowFieldConfig) {
    const val = field.value;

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
                    {formatDisplayDate(val, field.locale ?? undefined)}
                </span>
            );

        case 'datetime':
            return (
                <span className="tabular-nums">
                    {formatDisplayDateTime(val, field.locale ?? undefined)}
                </span>
            );

        case 'number':
            return <span className="tabular-nums">{String(val)}</span>;

        case 'currency': {
            const num = Number(val);
            if (Number.isNaN(num)) return <span>{String(val)}</span>;
            try {
                return (
                    <span className="font-mono font-medium tabular-nums">
                        {new Intl.NumberFormat(field.locale || undefined, {
                            style: 'currency',
                            currency: field.currency || 'USD',
                        }).format(num)}
                    </span>
                );
            } catch {
                return (
                    <span className="font-mono tabular-nums">
                        {num.toFixed(2)}
                    </span>
                );
            }
        }

        case 'color': {
            const colorStr = String(val);
            return (
                <span className="inline-flex items-center gap-2 font-mono text-sm">
                    <span
                        className="h-4 w-4 shrink-0 rounded border"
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
    const effectiveBaseRoute =
        baseRoute ?? meta.routes?.index ?? meta.base_route;
    const actions = meta.actions ?? [];
    const softDeletes = Boolean(meta.soft_deletes);
    const rowCan = (record as any)?._can as RowPermissions | undefined;
    const rowActionVis = (record as any)?._actions as
        | Record<string, boolean>
        | undefined;

    const canEdit =
        actions.includes('edit') &&
        (rowCan?.update ?? true) &&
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
        (a) => a.scope !== 'bulk' && rowActionVis?.[a.key] !== false,
    );

    const executeCustomAction = (action: CustomActionConfig) => {
        const resolvedUrl = action.url.replace('{id}', String(record.id));
        const method = action.method ?? 'post';
        if (method === 'get') {
            router.get(resolvedUrl, { id: record.id }, { preserveScroll: true });
        } else {
            router.visit(resolvedUrl, {
                method: method as any,
                data: { id: record.id },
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
                                            action.label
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
                                        softDeletes
                                            ? `Move ${targetDisplay} to trash?`
                                            : `Delete ${targetDisplay}?`
                                    }
                                    description={
                                        softDeletes
                                            ? `This ${resourceName.toLowerCase()} will be moved to trash and can be restored later.`
                                            : 'This action cannot be undone.'
                                    }
                                    confirmLabel={
                                        softDeletes ? 'Move to Trash' : 'Delete'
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
                                                : renderShowValue(field)}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </CardContent>
                    </Card>
                ))}

                {children}
            </div>
        </>
    );
}
