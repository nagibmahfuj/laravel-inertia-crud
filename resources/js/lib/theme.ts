import { useSyncExternalStore } from 'react';

export const theme = {
    button: {
        defaultSize: 'default' as const,
        iconSize: 'icon' as const,
    },
    table: {
        defaultPerPage: 15,
        perPageOptions: [10, 15, 25, 50, 100],
    },
    toast: {
        position: 'top-center' as const,
        duration: 4000,
        richColors: true,
        closeButton: true,
    },
    animation: {
        duration: 200,
    },
    dateFormat: {
        display: 'MMM dd, yyyy',
        displayTime: 'MMM dd, yyyy HH:mm',
        input: 'yyyy-MM-dd',
        inputTime: 'yyyy-MM-dd HH:mm',
    },
} as const;

export type Theme = typeof theme;

export interface CustomThemeColors {
    primary?: string;
    primaryForeground?: string;
    sidebarBackground?: string;
    sidebarForeground?: string;
    sidebarPrimary?: string;
    sidebarPrimaryForeground?: string;
    sidebarAccent?: string;
    sidebarAccentForeground?: string;
    sidebarBorder?: string;
    sidebarRing?: string;
}

// Expose an easy way to customize the dashboard theme dynamically without editing app.css.
// Always pair a custom `--primary` with a high-contrast `--primary-foreground` so dark mode
// primary buttons and checked checkboxes stay WCAG AA readable.
export const customThemeColors: CustomThemeColors = {
    // Primary brand color (OKLCH or HSL format)
    primary: 'oklch(0.59 0.16 241.96)',
    primaryForeground: 'oklch(0.985 0 0)',

    // Sidebar Colors
    // sidebarBackground: 'oklch(0.205 0 0)',
    // sidebarForeground: 'oklch(0.985 0 0)',
    // sidebarPrimary: 'oklch(0.985 0 0)',
    // sidebarPrimaryForeground: 'oklch(0.985 0 0)',
    // sidebarAccent: 'var(--primary)',
    // sidebarAccentForeground: 'oklch(0.985 0 0)',
    // sidebarBorder: 'oklch(0.269 0 0)',
    // sidebarRing: 'oklch(0.439 0 0)',
};

export function applyCustomTheme(colors: CustomThemeColors = customThemeColors) {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    if (colors.primary) {
        root.style.setProperty('--primary', colors.primary);
        // Guarantee legible foreground contrast in both light and dark modes
        root.style.setProperty(
            '--primary-foreground',
            colors.primaryForeground ?? 'oklch(0.985 0 0)',
        );
        // Keep focus ring aligned with primary brand color
        root.style.setProperty('--ring', colors.primary);
    } else if (colors.primaryForeground) {
        root.style.setProperty('--primary-foreground', colors.primaryForeground);
    }

    if (colors.sidebarBackground)
        root.style.setProperty('--sidebar', colors.sidebarBackground);
    if (colors.sidebarForeground)
        root.style.setProperty('--sidebar-foreground', colors.sidebarForeground);
    if (colors.sidebarPrimary)
        root.style.setProperty('--sidebar-primary', colors.sidebarPrimary);
    if (colors.sidebarPrimaryForeground)
        root.style.setProperty(
            '--sidebar-primary-foreground',
            colors.sidebarPrimaryForeground,
        );
    if (colors.sidebarAccent)
        root.style.setProperty('--sidebar-accent', colors.sidebarAccent);
    if (colors.sidebarAccentForeground)
        root.style.setProperty(
            '--sidebar-accent-foreground',
            colors.sidebarAccentForeground,
        );
    if (colors.sidebarBorder)
        root.style.setProperty('--sidebar-border', colors.sidebarBorder);
    if (colors.sidebarRing)
        root.style.setProperty('--sidebar-ring', colors.sidebarRing);
}

// ── Phase 3 Admin Shell Theme Engine ─────────────────────────

export type CrudAppearance = 'system' | 'light' | 'dark';
export type CrudResolvedAppearance = 'light' | 'dark';
export type CrudThemeMode = 'global' | 'locked' | 'user';
export type CrudPaletteKey =
    | 'default'
    | 'zinc'
    | 'slate'
    | 'stone'
    | 'mauve'
    | 'mist'
    | 'ocean'
    | 'sage'
    | 'nord'
    | 'midnight'
    | (string & {});
export type CrudColorPresetKey =
    | 'default'
    | 'sky'
    | 'indigo'
    | 'emerald'
    | 'violet'
    | 'rose'
    | 'amber'
    | 'orange'
    | 'zinc'
    | (string & {});
export type CrudRadiusKey =
    | 'default'
    | '0'
    | '0.3rem'
    | '0.5rem'
    | '0.625rem'
    | '0.75rem'
    | '1rem';
export type CrudFontKey =
    | 'default'
    | 'geist'
    | 'inter'
    | 'urbanist'
    | 'bricolage-grotesque'
    | 'plus-jakarta'
    | 'dm-sans'
    | 'manrope'
    | 'figtree'
    | 'outfit'
    | 'space-grotesk'
    | 'instrument-sans'
    | 'public-sans'
    | 'nunito-sans'
    | 'noto-sans'
    | 'roboto'
    | 'raleway'
    | 'montserrat'
    | 'ibm-plex-sans'
    | 'source-sans-3'
    | 'oxanium'
    | 'system'
    | 'playfair-display'
    | 'instrument-serif'
    | 'lora'
    | 'merriweather'
    | 'noto-serif'
    | 'roboto-slab'
    | 'eb-garamond'
    | 'serif'
    | 'jetbrains-mono'
    | 'geist-mono'
    | 'mono'
    | (string & {});
export type CrudSidebarVariant = 'inset' | 'floating' | 'sidebar';
export type CrudSidebarLayout = 'default' | 'compact' | 'full';
export type CrudSidebarThemeKey =
    | 'default'
    | 'dark'
    | 'light'
    | 'tinted'
    | 'brand'
    | (string & {});
export type CrudMenuColor =
    | 'default'
    | 'translucent'
    | 'inverted'
    | 'inverted-translucent';
export type CrudMenuAccent = 'subtle' | 'bold';
export type CrudDensity = 'comfortable' | 'compact' | 'spacious';
export type CrudDirection = 'ltr' | 'rtl';

/** Brand-level tokens governed by `mode` ('global' admin-saved, 'locked', or 'user'). */
export interface CrudBrandPreferences {
    palette: CrudPaletteKey;
    colorPreset: CrudColorPresetKey;
    radius: CrudRadiusKey;
    font: CrudFontKey;
    headingFont: CrudFontKey;
    sidebarTheme: CrudSidebarThemeKey;
    menuColor: CrudMenuColor;
    menuAccent: CrudMenuAccent;
    density: CrudDensity;
}

/** Personal workspace preferences always editable per user in every mode. */
export interface CrudPersonalPreferences {
    appearance: CrudAppearance;
    sidebarVariant: CrudSidebarVariant;
    sidebarLayout: CrudSidebarLayout;
    dir: CrudDirection;
}

export interface CrudVisualPreferences extends CrudBrandPreferences {
    sidebarVariant: CrudSidebarVariant;
    sidebarLayout: CrudSidebarLayout;
    dir: CrudDirection;
}

export interface CrudPreferences extends CrudVisualPreferences {
    appearance: CrudAppearance;
}

export interface CrudStylePreset {
    key: string;
    label: string;
    description: string;
    swatch: [string, string, string];
    values: Partial<CrudBrandPreferences>;
}

export interface CrudThemeSharedProp {
    mode?: CrudThemeMode;
    canCustomize?: boolean;
    endpoint?: string | null;
    preferences?: Partial<CrudVisualPreferences>;
    defaults?: Partial<CrudVisualPreferences>;
    customFonts?: CrudFontPreset[];
}

export interface CrudColorPalette {
    key: CrudPaletteKey;
    label: string;
    description: string;
    swatches: {
        light: [string, string, string];
        dark: [string, string, string];
    };
    light?: Record<string, string>;
    dark?: Record<string, string>;
}

export interface CrudAccentPreset {
    key: CrudColorPresetKey;
    label: string;
    swatch: string;
    light?: { primary: string; foreground: string };
    dark?: { primary: string; foreground: string };
}

export interface CrudRadiusPreset {
    key: CrudRadiusKey;
    label: string;
    previewPx: number;
}

export type CrudFontCategory = 'default' | 'sans' | 'serif' | 'mono' | 'custom';

export interface CrudFontPreset {
    key: CrudFontKey;
    label: string;
    description: string;
    category?: CrudFontCategory;
    stack: string | null;
    stylesheetUrl?: string;
}

export interface CrudSidebarThemePreset {
    key: CrudSidebarThemeKey;
    label: string;
    description: string;
    swatch: string;
    swatchAccent: string;
}

export const defaultCrudBrandPreferences: CrudBrandPreferences = {
    palette: 'default',
    colorPreset: 'default',
    radius: 'default',
    font: 'default',
    headingFont: 'default',
    sidebarTheme: 'default',
    menuColor: 'default',
    menuAccent: 'subtle',
    density: 'comfortable',
};

export const defaultCrudVisualPreferences: CrudVisualPreferences = {
    ...defaultCrudBrandPreferences,
    sidebarVariant: 'inset',
    sidebarLayout: 'default',
    dir: 'ltr',
};

export const defaultCrudPreferences: CrudPreferences = {
    appearance: 'system',
    ...defaultCrudVisualPreferences,
};

export const CRUD_STYLE_PRESETS: CrudStylePreset[] = [
    {
        key: 'default',
        label: 'Default',
        description: 'Balanced starter',
        swatch: ['oklch(0.985 0 0)', 'oklch(0.59 0.16 242)', 'oklch(0.922 0 0)'],
        values: { ...defaultCrudBrandPreferences },
    },
    {
        key: 'nova',
        label: 'Nova',
        description: 'Crisp & compact',
        swatch: ['oklch(0.985 0 0)', 'oklch(0.55 0.21 264)', 'oklch(0.245 0.006 286)'],
        values: {
            palette: 'zinc',
            colorPreset: 'indigo',
            radius: '0.5rem',
            font: 'inter',
            headingFont: 'default',
            sidebarTheme: 'default',
            menuColor: 'default',
            menuAccent: 'subtle',
            density: 'compact',
        },
    },
    {
        key: 'vega',
        label: 'Vega',
        description: 'Classic slate glass',
        swatch: ['oklch(0.168 0.042 265)', 'oklch(0.588 0.158 242)', 'oklch(0.968 0.008 248)'],
        values: {
            palette: 'slate',
            colorPreset: 'sky',
            radius: '0.625rem',
            font: 'inter',
            headingFont: 'default',
            sidebarTheme: 'dark',
            menuColor: 'translucent',
            menuAccent: 'subtle',
            density: 'comfortable',
        },
    },
    {
        key: 'maia',
        label: 'Maia',
        description: 'Soft & rounded',
        swatch: ['oklch(0.965 0.007 78)', 'oklch(0.60 0.15 162)', 'oklch(0.908 0.009 72)'],
        values: {
            palette: 'stone',
            colorPreset: 'emerald',
            radius: '1rem',
            font: 'plus-jakarta',
            headingFont: 'plus-jakarta',
            sidebarTheme: 'tinted',
            menuColor: 'translucent',
            menuAccent: 'subtle',
            density: 'spacious',
        },
    },
    {
        key: 'lyra',
        label: 'Lyra',
        description: 'Sharp technical',
        swatch: ['oklch(0.141 0.005 286)', 'oklch(0.32 0.005 286)', 'oklch(0.92 0.004 286)'],
        values: {
            palette: 'zinc',
            colorPreset: 'zinc',
            radius: '0',
            font: 'mono',
            headingFont: 'space-grotesk',
            sidebarTheme: 'dark',
            menuColor: 'inverted',
            menuAccent: 'bold',
            density: 'compact',
        },
    },
    {
        key: 'mira',
        label: 'Mira',
        description: 'Dense mauve bold',
        swatch: ['oklch(0.965 0.01 320)', 'oklch(0.58 0.22 293)', 'oklch(0.25 0.02 320)'],
        values: {
            palette: 'mauve',
            colorPreset: 'violet',
            radius: '0.3rem',
            font: 'dm-sans',
            headingFont: 'space-grotesk',
            sidebarTheme: 'default',
            menuColor: 'default',
            menuAccent: 'bold',
            density: 'compact',
        },
    },
];

