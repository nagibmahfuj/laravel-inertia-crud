import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';

export interface ConfirmDialogProps {
    trigger?: React.ReactNode;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    title?: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: 'default' | 'destructive';
    confirmText?: string | null;
    confirmPlaceholder?: string;
    warning?: string | null;
    onConfirm: () => void | Promise<void>;
    loading?: boolean;
}

export function ConfirmDialog({
    trigger,
    open: controlledOpen,
    onOpenChange,
    title = 'Are you sure?',
    description = 'This action cannot be undone.',
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    variant = 'destructive',
    confirmText,
    confirmPlaceholder,
    warning,
    onConfirm,
    loading = false,
}: ConfirmDialogProps) {
    const [internalOpen, setInternalOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [typedValue, setTypedValue] = useState('');
    const confirmInputId = useId();

    const isControlled = controlledOpen !== undefined;
    const isOpen = isControlled ? controlledOpen : internalOpen;
    const isBusy = loading || pending;

    const requiredText =
        confirmText && confirmText.trim() !== '' ? confirmText.trim() : null;
    const isMatch =
        requiredText === null || typedValue.trim() === requiredText;

    const setOpen = (next: boolean) => {
        if (!isControlled) {
            setInternalOpen(next);
        }
        onOpenChange?.(next);
    };

    useEffect(() => {
        if (!isOpen) {
            setTypedValue('');
        }
    }, [isOpen]);

    const handleConfirm = async () => {
        if (isBusy || !isMatch) return;
        try {
            setPending(true);
            await onConfirm();
            setOpen(false);
        } finally {
            setPending(false);
        }
    };

    return (
        <Dialog
            open={isOpen}
            onOpenChange={(next) => {
                if (!isBusy) setOpen(next);
            }}
        >
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>

                {(warning || requiredText) && (
                    <div className="space-y-4 py-1">
                        {warning && (
                            <div
                                role="alert"
                                className="border-destructive/40 bg-destructive/10 text-destructive flex items-start gap-2.5 rounded-md border p-3 text-xs leading-relaxed"
                            >
                                <AlertTriangle
                                    className="mt-0.5 h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                />
                                <span>{warning}</span>
                            </div>
                        )}

                        {requiredText && (
                            <div className="flex flex-col gap-2.5">
                                <Label
                                    htmlFor={confirmInputId}
                                    className="text-muted-foreground block text-xs leading-relaxed font-normal"
                                >
                                    Type{' '}
                                    <code className="bg-muted text-foreground rounded px-1.5 py-0.5 font-mono font-semibold">
                                        {requiredText}
                                    </code>{' '}
                                    to confirm.
                                </Label>
                                <Input
                                    id={confirmInputId}
                                    name="confirm_text"
                                    type="text"
                                    value={typedValue}
                                    onChange={(e) =>
                                        setTypedValue(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                        if (
                                            e.key === 'Enter' &&
                                            isMatch &&
                                            !isBusy
                                        ) {
                                            e.preventDefault();
                                            handleConfirm();
                                        }
                                    }}
                                    placeholder={
                                        confirmPlaceholder ?? requiredText
                                    }
                                    autoComplete="off"
                                    spellCheck={false}
                                    disabled={isBusy}
                                />
                            </div>
                        )}
                    </div>
                )}

                <DialogFooter>
                    <DialogClose asChild>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={isBusy}
                            className="cursor-pointer"
                        >
                            {cancelLabel}
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        variant={variant}
                        onClick={handleConfirm}
                        disabled={isBusy || !isMatch}
                        className="cursor-pointer"
                    >
                        {isBusy && (
                            <Loader2
                                className="mr-2 h-4 w-4 animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {isBusy ? 'Processing…' : confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
