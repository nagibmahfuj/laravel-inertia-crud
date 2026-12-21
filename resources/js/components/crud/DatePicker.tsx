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

interface DatePickerProps {
    id?: string;
    className?: string;
    value?: string;
    onChange: (date: string | null) => void;
    placeholder?: string;
}

export function DatePicker({
    id,
    className,
    value,
    onChange,
    placeholder = 'Pick a date',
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
        setDate(undefined);
        onChange(null);
    };

    return (
        <div className={cn('inline-flex items-center', className)}>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        size="sm"
                        className={cn(
                            'h-8 w-fit cursor-pointer justify-start gap-1.5 text-left font-normal',
                            date
                                ? 'border-primary/50 bg-primary/5 text-foreground'
                                : 'text-muted-foreground',
                        )}
                    >
                        <CalendarIcon
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <span>{date ? format(date, 'MMM d, yyyy') : placeholder}</span>
                        {date && (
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
                                className="text-muted-foreground hover:bg-muted hover:text-foreground ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-sm"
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