const MANAGED_SURFACE_VARS = [
    '--background',
    '--foreground',
    '--card',
    '--card-foreground',
    '--popover',
    '--popover-foreground',
    '--secondary',
    '--secondary-foreground',
    '--muted',
    '--muted-foreground',
    '--accent',
    '--accent-foreground',
    '--border',
    '--input',
    '--sidebar',
    '--sidebar-foreground',
    '--sidebar-accent',
    '--sidebar-accent-foreground',
    '--sidebar-border',
] as const;

const MANAGED_SIDEBAR_VARS = [
    '--sidebar',
    '--sidebar-foreground',
    '--sidebar-primary',
    '--sidebar-primary-foreground',
    '--sidebar-accent',
    '--sidebar-accent-foreground',
    '--sidebar-border',
    '--sidebar-ring',
] as const;

const MANAGED_RADIUS_VARS = [
    '--radius',
    '--radius-xs',
    '--radius-sm',
    '--radius-md',
    '--radius-lg',
    '--radius-xl',
    '--radius-2xl',
    '--radius-3xl',
] as const;

export function isHexColor(value: string): boolean {
    return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function contrastingForegroundForHex(hex: string): string {
    const clean = hex.trim().replace(/^#/, '');
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;

    const linear = (c: number): number =>
        c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

    const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    return luminance > 0.36 ? 'oklch(0.145 0 0)' : 'oklch(0.985 0 0)';
}

export const CRUD_COLOR_PALETTES: CrudColorPalette[] = [
    {
        key: 'default',
        label: 'App Default',
        description: 'Native app.css tokens',
        swatches: {
            light: ['oklch(0.985 0 0)', 'oklch(1 0 0)', 'oklch(0.922 0 0)'],
            dark: ['oklch(0.205 0 0)', 'oklch(0.145 0 0)', 'oklch(0.269 0 0)'],
        },
    },
    {
        key: 'zinc',
        label: 'Zinc',
        description: 'Crisp carbon neutral',
        swatches: {
            light: ['oklch(0.985 0 0)', 'oklch(1 0 0)', 'oklch(0.92 0.004 286.32)'],
            dark: ['oklch(0.175 0.006 285.885)', 'oklch(0.141 0.005 285.823)', 'oklch(0.278 0.006 286.033)'],
        },
        light: {
            '--background': 'oklch(1 0 0)',
            '--foreground': 'oklch(0.141 0.005 285.823)',
            '--card': 'oklch(1 0 0)',
            '--card-foreground': 'oklch(0.141 0.005 285.823)',
            '--popover': 'oklch(1 0 0)',
            '--popover-foreground': 'oklch(0.141 0.005 285.823)',
            '--secondary': 'oklch(0.967 0.001 286.375)',
            '--secondary-foreground': 'oklch(0.21 0.006 285.885)',
            '--muted': 'oklch(0.967 0.001 286.375)',
            '--muted-foreground': 'oklch(0.552 0.016 285.938)',
            '--accent': 'oklch(0.967 0.001 286.375)',
            '--accent-foreground': 'oklch(0.21 0.006 285.885)',
            '--border': 'oklch(0.92 0.004 286.32)',
            '--input': 'oklch(0.92 0.004 286.32)',
            '--sidebar': 'oklch(0.985 0 0)',
            '--sidebar-foreground': 'oklch(0.141 0.005 285.823)',
            '--sidebar-accent': 'oklch(0.955 0.003 286.32)',
            '--sidebar-accent-foreground': 'oklch(0.21 0.006 285.885)',
            '--sidebar-border': 'oklch(0.92 0.004 286.32)',
        },
        dark: {
            '--background': 'oklch(0.141 0.005 285.823)',
            '--foreground': 'oklch(0.985 0 0)',
            '--card': 'oklch(0.178 0.006 285.885)',
            '--card-foreground': 'oklch(0.985 0 0)',
            '--popover': 'oklch(0.178 0.006 285.885)',
            '--popover-foreground': 'oklch(0.985 0 0)',
            '--secondary': 'oklch(0.245 0.006 286.033)',
            '--secondary-foreground': 'oklch(0.985 0 0)',
            '--muted': 'oklch(0.245 0.006 286.033)',
            '--muted-foreground': 'oklch(0.705 0.015 286.067)',
            '--accent': 'oklch(0.245 0.006 286.033)',
            '--accent-foreground': 'oklch(0.985 0 0)',
            '--border': 'oklch(0.278 0.006 286.033)',
            '--input': 'oklch(0.278 0.006 286.033)',
            '--sidebar': 'oklch(0.175 0.006 285.885)',
            '--sidebar-foreground': 'oklch(0.985 0 0)',
            '--sidebar-accent': 'oklch(0.245 0.006 286.033)',
            '--sidebar-accent-foreground': 'oklch(0.985 0 0)',
            '--sidebar-border': 'oklch(0.278 0.006 286.033)',
        },
    },
    {
        key: 'slate',
        label: 'Slate',
        description: 'Cool navy-slate chrome',
        swatches: {
            light: ['oklch(0.968 0.008 247.896)', 'oklch(0.992 0.003 247.858)', 'oklch(0.912 0.014 255.508)'],
            dark: ['oklch(0.168 0.042 264.695)', 'oklch(0.129 0.042 264.695)', 'oklch(0.285 0.04 260.031)'],
        },
        light: {
            '--background': 'oklch(0.992 0.003 247.858)',
            '--foreground': 'oklch(0.129 0.042 264.695)',
            '--card': 'oklch(1 0 0)',
            '--card-foreground': 'oklch(0.129 0.042 264.695)',
            '--popover': 'oklch(1 0 0)',
            '--popover-foreground': 'oklch(0.129 0.042 264.695)',
            '--secondary': 'oklch(0.962 0.008 247.896)',
            '--secondary-foreground': 'oklch(0.208 0.042 265.755)',
            '--muted': 'oklch(0.962 0.008 247.896)',
            '--muted-foreground': 'oklch(0.554 0.046 257.417)',
            '--accent': 'oklch(0.952 0.012 247.896)',
            '--accent-foreground': 'oklch(0.208 0.042 265.755)',
            '--border': 'oklch(0.912 0.014 255.508)',
            '--input': 'oklch(0.912 0.014 255.508)',
            '--sidebar': 'oklch(0.968 0.008 247.896)',
            '--sidebar-foreground': 'oklch(0.129 0.042 264.695)',
            '--sidebar-accent': 'oklch(0.928 0.014 255.508)',
            '--sidebar-accent-foreground': 'oklch(0.208 0.042 265.755)',
            '--sidebar-border': 'oklch(0.902 0.016 255.508)',
        },
        dark: {
            '--background': 'oklch(0.129 0.042 264.695)',
            '--foreground': 'oklch(0.984 0.003 247.858)',
            '--card': 'oklch(0.172 0.042 264.695)',
            '--card-foreground': 'oklch(0.984 0.003 247.858)',
            '--popover': 'oklch(0.172 0.042 264.695)',
            '--popover-foreground': 'oklch(0.984 0.003 247.858)',
            '--secondary': 'oklch(0.245 0.04 260.031)',
            '--secondary-foreground': 'oklch(0.984 0.003 247.858)',
            '--muted': 'oklch(0.245 0.04 260.031)',
            '--muted-foreground': 'oklch(0.704 0.04 256.788)',
            '--accent': 'oklch(0.245 0.04 260.031)',
            '--accent-foreground': 'oklch(0.984 0.003 247.858)',
            '--border': 'oklch(0.285 0.04 260.031)',
            '--input': 'oklch(0.285 0.04 260.031)',
            '--sidebar': 'oklch(0.168 0.042 264.695)',
            '--sidebar-foreground': 'oklch(0.984 0.003 247.858)',
            '--sidebar-accent': 'oklch(0.245 0.04 260.031)',
            '--sidebar-accent-foreground': 'oklch(0.984 0.003 247.858)',
            '--sidebar-border': 'oklch(0.285 0.04 260.031)',
        },
    },
    {
        key: 'stone',
        label: 'Warm Stone',
        description: 'Alabaster & espresso',
        swatches: {
            light: ['oklch(0.965 0.007 78)', 'oklch(0.99 0.004 80)', 'oklch(0.908 0.009 72)'],
            dark: ['oklch(0.182 0.007 52)', 'oklch(0.147 0.006 49.25)', 'oklch(0.285 0.01 55)'],
        },
        light: {
            '--background': 'oklch(0.99 0.004 80)',
            '--foreground': 'oklch(0.147 0.006 49.25)',
            '--card': 'oklch(0.997 0.002 80)',
            '--card-foreground': 'oklch(0.147 0.006 49.25)',
            '--popover': 'oklch(0.997 0.002 80)',
            '--popover-foreground': 'oklch(0.147 0.006 49.25)',
            '--secondary': 'oklch(0.958 0.007 75)',
            '--secondary-foreground': 'oklch(0.216 0.008 56.043)',
            '--muted': 'oklch(0.958 0.007 75)',
            '--muted-foreground': 'oklch(0.553 0.013 58.071)',
            '--accent': 'oklch(0.945 0.009 75)',
            '--accent-foreground': 'oklch(0.216 0.008 56.043)',
            '--border': 'oklch(0.908 0.009 72)',
            '--input': 'oklch(0.908 0.009 72)',
            '--sidebar': 'oklch(0.965 0.007 78)',
            '--sidebar-foreground': 'oklch(0.147 0.006 49.25)',
            '--sidebar-accent': 'oklch(0.93 0.01 75)',
            '--sidebar-accent-foreground': 'oklch(0.216 0.008 56.043)',
            '--sidebar-border': 'oklch(0.90 0.01 72)',
        },
        dark: {
            '--background': 'oklch(0.147 0.006 49.25)',
            '--foreground': 'oklch(0.985 0.002 75)',
            '--card': 'oklch(0.185 0.007 52)',
            '--card-foreground': 'oklch(0.985 0.002 75)',
            '--popover': 'oklch(0.185 0.007 52)',
            '--popover-foreground': 'oklch(0.985 0.002 75)',
            '--secondary': 'oklch(0.25 0.009 55)',
            '--secondary-foreground': 'oklch(0.985 0.002 75)',
            '--muted': 'oklch(0.25 0.009 55)',
            '--muted-foreground': 'oklch(0.709 0.01 56.259)',
            '--accent': 'oklch(0.25 0.009 55)',
            '--accent-foreground': 'oklch(0.985 0.002 75)',
            '--border': 'oklch(0.285 0.01 55)',
            '--input': 'oklch(0.285 0.01 55)',
            '--sidebar': 'oklch(0.182 0.007 52)',
            '--sidebar-foreground': 'oklch(0.985 0.002 75)',
            '--sidebar-accent': 'oklch(0.25 0.009 55)',
            '--sidebar-accent-foreground': 'oklch(0.985 0.002 75)',
            '--sidebar-border': 'oklch(0.285 0.01 55)',
        },
    },
    {
        key: 'mauve',
        label: 'Mauve',
        description: 'Warm plum neutral',
        swatches: {
            light: ['oklch(0.965 0.01 320)', 'oklch(0.99 0.004 320)', 'oklch(0.905 0.012 320)'],
            dark: ['oklch(0.182 0.018 320)', 'oklch(0.15 0.016 320)', 'oklch(0.29 0.022 320)'],
        },
        light: {
            '--background': 'oklch(0.99 0.004 320)',
            '--foreground': 'oklch(0.16 0.016 320)',
            '--card': 'oklch(1 0 0)',
            '--card-foreground': 'oklch(0.16 0.016 320)',
            '--popover': 'oklch(1 0 0)',
            '--popover-foreground': 'oklch(0.16 0.016 320)',
            '--secondary': 'oklch(0.958 0.01 320)',
            '--secondary-foreground': 'oklch(0.22 0.022 320)',
            '--muted': 'oklch(0.958 0.01 320)',
            '--muted-foreground': 'oklch(0.52 0.024 320)',
            '--accent': 'oklch(0.945 0.014 320)',
            '--accent-foreground': 'oklch(0.22 0.022 320)',
            '--border': 'oklch(0.905 0.012 320)',
            '--input': 'oklch(0.905 0.012 320)',
            '--sidebar': 'oklch(0.965 0.01 320)',
            '--sidebar-foreground': 'oklch(0.16 0.016 320)',
            '--sidebar-accent': 'oklch(0.928 0.015 320)',
            '--sidebar-accent-foreground': 'oklch(0.22 0.022 320)',
            '--sidebar-border': 'oklch(0.895 0.014 320)',
        },
        dark: {
            '--background': 'oklch(0.15 0.016 320)',
            '--foreground': 'oklch(0.98 0.004 320)',
            '--card': 'oklch(0.188 0.018 320)',
            '--card-foreground': 'oklch(0.98 0.004 320)',
            '--popover': 'oklch(0.188 0.018 320)',
            '--popover-foreground': 'oklch(0.98 0.004 320)',
            '--secondary': 'oklch(0.25 0.02 320)',
            '--secondary-foreground': 'oklch(0.98 0.004 320)',
            '--muted': 'oklch(0.25 0.02 320)',
            '--muted-foreground': 'oklch(0.715 0.02 320)',
            '--accent': 'oklch(0.25 0.02 320)',
            '--accent-foreground': 'oklch(0.98 0.004 320)',
            '--border': 'oklch(0.29 0.022 320)',
            '--input': 'oklch(0.29 0.022 320)',
            '--sidebar': 'oklch(0.182 0.018 320)',
            '--sidebar-foreground': 'oklch(0.98 0.004 320)',
            '--sidebar-accent': 'oklch(0.25 0.02 320)',
            '--sidebar-accent-foreground': 'oklch(0.98 0.004 320)',
            '--sidebar-border': 'oklch(0.29 0.022 320)',
        },
    },
    {
        key: 'mist',
        label: 'Mist',
        description: 'Cool misty gray',
        swatches: {
            light: ['oklch(0.968 0.007 215)', 'oklch(0.992 0.003 215)', 'oklch(0.908 0.01 215)'],
            dark: ['oklch(0.176 0.016 215)', 'oklch(0.145 0.014 215)', 'oklch(0.285 0.02 215)'],
        },
        light: {
            '--background': 'oklch(0.992 0.003 215)',
            '--foreground': 'oklch(0.155 0.015 215)',
            '--card': 'oklch(1 0 0)',
            '--card-foreground': 'oklch(0.155 0.015 215)',
            '--popover': 'oklch(1 0 0)',
            '--popover-foreground': 'oklch(0.155 0.015 215)',
            '--secondary': 'oklch(0.96 0.008 215)',
            '--secondary-foreground': 'oklch(0.215 0.02 215)',
            '--muted': 'oklch(0.96 0.008 215)',
            '--muted-foreground': 'oklch(0.525 0.02 215)',
            '--accent': 'oklch(0.948 0.01 215)',
            '--accent-foreground': 'oklch(0.215 0.02 215)',
            '--border': 'oklch(0.908 0.01 215)',
            '--input': 'oklch(0.908 0.01 215)',
            '--sidebar': 'oklch(0.968 0.007 215)',
            '--sidebar-foreground': 'oklch(0.155 0.015 215)',
            '--sidebar-accent': 'oklch(0.932 0.012 215)',
            '--sidebar-accent-foreground': 'oklch(0.215 0.02 215)',
            '--sidebar-border': 'oklch(0.898 0.012 215)',
        },
        dark: {
            '--background': 'oklch(0.145 0.014 215)',
            '--foreground': 'oklch(0.98 0.004 215)',
            '--card': 'oklch(0.182 0.016 215)',
            '--card-foreground': 'oklch(0.98 0.004 215)',
            '--popover': 'oklch(0.182 0.016 215)',
            '--popover-foreground': 'oklch(0.98 0.004 215)',
            '--secondary': 'oklch(0.246 0.018 215)',
            '--secondary-foreground': 'oklch(0.98 0.004 215)',
            '--muted': 'oklch(0.246 0.018 215)',
            '--muted-foreground': 'oklch(0.71 0.018 215)',
            '--accent': 'oklch(0.246 0.018 215)',
            '--accent-foreground': 'oklch(0.98 0.004 215)',
            '--border': 'oklch(0.285 0.02 215)',
            '--input': 'oklch(0.285 0.02 215)',
            '--sidebar': 'oklch(0.176 0.016 215)',
            '--sidebar-foreground': 'oklch(0.98 0.004 215)',
            '--sidebar-accent': 'oklch(0.246 0.018 215)',
            '--sidebar-accent-foreground': 'oklch(0.98 0.004 215)',
            '--sidebar-border': 'oklch(0.285 0.02 215)',
        },
    },
    {
        key: 'ocean',
        label: 'Ocean',
        description: 'Airy ice & deep sea',
        swatches: {
            light: ['oklch(0.962 0.014 225)', 'oklch(0.99 0.006 225)', 'oklch(0.90 0.018 225)'],
            dark: ['oklch(0.175 0.032 232)', 'oklch(0.142 0.03 232)', 'oklch(0.285 0.036 232)'],
        },
        light: {
            '--background': 'oklch(0.99 0.006 225)',
            '--foreground': 'oklch(0.16 0.032 232)',
            '--card': 'oklch(1 0 0)',
            '--card-foreground': 'oklch(0.16 0.032 232)',
            '--popover': 'oklch(1 0 0)',
            '--popover-foreground': 'oklch(0.16 0.032 232)',
            '--secondary': 'oklch(0.955 0.015 225)',
            '--secondary-foreground': 'oklch(0.22 0.04 232)',
            '--muted': 'oklch(0.955 0.015 225)',
            '--muted-foreground': 'oklch(0.51 0.04 230)',
            '--accent': 'oklch(0.94 0.02 225)',
            '--accent-foreground': 'oklch(0.22 0.04 232)',
            '--border': 'oklch(0.90 0.018 225)',
            '--input': 'oklch(0.90 0.018 225)',
            '--sidebar': 'oklch(0.962 0.014 225)',
            '--sidebar-foreground': 'oklch(0.16 0.032 232)',
            '--sidebar-accent': 'oklch(0.92 0.022 225)',
            '--sidebar-accent-foreground': 'oklch(0.22 0.04 232)',
            '--sidebar-border': 'oklch(0.89 0.02 225)',
        },
        dark: {
            '--background': 'oklch(0.142 0.03 232)',
            '--foreground': 'oklch(0.975 0.008 225)',
            '--card': 'oklch(0.18 0.032 232)',
            '--card-foreground': 'oklch(0.975 0.008 225)',
            '--popover': 'oklch(0.18 0.032 232)',
            '--popover-foreground': 'oklch(0.975 0.008 225)',
            '--secondary': 'oklch(0.245 0.035 232)',
            '--secondary-foreground': 'oklch(0.975 0.008 225)',
            '--muted': 'oklch(0.245 0.035 232)',
            '--muted-foreground': 'oklch(0.71 0.035 228)',
            '--accent': 'oklch(0.245 0.035 232)',
            '--accent-foreground': 'oklch(0.975 0.008 225)',
            '--border': 'oklch(0.285 0.036 232)',
            '--input': 'oklch(0.285 0.036 232)',
            '--sidebar': 'oklch(0.175 0.032 232)',
            '--sidebar-foreground': 'oklch(0.975 0.008 225)',
            '--sidebar-accent': 'oklch(0.245 0.035 232)',
            '--sidebar-accent-foreground': 'oklch(0.975 0.008 225)',
            '--sidebar-border': 'oklch(0.285 0.036 232)',
        },
    },
    {
        key: 'sage',
        label: 'Sage',
        description: 'Calm eucalyptus & pine',
        swatches: {
            light: ['oklch(0.962 0.012 155)', 'oklch(0.99 0.005 155)', 'oklch(0.902 0.016 155)'],
            dark: ['oklch(0.178 0.022 162)', 'oklch(0.146 0.02 162)', 'oklch(0.286 0.026 162)'],
        },
        light: {
            '--background': 'oklch(0.99 0.005 155)',
            '--foreground': 'oklch(0.16 0.024 162)',
            '--card': 'oklch(1 0 0)',
            '--card-foreground': 'oklch(0.16 0.024 162)',
            '--popover': 'oklch(1 0 0)',
            '--popover-foreground': 'oklch(0.16 0.024 162)',
            '--secondary': 'oklch(0.955 0.014 155)',
            '--secondary-foreground': 'oklch(0.22 0.032 162)',
            '--muted': 'oklch(0.955 0.014 155)',
            '--muted-foreground': 'oklch(0.50 0.03 160)',
            '--accent': 'oklch(0.94 0.018 155)',
            '--accent-foreground': 'oklch(0.22 0.032 162)',
            '--border': 'oklch(0.902 0.016 155)',
            '--input': 'oklch(0.902 0.016 155)',
            '--sidebar': 'oklch(0.962 0.012 155)',
            '--sidebar-foreground': 'oklch(0.16 0.024 162)',
            '--sidebar-accent': 'oklch(0.922 0.02 155)',
            '--sidebar-accent-foreground': 'oklch(0.22 0.032 162)',
            '--sidebar-border': 'oklch(0.892 0.018 155)',
        },
        dark: {
            '--background': 'oklch(0.146 0.02 162)',
            '--foreground': 'oklch(0.978 0.006 155)',
            '--card': 'oklch(0.184 0.022 162)',
            '--card-foreground': 'oklch(0.978 0.006 155)',
            '--popover': 'oklch(0.184 0.022 162)',
            '--popover-foreground': 'oklch(0.978 0.006 155)',
            '--secondary': 'oklch(0.246 0.024 162)',
            '--secondary-foreground': 'oklch(0.978 0.006 155)',
            '--muted': 'oklch(0.246 0.024 162)',
            '--muted-foreground': 'oklch(0.71 0.026 158)',
            '--accent': 'oklch(0.246 0.024 162)',
            '--accent-foreground': 'oklch(0.978 0.006 155)',
            '--border': 'oklch(0.286 0.026 162)',
            '--input': 'oklch(0.286 0.026 162)',
            '--sidebar': 'oklch(0.178 0.022 162)',
            '--sidebar-foreground': 'oklch(0.978 0.006 155)',
            '--sidebar-accent': 'oklch(0.246 0.024 162)',
            '--sidebar-accent-foreground': 'oklch(0.978 0.006 155)',
            '--sidebar-border': 'oklch(0.286 0.026 162)',
        },
    },
    {
        key: 'nord',
        label: 'Nordic',
        description: 'Polar snow & frost',
        swatches: {
            light: ['oklch(0.955 0.012 248)', 'oklch(0.98 0.008 248)', 'oklch(0.89 0.016 248)'],
            dark: ['oklch(0.248 0.024 256)', 'oklch(0.22 0.022 256)', 'oklch(0.35 0.028 256)'],
        },
        light: {
            '--background': 'oklch(0.98 0.008 248)',
            '--foreground': 'oklch(0.24 0.022 256)',
            '--card': 'oklch(0.995 0.004 248)',
            '--card-foreground': 'oklch(0.24 0.022 256)',
            '--popover': 'oklch(0.995 0.004 248)',
            '--popover-foreground': 'oklch(0.24 0.022 256)',
            '--secondary': 'oklch(0.945 0.012 248)',
            '--secondary-foreground': 'oklch(0.27 0.025 256)',
            '--muted': 'oklch(0.945 0.012 248)',
            '--muted-foreground': 'oklch(0.50 0.028 254)',
            '--accent': 'oklch(0.928 0.016 248)',
            '--accent-foreground': 'oklch(0.27 0.025 256)',
            '--border': 'oklch(0.89 0.016 248)',
            '--input': 'oklch(0.89 0.016 248)',
            '--sidebar': 'oklch(0.955 0.012 248)',
            '--sidebar-foreground': 'oklch(0.24 0.022 256)',
            '--sidebar-accent': 'oklch(0.915 0.018 248)',
            '--sidebar-accent-foreground': 'oklch(0.27 0.025 256)',
            '--sidebar-border': 'oklch(0.88 0.018 248)',
        },
        dark: {
            '--background': 'oklch(0.22 0.022 256)',
            '--foreground': 'oklch(0.95 0.01 248)',
            '--card': 'oklch(0.258 0.024 256)',
            '--card-foreground': 'oklch(0.95 0.01 248)',
            '--popover': 'oklch(0.258 0.024 256)',
            '--popover-foreground': 'oklch(0.95 0.01 248)',
            '--secondary': 'oklch(0.31 0.026 256)',
            '--secondary-foreground': 'oklch(0.95 0.01 248)',
            '--muted': 'oklch(0.31 0.026 256)',
            '--muted-foreground': 'oklch(0.76 0.022 252)',
            '--accent': 'oklch(0.31 0.026 256)',
            '--accent-foreground': 'oklch(0.95 0.01 248)',
            '--border': 'oklch(0.35 0.028 256)',
            '--input': 'oklch(0.35 0.028 256)',
            '--sidebar': 'oklch(0.248 0.024 256)',
            '--sidebar-foreground': 'oklch(0.95 0.01 248)',
            '--sidebar-accent': 'oklch(0.31 0.026 256)',
            '--sidebar-accent-foreground': 'oklch(0.95 0.01 248)',
            '--sidebar-border': 'oklch(0.35 0.028 256)',
        },
    },
    {
        key: 'midnight',
        label: 'Midnight',
        description: 'Lavender mist & obsidian',
        swatches: {
            light: ['oklch(0.964 0.012 275)', 'oklch(0.992 0.005 275)', 'oklch(0.902 0.016 275)'],
            dark: ['oklch(0.142 0.026 275)', 'oklch(0.105 0.022 275)', 'oklch(0.255 0.032 275)'],
        },
        light: {
            '--background': 'oklch(0.992 0.005 275)',
            '--foreground': 'oklch(0.15 0.032 275)',
            '--card': 'oklch(1 0 0)',
            '--card-foreground': 'oklch(0.15 0.032 275)',
            '--popover': 'oklch(1 0 0)',
            '--popover-foreground': 'oklch(0.15 0.032 275)',
            '--secondary': 'oklch(0.955 0.014 275)',
            '--secondary-foreground': 'oklch(0.22 0.04 275)',
            '--muted': 'oklch(0.955 0.014 275)',
            '--muted-foreground': 'oklch(0.51 0.038 275)',
            '--accent': 'oklch(0.942 0.018 275)',
            '--accent-foreground': 'oklch(0.22 0.04 275)',
            '--border': 'oklch(0.902 0.016 275)',
            '--input': 'oklch(0.902 0.016 275)',
            '--sidebar': 'oklch(0.964 0.012 275)',
            '--sidebar-foreground': 'oklch(0.15 0.032 275)',
            '--sidebar-accent': 'oklch(0.925 0.02 275)',
            '--sidebar-accent-foreground': 'oklch(0.22 0.04 275)',
            '--sidebar-border': 'oklch(0.892 0.018 275)',
        },
        dark: {
            '--background': 'oklch(0.105 0.022 275)',
            '--foreground': 'oklch(0.978 0.006 275)',
            '--card': 'oklch(0.148 0.026 275)',
            '--card-foreground': 'oklch(0.978 0.006 275)',
            '--popover': 'oklch(0.148 0.026 275)',
            '--popover-foreground': 'oklch(0.978 0.006 275)',
            '--secondary': 'oklch(0.215 0.03 275)',
            '--secondary-foreground': 'oklch(0.978 0.006 275)',
            '--muted': 'oklch(0.215 0.03 275)',
            '--muted-foreground': 'oklch(0.71 0.032 275)',
            '--accent': 'oklch(0.215 0.03 275)',
            '--accent-foreground': 'oklch(0.978 0.006 275)',
            '--border': 'oklch(0.255 0.032 275)',
            '--input': 'oklch(0.255 0.032 275)',
            '--sidebar': 'oklch(0.142 0.026 275)',
            '--sidebar-foreground': 'oklch(0.978 0.006 275)',
            '--sidebar-accent': 'oklch(0.215 0.03 275)',
            '--sidebar-accent-foreground': 'oklch(0.978 0.006 275)',
            '--sidebar-border': 'oklch(0.255 0.032 275)',
        },
    },
];

export const CRUD_COLOR_PRESETS: CrudAccentPreset[] = [
    {
        key: 'default',
        label: 'Default',
        swatch: customThemeColors.primary ?? 'oklch(0.59 0.16 241.96)',
    },
    {
        key: 'sky',
        label: 'Sky',
        swatch: 'oklch(0.588 0.158 242)',
        light: { primary: 'oklch(0.54 0.155 242)', foreground: 'oklch(0.985 0 0)' },
        dark: { primary: 'oklch(0.68 0.16 237)', foreground: 'oklch(0.14 0.02 242)' },
    },
    {
        key: 'indigo',
        label: 'Indigo',
        swatch: 'oklch(0.55 0.21 264)',
        light: { primary: 'oklch(0.51 0.21 264)', foreground: 'oklch(0.985 0 0)' },
        dark: { primary: 'oklch(0.62 0.20 264)', foreground: 'oklch(0.985 0 0)' },
    },
    {
        key: 'emerald',
        label: 'Emerald',
        swatch: 'oklch(0.60 0.15 162)',
        light: { primary: 'oklch(0.52 0.14 162)', foreground: 'oklch(0.985 0 0)' },
        dark: { primary: 'oklch(0.69 0.16 162)', foreground: 'oklch(0.14 0.03 162)' },
    },
    {
        key: 'violet',
        label: 'Violet',
        swatch: 'oklch(0.58 0.22 293)',
        light: { primary: 'oklch(0.52 0.22 293)', foreground: 'oklch(0.985 0 0)' },
        dark: { primary: 'oklch(0.65 0.21 293)', foreground: 'oklch(0.985 0 0)' },
    },
    {
        key: 'rose',
        label: 'Rose',
        swatch: 'oklch(0.59 0.22 15)',
        light: { primary: 'oklch(0.55 0.22 15)', foreground: 'oklch(0.985 0 0)' },
        dark: { primary: 'oklch(0.65 0.21 16)', foreground: 'oklch(0.985 0 0)' },
    },
    {
        key: 'amber',
        label: 'Amber',
        swatch: 'oklch(0.72 0.17 68)',
        light: { primary: 'oklch(0.66 0.17 65)', foreground: 'oklch(0.145 0 0)' },
        dark: { primary: 'oklch(0.76 0.17 70)', foreground: 'oklch(0.145 0 0)' },
    },
    {
        key: 'orange',
        label: 'Orange',
        swatch: 'oklch(0.64 0.20 40)',
        light: { primary: 'oklch(0.58 0.20 38)', foreground: 'oklch(0.985 0 0)' },
        dark: { primary: 'oklch(0.70 0.19 42)', foreground: 'oklch(0.145 0 0)' },
    },
    {
        key: 'zinc',
        label: 'Mono',
        swatch: 'oklch(0.32 0.005 286)',
        light: { primary: 'oklch(0.21 0.006 286)', foreground: 'oklch(0.985 0 0)' },
        dark: { primary: 'oklch(0.92 0.004 286)', foreground: 'oklch(0.145 0 0)' },
    },
];

export const CRUD_RADIUS_PRESETS: CrudRadiusPreset[] = [
    { key: 'default', label: 'Default', previewPx: 10 },
    { key: '0', label: '0', previewPx: 0 },
    { key: '0.3rem', label: '0.3', previewPx: 5 },
    { key: '0.5rem', label: '0.5', previewPx: 8 },
    { key: '0.625rem', label: '0.625', previewPx: 10 },
    { key: '0.75rem', label: '0.75', previewPx: 12 },
    { key: '1rem', label: '1.0', previewPx: 16 },
];

export const CRUD_SIDEBAR_THEMES: CrudSidebarThemePreset[] = [
    {
        key: 'default',
        label: 'Match',
        description: 'Follows palette',
        swatch: 'var(--background)',
        swatchAccent: 'var(--border)',
    },
    {
        key: 'dark',
        label: 'Dark',
        description: 'Always dark rail',
        swatch: 'oklch(0.165 0.014 260)',
        swatchAccent: 'oklch(0.32 0.02 260)',
    },
    {
        key: 'light',
        label: 'Light',
        description: 'Always crisp light',
        swatch: 'oklch(0.99 0 0)',
        swatchAccent: 'oklch(0.88 0.006 260)',
    },
    {
        key: 'tinted',
        label: 'Tinted',
        description: 'Soft accent wash',
        swatch: 'color-mix(in oklch, var(--primary) 16%, var(--background))',
        swatchAccent: 'var(--primary)',
    },
    {
        key: 'brand',
        label: 'Brand',
        description: 'Full accent color',
        swatch: 'var(--primary)',
        swatchAccent: 'var(--primary-foreground)',
    },
];

export const CRUD_FONT_PRESETS: CrudFontPreset[] = [
    {
        key: 'default',
        label: 'App Default',
        description: 'Host app.css font',
        category: 'default',
        stack: null,
    },
    // Sans-serif (all ui.shadcn.com/create sans fonts + Plus Jakarta, Urbanist, Bricolage Grotesque)
    {
        key: 'geist',
        label: 'Geist',
        description: 'Modern Vercel sans',
        category: 'sans',
        stack: "'Geist', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=geist:400,500,600,700&display=swap',
    },
    {
        key: 'inter',
        label: 'Inter',
        description: 'Clean UI sans-serif',
        category: 'sans',
        stack: "'Inter', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=inter:400,500,600,700&display=swap',
    },
    {
        key: 'urbanist',
        label: 'Urbanist',
        description: 'Clean geometric sans',
        category: 'sans',
        stack: "'Urbanist', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=urbanist:400,500,600,700&display=swap',
    },
    {
        key: 'bricolage-grotesque',
        label: 'Bricolage Grotesque',
        description: 'Expressive modern grotesque',
        category: 'sans',
        stack: "'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=bricolage-grotesque:400,500,600,700&display=swap',
    },
    {
        key: 'plus-jakarta',
        label: 'Plus Jakarta Sans',
        description: 'Crisp product display',
        category: 'sans',
        stack: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=plus-jakarta-sans:400,500,600,700&display=swap',
    },
    {
        key: 'dm-sans',
        label: 'DM Sans',
        description: 'Friendly geometric sans',
        category: 'sans',
        stack: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=dm-sans:400,500,600,700&display=swap',
    },
    {
        key: 'manrope',
        label: 'Manrope',
        description: 'Modern geometric sans',
        category: 'sans',
        stack: "'Manrope', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=manrope:400,500,600,700&display=swap',
    },
    {
        key: 'figtree',
        label: 'Figtree',
        description: 'Warm approachable sans',
        category: 'sans',
        stack: "'Figtree', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=figtree:400,500,600,700&display=swap',
    },
    {
        key: 'outfit',
        label: 'Outfit',
        description: 'Bold geometric sans',
        category: 'sans',
        stack: "'Outfit', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=outfit:400,500,600,700&display=swap',
    },
    {
        key: 'space-grotesk',
        label: 'Space Grotesk',
        description: 'Tech display geometric',
        category: 'sans',
        stack: "'Space Grotesk', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=space-grotesk:400,500,600,700&display=swap',
    },
    {
        key: 'instrument-sans',
        label: 'Instrument Sans',
        description: 'Sharp editorial sans',
        category: 'sans',
        stack: "'Instrument Sans', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=instrument-sans:400,500,600,700&display=swap',
    },
    {
        key: 'public-sans',
        label: 'Public Sans',
        description: 'Neutral UI grotesk',
        category: 'sans',
        stack: "'Public Sans', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=public-sans:400,500,600,700&display=swap',
    },
    {
        key: 'nunito-sans',
        label: 'Nunito Sans',
        description: 'Balanced rounded sans',
        category: 'sans',
        stack: "'Nunito Sans', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=nunito-sans:400,500,600,700&display=swap',
    },
    {
        key: 'noto-sans',
        label: 'Noto Sans',
        description: 'Global multi-script sans',
        category: 'sans',
        stack: "'Noto Sans', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=noto-sans:400,500,600,700&display=swap',
    },
    {
        key: 'roboto',
        label: 'Roboto',
        description: 'Classic neo-grotesque',
        category: 'sans',
        stack: "'Roboto', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=roboto:400,500,700&display=swap',
    },
    {
        key: 'raleway',
        label: 'Raleway',
        description: 'Elegant airy display',
        category: 'sans',
        stack: "'Raleway', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=raleway:400,500,600,700&display=swap',
    },
    {
        key: 'montserrat',
        label: 'Montserrat',
        description: 'Urban geometric sans',
        category: 'sans',
        stack: "'Montserrat', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=montserrat:400,500,600,700&display=swap',
    },
    {
        key: 'ibm-plex-sans',
        label: 'IBM Plex Sans',
        description: 'Technical humanist sans',
        category: 'sans',
        stack: "'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=ibm-plex-sans:400,500,600,700&display=swap',
    },
    {
        key: 'source-sans-3',
        label: 'Source Sans 3',
        description: 'Clean readable UI sans',
        category: 'sans',
        stack: "'Source Sans 3', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=source-sans-3:400,500,600,700&display=swap',
    },
    {
        key: 'oxanium',
        label: 'Oxanium',
        description: 'Squared sci-fi display',
        category: 'sans',
        stack: "'Oxanium', ui-sans-serif, system-ui, sans-serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=oxanium:400,500,600,700&display=swap',
    },
    {
        key: 'system',
        label: 'System UI',
        description: 'Native OS typography',
        category: 'sans',
        stack: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    },
    // Serif (all ui.shadcn.com/create serif fonts + system serif)
    {
        key: 'playfair-display',
        label: 'Playfair Display',
        description: 'High-contrast editorial',
        category: 'serif',
        stack: "'Playfair Display', ui-serif, Georgia, serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=playfair-display:400,500,600,700&display=swap',
    },
    {
        key: 'instrument-serif',
        label: 'Instrument Serif',
        description: 'Condensed display serif',
        category: 'serif',
        stack: "'Instrument Serif', ui-serif, Georgia, serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=instrument-serif:400&display=swap',
    },
    {
        key: 'lora',
        label: 'Lora',
        description: 'Contemporary balanced serif',
        category: 'serif',
        stack: "'Lora', ui-serif, Georgia, serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=lora:400,500,600,700&display=swap',
    },
    {
        key: 'merriweather',
        label: 'Merriweather',
        description: 'Readable screen serif',
        category: 'serif',
        stack: "'Merriweather', ui-serif, Georgia, serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=merriweather:400,700&display=swap',
    },
    {
        key: 'noto-serif',
        label: 'Noto Serif',
        description: 'Classic multi-script serif',
        category: 'serif',
        stack: "'Noto Serif', ui-serif, Georgia, serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=noto-serif:400,500,600,700&display=swap',
    },
    {
        key: 'roboto-slab',
        label: 'Roboto Slab',
        description: 'Geometric slab serif',
        category: 'serif',
        stack: "'Roboto Slab', ui-serif, Georgia, serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=roboto-slab:400,500,600,700&display=swap',
    },
    {
        key: 'eb-garamond',
        label: 'EB Garamond',
        description: 'Classic literary serif',
        category: 'serif',
        stack: "'EB Garamond', ui-serif, Georgia, serif",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=eb-garamond:400,500,600,700&display=swap',
    },
    {
        key: 'serif',
        label: 'Editorial Serif',
        description: 'Classic Georgia / Cambria',
        category: 'serif',
        stack: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
    },
    // Monospace (all ui.shadcn.com/create mono fonts + system mono)
    {
        key: 'jetbrains-mono',
        label: 'JetBrains Mono',
        description: 'Developer code monospace',
        category: 'mono',
        stack: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=jetbrains-mono:400,500,600,700&display=swap',
    },
    {
        key: 'geist-mono',
        label: 'Geist Mono',
        description: 'Crisp technical monospace',
        category: 'mono',
        stack: "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        stylesheetUrl:
            'https://fonts.bunny.net/css?family=geist-mono:400,500,600,700&display=swap',
    },
    {
        key: 'mono',
        label: 'System Mono',
        description: 'Native OS monospace',
        category: 'mono',
        stack: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    },
];

// ── Internal Store State ─────────────────────────────────────

const APPEARANCE_KEY = 'appearance';
const PREFERENCES_KEY = 'crud-preferences';
const PERSONAL_PREFERENCES_KEY = 'crud-personal-preferences';

type PersonalOverrideShape = Partial<{
    sidebarVariant: CrudSidebarVariant;
    sidebarLayout: CrudSidebarLayout;
    dir: CrudDirection;
}>;

interface StoreSnapshot {
    mode: CrudThemeMode;
    /** Whether the current user can customize Brand Theme tokens (Palette, Accent, Radius, Fonts, Menu, Density, Sidebar Color). */
    canCustomize: boolean;
    endpoint: string | null;
    preferences: CrudPreferences;
    resolvedAppearance: CrudResolvedAppearance;
    serverPreferences: CrudVisualPreferences;
    defaults: CrudVisualPreferences;
    hasUnsavedChanges: boolean;
    hasPersonalOverrides: boolean;
    saving: boolean;
}

const listeners = new Set<() => void>();

let initialized = false;
let loadWebFontsEnabled = true;
let activePalettes: CrudColorPalette[] = CRUD_COLOR_PALETTES;
let activeColorPresets: CrudAccentPreset[] = CRUD_COLOR_PRESETS;
let baseFonts: CrudFontPreset[] = CRUD_FONT_PRESETS;
let serverCustomFonts: CrudFontPreset[] = [];
let activeFonts: CrudFontPreset[] = CRUD_FONT_PRESETS;

function rebuildActiveFonts(): void {
    const seen = new Set<string>();
    const merged: CrudFontPreset[] = [];
    for (const font of [...baseFonts, ...serverCustomFonts]) {
        if (!font || !font.key || seen.has(font.key)) continue;
        seen.add(font.key);
        merged.push(font);
    }
    activeFonts = merged;
}

let serverSynced = false;
let currentMode: CrudThemeMode = 'user';
let currentCanCustomize = true;
let currentEndpoint: string | null = '/crud/theme';
let currentDefaults: CrudVisualPreferences = { ...defaultCrudVisualPreferences };
let currentServerPrefs: CrudVisualPreferences = { ...defaultCrudVisualPreferences };
let currentDraftBrand: CrudBrandPreferences | null = null;
let currentLocalBrand: CrudBrandPreferences = { ...defaultCrudBrandPreferences };
let currentPersonalOverrides: PersonalOverrideShape = {};
let currentAppearance: CrudAppearance = 'system';
let isSaving = false;

let cachedSnapshot: StoreSnapshot | null = null;

function setCookie(name: string, value: string, days = 365): void {
    if (typeof document === 'undefined') return;
    const maxAge = days * 24 * 60 * 60;
    document.cookie = `${name}=${encodeURIComponent(value)};path=/;max-age=${maxAge};SameSite=Lax`;
}

function prefersDarkMode(): boolean {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function resolveAppearance(appearance: CrudAppearance): CrudResolvedAppearance {
    if (appearance === 'dark') return 'dark';
    if (appearance === 'light') return 'light';
    return prefersDarkMode() ? 'dark' : 'light';
}

function readStoredAppearance(): CrudAppearance {
    if (typeof window === 'undefined') return 'system';
    try {
        const stored = window.localStorage.getItem(APPEARANCE_KEY);
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
            return stored;
        }
    } catch {
        // Ignore storage errors (private mode / blocked storage)
    }
    return 'system';
}

function readStoredLocalBrand(): CrudBrandPreferences {
    if (typeof window === 'undefined') return extractBrand(currentDefaults);
    try {
        const raw = window.localStorage.getItem(PREFERENCES_KEY);
        if (!raw) return extractBrand(currentDefaults);
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            return mergeBrandPreferences(extractBrand(currentDefaults), parsed);
        }
    } catch {
        // Ignore malformed JSON or storage errors
    }
    return extractBrand(currentDefaults);
}

function writeStoredLocalBrand(prefs: CrudBrandPreferences): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
    } catch {
        // Ignore quota/storage errors
    }
}

