import type { CrudSettingsSharedProp } from '@/hooks/use-crud-settings';
import {
    configureCrudThemeRegistry,
    initializeCrudPreferences,
    syncCrudToastConfig,
    syncServerTheme,
    useCrudPreferences,
    type CrudAccentPreset,
    type CrudColorPalette,
    type CrudFontPreset,
    type CrudThemeSharedProp,
} from '@/lib/crud-theme';
import { usePage } from '@inertiajs/react';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import {
    CrudCommandMenu,
    type CrudCommandAction,
} from './CrudCommandMenu';
import { ThemeSettingsDrawer } from './ThemeSettingsDrawer';

export interface CrudShellContextValue {
    commandMenuOpen: boolean;
    setCommandMenuOpen: (open: boolean) => void;
    openCommandMenu: () => void;
    toggleCommandMenu: () => void;
    themeDrawerOpen: boolean;
    setThemeDrawerOpen: (open: boolean) => void;
    openThemeDrawer: () => void;
    canCustomizeTheme: boolean;
    enableCommandMenu: boolean;
    enableThemeDrawer: boolean;
}

const CrudShellContext = createContext<CrudShellContextValue | null>(null);

export interface CrudShellProviderProps {
    children: ReactNode;
    /** Mount the global Cmd+K / Ctrl+K command palette (default: true). */
    enableCommandMenu?: boolean;
    /** Mount the interactive Theme Settings Drawer when authorized (default: true). */
    enableThemeDrawer?: boolean;
    /** Backend live record search endpoint (set null/false to disable live search). */
    searchEndpoint?: string | false | null;
    /** Extra custom commands displayed inside the Cmd+K palette. */
    commands?: CrudCommandAction[];
    /** Override or extend built-in Light+Dark color palettes. */
    palettes?: CrudColorPalette[];
    /** Override or extend built-in primary accent color presets. */
    colorPresets?: CrudAccentPreset[];
    /** Override or extend built-in font presets. */
    fonts?: CrudFontPreset[];
    /** Whether to lazily load Bunny Fonts stylesheets when a web font is chosen (default: true). */
    loadWebFonts?: boolean;
}

/**
 * Coordinates global Cmd+K Command Palette, role-gated Theme Settings Drawer,
 * and Inertia `crudTheme` synchronization across the host app's layout shell.
 */
export function CrudShellProvider({
    children,
    enableCommandMenu = true,
    enableThemeDrawer = true,
    searchEndpoint = '/crud/search',
    commands,
    palettes,
    colorPresets,
    fonts,
    loadWebFonts = true,
}: CrudShellProviderProps) {
    const page = usePage<{
        crudTheme?: CrudThemeSharedProp;
        crudSettings?: CrudSettingsSharedProp;
        name?: string;
    }>();
    const sharedTheme = page.props.crudTheme;
    const siteName = page.props.crudSettings?.general?.siteName;
    const toastPosition = page.props.crudSettings?.crudDefaults?.toastPosition;
    const toastDuration = page.props.crudSettings?.crudDefaults?.toastDuration;
    const initialAppNameRef = useRef<string | null>(null);

    const [commandMenuOpen, setCommandMenuOpen] = useState(false);
    const [themeDrawerOpen, setThemeDrawerOpen] = useState(false);

    // Keep browser tab title suffix synced with App Settings -> General -> Site Name
    useEffect(() => {
        if (typeof document === 'undefined' || !siteName) return;

        const syncTitle = () => {
            const current = document.title || '';
            const idx = current.lastIndexOf(' - ');
            if (idx > 0) {
                const prefix = current.slice(0, idx);
                const suffix = current.slice(idx + 3);
                if (!initialAppNameRef.current) {
                    initialAppNameRef.current = suffix;
                }
                if (suffix !== siteName) {
                    document.title = `${prefix} - ${siteName}`;
                }
            } else if (
                current === '' ||
                current === initialAppNameRef.current ||
                current === page.props.name
            ) {
                document.title = siteName;
            }
        };

        syncTitle();
        const frame = window.requestAnimationFrame(syncTitle);
        return () => window.cancelAnimationFrame(frame);
    }, [siteName, page.url, page.props.name]);

    // Register optional custom palettes/accents/fonts & webfont preference
    useEffect(() => {
        configureCrudThemeRegistry({
            palettes,
            colorPresets,
            fonts,
            loadWebFonts,
        });
    }, [palettes, colorPresets, fonts, loadWebFonts]);

    // Hydrate once on mount & keep synced with server-shared `crudTheme` on every Inertia visit
    useEffect(() => {
        initializeCrudPreferences(sharedTheme);
    }, []);

    useEffect(() => {
        if (sharedTheme) {
            syncServerTheme(sharedTheme);
        }
    }, [sharedTheme]);

    // Keep global <Toaster /> position & duration synced with App Settings -> CRUD & Tables
    useEffect(() => {
        if (toastPosition !== undefined || toastDuration !== undefined) {
            syncCrudToastConfig({
                position: toastPosition,
                duration: toastDuration,
            });
        }
    }, [toastPosition, toastDuration]);

    const { canCustomize } = useCrudPreferences();

    // Global Cmd+K / Ctrl+K keyboard shortcut
    useEffect(() => {
        if (!enableCommandMenu) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setCommandMenuOpen((prev) => !prev);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [enableCommandMenu]);

    const openCommandMenu = useCallback(() => setCommandMenuOpen(true), []);
    const toggleCommandMenu = useCallback(
        () => setCommandMenuOpen((prev) => !prev),
        [],
    );
    const openThemeDrawer = useCallback(() => {
        if (enableThemeDrawer) {
            setThemeDrawerOpen(true);
        }
    }, [enableThemeDrawer]);

    const contextValue = useMemo<CrudShellContextValue>(
        () => ({
            commandMenuOpen,
            setCommandMenuOpen,
            openCommandMenu,
            toggleCommandMenu,
            themeDrawerOpen,
            setThemeDrawerOpen,
            openThemeDrawer,
            canCustomizeTheme: enableThemeDrawer && canCustomize,
            enableCommandMenu,
            enableThemeDrawer,
        }),
        [
            commandMenuOpen,
            openCommandMenu,
            toggleCommandMenu,
            themeDrawerOpen,
            openThemeDrawer,
            canCustomize,
            enableCommandMenu,
            enableThemeDrawer,
        ],
    );

    return (
        <CrudShellContext.Provider value={contextValue}>
            {children}

            {enableCommandMenu && (
                <CrudCommandMenu
                    open={commandMenuOpen}
                    onOpenChange={setCommandMenuOpen}
                    searchEndpoint={searchEndpoint}
                    commands={commands}
                />
            )}

            {enableThemeDrawer && (
                <ThemeSettingsDrawer
                    open={themeDrawerOpen}
                    onOpenChange={setThemeDrawerOpen}
                />
            )}
        </CrudShellContext.Provider>
    );
}

export function useCrudShell(): CrudShellContextValue {
    const ctx = useContext(CrudShellContext);
    if (!ctx) {
        throw new Error('useCrudShell must be used within a <CrudShellProvider>.');
    }
    return ctx;
}

export function useOptionalCrudShell(): CrudShellContextValue | null {
    return useContext(CrudShellContext);
}
