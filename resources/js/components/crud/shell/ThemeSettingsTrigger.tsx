import { Button } from '@/components/ui/button';
import { useCrudPreferences } from '@/lib/crud-theme';
import { cn } from '@/lib/utils';
import { Settings } from 'lucide-react';
import { useOptionalCrudShell } from './CrudShellProvider';

export interface ThemeSettingsTriggerProps {
    onClick?: () => void;
    /** Force rendering outside CrudShellProvider if controlled manually. */
    forceShow?: boolean;
    className?: string;
}

/**
 * Header trigger button for `<ThemeSettingsDrawer />`.
 * Every user can open the drawer to personalize Appearance, Sidebar Style, Layout, and Direction;
 * authorized admins additionally see Global Brand Theme controls & "Save for All Users".
 */
export function ThemeSettingsTrigger({
    onClick,
    forceShow = false,
    className,
}: ThemeSettingsTriggerProps) {
    const shell = useOptionalCrudShell();
    const { hasUnsavedChanges, hasPersonalOverrides } = useCrudPreferences();

    const allowed = forceShow ? true : shell ? shell.enableThemeDrawer : true;

    if (!allowed) {
        return null;
    }

    const showIndicator = hasUnsavedChanges || hasPersonalOverrides;

    const handleClick = () => {
        if (onClick) {
            onClick();
            return;
        }
        shell?.openThemeDrawer();
    };

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleClick}
            aria-label="Open theme settings"
            className={cn(
                'relative h-8 w-8 cursor-pointer rounded-full',
                className,
            )}
        >
            <Settings className="h-4 w-4" aria-hidden="true" />
            {showIndicator && (
                <span
                    aria-hidden="true"
                    className="bg-primary ring-background absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full ring-2"
                />
            )}
        </Button>
    );
}