function readStoredPersonalOverrides(): PersonalOverrideShape {
    if (typeof window === 'undefined') return {};
    try {
        const raw = window.localStorage.getItem(PERSONAL_PREFERENCES_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return sanitizePersonalOverrides(parsed);
            }
        }
        // Migrate legacy personal keys from `crud-preferences` if present
        const legacy = window.localStorage.getItem(PREFERENCES_KEY);
        if (legacy) {
            const parsed = JSON.parse(legacy);
            if (parsed && typeof parsed === 'object') {
                return sanitizePersonalOverrides(parsed);
            }
        }
    } catch {
        // Ignore storage errors
    }
    return {};
}

function writeStoredPersonalOverrides(overrides: PersonalOverrideShape): void {
    if (typeof window === 'undefined') return;
    try {
        if (Object.keys(overrides).length === 0) {
            window.localStorage.removeItem(PERSONAL_PREFERENCES_KEY);
        } else {
            window.localStorage.setItem(
                PERSONAL_PREFERENCES_KEY,
                JSON.stringify(overrides),
            );
        }
    } catch {
        // Ignore quota/storage errors
    }
}

function sanitizePersonalOverrides(
    input: Record<string, unknown>,
): PersonalOverrideShape {
    const out: PersonalOverrideShape = {};
    if (
        input.sidebarVariant === 'inset' ||
        input.sidebarVariant === 'floating' ||
        input.sidebarVariant === 'sidebar'
    ) {
        out.sidebarVariant = input.sidebarVariant;
    }
    if (
        input.sidebarLayout === 'default' ||
        input.sidebarLayout === 'compact' ||
        input.sidebarLayout === 'full'
    ) {
        out.sidebarLayout = input.sidebarLayout;
    }
    if (input.dir === 'ltr' || input.dir === 'rtl') {
        out.dir = input.dir;
    }
    return out;
}

