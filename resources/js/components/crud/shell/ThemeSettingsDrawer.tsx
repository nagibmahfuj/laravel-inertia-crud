import { CrudDrawer } from '@/components/crud/CrudDrawer';
import { useCrudPreferences } from '@/lib/crud-theme';
import { useEffect, useState } from 'react';
import {
    ThemeSettingsFooter,
    ThemeSettingsPanel,
    type ThemeSettingsTab,
} from './ThemeSettingsPanel';

export interface ThemeSettingsDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function ThemeSettingsDrawer({
    open,
    onOpenChange,
}: ThemeSettingsDrawerProps) {
    const { mode, canCustomize, preferences } = useCrudPreferences();
    const [activeTab, setActiveTab] = useState<ThemeSettingsTab>(
        canCustomize ? 'brand' : 'personal',
    );

    useEffect(() => {
        if (!canCustomize) {
            setActiveTab('personal');
        }
    }, [canCustomize]);

    const effectiveTab: ThemeSettingsTab = canCustomize
        ? activeTab
        : 'personal';

    const title = canCustomize ? 'Theme Settings' : 'Display Preferences';
    const description = !canCustomize
        ? 'Personalize appearance, sidebar style, layout, and direction.'
        : effectiveTab === 'personal'
          ? 'Saved locally for your browser — never overrides other users.'
          : mode === 'global'
            ? 'Preview and save the global workspace brand theme for all users.'
            : 'Customize colors, typography, menus, and workspace density.';

    return (
        <CrudDrawer
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
            side={preferences.dir === 'rtl' ? 'left' : 'right'}
            widthClass="max-w-sm"
            footer={
                <ThemeSettingsFooter
                    resetSignal={open}
                    activeTab={effectiveTab}
                />
            }
        >
            <ThemeSettingsPanel
                variant="drawer"
                hideFooter
                activeTab={effectiveTab}
                onActiveTabChange={setActiveTab}
            />
        </CrudDrawer>
    );
}
