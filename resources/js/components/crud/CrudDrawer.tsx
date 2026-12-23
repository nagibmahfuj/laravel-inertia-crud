import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

export interface CrudDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description?: string;
    side?: 'right' | 'left';
    widthClass?: string;
    footer?: React.ReactNode;
    children: React.ReactNode;
}

const FOCUSABLE_SELECTOR = [
    'a[href]',
    'area[href]',
    'button:not([disabled]):not([tabindex="-1"])',
    'input:not([disabled]):not([type="hidden"]):not([tabindex="-1"])',
    'select:not([disabled]):not([tabindex="-1"])',
    'textarea:not([disabled]):not([tabindex="-1"])',
    '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Accessible slide-over drawer with body scroll lock, keyboard focus trap,
 * return-focus-to-trigger on close, nested-overlay-aware Escape dismissal,
 * and interruptible Tailwind v4 slide transitions (`cubic-bezier(0.32, 0.72, 0, 1)`).
 */
export function CrudDrawer({
    open,
    onOpenChange,
    title,
    description,
    side = 'right',
    widthClass = 'max-w-xl',
    footer,
    children,
}: CrudDrawerProps) {
    const titleId = useId();
    const descriptionId = useId();
    const panelRef = useRef<HTMLDivElement>(null);
    const previouslyFocusedRef = useRef<HTMLElement | null>(null);

    const [mounted, setMounted] = useState(open);
    const [visible, setVisible] = useState(false);

    // Phase 1: Mount immediately on open; delay unmount until exit slide finishes
    useEffect(() => {
        if (open) {
            setMounted(true);
            return;
        }

        setVisible(false);
        const timer = window.setTimeout(() => {
            setMounted(false);
        }, 380);
        return () => window.clearTimeout(timer);
    }, [open]);

    // Phase 2: Once panel is actually committed in the DOM, force a layout reflow
    // at its off-screen position and wait a painted frame before sliding in.
    useEffect(() => {
        if (!open || !mounted) return;

        let raf2 = 0;
        if (panelRef.current) {
            void panelRef.current.getBoundingClientRect();
        }
        const raf1 = window.requestAnimationFrame(() => {
            raf2 = window.requestAnimationFrame(() => {
                setVisible(true);
            });
        });

        return () => {
            window.cancelAnimationFrame(raf1);
            if (raf2) window.cancelAnimationFrame(raf2);
        };
    }, [open, mounted]);

    // Lock body scroll & capture/restore focus around drawer open lifecycle
    useEffect(() => {
        if (!open) return;

        previouslyFocusedRef.current =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const focusTimer = window.setTimeout(() => {
            const panel = panelRef.current;
            if (!panel) return;
            if (panel.contains(document.activeElement)) return;
            const firstFocusable = panel.querySelector(
                FOCUSABLE_SELECTOR,
            ) as HTMLElement | null;
            (firstFocusable ?? panel).focus({ preventScroll: true });
        }, 120);

        return () => {
            window.clearTimeout(focusTimer);
            document.body.style.overflow = prevOverflow;
            const opener = previouslyFocusedRef.current;
            if (opener && document.contains(opener)) {
                opener.focus({ preventScroll: true });
            }
        };
    }, [open]);

    // Keyboard handling: Escape dismissal + focus trap (respects nested Radix overlays)
    useEffect(() => {
        if (!open) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.defaultPrevented) return;

            const hasNestedOverlay = Boolean(
                document.querySelector(
                    '[data-slot="dialog-content"], [data-slot="popover-content"], [data-slot="select-content"], [role="menu"]',
                ),
            );

            if (e.key === 'Escape') {
                if (hasNestedOverlay) return;
                e.preventDefault();
                onOpenChange(false);
                return;
            }

            if (e.key === 'Tab' && !hasNestedOverlay) {
                const panel = panelRef.current;
                if (!panel) return;

                const focusables = Array.from(
                    panel.querySelectorAll(FOCUSABLE_SELECTOR),
                ).filter(
                    (el): el is HTMLElement =>
                        el instanceof HTMLElement && el.offsetParent !== null,
                );

                if (focusables.length === 0) {
                    e.preventDefault();
                    panel.focus();
                    return;
                }

                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                const active = document.activeElement;

                if (e.shiftKey) {
                    if (active === first || !panel.contains(active)) {
                        e.preventDefault();
                        last.focus();
                    }
                } else if (active === last || !panel.contains(active)) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [open, onOpenChange]);

    if (!mounted) return null;

    const isLeft = side === 'left';

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            data-state={visible ? 'open' : 'closed'}
            className={cn(
                'fixed inset-0 z-50',
                !visible && 'pointer-events-none',
            )}
        >
            <div
                className={cn(
                    'fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
                    visible ? 'opacity-100' : 'opacity-0',
                )}
                aria-hidden="true"
                onClick={() => onOpenChange(false)}
            />
            <div
                ref={panelRef}
                tabIndex={-1}
                className={cn(
                    'bg-background fixed inset-y-0 z-10 flex h-full w-full flex-col shadow-xl outline-none transition-[transform,translate,opacity] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)] will-change-[transform,translate] motion-reduce:duration-200',
                    isLeft ? 'left-0 border-r' : 'right-0 border-l',
                    widthClass,
                    visible
                        ? 'translate-x-0 opacity-100'
                        : cn(
                              isLeft ? '-translate-x-full' : 'translate-x-full',
                              'opacity-100 motion-reduce:translate-x-0 motion-reduce:opacity-0',
                          ),
                )}
            >
                <div className="flex shrink-0 items-start justify-between gap-4 border-b px-6 py-4">
                    <div className="min-w-0 space-y-1">
                        <h2
                            id={titleId}
                            className="truncate text-lg leading-snug font-semibold"
                        >
                            {title}
                        </h2>
                        {description && (
                            <p
                                id={descriptionId}
                                className="text-muted-foreground text-xs"
                            >
                                {description}
                            </p>
                        )}
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Close drawer"
                        className="h-8 w-8 shrink-0 cursor-pointer"
                        onClick={() => onOpenChange(false)}
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-6">{children}</div>

                {footer && (
                    <div className="bg-background/95 shrink-0 border-t px-6 py-3.5">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}