function extractBrand(v: CrudVisualPreferences): CrudBrandPreferences {
    return {
        palette: v.palette,
        colorPreset: v.colorPreset,
        radius: v.radius,
        font: v.font,
        headingFont: v.headingFont,
        sidebarTheme: v.sidebarTheme,
        menuColor: v.menuColor,
        menuAccent: v.menuAccent,
        density: v.density,
    };
}

function normalizeFontKey(
    key: CrudFontKey | undefined,
    fallback: CrudFontKey,
): CrudFontKey {
    if (!key) return fallback;
    return key === 'playfair' ? 'playfair-display' : key;
}

function mergeBrandPreferences(
    base: CrudBrandPreferences,
    partial?: Partial<CrudBrandPreferences> | null,
): CrudBrandPreferences {
    if (!partial) return { ...base };
    return {
        palette: partial.palette ?? base.palette,
        colorPreset: partial.colorPreset ?? base.colorPreset,
        radius: partial.radius ?? base.radius,
        font: normalizeFontKey(partial.font, base.font),
        headingFont: normalizeFontKey(partial.headingFont, base.headingFont),
        sidebarTheme: partial.sidebarTheme ?? base.sidebarTheme,
        menuColor:
            partial.menuColor === 'default' ||
            partial.menuColor === 'translucent' ||
            partial.menuColor === 'inverted' ||
            partial.menuColor === 'inverted-translucent'
                ? partial.menuColor
                : base.menuColor,
        menuAccent:
            partial.menuAccent === 'subtle' || partial.menuAccent === 'bold'
                ? partial.menuAccent
                : base.menuAccent,
        density:
            partial.density === 'comfortable' ||
            partial.density === 'compact' ||
            partial.density === 'spacious'
                ? partial.density
                : base.density,
    };
}

