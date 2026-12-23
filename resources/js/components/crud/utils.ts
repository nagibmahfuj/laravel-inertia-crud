/**
 * Shared pure-TypeScript utilities for Laravel Inertia CRUD components.
 * Zero external runtime dependencies (replaces lodash `get` and deduplicates helpers).
 */

/**
 * Resolve a direct property (for server-formatted dot-notated keys like `category.name`)
 * or traverse a nested dot-notated object path safely.
 */
export function resolveNestedValue(obj: unknown, path: string): unknown {
    if (obj === null || obj === undefined || typeof obj !== 'object') {
        return undefined;
    }

    const record = obj as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(record, path)) {
        return record[path];
    }

    if (!path.includes('.')) {
        return record[path];
    }

    let current: unknown = record;
    for (const segment of path.split('.')) {
        if (current === null || current === undefined || typeof current !== 'object') {
            return undefined;
        }
        current = (current as Record<string, unknown>)[segment];
    }

    return current;
}

/**
 * Read Laravel's CSRF token from `<meta name="csrf-token">` or the `XSRF-TOKEN` cookie.
 */
export function getCsrfToken(): string {
    if (typeof document === 'undefined') {
        return '';
    }

    const metaTag = document.querySelector('meta[name="csrf-token"]');
    if (metaTag) {
        const token = metaTag.getAttribute('content');
        if (token) return token;
    }

    const cookies = document.cookie.split(';');
    for (const cookie of cookies) {
        const [name, ...rest] = cookie.trim().split('=');
        if (name === 'XSRF-TOKEN') {
            return decodeURIComponent(rest.join('='));
        }
    }

    return '';
}

/**
 * Parse a date string safely in local time so ISO date-only values (`YYYY-MM-DD`)
 * never shift backward by one day in negative UTC timezones.
 */
export function parseLocalDate(value: unknown): Date | undefined {
    if (value === null || value === undefined || value === '') {
        return undefined;
    }

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? undefined : value;
    }

    const str = String(value).trim();
    if (!str) {
        return undefined;
    }

    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (dateOnlyMatch) {
        const year = Number(dateOnlyMatch[1]);
        const month = Number(dateOnlyMatch[2]);
        const day = Number(dateOnlyMatch[3]);
        const localDate = new Date(year, month - 1, day);
        return Number.isNaN(localDate.getTime()) ? undefined : localDate;
    }

    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export interface DisplayDateOptions {
    timeZone?: string;
    dateFormat?: string;
    timeFormat?: string;
}

function formatWithPhpTokens(
    date: Date,
    dateFmt: string,
    timeFmt?: string,
    timeZone?: string,
): string {
    const tzOption = timeZone ? { timeZone } : {};
    const parts = new Intl.DateTimeFormat('en-US', {
        ...tzOption,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    }).formatToParts(date);

    const monthShort = new Intl.DateTimeFormat('en-US', {
        ...tzOption,
        month: 'short',
    }).format(date);

    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const Y = map.year ?? '';
    const y = Y.slice(-2);
    const m = map.month ?? '';
    const d = map.day ?? '';

    const renderedDate = dateFmt
        .replace('Y', Y)
        .replace('y', y)
        .replace('M', monthShort)
        .replace('m', m)
        .replace('d', d);

    if (!timeFmt) return renderedDate;

    const H24 = Number(map.hour === '24' ? '0' : (map.hour ?? '0'));
    const H = String(H24).padStart(2, '0');
    const h12 = String(H24 % 12 || 12).padStart(2, '0');
    const i = map.minute ?? '00';
    const s = map.second ?? '00';
    const A = H24 >= 12 ? 'PM' : 'AM';

    const renderedTime = timeFmt
        .replace('H', H)
        .replace('h', h12)
        .replace('i', i)
        .replace('s', s)
        .replace('A', A);

    return `${renderedDate} ${renderedTime}`;
}

/**
 * Format a date value using `Intl.DateTimeFormat` or configured App Settings format & timezone.
 */
export function formatDisplayDate(
    value: unknown,
    locale?: string,
    options?: DisplayDateOptions,
): string {
    const date = parseLocalDate(value);
    if (!date) return '—';

    try {
        if (options?.dateFormat) {
            return formatWithPhpTokens(
                date,
                options.dateFormat,
                undefined,
                options.timeZone,
            );
        }
        return new Intl.DateTimeFormat(locale || undefined, {
            dateStyle: 'medium',
            ...(options?.timeZone ? { timeZone: options.timeZone } : {}),
        }).format(date);
    } catch {
        return date.toLocaleDateString();
    }
}

