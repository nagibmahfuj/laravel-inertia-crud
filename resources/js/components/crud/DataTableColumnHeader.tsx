import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, EyeOff } from 'lucide-react';

export interface DataTableColumnHeaderProps {
    title: string;
    sortable?: boolean;
    sortDirection?: 'asc' | 'desc' | null;
    hideable?: boolean;
    menuEnabled?: boolean;
    onSort?: (direction: 'asc' | 'desc') => void;
    onToggleSort?: () => void;
    onHide?: () => void;
    className?: string;
}

export function DataTableColumnHeader({
    title,
    sortable = false,
    sortDirection = null,
    hideable = false,
    menuEnabled = true,
    onSort,
    onToggleSort,
    onHide,
    className,
}: DataTableColumnHeaderProps) {
    if (!sortable) {
        return <span className={className}>{title}</span>;
    }

    const isSorted = sortDirection === 'asc' || sortDirection === 'desc';
    const sortIcon =
        sortDirection === 'asc' ? (
            <ArrowUp className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
        ) : sortDirection === 'desc' ? (
            <ArrowDown className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
        ) : (
            <ArrowUpDown
                className="text-muted-foreground/70 ml-1.5 h-3.5 w-3.5"
                aria-hidden="true"
            />
        );

    if (!menuEnabled) {
        return (
            <button
                type="button"
                className={cn(
                    'hover:text-foreground inline-flex cursor-pointer items-center font-medium transition-colors',
                    isSorted && 'text-foreground',
                    className,
                )}
                onClick={onToggleSort}
            >
                <span>{title}</span>
                {sortIcon}
            </button>
        );
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={cn(
                        'data-[state=open]:bg-accent -ml-2 h-8 cursor-pointer px-2 font-medium',
                        isSorted && 'text-foreground',
                        className,
                    )}
                >
                    <span>{title}</span>
                    {sortIcon}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-36">
                <DropdownMenuItem
                    className="cursor-pointer gap-2"
                    onSelect={() => onSort?.('asc')}
                >
                    <ArrowUp
                        className="text-muted-foreground/80 h-3.5 w-3.5"
                        aria-hidden="true"
                    />
                    <span className="flex-1">Asc</span>
                    {sortDirection === 'asc' && (
                        <Check
                            className="text-primary h-3.5 w-3.5"
                            aria-hidden="true"
                        />
                    )}
                </DropdownMenuItem>
                <DropdownMenuItem
                    className="cursor-pointer gap-2"
                    onSelect={() => onSort?.('desc')}
                >
                    <ArrowDown
                        className="text-muted-foreground/80 h-3.5 w-3.5"
                        aria-hidden="true"
                    />
                    <span className="flex-1">Desc</span>
                    {sortDirection === 'desc' && (
                        <Check
                            className="text-primary h-3.5 w-3.5"
                            aria-hidden="true"
                        />
                    )}
                </DropdownMenuItem>
                {hideable && onHide && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="cursor-pointer gap-2"
                            onSelect={() => onHide()}
                        >
                            <EyeOff
                                className="text-muted-foreground/80 h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                            <span>Hide</span>
                        </DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