function mergeVisualPreferences(
    base: CrudVisualPreferences,
    partial?: Partial<CrudVisualPreferences> | null,
): CrudVisualPreferences {
    if (!partial) return { ...base };
    return {
        ...mergeBrandPreferences(extractBrand(base), partial),
        sidebarVariant:
            partial.sidebarVariant === 'inset' ||
            partial.sidebarVariant === 'floating' ||
            partial.sidebarVariant === 'sidebar'
                ? partial.sidebarVariant
                : base.sidebarVariant,
        sidebarLayout:
            partial.sidebarLayout === 'default' ||
            partial.sidebarLayout === 'compact' ||
            partial.sidebarLayout === 'full'
                ? partial.sidebarLayout
                : base.sidebarLayout,
        dir:
            partial.dir === 'ltr' || partial.dir === 'rtl'
                ? partial.dir
                : base.dir,
    };
}

function brandPreferencesEqual(
    a: CrudBrandPreferences,
    b: CrudBrandPreferences,
): boolean {
    return (
        a.palette === b.palette &&
        a.colorPreset === b.colorPreset &&
        a.radius === b.radius &&
        a.font === b.font &&
        a.headingFont === b.headingFont &&
        a.sidebarTheme === b.sidebarTheme &&
        a.menuColor === b.menuColor &&
        a.menuAccent === b.menuAccent &&
        a.density === b.density
    );
}

function visualPreferencesEqual(
    a: CrudVisualPreferences,
    b: CrudVisualPreferences,
): boolean {
    return (
        brandPreferencesEqual(extractBrand(a), extractBrand(b)) &&
        a.sidebarVariant === b.sidebarVariant &&
        a.sidebarLayout === b.sidebarLayout &&
        a.dir === b.dir
    );
}

function getEffectiveBrandPreferences(): CrudBrandPreferences {
    if (currentMode === 'global') {
        if (currentCanCustomize && currentDraftBrand !== null) {
            return currentDraftBrand;
        }
        return extractBrand(currentServerPrefs);
    }

    if (currentMode === 'locked') {
        return extractBrand(currentServerPrefs);
    }

    return currentLocalBrand;
}

