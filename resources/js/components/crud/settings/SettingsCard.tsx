import { ConfirmDialog } from '@/components/crud/ConfirmDialog';
import { CrudSwitch } from '@/components/crud/CrudSwitch';
import { resolveLucideIcon } from '@/components/crud/icon-map';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Loader2, RotateCcw, Save, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';

export interface SettingsCardProps {
    title: string;
    description?: string;
    icon?: string;
    iconClassName?: string;
    badge?: string;
    badgeVariant?: 'default' | 'secondary' | 'outline' | 'destructive';
    headerAction?: ReactNode;
    className?: string;
    children: ReactNode;
}

/**
 * Clean section card used across all App Settings Hub & Account pages.
 */
export function SettingsCard({
    title,
    description,
    icon,
    iconClassName = 'text-primary',
    badge,
    badgeVariant = 'default',
    headerAction,
    className,
    children,
}: SettingsCardProps) {
    const IconComp = icon ? resolveLucideIcon(icon) : null;

    return (
        <section
            className={cn(
                'bg-card text-card-foreground border-border rounded-xl border p-5 shadow-xs sm:p-6',
                className,
            )}
        >
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        {IconComp && (
                            <IconComp
                                className={cn(
                                    'h-4 w-4 shrink-0',
                                    iconClassName,
                                )}
                                aria-hidden="true"
                            />
                        )}
                        <h3 className="text-foreground text-base font-semibold tracking-tight">
                            {title}
                        </h3>
                        {badge && (
                            <Badge
                                variant={badgeVariant}
                                className="rounded-full px-2 py-0 text-[11px] font-medium"
                            >
                                {badge}
                            </Badge>
                        )}
                    </div>
                    {description && (
                        <p className="text-muted-foreground text-xs leading-relaxed">
                            {description}
                        </p>
                    )}
                </div>
                {headerAction && (
                    <div className="shrink-0">{headerAction}</div>
                )}
            </div>

            <div className="space-y-4">{children}</div>
        </section>
    );
}

export interface SettingsSaveBarProps {
    processing?: boolean;
    dirty?: boolean;
    saveLabel?: string;
    onDiscard?: () => void;
    onReset?: () => void;
    resetTitle?: string;
    resetDescription?: string;
    resetLabel?: string;
    className?: string;
}

/**
 * Consistent Save + optional Discard + confirmed Reset footer bar for Settings panels.
 */
export function SettingsSaveBar({
    processing = false,
    dirty = false,
    saveLabel = 'Save Changes',
    onDiscard,
    onReset,
    resetTitle = 'Reset this section to defaults?',
    resetDescription = 'All custom values in this section will be restored to package/config defaults.',
    resetLabel = 'Reset to Defaults',
    className,
}: SettingsSaveBarProps) {
    return (
        <div
            className={cn(
                'flex flex-wrap items-center justify-between gap-3 pt-1',
                className,
            )}
        >
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="submit"
                    disabled={processing}
                    className="cursor-pointer"
                >
                    {processing ? (
                        <Loader2
                            className="mr-1.5 h-4 w-4 animate-spin"
                            aria-hidden="true"
                        />
                    ) : (
                        <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    )}
                    {saveLabel}
                </Button>

                {dirty && onDiscard && (
                    <Button
                        type="button"
                        variant="outline"
                        disabled={processing}
                        onClick={onDiscard}
                        className="cursor-pointer"
                    >
                        <Undo2
                            className="mr-1.5 h-3.5 w-3.5"
                            aria-hidden="true"
                        />
                        Discard
                    </Button>
                )}
            </div>

            {onReset && (
                <ConfirmDialog
                    title={resetTitle}
                    description={resetDescription}
                    confirmLabel={resetLabel}
                    variant="destructive"
                    onConfirm={onReset}
                    trigger={
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={processing}
                            className="text-muted-foreground hover:text-destructive cursor-pointer"
                        >
                            <RotateCcw
                                className="mr-1.5 h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                            {resetLabel}
                        </Button>
                    }
                />
            )}
        </div>
    );
}

export interface SettingsSwitchRowProps {
    id: string;
    label: string;
    description?: ReactNode;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    compact?: boolean;
    disabled?: boolean;
    className?: string;
}

/**
 * Accessible switch-card row shared across Settings Hub panels for consistent
 * spacing, label linkage (`htmlFor` -> `id`), and keyboard/screen-reader semantics.
 */
export function SettingsSwitchRow({
    id,
    label,
    description,
    checked,
    onCheckedChange,
    compact = false,
    disabled = false,
    className,
}: SettingsSwitchRowProps) {
    return (
        <div
            className={cn(
                'border-border flex items-center justify-between gap-3 rounded-lg border',
                compact ? 'p-3' : 'gap-4 p-3.5',
                className,
            )}
        >
            <div className="min-w-0 space-y-0.5">
                <Label
                    htmlFor={id}
                    className={cn(
                        'cursor-pointer',
                        compact && 'text-xs font-medium',
                    )}
                >
                    {label}
                </Label>
                {description && (
                    <p
                        className={cn(
                            'text-muted-foreground',
                            compact ? 'text-[11px]' : 'text-xs',
                        )}
                    >
                        {description}
                    </p>
                )}
            </div>
            <CrudSwitch
                id={id}
                checked={checked}
                disabled={disabled}
                onCheckedChange={onCheckedChange}
            />
        </div>
    );
}
