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
    selectedItems?: Record<string, unknown>[];
    variant?: 'inline' | 'floating';
    floatingBottomClass?: string;
    resourceLabel?: string;
    softDeletes?: boolean;
    onClear?: () => void;
    onDelete?: () => void;
    deleteConfirm?: ConfirmConfig | null;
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
    selectedItems,
    variant = 'inline',
    floatingBottomClass,
    resourceLabel,
    softDeletes = false,
    onClear,
    onDelete,
    deleteConfirm,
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
    const [confirmOpen, setConfirmOpen] = useState(false);

    // Interruptible enter/exit lifecycle: retain last non-zero count during exit
    // so the badge never flashes "0 selected" while gliding out.
    const isActive = selectedCount > 0;
    const [mounted, setMounted] = useState(isActive);
    const [visible, setVisible] = useState(isActive);
    const [displayCount, setDisplayCount] = useState(selectedCount);

    useEffect(() => {
        if (selectedCount > 0) {
            setDisplayCount(selectedCount);
        }
    }, [selectedCount]);

    useEffect(() => {
        if (isActive) {
            setMounted(true);
            let raf2 = 0;
            const raf1 = window.requestAnimationFrame(() => {
                raf2 = window.requestAnimationFrame(() => {
                    setVisible(true);
                });
            });
            return () => {
                window.cancelAnimationFrame(raf1);
                if (raf2) window.cancelAnimationFrame(raf2);
            };
        }

        setVisible(false);
        const timer = window.setTimeout(() => {
            setMounted(false);
        }, 240);
        return () => window.clearTimeout(timer);
    }, [isActive]);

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

    if (!mounted && !confirmOpen && !pendingConfirm) return null;

    const shownCount = isActive ? selectedCount : displayCount;
    const recordNoun =
        resourceLabel ?? (shownCount === 1 ? 'record' : 'records');
    const isFloating = variant === 'floating';

    const singleSelectedRecord =
        selectedCount === 1 && selectedItems?.length === 1
            ? selectedItems[0]
            : null;

    const resolvedDeleteConfirmText = (() => {
        if (!deleteConfirm) return null;
        const resolved = resolveConfirmText(
            deleteConfirm,
            singleSelectedRecord,
        );
        if (resolved) return resolved;
        if (deleteConfirm.confirm_field || deleteConfirm.confirmField) {
            return 'DELETE';
        }
        return null;
    })();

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
            aria-hidden={!visible}
            data-state={visible ? 'open' : 'closed'}
            className={cn(
                'flex flex-wrap items-center gap-2 transition-[transform,translate,scale,opacity] ease-[cubic-bezier(0.23,1,0.32,1)] will-change-[transform,translate,scale,opacity]',
                isFloating
                    ? cn(
                          'bg-background/95 supports-[backdrop-filter]:bg-background/85 max-w-full rounded-xl border px-3 py-2 shadow-lg backdrop-blur-md duration-250',
                          visible
                              ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                              : 'pointer-events-none translate-y-full scale-[0.97] opacity-0 motion-reduce:translate-y-0 motion-reduce:scale-100',
                      )
                    : cn(
                          'bg-muted rounded-md border p-2 duration-200',
                          visible
                              ? 'pointer-events-auto translate-y-0 opacity-100'
                              : 'pointer-events-none -translate-y-2 opacity-0 motion-reduce:translate-y-0',
                      ),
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
                                {shownCount}
                            </span>
                            <span>selected</span>
                        </>
                    ) : (
                        `${shownCount} selected`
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
                    title={
                        deleteConfirm?.title ??
                        (softDeletes
                            ? `Move ${shownCount} selected ${recordNoun} to trash?`
                            : `Delete ${shownCount} selected ${recordNoun}?`)
                    }
                    description={
                        deleteConfirm?.description ??
                        (softDeletes
                            ? `The selected ${recordNoun} will be moved to trash and can be restored later.`
                            : `This will remove the selected ${recordNoun}. This action cannot be undone.`)
                    }
                    confirmLabel={
                        deleteConfirm?.confirmLabel ??
                        deleteConfirm?.confirm_label ??
                        (softDeletes ? 'Move to Trash' : 'Delete')
                    }
                    confirmText={resolvedDeleteConfirmText}
                    confirmPlaceholder={
                        deleteConfirm?.confirm_placeholder ??
                        deleteConfirm?.confirmPlaceholder ??
                        undefined
                    }
                    warning={deleteConfirm?.warning ?? undefined}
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
                        `Permanently delete ${shownCount} ${recordNoun}?`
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
                                                    setConfirmOpen(true);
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
                                `${action.label} (${shownCount} selected)?`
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
            {mounted &&
                (isFloating ? (
                    <div
                        className={cn(
                            'pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4',
                            floatingBottomClass ?? 'bottom-4',
                        )}
                    >
                        {toolbarContent}
                    </div>
                ) : (
                    toolbarContent
                ))}

            {pendingConfirm && (
                <ConfirmDialog
                    open={confirmOpen}
                    onOpenChange={setConfirmOpen}
                    title={
                        pendingConfirm.action.confirm?.title ??
                        `${pendingConfirm.action.label}${pendingConfirm.option ? `: ${pendingConfirm.option.label}` : ''} (${shownCount} selected)?`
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
