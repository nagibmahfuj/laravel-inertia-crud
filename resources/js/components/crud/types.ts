import type React from 'react';

export interface CrudBreadcrumbItem {
    title: string;
    href: string;
}

export interface ResourceRoutes {
    index: string;
    create?: string | null;
    store: string;
    update?: string | null;
    export?: string | null;
    import?: string | null;
    import_sample?: string | null;
    bulk_destroy?: string | null;
    bulk_restore?: string | null;
    bulk_force_destroy?: string | null;
    action_base?: string | null;
    chunk_upload?: string | null;
}

export interface CrudFileItem {
    path?: string | null;
    url?: string | null;
    download_url?: string | null;
    name?: string | null;
    size?: number | null;
    mime_type?: string | null;
    type?: string | null;
    caption?: string | null;
}

export interface HtmlPreviewHeader {
    label: string;
    value: string;
}

export interface ColumnConfig {
    key: string;
    label: string;
    sortable?: boolean;
    type?:
        | 'text'
        | 'number'
        | 'badge'
        | 'status'
        | 'boolean'
        | 'toggle'
        | 'date'
        | 'datetime'
        | 'image'
        | 'images'
        | 'gallery'
        | 'file'
        | 'chunked-file'
        | 'files'
        | 'attachments'
        | 'avatar'
        | 'user'
        | 'serial'
        | 'copyable'
        | 'currency'
        | 'link'
        | 'url'
        | 'tags'
        | 'truncate';
    className?: string;
    default_hidden?: boolean;
    hideable?: boolean;
    sticky?: 'left' | 'right' | false;
    currency?: string;
    locale?: string;
    max_length?: number;
    true_label?: string | null;
    false_label?: string | null;
    toggle_style?: 'checkbox' | 'switch';
    avatar_key?: string | null;
    image_key?: string | null;
    subtitle_key?: string | null;
    prefix_badge_key?: string | null;
    prefix_badge_variant?:
        | 'default'
        | 'secondary'
        | 'outline'
        | 'success'
        | 'warning'
        | 'danger'
        | 'info'
        | null;
}

export interface FilterOption {
    label: string;
    value: string;
    icon?: string | null;
    count?: number | null;
}

export interface FilterConfig {
    key: string;
    type: 'select' | 'boolean' | 'date_range' | 'date' | 'text';
    label: string;
    options?: FilterOption[];
    options_endpoint?: string;
    options_config?: string;
    column?: string;
    multiple?: boolean;
    counts?: boolean;
    separator?: string;
    placeholder?: string;
    all_label?: string;
}

export interface ChunkedUploadedFile {
    token: string;
    name: string;
    size: number;
    removed?: boolean;
}

export interface ExistingFile {
    path?: string;
    name: string;
    size?: number | null;
    url?: string | null;
}

export interface VisibleWhenRule {
    field: string;
    equals?: any;
    not_equals?: any;
    in?: any[];
    not_in?: any[];
    truthy?: boolean;
    falsy?: boolean;
    empty?: boolean;
    not_empty?: boolean;
}

export interface FormSectionConfig {
    title?: string;
    description?: string;
    columns?: 1 | 2;
}

