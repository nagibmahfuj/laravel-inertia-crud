import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

interface CopyButtonProps {
    text: string;
    label?: string;
    className?: string;
    textClassName?: string;
}

export function CopyButton({
    text,
    label,
    className,
    textClassName,
}: CopyButtonProps) {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(text).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
            });
        }
    };

    const ariaLabel = copied
        ? `Copied ${label ?? text}`
        : `Copy ${label ?? text} to clipboard`;

    return (
        <span
            className={cn(
                'inline-flex min-w-0 items-center gap-1 font-mono text-xs',
                className,
            )}
        >
            <span className={cn('truncate', textClassName)}>{text}</span>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0 cursor-pointer"
                title={copied ? 'Copied' : 'Copy to clipboard'}
                aria-label={ariaLabel}
                onClick={handleCopy}
            >
                {copied ? (
                    <Check
                        className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                    />
                ) : (
                    <Copy
                        className="text-muted-foreground h-3.5 w-3.5"
                        aria-hidden="true"
                    />
                )}
            </Button>
        </span>
    );
}
