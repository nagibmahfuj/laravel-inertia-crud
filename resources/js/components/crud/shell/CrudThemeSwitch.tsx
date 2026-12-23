import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCrudPreferences, type CrudAppearance } from '@/lib/crud-theme';
import { cn } from '@/lib/utils';
import { Check, Monitor, Moon, Sun } from 'lucide-react';

export interface CrudThemeSwitchProps {
    className?: string;
}

const OPTIONS: Array<{
    value: CrudAppearance;
    label: string;
    icon: typeof Sun;
}> = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
];

export function CrudThemeSwitch({ className }: CrudThemeSwitchProps) {
    const { preferences, resolvedAppearance, setAppearance } =
        useCrudPreferences();

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Toggle theme"
                    className={cn(
                        'relative h-8 w-8 cursor-pointer rounded-full',
                        className,
                    )}
                >
                    <Sun
                        className={cn(
                            'h-4 w-4 transition-[transform,opacity] duration-200',
                            resolvedAppearance === 'dark'
                                ? 'scale-0 -rotate-90 opacity-0'
                                : 'scale-100 rotate-0 opacity-100',
                        )}
                        aria-hidden="true"
                    />
                    <Moon
                        className={cn(
                            'absolute h-4 w-4 transition-[transform,opacity] duration-200',
                            resolvedAppearance === 'dark'
                                ? 'scale-100 rotate-0 opacity-100'
                                : 'scale-0 rotate-90 opacity-0',
                        )}
                        aria-hidden="true"
                    />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
                {OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = preferences.appearance === opt.value;
                    return (
                        <DropdownMenuItem
                            key={opt.value}
                            onSelect={() => setAppearance(opt.value)}
                            className="flex cursor-pointer items-center gap-2"
                        >
                            <Icon
                                className="text-muted-foreground h-4 w-4 shrink-0"
                                aria-hidden="true"
                            />
                            <span className="flex-1">{opt.label}</span>
                            {active && (
                                <Check
                                    className="text-primary ml-auto h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                />
                            )}
                        </DropdownMenuItem>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
