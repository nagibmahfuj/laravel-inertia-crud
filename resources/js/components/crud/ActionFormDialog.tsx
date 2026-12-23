import { FormField } from '@/components/crud/FormField';
import type { CustomActionConfig, FieldConfig } from '@/components/crud/types';
import { containsFile } from '@/components/crud/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useForm } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';

export interface ActionFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    action: CustomActionConfig | null;
    targetId?: string | number | null;
    selectedIds?: (string | number)[];
    recordLabel?: string | null;
    onSuccess?: () => void;
}

function buildInitialFieldData(fields: FieldConfig[]): Record<string, any> {
    const data: Record<string, any> = {};
    for (const field of fields) {
        if (field.default !== undefined) {
            data[field.key] = field.default;
        } else if (field.type === 'toggle' || field.type === 'checkbox') {
            data[field.key] = false;
        } else if (
            field.type === 'tags' ||
            field.type === 'repeater' ||
            field.type === 'options-builder' ||
            (field.type === 'select' && field.multiple)
        ) {
            data[field.key] = [];
        } else if (field.type === 'key-value') {
            data[field.key] = {};
        } else {
            data[field.key] = '';
        }
    }
    return data;
}

export function ActionFormDialog({
    open,
    onOpenChange,
    action,
    targetId,
    selectedIds,
    recordLabel,
    onSuccess,
}: ActionFormDialogProps) {
    const idPrefix = useId();
    // Retain last non-null action payload during close so Radix Dialog plays
    // its smooth exit animation instead of unmounting instantly.
    const [retained, setRetained] = useState<{
        action: CustomActionConfig;
        targetId?: string | number | null;
        selectedIds?: (string | number)[];
        recordLabel?: string | null;
    } | null>(
        action
            ? { action, targetId, selectedIds, recordLabel }
            : null,
    );

    useEffect(() => {
        if (action) {
            setRetained({ action, targetId, selectedIds, recordLabel });
        }
    }, [action, targetId, selectedIds, recordLabel]);

    const activeAction = action ?? retained?.action ?? null;
    const activeTargetId = action ? targetId : retained?.targetId;
    const activeSelectedIds = action ? selectedIds : retained?.selectedIds;
    const activeRecordLabel = action ? recordLabel : retained?.recordLabel;

    const fields = useMemo(
        () => activeAction?.fields ?? [],
        [activeAction?.fields],
    );
    const [uploadingKeys, setUploadingKeys] = useState<Set<string>>(
        () => new Set(),
    );

    const { data, setData, post, put, patch, delete: destroy, processing, errors, clearErrors } =
        useForm<Record<string, any>>({});

    // Re-initialize form defaults whenever the modal opens for an action
    useEffect(() => {
        if (!open || !activeAction) return;

        const nextData = buildInitialFieldData(fields);
        if (
            activeAction.scope === 'row' &&
            activeTargetId !== undefined &&
            activeTargetId !== null
        ) {
            nextData.id = activeTargetId;
        } else if (
            activeAction.scope === 'bulk' &&
            activeSelectedIds &&
            activeSelectedIds.length > 0
        ) {
            nextData.ids = activeSelectedIds;
        }

        setData(nextData);
        clearErrors();
        setUploadingKeys(new Set());
    }, [open, activeAction?.key, activeTargetId, activeSelectedIds?.length]);

    const handleUploadingChange = useCallback(
        (key: string, isUploading: boolean) => {
            setUploadingKeys((prev) => {
                const next = new Set(prev);
                if (isUploading) next.add(key);
                else next.delete(key);
                return next;
            });
        },
        [],
    );

    if (!activeAction) return null;

    const isUploading = uploadingKeys.size > 0;
    const isTwoCol =
        activeAction.modal_columns === 2 || fields.some((f) => f.col_span === 2);

    const resolvedUrl =
        activeTargetId !== undefined && activeTargetId !== null
            ? activeAction.url.replace('{id}', String(activeTargetId))
            : activeAction.url;

    const modalTitle =
        activeAction.modal_title ??
        (activeRecordLabel
            ? `${activeAction.label} — ${activeRecordLabel}`
            : activeAction.label);
    const modalDescription =
        activeAction.modal_description ??
        (activeAction.scope === 'bulk' && activeSelectedIds?.length
            ? `Complete the fields below to run "${activeAction.label}" on ${activeSelectedIds.length} selected ${activeSelectedIds.length === 1 ? 'record' : 'records'}.`
            : `Complete the fields below and submit to run "${activeAction.label}".`);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (processing || isUploading) return;

        const forceFormData = containsFile(data);
        const options = {
            forceFormData,
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
                onSuccess?.();
            },
        };

        const method = activeAction.method ?? 'post';
        if (method === 'put') {
            put(resolvedUrl, options);
        } else if (method === 'patch') {
            patch(resolvedUrl, options);
        } else if (method === 'delete') {
            destroy(resolvedUrl, options);
        } else {
            post(resolvedUrl, options);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!processing && !isUploading) {
                    onOpenChange(next);
                }
            }}
        >
            <DialogContent
                className={cn(
                    'max-h-[90vh] overflow-y-auto',
                    isTwoCol ? 'sm:max-w-2xl' : 'sm:max-w-lg',
                )}
            >
                <DialogHeader>
                    <div className="flex flex-wrap items-center gap-2">
                        <DialogTitle>{modalTitle}</DialogTitle>
                        {activeAction.scope === 'bulk' &&
                            activeSelectedIds &&
                            activeSelectedIds.length > 0 && (
                                <Badge variant="secondary" className="tabular-nums">
                                    {activeSelectedIds.length} selected
                                </Badge>
                            )}
                    </div>
                    <DialogDescription>{modalDescription}</DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 pt-1">
                    <div
                        className={cn(
                            'grid gap-4',
                            isTwoCol
                                ? 'grid-cols-1 sm:grid-cols-2'
                                : 'grid-cols-1',
                        )}
                    >
                        {fields.map((field) => (
                            <div
                                key={field.key}
                                className={
                                    isTwoCol && field.col_span === 2
                                        ? 'sm:col-span-2'
                                        : undefined
                                }
                            >
                                <FormField
                                    field={field}
                                    idPrefix={`${idPrefix}-${activeAction.key}`}
                                    value={data[field.key]}
                                    error={errors[field.key]}
                                    errors={errors}
                                    allValues={data}
                                    onChange={(k, v) => setData(k, v)}
                                    onUploadingChange={handleUploadingChange}
                                />
                            </div>
                        ))}
                    </div>

                    <DialogFooter className="pt-2">
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={processing || isUploading}
                                className="cursor-pointer"
                            >
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button
                            type="submit"
                            variant={
                                activeAction.variant === 'destructive'
                                    ? 'destructive'
                                    : 'default'
                            }
                            disabled={processing || isUploading}
                            className="cursor-pointer"
                        >
                            {(processing || isUploading) && (
                                <Loader2
                                    className="mr-2 h-4 w-4 animate-spin"
                                    aria-hidden="true"
                                />
                            )}
                            {isUploading
                                ? 'Uploading…'
                                : processing
                                  ? 'Submitting…'
                                  : (activeAction.submit_label ?? activeAction.label)}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
