import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

export interface LongTextProps {
    text: string;
    maxLength?: number;
    label?: string;
    copyable?: boolean;
    className?: string;
}

/**
 * Displays truncated text with an accessible click/focus Popover revealing
 * the complete content (works cleanly on both desktop and touch devices without
 * requiring an extra shadcn `tooltip` primitive).
 */
export function LongText({
    text,
    maxLength = 40,
    label,
    copyable = true,
    className,
}: LongTextProps) {
    const [copied, setCopied] = useState(false);

    if (text.length <= maxLength) {
        return <span className={cn('text-sm', className)}>{text}</span>;
    }

    const truncated = `${text.slice(0, maxLength).trimEnd()}…`;

    const handleCopy = () => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(text).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
            });
        }
    };

    return (
        <Popover>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    aria-label={label ? `View full ${label}` : 'View full text'}
                    className={cn(
                        'focus-visible:ring-ring hover:decoration-foreground/50 cursor-pointer rounded-xs text-left text-sm underline decoration-dotted decoration-transparent underline-offset-4 transition-colors focus-visible:ring-2 focus-visible:outline-none',
                        className,
                    )}
                >
                    {truncated}
                </button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-80 max-w-[calc(100vw-2rem)] p-3"
            >
                <div className="space-y-2.5">
                    <p className="text-foreground max-h-60 overflow-y-auto text-sm leading-relaxed break-words whitespace-pre-wrap">
                        {text}
                    </p>
                    {copyable && (
                        <div className="border-border/60 flex justify-end border-t pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 cursor-pointer gap-1.5 px-2 text-xs"
                                aria-label={
                                    copied
                                        ? `Copied ${label ?? 'text'}`
                                        : `Copy ${label ?? 'text'} to clipboard`
                                }
                                onClick={handleCopy}
                            >
                                {copied ? (
                                    <>
                                        <Check
                                            className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                                            aria-hidden="true"
                                        />
                                        <span>Copied</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy
                                            className="text-muted-foreground h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                        <span>Copy</span>
                                    </>
                                )}
                            </Button>
                        </div>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}