export interface FieldConfig {
    key: string;
    label: string;
    type:
        | 'text'
        | 'email'
        | 'url'
        | 'password'
        | 'number'
        | 'textarea'
        | 'select'
        | 'radio'
        | 'datetime'
        | 'date'
        | 'toggle'
        | 'checkbox'
        | 'file'
        | 'image'
        | 'chunked-file'
        | 'slug'
        | 'tags'
        | 'color'
        | 'key-value'
        | 'rich-text'
        | 'html-preview'
        | 'options-builder'
        | 'string-list'
        | 'hidden'
        | 'repeater';
    placeholder?: string;
    help?: string;
    autocomplete?: string;
    section?: string;
    col_span?: 1 | 2;
    visible_when?: VisibleWhenRule | null;
    disabled_when?: VisibleWhenRule | null;
    options?: { label: string; value: string; icon?: string | null }[];
    options_endpoint?: string;
    options_config?: string;
    multiple?: boolean;
    required?: boolean;
    disabled?: boolean;
    revealable?: boolean;
    picker?: boolean;
    add_label?: string;
    max_items?: number;
    input_type?: 'text' | 'url' | 'email';
    default?: any;
    accept?: string;
    slug_from?: string;
    // Chunked & standard file upload config
    endpoint?: string;
    chunk_size_mb?: number;
    max_size_mb?: number;
    max_retries?: number;
    upload_config?: string;
    existing_file?: ExistingFile | null;
    // HTML preview config
    subject_field?: string | null;
    placeholders?: string[];
    placeholders_field?: string | null;
    placeholder_prefix?: string;
    sample_data?: Record<string, string> | null;
    wrapper_html?: string | null;
    preview_headers?: HtmlPreviewHeader[];
    preview_height?: number;
    default_view?: 'write' | 'preview' | 'split';
    sandbox?: string;
    // Repeater config
    fields?: FieldConfig[];
    hide_add_button?: boolean;
    hide_remove_button?: boolean;
}

export interface ShowFieldConfig {
    key: string;
    label: string;
    type: string;
    value: any;
    section?: string | null;
    col_span?: 1 | 2;
    hide_label?: boolean;
    currency?: string | null;
    locale?: string | null;
    true_label?: string | null;
    false_label?: string | null;
    max_length?: number | null;
    avatar_key?: string | null;
    avatar_value?: string | null;
    subtitle_key?: string | null;
    subtitle_value?: string | null;
    prefix_badge_key?: string | null;
    prefix_badge_value?: string | null;
    prefix_badge_variant?: string | null;
    // Media gallery & file list options
    grid_columns?: number | null;
    previewable?: boolean;
    downloadable?: boolean;
    // HTML preview options
    subject_field?: string | null;
    subject_value?: string | null;
    placeholders?: string[];
    placeholder_prefix?: string;
    sample_data?: Record<string, string> | null;
    wrapper_html?: string | null;
    preview_headers?: HtmlPreviewHeader[];
    preview_height?: number;
    show_source?: boolean;
    sandbox?: string;
}

export interface RowPermissions {
    view?: boolean;
    update?: boolean;
    delete?: boolean;
    restore?: boolean;
    force_delete?: boolean;
    duplicate?: boolean;
}

export interface SoftDeleteAbilities {
    restore: boolean;
    force_delete: boolean;
}

export interface ConfirmConfig {
    title?: string;
    description?: string;
    confirmLabel?: string;
    confirm_label?: string;
    confirm_text?: string | null;
    confirmText?: string | null;
    confirm_field?: string | null;
    confirmField?: string | null;
    confirm_placeholder?: string | null;
    confirmPlaceholder?: string | null;
    warning?: string | null;
}

export interface ActionOptionConfig {
    label: string;
    value: string;
    icon?: string | null;
}

export interface StatItem {
    title: string;
    value: string | number;
    change?: number;
    description?: string;
    icon?: string;
}

export interface CustomActionConfig {
    key: string;
    label: string;
    scope: 'row' | 'bulk' | 'header';
    icon?: string | null;
    variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive';
    method?: 'post' | 'put' | 'patch' | 'delete' | 'get';
    url: string;
    confirm?: ConfirmConfig | null;
    options?: ActionOptionConfig[];
    value_key?: string | null;
    fields?: FieldConfig[];
    modal_title?: string | null;
    modal_description?: string | null;
    submit_label?: string | null;
    modal_columns?: 1 | 2;
    show_pinned?: boolean;
    show_in_more?: boolean;
}

export interface ImportProgressState {
    id: string;
    resource: string;
    file_name: string;
    status: 'queued' | 'processing' | 'completed' | 'failed';
    total_rows: number;
    processed_rows: number;
    successful_rows: number;
    failed_rows: number;
    progress: number;
    errors_sample: { row: number; message: string }[];
    error_report_url?: string | null;
    status_url?: string | null;
    error_message?: string | null;
    started_at?: string | null;
    finished_at?: string | null;
}

