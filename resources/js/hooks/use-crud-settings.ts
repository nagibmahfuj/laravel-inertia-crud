import { usePage } from '@inertiajs/react';

export interface CrudGeneralSettings {
    siteName: string;
    copyrightText: string;
    copyrightRendered: string;
    siteEmail: string;
    companyPhone: string;
    address: string;
    city: string;
    postalCode: string;
    supportUrl: string;
    docsUrl: string;
    timezone: string;
    dateFormat: string;
    timeFormat: string;
    currencyCode: string;
    currencySymbol: string;
    currencyPosition: 'before' | 'after' | string;
    numberLocale: string;
}

export interface CrudBrandingSettings {
    logoUrl: string | null;
    logoDarkUrl: string | null;
    sidebarIconUrl: string | null;
    faviconUrl: string | null;
    notificationIconUrl: string | null;
    defaultImageUrl: string | null;
    authLayout: 'split-left' | 'split-right' | 'card' | 'simple' | string;
    authEyebrow: string;
    authHeading: string;
    authDescription: string;
    authQuote: string;
    authImageUrl: string | null;
    authFallbackStyle:
        | 'gradient-brand'
        | 'gradient-dark'
        | 'mesh-subtle'
        | 'solid-primary'
        | string;
    authOverlayOpacity: number;
    authShowLogo: boolean;
}

export interface CrudDefaultsSettings {
    perPage: number;
    maxPerPage: number;
    importFormat: 'csv' | 'xlsx' | string;
    exportFormat: 'csv' | 'xlsx' | string;
    bulkActionsStyle: 'inline' | 'floating' | string;
    rowActionsStyle: 'inline' | 'dropdown' | string;
    columnHeaderMenu: boolean;
    stickyFirstColumn: boolean;
    stickyActions: boolean;
    showActionsMaxVisible: number | null;
    paginationPosition: 'inline' | 'sticky' | string;
    toggleStyle: 'checkbox' | 'switch' | string;
    dateFieldPicker: boolean;
    toastPosition:
        | 'top-center'
        | 'top-right'
        | 'top-left'
        | 'bottom-right'
        | 'bottom-center'
        | 'bottom-left'
        | string;
    toastDuration: number;
}

export interface CrudAnnouncementSetting {
    id: string;
    message: string;
    variant: 'info' | 'warning' | 'success' | 'destructive' | string;
    linkLabel: string;
    linkUrl: string;
    dismissible: boolean;
}

export interface CrudSettingsSharedProp {
    enabled: boolean;
    canManage: boolean;
    settingsBaseUrl: string;
    general: CrudGeneralSettings;
    branding: CrudBrandingSettings;
    crudDefaults: CrudDefaultsSettings;
    security: {
        allowRegistration: boolean;
        requireEmailVerificationBanner: boolean;
    };
    announcement: CrudAnnouncementSetting | null;
    meta: {
        metaDescription: string;
        ogTitle: string;
        ogDescription: string;
        ogImageUrl: string | null;
        ogImageAlt: string;
        ogType: 'website' | 'article' | 'product' | 'profile' | string;
        ogSiteName: string;
        ogUrl: string;
        twitterCard: 'summary_large_image' | 'summary' | string;
        twitterSite: string;
        robotsNoindex: boolean;
        supportUrl: string;
        docsUrl: string;
    };
}

export interface CrudSettingsNavItem {
    title: string;
    href: string;
    icon?: string;
    badge?: string | number;
}

export interface CrudSettingsNavGroup {
    title: string;
    items: CrudSettingsNavItem[];
}

export interface CrudBrowserSession {
    id: string;
    ip_address: string;
    platform: string;
    browser: string;
    device_type: 'desktop' | 'mobile' | 'tablet';
    label: string;
    is_current_device: boolean;
    last_active_at: string;
    last_active_human: string;
}