function getEffectiveVisualPreferences(): CrudVisualPreferences {
    const brand = getEffectiveBrandPreferences();
    return {
        ...brand,
        sidebarVariant:
            currentPersonalOverrides.sidebarVariant ??
            currentServerPrefs.sidebarVariant,
        sidebarLayout:
            currentPersonalOverrides.sidebarLayout ??
            currentServerPrefs.sidebarLayout,
        dir: currentPersonalOverrides.dir ?? currentServerPrefs.dir,
    };
}

function ensureWebFontLoaded(preset: CrudFontPreset): void {
    if (
        !loadWebFontsEnabled ||
        typeof document === 'undefined' ||
        !preset.stylesheetUrl
    ) {
        return;
    }

    const existing = document.head.querySelector(
        `link[data-crud-font="${preset.key}"]`,
    );
    if (existing) return;

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = preset.stylesheetUrl;
    link.dataset.crudFont = preset.key;
    document.head.appendChild(link);
}

const SHELL_EFFECTS_STYLE_ID = 'crud-shell-effects';

function syncShellEffectsStyle(visual: CrudVisualPreferences): void {
    if (typeof document === 'undefined') return;

    const rules: string[] = [];

    if (visual.headingFont !== 'default') {
        rules.push('h1,h2,h3,h4{font-family:var(--font-heading);}');
    }

    if (visual.sidebarTheme !== 'default') {
        rules.push(
            '[data-slot="sidebar"][data-mobile="true"],[data-slot="sidebar"][data-variant="sidebar"]>div{border-color:var(--sidebar-border);}',
        );
    }

    if (
        visual.menuColor === 'inverted' ||
        visual.menuColor === 'inverted-translucent'
    ) {
        const menuSelLight =
            ':root [data-slot="dropdown-menu-content"],:root [data-slot="dropdown-menu-sub-content"],:root [data-slot="popover-content"],:root [data-slot="select-content"]';
        const menuSelDark =
            '.dark [data-slot="dropdown-menu-content"],.dark [data-slot="dropdown-menu-sub-content"],.dark [data-slot="popover-content"],.dark [data-slot="select-content"]';
        rules.push(
            `${menuSelLight}{--popover:oklch(0.175 0.014 260);--color-popover:oklch(0.175 0.014 260);--popover-foreground:oklch(0.965 0.004 260);--color-popover-foreground:oklch(0.965 0.004 260);--foreground:oklch(0.965 0.004 260);--color-foreground:oklch(0.965 0.004 260);--accent:oklch(0.26 0.018 260);--color-accent:oklch(0.26 0.018 260);--accent-foreground:oklch(0.985 0 0);--color-accent-foreground:oklch(0.985 0 0);--muted:oklch(0.24 0.016 260);--color-muted:oklch(0.24 0.016 260);--muted-foreground:oklch(0.74 0.014 260);--color-muted-foreground:oklch(0.74 0.014 260);--border:oklch(0.29 0.018 260);--color-border:oklch(0.29 0.018 260);--destructive:oklch(0.704 0.191 22.216);--color-destructive:oklch(0.704 0.191 22.216);background-color:var(--popover);color:var(--popover-foreground);border-color:var(--border);}`,
            `${menuSelDark}{--popover:oklch(0.985 0.002 260);--color-popover:oklch(0.985 0.002 260);--popover-foreground:oklch(0.16 0.014 260);--color-popover-foreground:oklch(0.16 0.014 260);--foreground:oklch(0.16 0.014 260);--color-foreground:oklch(0.16 0.014 260);--accent:oklch(0.93 0.006 260);--color-accent:oklch(0.93 0.006 260);--accent-foreground:oklch(0.16 0.014 260);--color-accent-foreground:oklch(0.16 0.014 260);--muted:oklch(0.94 0.005 260);--color-muted:oklch(0.94 0.005 260);--muted-foreground:oklch(0.45 0.014 260);--color-muted-foreground:oklch(0.45 0.014 260);--border:oklch(0.88 0.008 260);--color-border:oklch(0.88 0.008 260);--destructive:oklch(0.577 0.245 27.325);--color-destructive:oklch(0.577 0.245 27.325);background-color:var(--popover);color:var(--popover-foreground);border-color:var(--border);}`,
        );
    }

    if (
        visual.menuColor === 'translucent' ||
        visual.menuColor === 'inverted-translucent'
    ) {
        rules.push(
            ':root [data-slot="dropdown-menu-content"],:root [data-slot="dropdown-menu-sub-content"],:root [data-slot="popover-content"],:root [data-slot="select-content"],.dark [data-slot="dropdown-menu-content"],.dark [data-slot="dropdown-menu-sub-content"],.dark [data-slot="popover-content"],.dark [data-slot="select-content"]{background-color:color-mix(in oklch,var(--popover) 82%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);}',
        );
    }

    if (visual.menuAccent === 'bold') {
        const boldMenuTargets = [
            '[data-slot="dropdown-menu-item"]:not([data-variant="destructive"]):focus',
            '[data-slot="dropdown-menu-item"]:not([data-variant="destructive"])[data-highlighted]',
            '[data-slot="dropdown-menu-sub-trigger"]:focus',
            '[data-slot="dropdown-menu-sub-trigger"][data-highlighted]',
            '[data-slot="dropdown-menu-sub-trigger"][data-state="open"]',
            '[data-slot="dropdown-menu-checkbox-item"]:focus',
            '[data-slot="dropdown-menu-checkbox-item"][data-highlighted]',
            '[data-slot="dropdown-menu-radio-item"]:focus',
            '[data-slot="dropdown-menu-radio-item"][data-highlighted]',
            '[data-slot="select-item"]:focus',
            '[data-slot="select-item"][data-highlighted]',
            '[data-slot="command-item"][data-selected="true"]',
        ];
        const boldMenuSvgTargets = boldMenuTargets
            .map((sel) => `${sel} svg`)
            .join(',');
        rules.push(
            `${boldMenuTargets.join(',')}{background-color:var(--primary);color:var(--primary-foreground);}${boldMenuSvgTargets}{color:var(--primary-foreground);}`,
        );

        const useSidebarPrimary =
            visual.sidebarTheme === 'brand' || isHexColor(visual.sidebarTheme);
        const activeBg = useSidebarPrimary
            ? 'var(--sidebar-primary)'
            : 'var(--primary)';
        const activeFg = useSidebarPrimary
            ? 'var(--sidebar-primary-foreground)'
            : 'var(--primary-foreground)';

        rules.push(
            `[data-slot="sidebar-menu-button"][data-active="true"],[data-slot="sidebar-menu-sub-button"][data-active="true"],[data-slot="sidebar-menu-button"][data-active="true"]:hover,[data-slot="sidebar-menu-sub-button"][data-active="true"]:hover{background-color:${activeBg};color:${activeFg};}[data-slot="sidebar-menu-button"][data-active="true"] svg,[data-slot="sidebar-menu-sub-button"][data-active="true"] svg,[data-slot="sidebar-menu-button"][data-active="true"]:hover svg,[data-slot="sidebar-menu-sub-button"][data-active="true"]:hover svg{color:${activeFg};}[data-slot="sidebar-menu-button"][data-active="true"] [data-slot="badge"],[data-slot="sidebar-menu-sub-button"][data-active="true"] [data-slot="badge"]{background-color:color-mix(in oklch,${activeFg} 20%,transparent);color:${activeFg};border-color:transparent;}`,
        );
    }

    if (visual.density === 'compact') {
        rules.push(
            'html{font-size:14.5px;}[data-slot="table-cell"],[data-slot="table-head"]{padding-top:0.45rem;padding-bottom:0.45rem;}',
        );
    } else if (visual.density === 'spacious') {
        rules.push(
            'html{font-size:16.5px;}[data-slot="table-cell"],[data-slot="table-head"]{padding-top:0.85rem;padding-bottom:0.85rem;}',
        );
    }

    const existing = document.getElementById(SHELL_EFFECTS_STYLE_ID);
    if (rules.length === 0) {
        existing?.remove();
        return;
    }

    const styleEl =
        existing ??
        (() => {
            const el = document.createElement('style');
            el.id = SHELL_EFFECTS_STYLE_ID;
            document.head.appendChild(el);
            return el;
        })();
    styleEl.textContent = rules.join('\n');
}

let applyingDom = false;

