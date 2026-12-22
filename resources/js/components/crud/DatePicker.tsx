import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import * as React from 'react';
import { parseLocalDate } from './utils';

export interface DatePickerProps {
    id?: string;
    className?: string;
    triggerClassName?: string;
    value?: string;
    onChange: (date: string | null) => void;
    placeholder?: string;
    disabled?: boolean;
    fullWidth?: boolean;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
}

export function DatePicker({
    id,
    className,
    triggerClassName,
    value,
    onChange,
    placeholder = 'Pick a date',
    disabled = false,
    fullWidth = false,
    'aria-invalid': ariaInvalid,
    'aria-describedby': ariaDescribedBy,
}: DatePickerProps) {
    const [open, setOpen] = React.useState(false);
    const [date, setDate] = React.useState<Date | undefined>(() =>
        parseLocalDate(value),
    );

    React.useEffect(() => {
        setDate(parseLocalDate(value));
    }, [value]);

    const handleSelect = (newDate: Date | undefined) => {
        setDate(newDate);
        if (newDate) {
            onChange(format(newDate, 'yyyy-MM-dd'));
            setOpen(false);
        } else {
            onChange(null);
        }
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (disabled) return;
        setDate(undefined);
        onChange(null);
    };

    return (
        <div
            className={cn(
                fullWidth ? 'flex w-full items-center' : 'inline-flex items-center',
                className,
            )}
        >
            <Popover
                open={disabled ? false : open}
                onOpenChange={(next: boolean) => {
                    if (!disabled) setOpen(next);
                }}
            >
                <PopoverTrigger asChild>
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        size={fullWidth ? 'default' : 'sm'}
                        disabled={disabled}
                        aria-invalid={ariaInvalid}
                        aria-describedby={ariaDescribedBy}
                        className={cn(
                            'cursor-pointer justify-start gap-2 text-left font-normal',
                            fullWidth ? 'h-9 w-full px-3' : 'h-8 w-fit gap-1.5',
                            !fullWidth &&
                                (date
                                    ? 'border-primary/50 bg-primary/5 text-foreground'
                                    : 'text-muted-foreground'),
                            fullWidth && !date && 'text-muted-foreground',
                            triggerClassName,
                        )}
                    >
                        <CalendarIcon
                            className="text-muted-foreground h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <span className="flex-1 truncate">
                            {date ? format(date, 'MMM d, yyyy') : placeholder}
                        </span>
                        {date && !disabled && (
                            <span
                                role="button"
                                tabIndex={0}
                                aria-label={`Clear ${placeholder}`}
                                title="Clear date"
                                onClick={handleClear}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleClear(
                                            e as unknown as React.MouseEvent,
                                        );
                                    }
                                }}
                                className="text-muted-foreground hover:bg-muted hover:text-foreground ml-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm"
                            >
                                <X className="h-3 w-3" aria-hidden="true" />
                            </span>
                        )}
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                        mode="single"
                        selected={date}
                        onSelect={handleSelect}
                        autoFocus
                    />
                    {date && (
                        <div className="border-t p-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-full cursor-pointer text-xs"
                                onClick={() => {
                                    setDate(undefined);
                                    onChange(null);
                                    setOpen(false);
                                }}
                            >
                                Clear date
                            </Button>
                        </div>
                    )}
                </PopoverContent>
            </Popover>
        </div>
    );
}