const DEFAULT_CRUD_SETTINGS: CrudSettingsSharedProp = {
    enabled: false,
    canManage: false,
    settingsBaseUrl: '/dashboard/settings',
    general: {
        siteName: 'Laravel',
        copyrightText: '© {year} {company_name}. All rights reserved.',
        copyrightRendered: `© ${new Date().getFullYear()} Laravel. All rights reserved.`,
        siteEmail: '',
        companyPhone: '',
        address: '',
        city: '',
        postalCode: '',
        supportUrl: '',
        docsUrl: '',
        timezone: 'UTC',
        dateFormat: 'M d, Y',
        timeFormat: 'h:i A',
        currencyCode: 'USD',
        currencySymbol: '$',
        currencyPosition: 'before',
        numberLocale: 'en-US',
    },
    branding: {
        logoUrl: null,
        logoDarkUrl: null,
        sidebarIconUrl: null,
        faviconUrl: null,
        notificationIconUrl: null,
        defaultImageUrl: null,
        authLayout: 'split-left',
        authEyebrow: '',
        authHeading: 'Run your workspace from one place',
        authDescription:
            'Manage records, roles, imports, and settings seamlessly with a unified admin workspace.',
        authQuote: '',
        authImageUrl: null,
        authFallbackStyle: 'gradient-brand',
        authOverlayOpacity: 40,
        authShowLogo: true,
    },
    crudDefaults: {
        perPage: 15,
        maxPerPage: 100,
        importFormat: 'csv',
        exportFormat: 'csv',
        bulkActionsStyle: 'inline',
        rowActionsStyle: 'inline',
        columnHeaderMenu: true,
        stickyFirstColumn: false,
        stickyActions: false,
        showActionsMaxVisible: 2,
        paginationPosition: 'inline',
        toggleStyle: 'checkbox',
        dateFieldPicker: true,
        toastPosition: 'top-center',
        toastDuration: 4000,
    },
    security: {
        allowRegistration: true,
        requireEmailVerificationBanner: false,
    },
    announcement: null,
    meta: {
        metaDescription: '',
        ogTitle: '',
        ogDescription: '',
        ogImageUrl: null,
        ogImageAlt: '',
        ogType: 'website',
        ogSiteName: '',
        ogUrl: '',
        twitterCard: 'summary_large_image',
        twitterSite: '',
        robotsNoindex: true,
        supportUrl: '',
        docsUrl: '',
    },
};

/**
 * Access safe public `crudSettings` shared by `SettingsService::sharedProps()`
 * with full TypeScript types and zero-config fallbacks.
 */
export function useCrudSettings(): CrudSettingsSharedProp {
    const props = usePage().props as Record<string, unknown>;
    const shared = props?.crudSettings as
        | Partial<CrudSettingsSharedProp>
        | undefined;
    const fallbackName =
        typeof props?.name === 'string' && props.name.trim() !== ''
            ? props.name
            : DEFAULT_CRUD_SETTINGS.general.siteName;

    if (!shared) {
        return {
            ...DEFAULT_CRUD_SETTINGS,
            general: {
                ...DEFAULT_CRUD_SETTINGS.general,
                siteName: fallbackName,
            },
        };
    }

    return {
        ...DEFAULT_CRUD_SETTINGS,
        ...shared,
        general: {
            ...DEFAULT_CRUD_SETTINGS.general,
            siteName: fallbackName,
            ...(shared.general ?? {}),
        },
        branding: {
            ...DEFAULT_CRUD_SETTINGS.branding,
            ...(shared.branding ?? {}),
        },
        crudDefaults: {
            ...DEFAULT_CRUD_SETTINGS.crudDefaults,
            ...(shared.crudDefaults ?? {}),
        },
        security: {
            ...DEFAULT_CRUD_SETTINGS.security,
            ...(shared.security ?? {}),
        },
        announcement: shared.announcement ?? null,
        meta: {
            ...DEFAULT_CRUD_SETTINGS.meta,
            ...(shared.meta ?? {}),
        },
    };
}

/**
 * Access policy-filtered App Settings Hub navigation groups (`settingsNav`).
 */
export function useSettingsNav(): CrudSettingsNavGroup[] {
    const props = usePage().props as Record<string, unknown>;
    const nav = props?.settingsNav;
    return Array.isArray(nav) ? (nav as CrudSettingsNavGroup[]) : [];
}