/**
 * Format a datetime value using `Intl.DateTimeFormat` or configured App Settings format & timezone.
 */
export function formatDisplayDateTime(
    value: unknown,
    locale?: string,
    options?: DisplayDateOptions,
): string {
    const date = parseLocalDate(value);
    if (!date) return '—';

    try {
        if (options?.dateFormat) {
            return formatWithPhpTokens(
                date,
                options.dateFormat,
                options.timeFormat || 'h:i A',
                options.timeZone,
            );
        }
        return new Intl.DateTimeFormat(locale || undefined, {
            dateStyle: 'medium',
            timeStyle: 'short',
            ...(options?.timeZone ? { timeZone: options.timeZone } : {}),
        }).format(date);
    } catch {
        return date.toLocaleString();
    }
}

/**
 * Format a numeric value as currency honoring per-column overrides or App Settings defaults.
 */
export function formatCurrencyValue(
    value: number,
    options?: {
        currency?: string;
        locale?: string;
        symbol?: string;
        position?: string;
    },
): string {
    if (options?.symbol && options?.position === 'after') {
        try {
            const num = new Intl.NumberFormat(options.locale || undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            }).format(value);
            return `${num} ${options.symbol}`;
        } catch {
            return `${value.toFixed(2)} ${options.symbol}`;
        }
    }

    try {
        return new Intl.NumberFormat(options?.locale || undefined, {
            style: 'currency',
            currency: options?.currency || 'USD',
        }).format(value);
    } catch {
        return options?.symbol
            ? `${options.symbol}${value.toFixed(2)}`
            : value.toFixed(2);
    }
}

/**
 * Validate a URL before binding to `<a href>` to prevent `javascript:` / `data:` XSS.
 * Returns the trimmed URL if safe, or `null` otherwise.
 */
export function sanitizeUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    if (
        trimmed.startsWith('/') ||
        trimmed.startsWith('./') ||
        trimmed.startsWith('../') ||
        trimmed.startsWith('#') ||
        trimmed.startsWith('?')
    ) {
        return trimmed;
    }

    try {
        const parsed = new URL(trimmed);
        if (
            parsed.protocol === 'http:' ||
            parsed.protocol === 'https:' ||
            parsed.protocol === 'mailto:' ||
            parsed.protocol === 'tel:'
        ) {
            return trimmed;
        }
    } catch {
        return null;
    }

    return null;
}

/**
 * Resolve a storage-relative path or absolute URL into a displayable asset URL.
 */
export function resolveStorageUrl(path: string): string {
    const trimmed = path.trim();
    if (
        trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('/')
    ) {
        return trimmed;
    }

    return `/storage/${trimmed}`;
}

/**
 * Convert snake_case or kebab-case values (e.g., `super_admin`, `in_progress`)
 * into readable Title Case (`Super Admin`, `In Progress`).
 */
