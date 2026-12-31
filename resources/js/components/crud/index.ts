// CRUD components barrel export
export { default as ResourceIndex } from './ResourceIndex';
export { default as ResourceForm } from './ResourceForm';
export { default as ResourceShow } from './ResourceShow';
export { default as ChunkedFileInput } from './ChunkedFileInput';
export { PageHeader } from './PageHeader';
export { FilterBar } from './FilterBar';
export {
    FormField,
    evaluateVisibleWhen,
    formatDateInput,
    formatDateTimeLocal,
    slugifyText,
} from './FormField';
export { StatCard } from './StatCard';
export { StatusBadge } from './StatusBadge';
export { ConfirmDialog } from './ConfirmDialog';
export { ActionFormDialog } from './ActionFormDialog';
export { CopyButton } from './CopyButton';
export { CrudDrawer } from './CrudDrawer';
export { CrudSwitch } from './CrudSwitch';
export { LongText } from './LongText';
export { BulkActions } from './BulkActions';
export { ExportButton } from './ExportButton';
export { FileImport } from './FileImport';
export { FilePreviewList, type FilePreviewListProps } from './FilePreviewList';
export {
    HtmlPreview,
    formatPlaceholderToken,
    interpolatePlaceholders,
    type HtmlPreviewProps,
} from './HtmlPreview';
export {
    ImageGallery,
    ImageLightbox,
    type ImageGalleryProps,
    type ImageLightboxProps,
} from './ImageLightbox';
export { DataTable } from './DataTable';
export { DataTableColumnHeader } from './DataTableColumnHeader';
export { DataTableFacetedFilter } from './DataTableFacetedFilter';
export { DatePicker } from './DatePicker';
export { DatePickerWithRange } from './DatePickerWithRange';
export { crudIconMap, resolveLucideIcon } from './icon-map';

// Opt-in Admin Shell & Header widgets (Phase 3 & 4)
export {
    CrudAnnouncementBanner,
    CrudAppLogo,
    CrudAuthLayout,
    CrudCommandMenu,
    CrudHeader,
    CrudNavMain,
    CrudSearchTrigger,
    CrudShellProvider,
    CrudThemeSwitch,
    CrudTopNav,
    CrudUserMenu,
    SkipToMain,
    ThemeSettingsDrawer,
    ThemeSettingsFooter,
    ThemeSettingsPanel,
    ThemeSettingsTrigger,
    useCrudShell,
    useCrudSidebarProps,
    useOptionalCrudShell,
} from './shell';
export type {
    CrudAppLogoProps,
    CrudAuthLayoutProps,
    CrudCommandAction,
    CrudCommandMenuProps,
    CrudHeaderBreadcrumb,
    CrudHeaderNavigationDisplay,
    CrudHeaderProps,
    CrudNavMainProps,
    CrudSearchTriggerProps,
    CrudShellContextValue,
    CrudShellProviderProps,
    CrudThemeSwitchProps,
    CrudTopNavCollapseBreakpoint,
    CrudTopNavProps,
    CrudUserMenuItem,
    CrudUserMenuProps,
    CrudUserShape,
    SkipToMainProps,
    ThemeSettingsDrawerProps,
    ThemeSettingsPanelProps,
    ThemeSettingsTab,
    ThemeSettingsTriggerProps,
} from './shell';

// Opt-in App Settings Hub & Browser Sessions (Phase 4)
export {
    AUTH_FALLBACK_STYLES,
    AuthScreenMiniPreview,
    BrandingIdentityPanel,
    BrowserSessionsPanel,
    CrudDefaultsSettingsPanel,
    CrudSettingsLayout,
    GeneralSettingsPanel,
    MailSettingsPanel,
    SecuritySettingsPanel,
    SeoSettingsPanel,
    SettingsCard,
    SettingsImageUploader,
    SettingsSaveBar,
    SettingsSwitchRow,
    SocialShareCardPreview,
    SystemSettingsPanel,
    UploadsSettingsPanel,
} from './settings';
export type {
    AuthScreenMiniPreviewProps,
    BrandingIdentityPanelProps,
    BrandingSettingsValues,
    BrowserSessionsPanelProps,
    CrudDefaultsSettingsPanelProps,
    CrudDefaultsSettingsValues,
    CrudSettingsLayoutProps,
    EnvMailDefaults,
    GeneralEnvDefaults,
    GeneralSettingsPanelProps,
    GeneralSettingsValues,
    MailSettingsPanelProps,
    MaskedMailSettingsValues,
    PermissionsMatrixSummary,
    SecuritySettingsPanelProps,
    SecuritySettingsValues,
    SeoSettingsPanelProps,
    SeoSettingsValues,
    SettingsCardProps,
    SettingsImageUploaderProps,
    SettingsPreviewMode,
    SettingsSaveBarProps,
    SettingsSwitchRowProps,
    SocialShareCardPreviewProps,
    SystemHealthCheck,
    SystemSettingsPanelProps,
    SystemSettingsValues,
    UploadsSettingsPanelProps,
    UploadsSettingsValues,
} from './settings';

export {
    containsFile,
    detectMediaKind,
    formatCurrencyValue,
    formatDisplayDate,
    formatDisplayDateTime,
    formatFileSize,
    getCsrfToken,
    humanizeLabel,
    normalizeMediaItems,
    parseLocalDate,
    renderMarkdownSafe,
    resolveBooleanLabels,
    resolveConfirmText,
    resolveNestedValue,
    resolveRecordLabel,
    resolveStorageUrl,
    sanitizeUrl,
    type CrudMediaKind,
    type NormalizedMediaItem,
} from './utils';

// Shared TypeScript types
export type {
    ActionOptionConfig,
    ChunkedUploadedFile,
    ColumnConfig,
    ConfirmConfig,
    CrudBreadcrumbItem,
    CrudFileItem,
    CustomActionConfig,
    ExistingFile,
    FieldConfig,
    FilterConfig,
    FilterOption,
    FormSectionConfig,
    HtmlPreviewHeader,
    ImportProgressState,
    PaginatedData,
    ResourceFormProps,
    ResourceIndexProps,
    ResourceMeta,
    ResourceRoutes,
    ResourceShowProps,
    RowPermissions,
    ShowFieldConfig,
    SoftDeleteAbilities,
    StatItem,
    VisibleWhenRule,
} from './types';
