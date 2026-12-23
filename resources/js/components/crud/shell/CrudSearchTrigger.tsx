import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOptionalCrudShell } from './CrudShellProvider';

export interface CrudSearchTriggerProps {
    placeholder?: string;
    onClick?: () => void;
    className?: string;
}

export function CrudSearchTrigger({
    placeholder = 'Search…',
    onClick,
    className,
}: CrudSearchTriggerProps) {
    const shell = useOptionalCrudShell();
    const [isMac, setIsMac] = useState(true);

    useEffect(() => {
        if (typeof navigator !== 'undefined') {
            setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent));
        }
    }, []);

    const handleClick = () => {
        if (onClick) {
            onClick();
            return;
        }
        shell?.openCommandMenu();
    };

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClick}
            aria-label="Open command search"
            className={cn(
                'bg-muted/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground relative h-8 w-8 cursor-pointer justify-center px-0 text-xs font-normal shadow-none sm:w-44 sm:justify-start sm:gap-2 sm:px-2.5 md:w-56 lg:w-64',
                className,
            )}
        >
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden truncate sm:inline">{placeholder}</span>
            <kbd className="bg-background text-muted-foreground pointer-events-none ml-auto hidden h-5 items-center gap-0.5 rounded-xs border px-1.5 font-mono text-[10px] font-medium select-none sm:inline-flex">
                {isMac ? (
                    <>
                        <span className="text-xs">⌘</span>K
                    </>
                ) : (
                    'Ctrl K'
                )}
            </kbd>
        </Button>
    );
}