export function humanizeLabel(raw: string): string {
    const cleaned = raw.trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
    if (!cleaned) return '';

    return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Recursively detect whether form data contains any `File` or `Blob` instance
 * (including inside nested `repeater` arrays).
 */
export function containsFile(value: unknown, depth = 0): boolean {
    if (depth > 8 || value === null || value === undefined) {
        return false;
    }

    if (typeof File !== 'undefined' && value instanceof File) {
        return true;
    }

    if (typeof Blob !== 'undefined' && value instanceof Blob) {
        return true;
    }

    if (Array.isArray(value)) {
        return value.some((item) => containsFile(item, depth + 1));
    }

    if (typeof value === 'object') {
        return Object.values(value as Record<string, unknown>).some((v) =>
            containsFile(v, depth + 1),
        );
    }

    return false;
}

/**
 * Resolve a human-readable display label for a record (used in confirmation dialogs and headings).
 */
export function resolveRecordLabel(
    record: Record<string, unknown> | null | undefined,
): string | null {
    if (!record) return null;

    const candidates = ['_record_title', 'name', 'title', 'label', 'email', 'slug'];
    for (const key of candidates) {
        const val = record[key];
        if (typeof val === 'string' && val.trim() !== '') {
            return val.trim();
        }
        if (typeof val === 'number') {
            return String(val);
        }
    }

    return null;
}

/**
 * Resolve appropriate display labels for boolean columns and show fields.
 * Defaults to `Active` / `Inactive` for `active`/`is_active` keys and `Yes` / `No` otherwise.
 */
export function resolveBooleanLabels(
    key: string,
    trueLabel?: string | null,
    falseLabel?: string | null,
): { trueLabel: string; falseLabel: string } {
    if (trueLabel || falseLabel) {
        return {
            trueLabel: trueLabel || 'Yes',
            falseLabel: falseLabel || 'No',
        };
    }

    const normalized = key.toLowerCase().split('.').pop() ?? key.toLowerCase();
    if (
        normalized === 'active' ||
        normalized === 'is_active' ||
        normalized === 'enabled' ||
        normalized === 'is_enabled'
    ) {
        return { trueLabel: 'Active', falseLabel: 'Inactive' };
    }

    return { trueLabel: 'Yes', falseLabel: 'No' };
}

/**
 * Resolve the required typed confirmation string for tiered destructive confirmations,
 * supporting both literal `confirm_text` and dynamic per-record `confirm_field`.
 */
export function resolveConfirmText(
    confirm:
        | {
              confirm_text?: string | null;
              confirmText?: string | null;
              confirm_field?: string | null;
              confirmField?: string | null;
          }
        | null
        | undefined,
    record?: Record<string, unknown> | null,
): string | null {
    if (!confirm) return null;

    const field = confirm.confirm_field ?? confirm.confirmField;
    if (field && record) {
        const val = resolveNestedValue(record, field);
        if (val !== null && val !== undefined && String(val).trim() !== '') {
            return String(val).trim();
        }
    }

    const literal = confirm.confirm_text ?? confirm.confirmText;
    if (literal && literal.trim() !== '') {
        return literal.trim();
    }

    return null;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatInlineMarkdown(escapedLine: string): string {
    return escapedLine
        .replace(
            /`([^`]+)`/g,
            '<code class="bg-muted rounded px-1 py-0.5 font-mono text-xs">$1</code>',
        )
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label: string, url: string) => {
            const safe = sanitizeUrl(url.replace(/&amp;/g, '&'));
            if (!safe) return label;
            return `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer" class="text-primary underline underline-offset-2">${label}</a>`;
        });
}

/**
 * Block-aware, XSS-safe zero-dependency Markdown renderer shared by
 * `RichTextMarkdownField` preview and `ResourceShow`.
 */
export function renderMarkdownSafe(markdown: string): string {
    const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
    const html: string[] = [];
    let listType: 'ul' | 'ol' | null = null;
    let paragraphBuffer: string[] = [];

    const flushParagraph = () => {
        if (paragraphBuffer.length > 0) {
            html.push(
                `<p class="my-2 first:mt-0 last:mb-0 leading-relaxed">${paragraphBuffer.join('<br />')}</p>`,
            );
            paragraphBuffer = [];
        }
    };

    const flushList = () => {
        if (listType) {
            html.push(`</${listType}>`);
            listType = null;
        }
    };

    for (const rawLine of lines) {
        const trimmed = rawLine.trim();

        if (trimmed === '') {
            flushParagraph();
            flushList();
            continue;
        }

        const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
        if (headingMatch) {
            flushParagraph();
            flushList();
            const level = headingMatch[1].length;
            const content = formatInlineMarkdown(escapeHtml(headingMatch[2]));
            const classes =
                level === 1
                    ? 'text-xl font-bold mt-4 mb-2 first:mt-0'
                    : level === 2
                      ? 'text-lg font-semibold mt-4 mb-1.5 first:mt-0'
                      : 'text-base font-semibold mt-3 mb-1 first:mt-0';
            html.push(`<h${level} class="${classes}">${content}</h${level}>`);
            continue;
        }

        const ulMatch = /^[-*]\s+(.+)$/.exec(trimmed);
        if (ulMatch) {
            flushParagraph();
            if (listType !== 'ul') {
                flushList();
                html.push('<ul class="my-2 ml-5 list-disc space-y-1 first:mt-0 last:mb-0">');
                listType = 'ul';
            }
            html.push(`<li>${formatInlineMarkdown(escapeHtml(ulMatch[1]))}</li>`);
            continue;
        }

        const olMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
        if (olMatch) {
            flushParagraph();
            if (listType !== 'ol') {
                flushList();
                html.push('<ol class="my-2 ml-5 list-decimal space-y-1 first:mt-0 last:mb-0">');
                listType = 'ol';
            }
            html.push(`<li>${formatInlineMarkdown(escapeHtml(olMatch[1]))}</li>`);
            continue;
        }

        flushList();
        paragraphBuffer.push(formatInlineMarkdown(escapeHtml(rawLine)));
    }

    flushParagraph();
    flushList();

    return html.join('');
}
