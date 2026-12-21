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
    const fields = useMemo(() => action?.fields ?? [], [action?.fields]);
    const [uploadingKeys, setUploadingKeys] = useState<Set<string>>(
        () => new Set(),
    );

    const { data, setData, post, put, patch, delete: destroy, processing, errors, clearErrors } =
        useForm<Record<string, any>>({});

    // Re-initialize form defaults whenever the modal opens for an action
    useEffect(() => {
        if (!open || !action) return;

        const nextData = buildInitialFieldData(fields);
        if (action.scope === 'row' && targetId !== undefined && targetId !== null) {
            nextData.id = targetId;
        } else if (action.scope === 'bulk' && selectedIds && selectedIds.length > 0) {
            nextData.ids = selectedIds;
        }

        setData(nextData);
        clearErrors();
        setUploadingKeys(new Set());
    }, [open, action?.key, targetId, selectedIds?.length]);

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

    if (!action) return null;

    const isUploading = uploadingKeys.size > 0;
    const isTwoCol =
        action.modal_columns === 2 || fields.some((f) => f.col_span === 2);

    const resolvedUrl =
        targetId !== undefined && targetId !== null
            ? action.url.replace('{id}', String(targetId))
            : action.url;

    const modalTitle =
        action.modal_title ??
        (recordLabel ? `${action.label} — ${recordLabel}` : action.label);
    const modalDescription =
        action.modal_description ??
        (action.scope === 'bulk' && selectedIds?.length
            ? `Complete the fields below to run "${action.label}" on ${selectedIds.length} selected ${selectedIds.length === 1 ? 'record' : 'records'}.`
            : `Complete the fields below and submit to run "${action.label}".`);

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

        const method = action.method ?? 'post';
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
                        {action.scope === 'bulk' &&
                            selectedIds &&
                            selectedIds.length > 0 && (
                                <Badge variant="secondary" className="tabular-nums">
                                    {selectedIds.length} selected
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
                                    idPrefix={`${idPrefix}-${action.key}`}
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
                                action.variant === 'destructive'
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
                                  : (action.submit_label ?? action.label)}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