function applyDomFromStore(removeSsrStyle = false): void {
    if (typeof document === 'undefined') return;
    applyingDom = true;

    try {
        const root = document.documentElement;
        const resolved = resolveAppearance(currentAppearance);
        const visual = getEffectiveVisualPreferences();

        // Remove inline @crudTheme SSR style once client-side state mutates so switching
        // back to 'default' cleanly restores app.css tokens without stale overrides.
        if (removeSsrStyle) {
            document.getElementById('crud-theme-ssr')?.remove();
        }

        // 1. Light / Dark class (synced with Laravel HandleAppearance)
        const isDark = resolved === 'dark';
        root.classList.toggle('dark', isDark);
        root.style.colorScheme = isDark ? 'dark' : 'light';

        // 2. Surface Color Palette (Light & Dark coordinated)
        const paletteDef = activePalettes.find((p) => p.key === visual.palette);
        const surfaceTokens =
            visual.palette !== 'default'
                ? isDark
                    ? paletteDef?.dark
                    : paletteDef?.light
                : undefined;

        if (surfaceTokens) {
            for (const varName of MANAGED_SURFACE_VARS) {
                const value = surfaceTokens[varName];
                if (value) {
                    root.style.setProperty(varName, value);
                } else {
                    root.style.removeProperty(varName);
                }
            }
            if (surfaceTokens['--background']) {
                root.style.backgroundColor = surfaceTokens['--background'];
            }
        } else {
            for (const varName of MANAGED_SURFACE_VARS) {
                root.style.removeProperty(varName);
            }
            root.style.removeProperty('background-color');
        }

        // 3. Primary / Accent Color (named preset OR custom #RRGGBB hex)
        const accentDef = activeColorPresets.find(
            (c) => c.key === visual.colorPreset,
        );
        const accentPair =
            visual.colorPreset !== 'default'
                ? isDark
                    ? accentDef?.dark
                    : accentDef?.light
                : undefined;

        if (accentPair) {
            root.style.setProperty('--primary', accentPair.primary);
            root.style.setProperty(
                '--primary-foreground',
                accentPair.foreground,
            );
            root.style.setProperty('--ring', accentPair.primary);
        } else if (
            visual.colorPreset !== 'default' &&
            isHexColor(visual.colorPreset)
        ) {
            const hex = visual.colorPreset.toLowerCase();
            const fg = contrastingForegroundForHex(hex);
            root.style.setProperty('--primary', hex);
            root.style.setProperty('--primary-foreground', fg);
            root.style.setProperty('--ring', hex);
        } else if (
            visual.palette === 'default' &&
            (customThemeColors.primary || customThemeColors.primaryForeground)
        ) {
            applyCustomTheme(customThemeColors);
        } else {
            root.style.removeProperty('--primary');
            root.style.removeProperty('--primary-foreground');
            root.style.removeProperty('--ring');
        }

        // 4. Border Radius (explicit '0px' so calc(var(--radius) - 2px) stays valid + full Tailwind v4 --radius-xs..3xl scale)
        if (visual.radius && visual.radius !== 'default') {
            const isZero =
                visual.radius === '0' ||
                (visual.radius as string) === '0px';
            const cssVal = isZero ? '0px' : visual.radius;

            root.style.setProperty('--radius', cssVal);
            root.style.setProperty(
                '--radius-xs',
                isZero ? '0px' : `max(0px, calc(${cssVal} * 0.35))`,
            );
            root.style.setProperty(
                '--radius-sm',
                isZero ? '0px' : `max(0px, calc(${cssVal} - 4px))`,
            );
            root.style.setProperty(
                '--radius-md',
                isZero ? '0px' : `max(0px, calc(${cssVal} - 2px))`,
            );
            root.style.setProperty('--radius-lg', cssVal);
            root.style.setProperty(
                '--radius-xl',
                isZero ? '0px' : `calc(${cssVal} + 4px)`,
            );
            root.style.setProperty(
                '--radius-2xl',
                isZero ? '0px' : `calc(${cssVal} + 8px)`,
            );
            root.style.setProperty(
                '--radius-3xl',
                isZero ? '0px' : `calc(${cssVal} + 12px)`,
            );
        } else {
            for (const varName of MANAGED_RADIUS_VARS) {
                root.style.removeProperty(varName);
            }
        }

        // 5. Font Families (Body + optional Heading font)
        const fontDef = activeFonts.find((f) => f.key === visual.font);
        if (visual.font !== 'default' && fontDef?.stack) {
            ensureWebFontLoaded(fontDef);
            root.style.setProperty('--font-sans', fontDef.stack);
            if (document.body) {
                document.body.style.fontFamily = fontDef.stack;
            }
        } else {
            root.style.removeProperty('--font-sans');
            if (document.body) {
                document.body.style.removeProperty('font-family');
            }
        }

        const headingDef = activeFonts.find(
            (f) => f.key === visual.headingFont,
        );
        if (visual.headingFont !== 'default' && headingDef?.stack) {
            ensureWebFontLoaded(headingDef);
            root.style.setProperty('--font-heading', headingDef.stack);
        } else {
            root.style.removeProperty('--font-heading');
        }

        // 6. Sidebar Color / Theme override (applied after palette & accent)
        const sidebarTheme = visual.sidebarTheme;
        if (sidebarTheme && sidebarTheme !== 'default') {
            let vars: Record<string, string> | null = null;
            if (sidebarTheme === 'dark') {
                vars = {
                    '--sidebar': 'oklch(0.165 0.014 260)',
                    '--sidebar-foreground': 'oklch(0.96 0.004 260)',
                    '--sidebar-primary': 'var(--primary)',
                    '--sidebar-primary-foreground': 'var(--primary-foreground)',
                    '--sidebar-accent': 'oklch(0.245 0.018 260)',
                    '--sidebar-accent-foreground': 'oklch(0.985 0 0)',
                    '--sidebar-border': 'oklch(0.265 0.018 260)',
                    '--sidebar-ring': 'var(--ring)',
                };
            } else if (sidebarTheme === 'light') {
                vars = {
                    '--sidebar': 'oklch(0.99 0 0)',
                    '--sidebar-foreground': 'oklch(0.16 0.008 260)',
                    '--sidebar-primary': 'var(--primary)',
                    '--sidebar-primary-foreground': 'var(--primary-foreground)',
                    '--sidebar-accent': 'oklch(0.945 0.005 260)',
                    '--sidebar-accent-foreground': 'oklch(0.16 0.008 260)',
                    '--sidebar-border': 'oklch(0.905 0.006 260)',
                    '--sidebar-ring': 'var(--ring)',
                };
            } else if (sidebarTheme === 'tinted') {
                const bgMix = isDark ? '14%' : '7%';
                const accentMix = isDark ? '24%' : '14%';
                const borderMix = isDark ? '28%' : '18%';
                vars = {
                    '--sidebar': `color-mix(in oklch, var(--primary) ${bgMix}, var(--background))`,
                    '--sidebar-foreground': 'var(--foreground)',
                    '--sidebar-primary': 'var(--primary)',
                    '--sidebar-primary-foreground': 'var(--primary-foreground)',
                    '--sidebar-accent': `color-mix(in oklch, var(--primary) ${accentMix}, var(--background))`,
                    '--sidebar-accent-foreground': 'var(--foreground)',
                    '--sidebar-border': `color-mix(in oklch, var(--primary) ${borderMix}, var(--border))`,
                    '--sidebar-ring': 'var(--ring)',
                };
            } else if (sidebarTheme === 'brand') {
                vars = {
                    '--sidebar': 'var(--primary)',
                    '--sidebar-foreground': 'var(--primary-foreground)',
                    '--sidebar-primary': 'var(--primary-foreground)',
                    '--sidebar-primary-foreground': 'var(--primary)',
                    '--sidebar-accent':
                        'color-mix(in oklch, var(--primary-foreground) 16%, transparent)',
                    '--sidebar-accent-foreground': 'var(--primary-foreground)',
                    '--sidebar-border':
                        'color-mix(in oklch, var(--primary-foreground) 18%, transparent)',
                    '--sidebar-ring': 'var(--primary-foreground)',
                };
            } else if (isHexColor(sidebarTheme)) {
                const hex = sidebarTheme.toLowerCase();
                const fg = contrastingForegroundForHex(hex);
                vars = {
                    '--sidebar': hex,
                    '--sidebar-foreground': fg,
                    '--sidebar-primary': fg,
                    '--sidebar-primary-foreground': hex,
                    '--sidebar-accent': `color-mix(in oklch, ${fg} 15%, ${hex})`,
                    '--sidebar-accent-foreground': fg,
                    '--sidebar-border': `color-mix(in oklch, ${fg} 18%, ${hex})`,
                    '--sidebar-ring': fg,
                };
            }

            if (vars) {
                for (const varName of MANAGED_SIDEBAR_VARS) {
                    if (vars[varName]) {
                        root.style.setProperty(varName, vars[varName]);
                    }
                }
            }
        } else {
            // Clear sidebar-only overrides; keep --sidebar-primary synced with custom accent when set
            if (accentPair) {
                root.style.setProperty('--sidebar-primary', accentPair.primary);
                root.style.setProperty(
                    '--sidebar-primary-foreground',
                    accentPair.foreground,
                );
                root.style.setProperty('--sidebar-ring', accentPair.primary);
            } else if (
                visual.colorPreset !== 'default' &&
                isHexColor(visual.colorPreset)
            ) {
                const hex = visual.colorPreset.toLowerCase();
                root.style.setProperty('--sidebar-primary', hex);
                root.style.setProperty(
                    '--sidebar-primary-foreground',
                    contrastingForegroundForHex(hex),
                );
                root.style.setProperty('--sidebar-ring', hex);
            } else {
                root.style.removeProperty('--sidebar-primary');
                root.style.removeProperty('--sidebar-primary-foreground');
                root.style.removeProperty('--sidebar-ring');
            }
        }

        // 7. Scoped Shell Effects (heading font, sidebar borders, menu surface/accent, density)
        syncShellEffectsStyle(visual);

        // 8. Text Direction & Metadata
        root.dir = visual.dir;
        root.dataset.crudPalette = visual.palette;
        root.dataset.crudAccent = visual.colorPreset;
        root.dataset.crudSidebarTheme = visual.sidebarTheme;
        root.dataset.crudDensity = visual.density;
    } finally {
        applyingDom = false;
    }
}

function buildSnapshot(): StoreSnapshot {
    const visual = getEffectiveVisualPreferences();
    const resolvedAppearance = resolveAppearance(currentAppearance);
    const hasUnsavedChanges =
        currentMode === 'global' &&
        currentCanCustomize &&
        currentDraftBrand !== null &&
        !brandPreferencesEqual(
            currentDraftBrand,
            extractBrand(currentServerPrefs),
        );

    const hasPersonalOverrides =
        currentAppearance !== 'system' ||
        (currentPersonalOverrides.sidebarVariant !== undefined &&
            currentPersonalOverrides.sidebarVariant !==
                currentServerPrefs.sidebarVariant) ||
        (currentPersonalOverrides.sidebarLayout !== undefined &&
            currentPersonalOverrides.sidebarLayout !==
                currentServerPrefs.sidebarLayout) ||
        (currentPersonalOverrides.dir !== undefined &&
            currentPersonalOverrides.dir !== currentServerPrefs.dir);

    return {
        mode: currentMode,
        canCustomize:
            currentMode === 'user'
                ? true
                : currentMode === 'global'
                  ? currentCanCustomize
                  : false,
        endpoint: currentEndpoint,
        preferences: {
            appearance: currentAppearance,
            ...visual,
        },
        resolvedAppearance,
        serverPreferences: { ...currentServerPrefs },
        defaults: { ...currentDefaults },
        hasUnsavedChanges,
        hasPersonalOverrides,
        saving: isSaving,
    };
}

function getSnapshot(): StoreSnapshot {
    if (!cachedSnapshot) {
        cachedSnapshot = buildSnapshot();
    }
    return cachedSnapshot;
}

const serverSnapshot: StoreSnapshot = {
    mode: 'user',
    canCustomize: true,
    endpoint: '/crud/theme',
    preferences: { ...defaultCrudPreferences },
    resolvedAppearance: 'light',
    serverPreferences: { ...defaultCrudVisualPreferences },
    defaults: { ...defaultCrudVisualPreferences },
    hasUnsavedChanges: false,
    hasPersonalOverrides: false,
    saving: false,
};

function notify(): void {
    cachedSnapshot = buildSnapshot();
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

// ── Public Imperative API ────────────────────────────────────

export function configureCrudThemeRegistry(options: {
    palettes?: CrudColorPalette[];
    colorPresets?: CrudAccentPreset[];
    fonts?: CrudFontPreset[];
    loadWebFonts?: boolean;
}): void {
    if (options.palettes) activePalettes = options.palettes;
    if (options.colorPresets) activeColorPresets = options.colorPresets;
    if (options.fonts) {
        baseFonts = options.fonts;
        rebuildActiveFonts();
    }
    if (typeof options.loadWebFonts === 'boolean') {
        loadWebFontsEnabled = options.loadWebFonts;
    }
    applyDomFromStore(false);
    notify();
}

export function getCrudThemeRegistry() {
    return {
        palettes: activePalettes,
        colorPresets: activeColorPresets,
        fonts: activeFonts,
        radiusPresets: CRUD_RADIUS_PRESETS,
        sidebarThemes: CRUD_SIDEBAR_THEMES,
        stylePresets: CRUD_STYLE_PRESETS,
    };
}

function shouldPreserveSsrBrand(): boolean {
    return (
        !serverSynced &&
        typeof document !== 'undefined' &&
        Boolean(document.getElementById('crud-theme-ssr'))
    );
}

function applyAppearanceOnly(): void {
    if (typeof document === 'undefined') return;
    const isDark = resolveAppearance(currentAppearance) === 'dark';
    applyingDom = true;
    try {
        document.documentElement.classList.toggle('dark', isDark);
        document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    } finally {
        applyingDom = false;
    }
}

/**
 * Call once in `resources/js/app.tsx` to hydrate appearance + saved preferences early.
 */
export function initializeCrudPreferences(
    initialServerTheme?: CrudThemeSharedProp | null,
): void {
    if (typeof window === 'undefined') return;

    currentAppearance = readStoredAppearance();
    currentPersonalOverrides = readStoredPersonalOverrides();

    if (initialServerTheme) {
        syncServerTheme(initialServerTheme, false);
    } else if (!serverSynced) {
        currentLocalBrand = readStoredLocalBrand();
    }

    // When Blade `@crudTheme` already rendered the server global theme (`#crud-theme-ssr`)
    // and Inertia hasn't delivered `crudTheme` props yet, preserve the SSR brand CSS tokens
    // so pages like Login never flash back to default colors before syncing.
    if (!initialServerTheme && shouldPreserveSsrBrand()) {
        applyAppearanceOnly();
    } else {
        applyDomFromStore(false);
    }

    if (!initialized) {
        initialized = true;

        // Stay in sync with OS dark-mode changes when appearance === 'system'
        const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
        mq?.addEventListener('change', () => {
            if (currentAppearance === 'system') {
                if (shouldPreserveSsrBrand()) {
                    applyAppearanceOnly();
                } else {
                    applyDomFromStore(false);
                }
                notify();
            }
        });

        // Stay in sync when Laravel Starter Kit's `/settings/appearance` mutates `html.dark`
        if (typeof MutationObserver !== 'undefined') {
            const observer = new MutationObserver(() => {
                if (applyingDom) return;
                const latest = readStoredAppearance();
                if (latest !== currentAppearance) {
                    currentAppearance = latest;
                }
                if (shouldPreserveSsrBrand()) {
                    applyAppearanceOnly();
                } else {
                    applyDomFromStore(false);
                }
                notify();
            });
            observer.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['class'],
            });
        }

        // Cross-tab sync
        window.addEventListener('storage', (e) => {
            if (e.key === APPEARANCE_KEY) {
                currentAppearance = readStoredAppearance();
                if (shouldPreserveSsrBrand()) {
                    applyAppearanceOnly();
                } else {
                    applyDomFromStore(false);
                }
                notify();
            } else if (e.key === PERSONAL_PREFERENCES_KEY) {
                currentPersonalOverrides = readStoredPersonalOverrides();
                if (!shouldPreserveSsrBrand()) {
                    applyDomFromStore(false);
                }
                notify();
            } else if (e.key === PREFERENCES_KEY && currentMode === 'user') {
                currentLocalBrand = readStoredLocalBrand();
                applyDomFromStore(true);
                notify();
            }
        });
    }

    notify();
}

