import {
    FormField,
    evaluateVisibleWhen,
    formatDateInput,
    formatDateTimeLocal,
} from '@/components/crud/FormField';
import { PageHeader } from '@/components/crud/PageHeader';
import type { FieldConfig, ResourceFormProps } from '@/components/crud/types';
import { containsFile } from '@/components/crud/utils';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Head, router, useForm } from '@inertiajs/react';
import { AlertCircle, Loader2 } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

export type { ResourceFormProps };

export default function ResourceForm({
    meta,
    fields,
    record,
    mode,
    title,
    submitRoute,
    indexRoute,
    embedded = false,
    onSuccess,
    onCancel,
    children,
}: ResourceFormProps) {
    const resourceName = meta.resource_name ?? 'Record';
    const resourcePlural = meta.resource_plural ?? `${resourceName}s`;
    const pageTitle =
        title ??
        meta.title ??
        `${mode === 'create' ? 'Create' : 'Edit'} ${resourceName}`;
    const formSubtitle =
        mode === 'edit' && meta.record_title
            ? `Editing ${meta.record_title}`
            : undefined;

    const effectiveIndexRoute =
        indexRoute ?? meta.routes?.index ?? meta.base_route;
    const effectiveSubmitRoute =
        submitRoute ??
        (mode === 'edit'
            ? (meta.routes?.update ??
              (effectiveIndexRoute && record?.id !== undefined
                  ? `${effectiveIndexRoute}/${record.id}`
                  : undefined))
            : (meta.routes?.store ?? effectiveIndexRoute));

    // Build initial form data from fields + record
    const initialData: Record<string, any> = {};
    for (const field of fields) {
        if (
            field.type === 'repeater' ||
            field.type === 'tags' ||
            field.type === 'string-list'
        ) {
            initialData[field.key] = record?.[field.key] ?? field.default ?? [];
        } else if (field.type === 'key-value') {
            initialData[field.key] = record?.[field.key] ?? field.default ?? {};
        } else if (field.type === 'datetime') {
            const rawVal = record?.[field.key] ?? field.default ?? '';
            initialData[field.key] = formatDateTimeLocal(rawVal);
        } else if (field.type === 'date') {
            const rawVal = record?.[field.key] ?? field.default ?? '';
            initialData[field.key] = formatDateInput(rawVal);
        } else if (field.type === 'checkbox' || field.type === 'toggle') {
            const rawVal = record?.[field.key] ?? field.default ?? false;
            initialData[field.key] = Boolean(
                rawVal && rawVal !== '0' && rawVal !== 'false',
            );
        } else if (
            field.type === 'chunked-file' ||
            field.type === 'file' ||
            field.type === 'image'
        ) {
            initialData[field.key] = null;
        } else {
            initialData[field.key] = record?.[field.key] ?? field.default ?? '';
        }
    }

    const { data, setData, post, put, processing, errors, isDirty, transform } =
        useForm(initialData);

    const formRef = useRef<HTMLFormElement>(null);

    // Track concurrent chunked uploads by field key
    const [uploadingFields, setUploadingFields] = useState<Set<string>>(
        () => new Set(),
    );
    const isUploading = uploadingFields.size > 0;

    // Warn before closing tab when there are unsaved changes
    useEffect(() => {
        if (!isDirty || processing) return;
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () =>
            window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [isDirty, processing]);

    // Auto-scroll and focus the first invalid field when validation errors appear
    const errorEntries = Object.entries(errors);
    const errorCount = errorEntries.length;
    const errorSignature = errorEntries.map(([k, v]) => `${k}:${v}`).join('|');

    useEffect(() => {
        if (!errorSignature || !formRef.current) return;
        const firstInvalid = formRef.current.querySelector<HTMLElement>(
            '[aria-invalid="true"]',
        );
        if (firstInvalid) {
            firstInvalid.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
            });
            firstInvalid.focus({ preventScroll: true });
        }
    }, [errorSignature]);

    const handleUploadingChange = useCallback(
        (fieldKey: string, uploading: boolean) => {
            setUploadingFields((prev) => {
                const next = new Set(prev);
                if (uploading) {
                    next.add(fieldKey);
                } else {
                    next.delete(fieldKey);
                }
                return next;
            });
        },
        [],
    );

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (isUploading || processing || !effectiveSubmitRoute) {
            return;
        }

        // Recursively check for files (including inside repeater fields)
        const hasFiles = containsFile(data);

        const visitOptions = {
            preserveScroll: embedded,
            headers: embedded ? { 'X-Crud-Embedded': '1' } : undefined,
            onSuccess: () => {
                onSuccess?.();
            },
        };

        if (mode === 'create') {
            transform((currentData) => currentData);
            post(effectiveSubmitRoute, visitOptions);
        } else if (mode === 'edit') {
            if (hasFiles) {
                transform((currentData) => ({
                    ...currentData,
                    _method: 'put',
                }));
                post(effectiveSubmitRoute, visitOptions);
            } else {
                transform((currentData) => currentData);
                put(effectiveSubmitRoute, visitOptions);
            }
        }
    };

    const handleFieldChange = (key: string, value: any) => {
        setData(key as any, value);
    };

    const handleCancel = () => {
        if (isDirty && !processing) {
            const confirmed = window.confirm(
                'You have unsaved changes. Are you sure you want to discard them?',
            );
            if (!confirmed) return;
        }

        if (onCancel) {
            onCancel();
            return;
        }
        if (effectiveIndexRoute) {
            router.visit(effectiveIndexRoute);
        } else {
            window.history.back();
        }
    };

    const useTwoColGrid =
        meta.form_columns === 2 || fields.some((f) => f.col_span !== undefined);
    const hasSections = fields.some((f) => Boolean(f.section));

    const getVisibleFields = (candidateFields: FieldConfig[]) =>
        candidateFields.filter(
            (field) =>
                field.type !== 'hidden' &&
                evaluateVisibleWhen(field.visible_when, data),
        );

    const renderFieldGrid = (
        sectionFields: FieldConfig[],
        forceCols?: 1 | 2,
    ) => {
        const visible = getVisibleFields(sectionFields);
        const isTwoCol =
            forceCols === 2 ||
            (forceCols === undefined &&
                (useTwoColGrid ||
                    visible.some((f) => f.col_span !== undefined)));

        return (
            <div
                className={cn(
                    isTwoCol
                        ? 'grid grid-cols-1 gap-5 md:grid-cols-2'
                        : 'space-y-5',
                )}
            >
                {visible.map((field) => (
                    <div
                        key={field.key}
                        className={
                            isTwoCol && field.col_span === 2
                                ? 'md:col-span-2'
                                : undefined
                        }
                    >
                        <FormField
                            field={field}
                            value={data[field.key]}
                            error={errors[field.key as keyof typeof errors]}
                            errors={errors}
                            allValues={data}
                            onChange={handleFieldChange}
                            onUploadingChange={handleUploadingChange}
                        />
                    </div>
                ))}
            </div>
        );
    };

    // Build section buckets when sections are configured, omitting completely hidden sections
    const sectionGroups: {
        key: string;
        title: string;
        description?: string;
        columns?: 1 | 2;
        fields: FieldConfig[];
    }[] = [];

    if (hasSections) {
        const bucketMap = new Map<string, FieldConfig[]>();
        for (const field of fields) {
            const secKey = field.section || 'General';
            if (!bucketMap.has(secKey)) bucketMap.set(secKey, []);
            bucketMap.get(secKey)!.push(field);
        }
        bucketMap.forEach((secFields, secKey) => {
            if (getVisibleFields(secFields).length === 0) return;
            const secCfg = meta.form_sections?.[secKey];
            sectionGroups.push({
                key: secKey,
                title: secCfg?.title ?? secKey,
                description: secCfg?.description,
                columns: secCfg?.columns,
                fields: secFields,
            });
        });
    }

    const formBody = (
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-6" noValidate>
            {errorCount > 1 && (
                <div
                    role="alert"
                    aria-live="assertive"
                    className="border-destructive/40 bg-destructive/10 text-destructive flex items-start gap-2.5 rounded-lg border p-3.5 text-sm"
                >
                    <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                    />
                    <div className="space-y-0.5">
                        <p className="font-medium">
                            Please fix {errorCount} validation{' '}
                            {errorCount === 1 ? 'error' : 'errors'} below.
                        </p>
                    </div>
                </div>
            )}

            {hasSections ? (
                <div className="space-y-6">
                    {sectionGroups.map((sec) => (
                        <Card key={sec.key}>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">
                                    {sec.title}
                                </CardTitle>
                                {sec.description && (
                                    <CardDescription>
                                        {sec.description}
                                    </CardDescription>
                                )}
                            </CardHeader>
                            <CardContent>
                                {renderFieldGrid(sec.fields, sec.columns)}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            ) : embedded ? (
                renderFieldGrid(fields)
            ) : (
                <Card>
                    <CardContent className="pt-6">
                        {renderFieldGrid(fields)}
                    </CardContent>
                </Card>
            )}

            {children}

            <div className="flex flex-col justify-between gap-3 pt-2 sm:flex-row sm:items-center">
                {isUploading ? (
                    <p
                        role="status"
                        aria-live="polite"
                        className="flex animate-pulse items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400"
                    >
                        <span
                            className="inline-block h-2 w-2 rounded-full bg-amber-500"
                            aria-hidden="true"
                        />
                        File upload in progress. Please wait for upload to
                        complete before saving.
                    </p>
                ) : (
                    <div />
                )}

                <div className="flex justify-end gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={processing || isUploading}
                        onClick={handleCancel}
                        className="cursor-pointer"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        disabled={processing || isUploading}
                        aria-busy={processing || isUploading}
                        className="cursor-pointer"
                    >
                        {(processing || isUploading) && (
                            <Loader2
                                className="mr-1.5 h-4 w-4 animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {isUploading
                            ? 'Uploading…'
                            : processing
                              ? 'Saving…'
                              : mode === 'create'
                                ? `Create ${resourceName}`
                                : `Update ${resourceName}`}
                    </Button>
                </div>
            </div>
        </form>
    );

    if (embedded) {
        return formBody;
    }

    return (
        <>
            <Head title={pageTitle} />
            <div
                className={cn(
                    'mx-auto flex w-full flex-1 flex-col gap-6 p-4 sm:p-6',
                    useTwoColGrid ? 'max-w-5xl' : 'max-w-3xl',
                )}
            >
                <PageHeader
                    title={pageTitle}
                    description={formSubtitle}
                    backHref={effectiveIndexRoute}
                    backLabel={`Back to ${resourcePlural}`}
                />
                {formBody}
            </div>
        </>
    );
}
