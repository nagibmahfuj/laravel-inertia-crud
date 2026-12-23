import { cn } from '@/lib/utils';

export interface SkipToMainProps {
    targetId?: string;
    label?: string;
    className?: string;
}

/**
 * Accessible WCAG 2.2 AA skip link allowing keyboard users to jump directly
 * past the sidebar and header into `#main-content`.
 */
export function SkipToMain({
    targetId = 'main-content',
    label = 'Skip to main content',
    className,
}: SkipToMainProps) {
    return (
        <a
            href={`#${targetId}`}
            className={cn(
                'bg-primary text-primary-foreground ring-ring sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:inline-flex focus:items-center focus:rounded-md focus:px-3.5 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg focus:ring-2 focus:outline-none',
                className,
            )}
        >
            {label}
        </a>
    );
}
