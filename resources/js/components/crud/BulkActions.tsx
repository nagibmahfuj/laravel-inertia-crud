import { ConfirmDialog } from '@/components/crud/ConfirmDialog';
import { resolveLucideIcon } from '@/components/crud/icon-map';
import type {
    ActionOptionConfig,
    ConfirmConfig,
    CustomActionConfig,
} from '@/components/crud/types';
import { resolveConfirmText } from '@/components/crud/utils';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { ChevronDown, Download, RotateCcw, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface BulkActionsProps {
    selectedCount: number;
    variant?: 'inline' | 'floating';
    resourceLabel?: string;
    onClear?: () => void;
    onDelete?: () => void;
    onRestore?: () => void;
    onForceDelete?: () => void;
    forceDeleteConfirm?: ConfirmConfig | false | null;
    onExport?: () => void;
    customActions?: CustomActionConfig[];
    onCustomAction?: (
        action: CustomActionConfig,
        extraPayload?: Record<string, any>,
    ) => void;
    children?: React.ReactNode;
}

interface PendingBulkConfirm {
    action: CustomActionConfig;
    option?: ActionOptionConfig;
}

export function BulkActions({
    selectedCount,
    variant = 'inline',
    resourceLabel,
    onClear,
    onDelete,
    onRestore,
    onForceDelete,
    forceDeleteConfirm,
    onExport,
    customActions,
    onCustomAction,
    children,
}: BulkActionsProps) {
    const [pendingConfirm, setPendingConfirm] =
        useState<PendingBulkConfirm | null>(null);

    // Clear selection on Escape when no Radix dialog or dropdown menu is currently open
    useEffect(() => {
        if (selectedCount === 0 || !onClear) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || e.defaultPrevented) return;
            if (document.querySelector('[role="dialog"], [role="menu"]')) {
                return;
            }
            onClear();
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [selectedCount, onClear]);

    if (selectedCount === 0) return null;

    const recordNoun =
        resourceLabel ?? (selectedCount === 1 ? 'record' : 'records');
    const isFloating = variant === 'floating';

    const resolvedForceConfirm =
        forceDeleteConfirm === false
            ? null
            : (forceDeleteConfirm ?? {
                  confirm_text: 'DELETE',
                  warning:
                      'Permanently deleted records and uploaded files cannot be recovered.',
              });

    const toolbarContent = (
        <div
            role="toolbar"
            aria-label="Bulk actions"
            aria-live="polite"
            className={cn(
                'flex flex-wrap items-center gap-2',
                isFloating
                    ? 'bg-background/95 supports-[backdrop-filter]:bg-background/85 pointer-events-auto max-w-full rounded-xl border px-3 py-2 shadow-lg backdrop-blur-md'
                    : 'bg-muted rounded-md border p-2',
            )}
        >
            <div className="flex items-center gap-1.5">
                {onClear && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={onClear}
                        title="Clear selection (Esc)"
                        aria-label="Clear selection"
                        className="h-7 w-7 cursor-pointer"
                    >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                )}
                <span className="px-1 text-sm font-medium whitespace-nowrap tabular-nums">
                    {isFloating ? (
                        <>
                            <span className="bg-primary text-primary-foreground mr-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold">
                                {selectedCount}
                            </span>
                            <span>selected</span>
                        </>
                    ) : (
                        `${selectedCount} selected`
                    )}
                </span>
            </div>

            <div className="bg-border h-4 w-px shrink-0" aria-hidden="true" />

            {onRestore && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onRestore}
                    className="h-8 cursor-pointer"
                >
                    <RotateCcw
                        className="mr-1.5 h-3.5 w-3.5"
                        aria-hidden="true"
                    />
                    Restore
                </Button>
            )}

            {onDelete && (
                <ConfirmDialog
                    trigger={
                        <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            className="h-8 cursor-pointer"
                        >
                            <Trash2
                                className="mr-1.5 h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                            Delete
                        </Button>
                    }
                    title={`Delete ${selectedCount} selected ${recordNoun}?`}
                    description={`This will remove the selected ${recordNoun}.`}
                    confirmLabel="Delete"
                    onConfirm={onDelete}
                />
            )}

            {onForceDelete && (
                <ConfirmDialog
                    trigger={
                        <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            className="h-8 cursor-pointer"
                        >
                            <Trash2
                                className="mr-1.5 h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                            Delete Permanently
                        </Button>
                    }
                    title={
                        resolvedForceConfirm?.title ??
                        `Permanently delete ${selectedCount} ${recordNoun}?`
                    }
                    description={
                        resolvedForceConfirm?.description ??
                        'This action cannot be undone and will delete associated files.'
                    }
                    confirmLabel={
                        resolvedForceConfirm?.confirmLabel ??
                        resolvedForceConfirm?.confirm_label ??
                        'Delete Permanently'
                    }
                    confirmText={resolveConfirmText(resolvedForceConfirm)}
                    confirmPlaceholder={
                        resolvedForceConfirm?.confirm_placeholder ??
                        resolvedForceConfirm?.confirmPlaceholder ??
                        undefined
                    }
                    warning={resolvedForceConfirm?.warning ?? undefined}
                    onConfirm={onForceDelete}
                />
            )}

            {onExport && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onExport}
                    className="h-8 cursor-pointer"
                >
                    <Download
                        className="mr-1.5 h-3.5 w-3.5"
                        aria-hidden="true"
                    />
                    Export
                </Button>
            )}

            {customActions?.map((action) => {
                const Icon = resolveLucideIcon(action.icon);
                const hasFields =
                    Array.isArray(action.fields) && action.fields.length > 0;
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
                                    className="h-8 cursor-pointer gap-1.5"
                                >
                                    {Icon && (
                                        <Icon
                                            className="h-3.5 w-3.5"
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
                            <DropdownMenuContent
                                align="center"
                                side={isFloating ? 'top' : 'bottom'}
                            >
                                {action.options!.map((opt) => {
                                    const OptIcon = resolveLucideIcon(opt.icon);
                                    return (
                                        <DropdownMenuItem
                                            key={opt.value}
                                            className="cursor-pointer gap-2"
                                            onSelect={() => {
                                                if (action.confirm) {
                                                    setPendingConfirm({
                                                        action,
                                                        option: opt,
                                                    });
                                                } else {
                                                    onCustomAction?.(action, {
                                                        value: opt.value,
                                                    });
                                                }
                                            }}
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

                const triggerBtn = (
                    <Button
                        key={action.key}
                        type="button"
                        variant={action.variant ?? 'outline'}
                        size="sm"
                        className="h-8 cursor-pointer"
                        onClick={
                            !hasFields && action.confirm
                                ? undefined
                                : () => onCustomAction?.(action)
                        }
                    >
                        {Icon && (
                            <Icon
                                className="mr-1.5 h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                        )}
                        {action.label}
                    </Button>
                );

                if (!hasFields && action.confirm) {
                    return (
                        <ConfirmDialog
                            key={action.key}
                            trigger={triggerBtn}
                            title={
                                action.confirm.title ??
                                `${action.label} (${selectedCount} selected)?`
                            }
                            description={
                                action.confirm.description ??
                                'Are you sure you want to run this action?'
                            }
                            confirmLabel={
                                action.confirm.confirmLabel ??
                                action.confirm.confirm_label ??
                                action.label
                            }
                            confirmText={resolveConfirmText(action.confirm)}
                            confirmPlaceholder={
                                action.confirm.confirm_placeholder ??
                                action.confirm.confirmPlaceholder ??
                                undefined
                            }
                            warning={action.confirm.warning ?? undefined}
                            variant={
                                action.variant === 'destructive'
                                    ? 'destructive'
                                    : 'default'
                            }
                            onConfirm={() => onCustomAction?.(action)}
                        />
                    );
                }

                return triggerBtn;
            })}

            {children}
        </div>
    );

    return (
        <>
            {isFloating ? (
                <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
                    {toolbarContent}
                </div>
            ) : (
                toolbarContent
            )}

            {pendingConfirm && (
                <ConfirmDialog
                    open={true}
                    onOpenChange={(open) => {
                        if (!open) setPendingConfirm(null);
                    }}
                    title={
                        pendingConfirm.action.confirm?.title ??
                        `${pendingConfirm.action.label}${pendingConfirm.option ? `: ${pendingConfirm.option.label}` : ''} (${selectedCount} selected)?`
                    }
                    description={
                        pendingConfirm.action.confirm?.description ??
                        'Are you sure you want to apply this update to the selected records?'
                    }
                    confirmLabel={
                        pendingConfirm.action.confirm?.confirmLabel ??
                        pendingConfirm.action.confirm?.confirm_label ??
                        pendingConfirm.action.label
                    }
                    confirmText={resolveConfirmText(
                        pendingConfirm.action.confirm,
                    )}
                    confirmPlaceholder={
                        pendingConfirm.action.confirm?.confirm_placeholder ??
                        pendingConfirm.action.confirm?.confirmPlaceholder ??
                        undefined
                    }
                    warning={pendingConfirm.action.confirm?.warning ?? undefined}
                    variant={
                        pendingConfirm.action.variant === 'destructive'
                            ? 'destructive'
                            : 'default'
                    }
                    onConfirm={() => {
                        onCustomAction?.(
                            pendingConfirm.action,
                            pendingConfirm.option
                                ? { value: pendingConfirm.option.value }
                                : undefined,
                        );
                    }}
                />
            )}
        </>
    );
}