/**
 * Synchronize server-shared `crudTheme` Inertia prop into the client store.
 */
export function syncServerTheme(
    shared?: CrudThemeSharedProp | null,
    shouldNotify = true,
): void {
    if (!shared) return;

    const nextMode: CrudThemeMode =
        shared.mode === 'global' ||
        shared.mode === 'locked' ||
        shared.mode === 'user'
            ? shared.mode
            : 'global';

    const nextDefaults = mergeVisualPreferences(
        defaultCrudVisualPreferences,
        shared.defaults,
    );
    const nextServerPrefs = mergeVisualPreferences(
        nextDefaults,
        shared.preferences,
    );
    const nextCanCustomize = Boolean(shared.canCustomize);
    const nextEndpoint =
        shared.endpoint === undefined ? '/crud/theme' : shared.endpoint;

    const nextServerCustomFonts = Array.isArray(shared.customFonts)
        ? shared.customFonts
        : [];
    const customFontsChanged =
        JSON.stringify(serverCustomFonts) !==
        JSON.stringify(nextServerCustomFonts);

    const changed =
        !serverSynced ||
        currentMode !== nextMode ||
        currentCanCustomize !== nextCanCustomize ||
        currentEndpoint !== nextEndpoint ||
        customFontsChanged ||
        !visualPreferencesEqual(currentDefaults, nextDefaults) ||
        !visualPreferencesEqual(currentServerPrefs, nextServerPrefs);

    serverSynced = true;
    currentMode = nextMode;
    currentCanCustomize = nextCanCustomize;
    currentEndpoint = nextEndpoint;
    currentDefaults = nextDefaults;
    currentServerPrefs = nextServerPrefs;
    if (customFontsChanged) {
        serverCustomFonts = nextServerCustomFonts;
        rebuildActiveFonts();
    }

    if (nextMode === 'user') {
        currentLocalBrand = readStoredLocalBrand();
        currentDraftBrand = null;
    } else if (!nextCanCustomize || nextMode === 'locked') {
        currentDraftBrand = null;
    }

    if (changed) {
        applyDomFromStore(false);
        if (shouldNotify) {
            notify();
        }
    }
}

export function setCrudAppearance(mode: CrudAppearance): void {
    currentAppearance = mode;
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(APPEARANCE_KEY, mode);
        } catch {
            // Ignore storage errors
        }
    }
    setCookie(APPEARANCE_KEY, mode);
    applyDomFromStore(false);
    notify();
}

export function updateCrudPreferences(
    patch: Partial<CrudPreferences>,
): void {
    let touchedPersonal = false;

    // 1. Personal preferences (ALWAYS editable per user in all modes)
    if (patch.appearance !== undefined) {
        setCrudAppearance(patch.appearance);
    }

    const nextPersonal: PersonalOverrideShape = { ...currentPersonalOverrides };
    if (patch.sidebarVariant !== undefined) {
        nextPersonal.sidebarVariant = patch.sidebarVariant;
        touchedPersonal = true;
    }
    if (patch.sidebarLayout !== undefined) {
        nextPersonal.sidebarLayout = patch.sidebarLayout;
        touchedPersonal = true;
    }
    if (patch.dir !== undefined) {
        nextPersonal.dir = patch.dir;
        setCookie('crud_dir', patch.dir);
        touchedPersonal = true;
    }

    if (touchedPersonal) {
        currentPersonalOverrides = nextPersonal;
        writeStoredPersonalOverrides(currentPersonalOverrides);
        applyDomFromStore(false);
        notify();
    }

    // 2. Brand theme tokens (governed by mode: global / locked / user)
    const brandPatch: Partial<CrudBrandPreferences> = {};
    if (patch.palette !== undefined) brandPatch.palette = patch.palette;
    if (patch.colorPreset !== undefined) brandPatch.colorPreset = patch.colorPreset;
    if (patch.radius !== undefined) brandPatch.radius = patch.radius;
    if (patch.font !== undefined) brandPatch.font = patch.font;
    if (patch.headingFont !== undefined) brandPatch.headingFont = patch.headingFont;
    if (patch.sidebarTheme !== undefined) brandPatch.sidebarTheme = patch.sidebarTheme;
    if (patch.menuColor !== undefined) brandPatch.menuColor = patch.menuColor;
    if (patch.menuAccent !== undefined) brandPatch.menuAccent = patch.menuAccent;
    if (patch.density !== undefined) brandPatch.density = patch.density;

    if (Object.keys(brandPatch).length === 0) {
        return;
    }

    if (currentMode === 'locked') {
        return;
    }

    if (currentMode === 'global') {
        if (!currentCanCustomize) {
            return;
        }
        const serverBrand = extractBrand(currentServerPrefs);
        const base = currentDraftBrand ?? serverBrand;
        const next = mergeBrandPreferences(base, brandPatch);
        currentDraftBrand = brandPreferencesEqual(next, serverBrand)
            ? null
            : next;
        applyDomFromStore(true);
        notify();
        return;
    }

    // 'user' mode — persist brand tokens locally per browser
    currentLocalBrand = mergeBrandPreferences(currentLocalBrand, brandPatch);
    writeStoredLocalBrand(currentLocalBrand);
    applyDomFromStore(true);
    notify();
}

export function resetCrudPersonalPreferences(): void {
    currentPersonalOverrides = {};
    writeStoredPersonalOverrides({});
    setCookie('crud_dir', currentServerPrefs.dir);
    setCrudAppearance('system');
    applyDomFromStore(false);
    notify();
}

export function discardCrudThemeDraft(): void {
    if (currentDraftBrand === null) return;
    currentDraftBrand = null;
    applyDomFromStore(true);
    notify();
}

export function resetCrudLocalPreferences(): void {
    if (currentMode === 'global') {
        if (!currentCanCustomize) return;
        const defaultsBrand = extractBrand(currentDefaults);
        const serverBrand = extractBrand(currentServerPrefs);
        currentDraftBrand = brandPreferencesEqual(defaultsBrand, serverBrand)
            ? null
            : defaultsBrand;
        applyDomFromStore(true);
        notify();
        return;
    }

    if (currentMode === 'locked') {
        resetCrudPersonalPreferences();
        return;
    }

    currentLocalBrand = extractBrand(currentDefaults);
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.removeItem(PREFERENCES_KEY);
        } catch {
            // Ignore storage errors
        }
    }
    applyDomFromStore(true);
    notify();
}

function readCsrfToken(): string {
    if (typeof document === 'undefined') return '';
    const meta = document
        .querySelector('meta[name="csrf-token"]')
        ?.getAttribute('content');
    if (meta) return meta;

    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export async function saveGlobalThemePreferences(): Promise<{
    ok: boolean;
    message: string;
}> {
    if (currentMode !== 'global' || !currentCanCustomize || !currentEndpoint) {
        return { ok: false, message: 'Global theme saving is not enabled.' };
    }

    const payload = getEffectiveBrandPreferences();
    isSaving = true;
    notify();

    try {
        const token = readCsrfToken();
        const res = await fetch(currentEndpoint, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...(token ? { 'X-CSRF-TOKEN': token, 'X-XSRF-TOKEN': token } : {}),
            },
            body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            return {
                ok: false,
                message:
                    typeof data?.message === 'string'
                        ? data.message
                        : `Failed to save global theme (HTTP ${res.status}).`,
            };
        }

        if (data?.crudTheme) {
            currentDraftBrand = null;
            syncServerTheme(data.crudTheme, false);
        } else {
            currentServerPrefs = mergeVisualPreferences(
                currentServerPrefs,
                payload,
            );
            currentDraftBrand = null;
        }

        applyDomFromStore(true);

        return {
            ok: true,
            message:
                typeof data?.message === 'string'
                    ? data.message
                    : 'Global theme saved for all users.',
        };
    } catch {
        return {
            ok: false,
            message: 'Network error while saving global theme.',
        };
    } finally {
        isSaving = false;
        notify();
    }
}

export async function resetGlobalThemePreferences(): Promise<{
    ok: boolean;
    message: string;
}> {
    if (currentMode !== 'global' || !currentCanCustomize || !currentEndpoint) {
        resetCrudLocalPreferences();
        return { ok: true, message: 'Theme preferences reset to defaults.' };
    }

    isSaving = true;
    notify();

    try {
        const token = readCsrfToken();
        const res = await fetch(currentEndpoint, {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...(token ? { 'X-CSRF-TOKEN': token, 'X-XSRF-TOKEN': token } : {}),
            },
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            return {
                ok: false,
                message:
                    typeof data?.message === 'string'
                        ? data.message
                        : `Failed to reset global theme (HTTP ${res.status}).`,
            };
        }

        currentDraftBrand = null;
        if (data?.crudTheme) {
            syncServerTheme(data.crudTheme, false);
        } else {
            currentServerPrefs = { ...currentDefaults };
        }

        applyDomFromStore(true);

        return {
            ok: true,
            message:
                typeof data?.message === 'string'
                    ? data.message
                    : 'Global theme reset to defaults.',
        };
    } catch {
        return {
            ok: false,
            message: 'Network error while resetting global theme.',
        };
    } finally {
        isSaving = false;
        notify();
    }
}

// ── Reactive Toast Settings Store (App Settings -> CRUD & Tables) ──

export type CrudToastPosition =
    | 'top-center'
    | 'top-right'
    | 'top-left'
    | 'bottom-right'
    | 'bottom-center'
    | 'bottom-left';

export interface CrudToastConfig {
    position: CrudToastPosition;
    duration: number;
}

const VALID_TOAST_POSITIONS: readonly CrudToastPosition[] = [
    'top-center',
    'top-right',
    'top-left',
    'bottom-right',
    'bottom-center',
    'bottom-left',
];

const defaultToastConfig: CrudToastConfig = {
    position: theme.toast.position,
    duration: theme.toast.duration,
};

let currentToastConfig: CrudToastConfig = defaultToastConfig;
const toastListeners = new Set<() => void>();

function normalizeToastPosition(
    value?: string | null,
): CrudToastPosition {
    if (
        value &&
        (VALID_TOAST_POSITIONS as readonly string[]).includes(value)
    ) {
        return value as CrudToastPosition;
    }
    return defaultToastConfig.position;
}

function normalizeToastDuration(value?: number | null): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return Math.max(1500, Math.min(15000, Math.round(value)));
    }
    return defaultToastConfig.duration;
}

/**
 * Sync server-shared `crudSettings.crudDefaults` toast preferences into the
 * client store so `<Toaster />` (even mounted outside Inertia's `<App />`)
 * and `toast.*()` calls honor the admin's configured position and duration.
 */
export function syncCrudToastConfig(config?: {
    position?: string | null;
    duration?: number | null;
}): CrudToastConfig {
    if (!config) return currentToastConfig;

    const nextPosition =
        config.position !== undefined
            ? normalizeToastPosition(config.position)
            : currentToastConfig.position;
    const nextDuration =
        config.duration !== undefined
            ? normalizeToastDuration(config.duration)
            : currentToastConfig.duration;

    if (
        nextPosition === currentToastConfig.position &&
        nextDuration === currentToastConfig.duration
    ) {
        return currentToastConfig;
    }

    currentToastConfig = {
        position: nextPosition,
        duration: nextDuration,
    };
    toastListeners.forEach((fn) => fn());

    return currentToastConfig;
}

export function getCrudToastConfig(): CrudToastConfig {
    return currentToastConfig;
}

function subscribeToastConfig(cb: () => void): () => void {
    toastListeners.add(cb);
    return () => toastListeners.delete(cb);
}

/**
 * Subscribe to the live Flash Toast position & duration configured in
 * App Settings → CRUD & Tables (`crudSettings.crudDefaults`).
 */
export function useCrudToastConfig(): CrudToastConfig {
    return useSyncExternalStore(
        subscribeToastConfig,
        getCrudToastConfig,
        () => defaultToastConfig,
    );
}

// ── React Hook ───────────────────────────────────────────────

export function useCrudPreferences() {
    const snap = useSyncExternalStore(
        subscribe,
        getSnapshot,
        () => serverSnapshot,
    );

    return {
        ...snap,
        setAppearance: setCrudAppearance,
        updatePreferences: updateCrudPreferences,
        resetPersonalPreferences: resetCrudPersonalPreferences,
        discardDraft: discardCrudThemeDraft,
        resetPreferences: resetCrudLocalPreferences,
        saveGlobalTheme: saveGlobalThemePreferences,
        resetGlobalTheme: resetGlobalThemePreferences,
    };
}