export interface ResourceMeta {
    resource_name: string;
    resource_plural?: string;
    title?: string;
    record_title?: string | null;
    description?: string | null;
    show_description?: string | null;
    route_prefix?: string;
    base_route?: string;
    form_mode?: 'page' | 'modal' | 'drawer';
    form_columns?: 1 | 2;
    form_sections?: Record<string, FormSectionConfig>;
    soft_deletes?: boolean;
    soft_delete_abilities?: SoftDeleteAbilities;
    searchable?: boolean;
    default_sort?: string | null;
    default_direction?: 'asc' | 'desc';
    max_per_page?: number;
    bulk_actions_style?: 'inline' | 'floating';
    row_actions_style?: 'inline' | 'dropdown';
    column_header_menu?: boolean;
    sticky_first_column?: boolean;
    sticky_actions?: boolean;
    show_actions_max_visible?: number | null;
    pagination_position?: 'inline' | 'sticky';
    toggle_style?: 'checkbox' | 'switch';
    date_field_picker?: boolean;
    delete_confirm?: ConfirmConfig | null;
    bulk_force_delete_confirm?: ConfirmConfig | false | null;
    routes?: ResourceRoutes;
    breadcrumbs?: CrudBreadcrumbItem[];
    columns: ColumnConfig[];
    filters: FilterConfig[];
    actions: string[];
    custom_actions?: CustomActionConfig[];
    row_selection: boolean;
    per_page: number;
    default_separator?: string;
    import_route?: string | null;
    import_format_url?: string | null;
    import_accept?: string;
    import_max_size_mb?: number;
    import_chunked?: boolean;
    import_mode?: 'sync' | 'queued' | 'auto';
}

export interface PaginatedData<T = any> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    first_page_url?: string | null;
    last_page_url?: string | null;
    prev_page_url?: string | null;
    next_page_url?: string | null;
    links: { url: string | null; label: string; active: boolean }[];
}

export interface ResourceIndexProps<T = any> {
    data: PaginatedData<T>;
    meta: ResourceMeta;
    filters: Record<string, string>;
    stats?: StatItem[];
    // Optional overrides (default values come from meta / resourceConfig)
    title?: string;
    description?: string;
    baseRoute?: string;
    exportRoute?: string;
    importRoute?: string;
    importFormatUrl?: string;
    importAccept?: string;
    importMaxSizeMB?: number;
    // Custom cell renderers
    cellOverrides?: Record<
        string,
        (item: T, index: number) => React.ReactNode
    >;
    // Extra actions per row
    rowActions?: (item: T) => React.ReactNode;
    // Custom header actions
    headerActions?: React.ReactNode;
}

export interface ResourceFormProps {
    meta: Pick<
        ResourceMeta,
        | 'resource_name'
        | 'resource_plural'
        | 'title'
        | 'record_title'
        | 'description'
        | 'base_route'
        | 'routes'
        | 'breadcrumbs'
        | 'form_columns'
        | 'form_sections'
        | 'date_field_picker'
    >;
    fields: FieldConfig[];
    record?: Record<string, any> | null;
    mode: 'create' | 'edit';
    // Optional overrides (default values come from meta / resourceConfig)
    title?: string;
    submitRoute?: string;
    indexRoute?: string;
    // Embedded modal/drawer support
    embedded?: boolean;
    onSuccess?: () => void;
    onCancel?: () => void;
    // Extra form fields not in config
    children?: React.ReactNode;
}

export interface ResourceShowProps<T = Record<string, any>> {
    meta: ResourceMeta;
    record: T;
    showFields?: ShowFieldConfig[];
    title?: string;
    description?: string;
    baseRoute?: string;
    fieldOverrides?: Record<
        string,
        (value: any, record: T) => React.ReactNode
    >;
    /** Override max visible inline header actions before collapsing extras into a "More" dropdown (`null` = show all inline, `0` = all in More). */
    maxVisibleActions?: number | null;
    headerActions?: React.ReactNode;
    children?: React.ReactNode;
}
