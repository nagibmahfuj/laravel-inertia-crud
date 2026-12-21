import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
    title: string;
    value: string | number;
    change?: number;
    icon?: LucideIcon;
    description?: string;
    className?: string;
}

export function StatCard({
    title,
    value,
    change,
    icon: Icon,
    description,
    className,
}: StatCardProps) {
    const formattedValue =
        typeof value === 'number' ? new Intl.NumberFormat().format(value) : value;

    return (
        <Card className={cn('gap-1.5 py-4', className)}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
                <CardTitle className="text-muted-foreground min-w-0 truncate text-xs font-medium tracking-wide uppercase">
                    {title}
                </CardTitle>
                {Icon && (
                    <Icon
                        className="text-muted-foreground h-4 w-4 shrink-0"
                        aria-hidden="true"
                    />
                )}
            </CardHeader>
            <CardContent className="px-4 pt-0">
                <div className="text-2xl font-bold tracking-tight tabular-nums">
                    {formattedValue}
                </div>
                {(change !== undefined || description) && (
                    <p className="text-muted-foreground mt-1 text-xs">
                        {change !== undefined && (
                            <span
                                className={cn(
                                    'font-medium tabular-nums',
                                    change > 0
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : change < 0
                                          ? 'text-red-600 dark:text-red-400'
                                          : 'text-muted-foreground',
                                )}
                            >
                                {change > 0 ? '+' : ''}
                                {change}%
                            </span>
                        )}
                        {change !== undefined ? ' ' : ''}
                        {description ?? 'from last period'}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}
