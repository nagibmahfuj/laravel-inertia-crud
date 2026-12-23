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
 * Zero-dependency accessible switch control styled to match shadcn/ui v4 tokens
 * across light/dark modes, custom accents, and LTR/RTL layouts.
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
            data-slot="switch"
            data-state={checked ? 'checked' : 'unchecked'}
            disabled={disabled}
            onClick={() => {
                if (!disabled) {
                    onCheckedChange(!checked);
                }
            }}
            className={cn(
                'peer focus-visible:border-ring focus-visible:ring-ring/50 inline-flex shrink-0 cursor-pointer items-center rounded-full p-0.5 shadow-xs transition-colors duration-150 outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50',
                isSmall ? 'h-[1.125rem] w-8' : 'h-5 w-9',
                checked
                    ? 'bg-primary'
                    : 'bg-input hover:bg-muted-foreground/30 dark:bg-muted-foreground/30 dark:hover:bg-muted-foreground/40',
                className,
            )}
            {...ariaProps}
        >
            <span
                aria-hidden="true"
                data-slot="switch-thumb"
                className={cn(
                    'pointer-events-none block rounded-full shadow-sm ring-0 transition-[transform,translate,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
                    isSmall ? 'size-3.5' : 'size-4',
                    checked
                        ? cn(
                              'bg-primary-foreground',
                              isSmall
                                  ? 'translate-x-3.5 rtl:-translate-x-3.5'
                                  : 'translate-x-4 rtl:-translate-x-4',
                          )
                        : 'translate-x-0 bg-white dark:bg-foreground/90',
                )}
            />
        </button>
    );
}
