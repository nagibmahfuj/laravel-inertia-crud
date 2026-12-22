import { cn } from '@/lib/utils';

export interface CrudSwitchProps {
    id?: string;
    name?: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    disabled?: boolean;
    size?: 'sm' | 'default';
    className?: string;
    'aria-label'?: string;
    'aria-labelledby'?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean;
}

/**
 * Zero-dependency accessible switch control styled to match shadcn/ui tokens
 * in both light and dark modes (no extra `shadcn add switch` primitive required).
 */
export function CrudSwitch({
    id,
    name,
    checked,
    onCheckedChange,
    disabled = false,
    size = 'default',
    className,
    ...ariaProps
}: CrudSwitchProps) {
    const isSmall = size === 'sm';

    return (
        <button
            id={id}
            name={name}
            type="button"
            role="switch"
            aria-checked={checked}
            data-state={checked ? 'checked' : 'unchecked'}
            disabled={disabled}
            onClick={() => {
                if (!disabled) {
                    onCheckedChange(!checked);
                }
            }}
            className={cn(
                'focus-visible:border-ring focus-visible:ring-ring/50 inline-flex shrink-0 cursor-pointer items-center rounded-full border border-transparent shadow-xs transition-colors duration-150 outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50',
                isSmall ? 'h-4 w-7' : 'h-5 w-9',
                checked
                    ? 'bg-primary'
                    : 'bg-input dark:bg-input/80 dark:border-foreground/15',
                className,
            )}
            {...ariaProps}
        >
            <span
                aria-hidden="true"
                className={cn(
                    'bg-background pointer-events-none block rounded-full shadow-sm ring-0 transition-[transform,translate] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
                    isSmall ? 'h-3 w-3' : 'h-4 w-4',
                    checked
                        ? isSmall
                            ? 'translate-x-3'
                            : 'translate-x-4'
                        : 'translate-x-0.5',
                )}
            />
        </button>
    );
}
