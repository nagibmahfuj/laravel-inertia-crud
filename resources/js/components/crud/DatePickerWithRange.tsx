import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { format, startOfMonth, subDays } from 'date-fns';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import * as React from 'react';
import type { DateRange } from 'react-day-picker';
import { parseLocalDate } from './utils';

interface DatePickerWithRangeProps {
    id?: string;
    className?: string;
    value?: { from?: string; to?: string };
    onChange: (range: { from: string; to: string } | null) => void;
    placeholder?: string;
}

function buildRange(value?: { from?: string; to?: string }): DateRange | undefined {
    const from = parseLocalDate(value?.from);
    const to = parseLocalDate(value?.to);
    if (!from && !to) return undefined;
    return { from: from ?? to, to: from ? to : undefined };
}

export function DatePickerWithRange({
    id,
    className,
    value,
    onChange,
    placeholder = 'Pick a date range',
}: DatePickerWithRangeProps) {
    const [open, setOpen] = React.useState(false);
    const [isDesktop, setIsDesktop] = React.useState<boolean>(() =>
        typeof window !== 'undefined'
            ? window.matchMedia('(min-width: 640px)').matches
            : true,
    );
    const [date, setDate] = React.useState<DateRange | undefined>(() =>
        buildRange(value),
    );

    React.useEffect(() => {
        if (typeof window === 'undefined') return;
        const mq = window.matchMedia('(min-width: 640px)');
        const listener = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
        setIsDesktop(mq.matches);
        mq.addEventListener('change', listener);
        return () => mq.removeEventListener('change', listener);
    }, []);

    React.useEffect(() => {
        setDate(buildRange(value));
    }, [value?.from, value?.to]);

    const handleSelect = (newRange: DateRange | undefined) => {
        setDate(newRange);
        if (newRange?.from && newRange?.to) {
            onChange({
                from: format(newRange.from, 'yyyy-MM-dd'),
                to: format(newRange.to, 'yyyy-MM-dd'),
            });
        } else if (!newRange?.from) {
            onChange(null);
        }
    };

    const applyPreset = (fromDate: Date, toDate: Date) => {
        setDate({ from: fromDate, to: toDate });
        onChange({
            from: format(fromDate, 'yyyy-MM-dd'),
            to: format(toDate, 'yyyy-MM-dd'),
        });
        setOpen(false);
    };

    const handleClear = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        setDate(undefined);
        onChange(null);
        setOpen(false);
    };

    const hasValue = Boolean(date?.from);
    const today = new Date();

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
                            hasValue
                                ? 'border-primary/50 bg-primary/5 text-foreground'
                                : 'text-muted-foreground',
                        )}
                    >
                        <CalendarIcon
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <span className="whitespace-nowrap">
                            {date?.from ? (
                                date.to ? (
                                    <>
                                        {format(date.from, 'MMM d, yyyy')} –{' '}
                                        {format(date.to, 'MMM d, yyyy')}
                                    </>
                                ) : (
                                    format(date.from, 'MMM d, yyyy')
                                )
                            ) : (
                                placeholder
                            )}
                        </span>
                        {hasValue && (
                            <span
                                role="button"
                                tabIndex={0}
                                aria-label={`Clear ${placeholder}`}
                                title="Clear date range"
                                onClick={handleClear}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleClear();
                                    }
                                }}
                                className="text-muted-foreground hover:bg-muted hover:text-foreground ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-sm"
                            >
                                <X className="h-3 w-3" aria-hidden="true" />
                            </span>
                        )}
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    className="w-auto max-w-[calc(100vw-1.5rem)] p-0"
                    align="start"
                >
                    <div className="flex flex-wrap items-center gap-1 border-b p-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 cursor-pointer px-2 text-xs"
                            onClick={() => applyPreset(today, today)}
                        >
                            Today
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 cursor-pointer px-2 text-xs"
                            onClick={() =>
                                applyPreset(subDays(today, 6), today)
                            }
                        >
                            Last 7d
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 cursor-pointer px-2 text-xs"
                            onClick={() =>
                                applyPreset(subDays(today, 29), today)
                            }
                        >
                            Last 30d
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 cursor-pointer px-2 text-xs"
                            onClick={() =>
                                applyPreset(startOfMonth(today), today)
                            }
                        >
                            This month
                        </Button>
                        {hasValue && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-muted-foreground hover:text-foreground ml-auto h-7 cursor-pointer px-2 text-xs"
                                onClick={() => handleClear()}
                            >
                                Clear
                            </Button>
                        )}
                    </div>
                    <Calendar
                        autoFocus
                        mode="range"
                        defaultMonth={date?.from}
                        selected={date}
                        onSelect={handleSelect}
                        numberOfMonths={isDesktop ? 2 : 1}
                    />
                </PopoverContent>
            </Popover>
        </div>
    );
}
