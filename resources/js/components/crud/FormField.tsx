import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
    AlertCircle,
    Bold,
    Check,
    ChevronsUpDown,
    Code,
    Download,
    Eye,
    EyeOff,
    FileCheck,
    Heading2,
    Italic,
    Link as LinkIcon,
    List,
    ListOrdered,
    Loader2,
    Pencil,
    Plus,
    RefreshCw,
    Trash2,
    UploadCloud,
    X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import ChunkedFileInput from './ChunkedFileInput';
import { CrudSwitch } from './CrudSwitch';
import { DatePicker } from './DatePicker';
import { HtmlPreview, formatPlaceholderToken } from './HtmlPreview';
import type { FieldConfig, VisibleWhenRule } from './types';
import { humanizeLabel, parseLocalDate, renderMarkdownSafe } from './utils';

export type { FieldConfig };

export function formatDateTimeLocal(val: any): string {
    if (!val) return '';
    try {
        const d = parseLocalDate(val);
        if (!d) {
            if (typeof val === 'string') {
                return val.replace(' ', 'T').slice(0, 16);
            }
            return '';
        }
        const pad = (n: number) => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } catch {
        return '';
    }
}

export function formatDateInput(val: any): string {
    if (!val) return '';
    if (typeof val === 'string') {
        const datePart = val.split(' ')[0].split('T')[0];
        if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
            return datePart;
        }
    }
    const d = parseLocalDate(val);
    if (!d) return '';
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function slugifyText(input: string): string {
    return input
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export function evaluateVisibleWhen(
    rule?: VisibleWhenRule | null,
    allValues?: Record<string, any>,
): boolean {
    if (!rule || !rule.field) return true;
    const val = allValues?.[rule.field];

    if (rule.equals !== undefined)
        return String(val ?? '') === String(rule.equals);
    if (rule.not_equals !== undefined)
        return String(val ?? '') !== String(rule.not_equals);
    if (Array.isArray(rule.in))
        return rule.in.map(String).includes(String(val ?? ''));
    if (Array.isArray(rule.not_in))
        return !rule.not_in.map(String).includes(String(val ?? ''));
    if (rule.truthy) return Boolean(val && val !== '0' && val !== 'false');
    if (rule.falsy) return !val || val === '0' || val === 'false';
    if (rule.empty)
        return (
            val === null ||
            val === undefined ||
            val === '' ||
            (Array.isArray(val) && val.length === 0)
        );
    if (rule.not_empty)
        return !(
            val === null ||
            val === undefined ||
            val === '' ||
            (Array.isArray(val) && val.length === 0)
        );

    return true;
}

interface FormFieldProps {
    field: FieldConfig;
    value: any;
    error?: string;
    errors?: Record<string, string>;
    allValues?: any;
    idPrefix?: string;
    onChange: (key: string, value: any) => void;
    onUploadingChange?: (key: string, isUploading: boolean) => void;
}

const COMPOUND_GROUP_TYPES = new Set([
    'radio',
    'key-value',
    'repeater',
    'options-builder',
]);

const AUTOCOMPLETE_KEY_MAP: Record<string, string> = {
    name: 'name',
    full_name: 'name',
    first_name: 'given-name',
    last_name: 'family-name',
    username: 'username',
    email: 'email',
    phone: 'tel',
    phone_number: 'tel',
    tel: 'tel',
    mobile: 'tel',
    organization: 'organization',
    company: 'organization',
    address: 'street-address',
    street: 'street-address',
    city: 'address-level2',
    state: 'address-level1',
    postal_code: 'postal-code',
    zip: 'postal-code',
    zip_code: 'postal-code',
    country: 'country-name',
    website: 'url',
    url: 'url',
};

function resolveAutoComplete(field: FieldConfig): string | undefined {
    if (field.autocomplete) return field.autocomplete;
    if (field.type === 'password') return 'new-password';
    if (field.type === 'email') return 'email';
    if (field.type === 'url') return 'url';
    return AUTOCOMPLETE_KEY_MAP[field.key.toLowerCase()];
}

export function FormField({
    field,
    value,
    error,
    errors,
    allValues,
    idPrefix,
    onChange,
    onUploadingChange,
}: FormFieldProps) {
    if (field.type === 'hidden') return null;
    if (!evaluateVisibleWhen(field.visible_when, allValues)) return null;

    const id = idPrefix ? `${idPrefix}-${field.key}` : `field-${field.key}`;
    const helpId = field.help ? `${id}-help` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const describedBy =
        [helpId, errorId].filter(Boolean).join(' ') || undefined;
    const hasError = Boolean(error);
    const isDisabled =
        Boolean(field.disabled) ||
        (Boolean(field.disabled_when) &&
            evaluateVisibleWhen(field.disabled_when, allValues));
    const effectiveField =
        isDisabled === Boolean(field.disabled)
            ? field
            : { ...field, disabled: isDisabled };
    const invalidInputClass = hasError
        ? 'border-destructive focus-visible:ring-destructive/30'
        : undefined;

    const renderField = () => {
        switch (field.type) {
            case 'options-builder': {
                const opts = (() => {
                    try {
                        return Array.isArray(value)
                            ? value
                            : JSON.parse(value || '[]');
                    } catch {
                        return [];
                    }
                })();

                const correctIndex = allValues?.correct_option_index;

                return (
                    <div
                        className={cn(
                            'bg-muted/20 mt-1.5 space-y-2 rounded-md border p-3',
                            hasError && 'border-destructive',
                        )}
                    >
                        {opts.map((opt: string, i: number) => (
                            <div key={i} className="flex items-center gap-2">
                                <span className="text-muted-foreground w-6 text-center text-sm font-medium tabular-nums">
                                    {i + 1}.
                                </span>
                                <Input
                                    id={`${id}-opt-${i}`}
                                    name={`${field.key}[${i}]`}
                                    aria-label={`Option ${i + 1}`}
                                    value={opt}
                                    onChange={(e) => {
                                        const newOpts = [...opts];
                                        newOpts[i] = e.target.value;
                                        onChange(field.key, newOpts);
                                    }}
                                    placeholder={`Option ${i + 1}`}
                                />
                                <div className="mx-1 flex items-center space-x-2">
                                    <Checkbox
                                        id={`${id}-correct-${i}`}
                                        checked={
                                            String(correctIndex) === String(i)
                                        }
                                        className="cursor-pointer rounded-xs"
                                        onCheckedChange={() => {
                                            onChange('correct_option_index', i);
                                        }}
                                    />
                                    <Label
                                        htmlFor={`${id}-correct-${i}`}
                                        className="cursor-pointer text-xs font-normal"
                                    >
                                        Correct
                                    </Label>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    type="button"
                                    aria-label={`Remove option ${i + 1}`}
                                    className="cursor-pointer"
                                    onClick={() => {
                                        const newOpts = opts.filter(
                                            (_: string, idx: number) =>
                                                idx !== i,
                                        );
                                        onChange(field.key, newOpts);
                                        if (
                                            String(correctIndex) === String(i)
                                        ) {
                                            onChange('correct_option_index', 0);
                                        } else if (Number(correctIndex) > i) {
                                            onChange(
                                                'correct_option_index',
                                                Number(correctIndex) - 1,
                                            );
                                        }
                                    }}
                                >
                                    <Trash2
                                        className="text-destructive h-4 w-4"
                                        aria-hidden="true"
                                    />
                                </Button>
                            </div>
                        ))}
                        <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            className="cursor-pointer"
                            onClick={() => {
                                onChange(field.key, [
                                    ...opts,
                                    `Option ${opts.length + 1}`,
                                ]);
                            }}
                        >
                            <Plus
                                className="mr-1.5 h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                            Add Option
                        </Button>
                    </div>
                );
            }

            case 'textarea':
                return (
                    <Textarea
                        id={id}
                        name={field.key}
                        value={value ?? ''}
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                            onChange(field.key, e.target.value)
                        }
                        placeholder={field.placeholder}
                        disabled={isDisabled}
                        aria-invalid={hasError}
                        aria-describedby={describedBy}
                        className={cn('mt-1.5', invalidInputClass)}
                        rows={4}
                    />
                );

            case 'rich-text':
                return (
                    <RichTextMarkdownField
                        id={id}
                        name={field.key}
                        value={String(value ?? '')}
                        placeholder={field.placeholder}
                        disabled={isDisabled}
                        hasError={hasError}
                        describedBy={describedBy}
                        onChange={(v) => onChange(field.key, v)}
                    />
                );

            case 'html-preview':
                return (
                    <HtmlPreviewEditorField
                        id={id}
                        field={effectiveField}
                        value={String(value ?? '')}
                        allValues={allValues}
                        hasError={hasError}
                        describedBy={describedBy}
                        onChange={(v) => onChange(field.key, v)}
                    />
                );

            case 'select':
                return (
                    <ComboboxField
                        field={effectiveField}
                        value={value}
                        onChange={onChange}
                        id={id}
                        hasError={hasError}
                        describedBy={describedBy}
                    />
                );

            case 'radio': {
                const options = field.options || [];
                const currentVal =
                    value === null || value === undefined ? '' : String(value);
                return (
                    <fieldset
                        aria-invalid={hasError}
                        aria-describedby={describedBy}
                        className="mt-1.5"
                    >
                        <legend className="text-sm leading-none font-medium">
                            {field.label}
                            {field.required && (
                                <span
                                    className="text-destructive"
                                    aria-hidden="true"
                                >
                                    {' '}
                                    *
                                </span>
                            )}
                        </legend>
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {options.map((opt) => {
                                const optVal = String(opt.value);
                                const isChecked = currentVal === optVal;
                                return (
                                    <label
                                        key={optVal}
                                        className={cn(
                                            'flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm transition-colors',
                                            isChecked
                                                ? 'border-primary bg-primary/5 font-medium'
                                                : 'border-border hover:bg-muted/30',
                                            hasError &&
                                                !isChecked &&
                                                'border-destructive/60',
                                            field.disabled &&
                                                'pointer-events-none opacity-50',
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name={field.key}
                                            value={optVal}
                                            checked={isChecked}
                                            disabled={field.disabled}
                                            onChange={() =>
                                                onChange(field.key, optVal)
                                            }
                                            className="accent-primary h-4 w-4 cursor-pointer"
                                        />
                                        <span>{opt.label}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </fieldset>
                );
            }

            case 'checkbox': {
                const isChecked = Boolean(
                    value && value !== '0' && value !== 'false',
                );
                const subtext = field.placeholder ?? field.help;
                return (
                    <label
                        htmlFor={id}
                        className={cn(
                            'border-border/80 bg-muted/20 hover:bg-muted/35 mt-1 flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors',
                            hasError && 'border-destructive',
                            isDisabled && 'pointer-events-none opacity-50',
                        )}
                    >
                        <Checkbox
                            id={id}
                            name={field.key}
                            checked={isChecked}
                            aria-invalid={hasError}
                            aria-describedby={errorId}
                            className="mt-0.5 cursor-pointer rounded-xs"
                            onCheckedChange={(checked) =>
                                onChange(field.key, Boolean(checked))
                            }
                            disabled={isDisabled}
                        />
                        <div className="min-w-0 space-y-0.5">
                            <span className="block text-sm leading-snug font-medium">
                                {field.label}
                                {field.required && (
                                    <span
                                        className="text-destructive"
                                        aria-hidden="true"
                                    >
                                        {' '}
                                        *
                                    </span>
                                )}
                            </span>
                            {subtext && (
                                <p className="text-muted-foreground text-xs">
                                    {subtext}
                                </p>
                            )}
                        </div>
                    </label>
                );
            }

            case 'toggle': {
                const isChecked = Boolean(
                    value && value !== '0' && value !== 'false',
                );
                const subtext = field.placeholder ?? field.help;
                return (
                    <label
                        htmlFor={id}
                        className={cn(
                            'border-border/80 bg-muted/20 hover:bg-muted/35 mt-1 flex cursor-pointer items-center justify-between gap-4 rounded-lg border p-3.5 transition-colors',
                            hasError && 'border-destructive',
                            isDisabled && 'pointer-events-none opacity-50',
                        )}
                    >
                        <div className="min-w-0 space-y-0.5">
                            <span className="block text-sm leading-snug font-medium">
                                {field.label}
                                {field.required && (
                                    <span
                                        className="text-destructive"
                                        aria-hidden="true"
                                    >
                                        {' '}
                                        *
                                    </span>
                                )}
                            </span>
                            {subtext && (
                                <p className="text-muted-foreground text-xs">
                                    {subtext}
                                </p>
                            )}
                        </div>
                        <CrudSwitch
                            id={id}
                            name={field.key}
                            checked={isChecked}
                            disabled={isDisabled}
                            aria-invalid={hasError}
                            aria-describedby={errorId}
                            onCheckedChange={(checked) =>
                                onChange(field.key, checked)
                            }
                        />
                    </label>
                );
            }

            case 'image':
                return (
                    <StandardFileField
                        id={id}
                        field={effectiveField}
                        value={value}
                        isImage
                        hasError={hasError}
                        describedBy={describedBy}
                        onChange={(v) => onChange(field.key, v)}
                    />
                );

            case 'file':
                return (
                    <StandardFileField
                        id={id}
                        field={effectiveField}
                        value={value}
                        isImage={false}
                        hasError={hasError}
                        describedBy={describedBy}
                        onChange={(v) => onChange(field.key, v)}
                    />
                );

            case 'chunked-file':
                return (
                    <ChunkedFileInput
                        id={id}
                        value={value}
                        existingFile={field.existing_file ?? undefined}
                        accept={field.accept}
                        endpoint={field.endpoint}
                        chunkSizeMB={field.chunk_size_mb}
                        maxSizeMB={field.max_size_mb}
                        maxRetries={field.max_retries}
                        uploadConfig={field.upload_config}
                        placeholder={field.placeholder}
                        disabled={isDisabled}
                        onChange={(val) => onChange(field.key, val)}
                        onUploadingChange={(isUp) =>
                            onUploadingChange?.(field.key, isUp)
                        }
                    />
                );

            case 'slug':
                return (
                    <SlugField
                        id={id}
                        field={effectiveField}
                        value={String(value ?? '')}
                        hasError={hasError}
                        describedBy={describedBy}
                        sourceValue={
                            field.slug_from
                                ? String(allValues?.[field.slug_from] ?? '')
                                : undefined
                        }
                        onChange={(v) => onChange(field.key, v)}
                    />
                );

            case 'tags':
                return (
                    <TagsField
                        id={id}
                        name={field.key}
                        value={value}
                        placeholder={field.placeholder}
                        disabled={isDisabled}
                        hasError={hasError}
                        describedBy={describedBy}
                        onChange={(v) => onChange(field.key, v)}
                    />
                );

            case 'string-list':
                return (
                    <StringListField
                        idPrefix={id}
                        field={effectiveField}
                        value={value}
                        errors={errors}
                        hasError={hasError}
                        onChange={(items) => onChange(field.key, items)}
                    />
                );

            case 'color':
                return (
                    <div className="mt-1.5 flex items-center gap-2">
                        <input
                            type="color"
                            aria-label={`Choose ${field.label} color`}
                            value={
                                typeof value === 'string' &&
                                /^#[0-9a-fA-F]{6}$/.test(value)
                                    ? value
                                    : '#000000'
                            }
                            onChange={(e) =>
                                onChange(field.key, e.target.value)
                            }
                            disabled={isDisabled}
                            className="border-input h-9 w-12 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
                        />
                        <Input
                            id={id}
                            name={field.key}
                            type="text"
                            spellCheck={false}
                            value={value ?? ''}
                            onChange={(e) =>
                                onChange(field.key, e.target.value)
                            }
                            placeholder={field.placeholder ?? '#0ea5e9'}
                            disabled={isDisabled}
                            aria-invalid={hasError}
                            aria-describedby={describedBy}
                            className={cn('font-mono', invalidInputClass)}
                        />
                    </div>
                );

            case 'key-value':
                return (
                    <KeyValueField
                        idPrefix={id}
                        name={field.key}
                        value={value}
                        disabled={isDisabled}
                        hasError={hasError}
                        onChange={(v) => onChange(field.key, v)}
                    />
                );

            case 'datetime': {
                const formattedValue = formatDateTimeLocal(value);
                return (
                    <Input
                        id={id}
                        name={field.key}
                        type="datetime-local"
                        value={formattedValue}
                        onChange={(e) => onChange(field.key, e.target.value)}
                        disabled={isDisabled}
                        aria-invalid={hasError}
                        aria-describedby={describedBy}
                        className={cn('mt-1.5', invalidInputClass)}
                    />
                );
            }

            case 'date': {
                const formattedValue = formatDateInput(value);
                if (field.picker !== false) {
                    return (
                        <DatePicker
                            id={id}
                            fullWidth
                            value={formattedValue}
                            placeholder={field.placeholder ?? 'Pick a date'}
                            disabled={isDisabled}
                            aria-invalid={hasError}
                            aria-describedby={describedBy}
                            className="mt-1.5"
                            triggerClassName={invalidInputClass}
                            onChange={(next) =>
                                onChange(field.key, next ?? '')
                            }
                        />
                    );
                }

                return (
                    <Input
                        id={id}
                        name={field.key}
                        type="date"
                        value={formattedValue}
                        onChange={(e) => onChange(field.key, e.target.value)}
                        disabled={isDisabled}
                        aria-invalid={hasError}
                        aria-describedby={describedBy}
                        className={cn('mt-1.5', invalidInputClass)}
                    />
                );
            }

            case 'password':
                return (
                    <PasswordField
                        id={id}
                        field={effectiveField}
                        value={String(value ?? '')}
                        hasError={hasError}
                        describedBy={describedBy}
                        invalidInputClass={invalidInputClass}
                        onChange={(v) => onChange(field.key, v)}
                    />
                );

            case 'repeater':
                return (
                    <RepeaterField
                        id={id}
                        field={effectiveField}
                        value={value}
                        errors={errors}
                        hasError={hasError}
                        onChange={(items) => onChange(field.key, items)}
                        onUploadingChange={onUploadingChange}
                    />
                );

            case 'number':
                return (
                    <Input
                        id={id}
                        name={field.key}
                        type="number"
                        inputMode="decimal"
                        value={value ?? ''}
                        onChange={(e) => onChange(field.key, e.target.value)}
                        placeholder={field.placeholder}
                        disabled={isDisabled}
                        aria-invalid={hasError}
                        aria-describedby={describedBy}
                        className={cn('mt-1.5 tabular-nums', invalidInputClass)}
                    />
                );

            default: {
                const disableSpellCheck =
                    field.type === 'email' || field.type === 'url';
                return (
                    <Input
                        id={id}
                        name={field.key}
                        type={field.type}
                        value={value ?? ''}
                        autoComplete={resolveAutoComplete(field)}
                        spellCheck={disableSpellCheck ? false : undefined}
                        onChange={(e) => onChange(field.key, e.target.value)}
                        placeholder={field.placeholder}
                        disabled={isDisabled}
                        aria-invalid={hasError}
                        aria-describedby={describedBy}
                        className={cn('mt-1.5', invalidInputClass)}
                    />
                );
            }
        }
    };

    const showStandardLabel =
        field.type !== 'toggle' &&
        field.type !== 'checkbox' &&
        field.type !== 'radio';

    const showSeparateHelp =
        Boolean(field.help) &&
        !(
            (field.type === 'toggle' || field.type === 'checkbox') &&
            !field.placeholder
        );

    return (
        <div>
            {showStandardLabel &&
                (COMPOUND_GROUP_TYPES.has(field.type) ? (
                    <span className="block text-sm leading-none font-medium">
                        {field.label}
                        {field.required && (
                            <span
                                className="text-destructive"
                                aria-hidden="true"
                            >
                                {' '}
                                *
                            </span>
                        )}
                    </span>
                ) : (
                    <Label htmlFor={id}>
                        {field.label}
                        {field.required && (
                            <span
                                className="text-destructive"
                                aria-hidden="true"
                            >
                                {' '}
                                *
                            </span>
                        )}
                    </Label>
                ))}
            {renderField()}
            {showSeparateHelp && (
                <p id={helpId} className="text-muted-foreground mt-1.5 text-xs">
                    {field.help}
                </p>
            )}
            {error && (
                <p
                    id={errorId}
                    role="alert"
                    className="text-destructive mt-1.5 text-xs font-medium"
                >
                    {error}
                </p>
            )}
        </div>
    );
}

// ── Repeater Field (with Stable Row Keys & Unique Nested DOM IDs) ────

function RepeaterField({
    id,
    field,
    value,
    errors,
    hasError,
    onChange,
    onUploadingChange,
}: {
    id: string;
    field: FieldConfig;
    value: any;
    errors?: Record<string, string>;
    hasError: boolean;
    onChange: (items: Record<string, any>[]) => void;
    onUploadingChange?: (key: string, isUploading: boolean) => void;
}) {
    const items: Record<string, any>[] = Array.isArray(value) ? value : [];
    const nextKeyIdRef = useRef(0);
    const [rowKeys, setRowKeys] = useState<string[]>(() =>
        items.map(() => `row-${nextKeyIdRef.current++}`),
    );

    useEffect(() => {
        setRowKeys((prev) => {
            if (prev.length === items.length) return prev;
            if (prev.length < items.length) {
                const added = Array.from(
                    { length: items.length - prev.length },
                    () => `row-${nextKeyIdRef.current++}`,
                );
                return [...prev, ...added];
            }
            return prev.slice(0, items.length);
        });
    }, [items.length]);

    const handleAdd = () => {
        const newItem: Record<string, any> = {};
        field.fields?.forEach((f: FieldConfig) => {
            newItem[f.key] = f.default ?? '';
        });
        setRowKeys((prev) => [...prev, `row-${nextKeyIdRef.current++}`]);
        onChange([...items, newItem]);
    };

    const handleRemove = (index: number) => {
        setRowKeys((prev) => prev.filter((_, i) => i !== index));
        onChange(items.filter((_, i) => i !== index));
    };

    return (
        <div
            className={cn(
                'bg-muted/10 mt-1.5 space-y-4 rounded-md border p-4',
                hasError && 'border-destructive',
            )}
        >
            {items.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                    No items added yet.
                </p>
            ) : (
                items.map((item, index) => (
                    <div
                        key={rowKeys[index] ?? index}
                        className="flex items-start gap-3 border-b pb-4 last:border-0 last:pb-0"
                    >
                        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                            {field.fields?.map((f: FieldConfig) => {
                                const nestedKey = `${field.key}.${index}.${f.key}`;
                                const nestedError = errors
                                    ? errors[nestedKey]
                                    : undefined;

                                return (
                                    <div
                                        key={f.key}
                                        className={
                                            f.col_span === 2
                                                ? 'sm:col-span-2'
                                                : undefined
                                        }
                                    >
                                        <FormField
                                            field={f}
                                            idPrefix={`${id}-${index}`}
                                            value={item[f.key]}
                                            error={nestedError}
                                            errors={errors}
                                            allValues={item}
                                            onChange={(k, v) => {
                                                const newItems = [...items];
                                                newItems[index] = {
                                                    ...newItems[index],
                                                    [k]: v,
                                                };
                                                onChange(newItems);
                                            }}
                                            onUploadingChange={
                                                onUploadingChange
                                                    ? (k, isUp) =>
                                                          onUploadingChange(
                                                              `${field.key}.${index}.${k}`,
                                                              isUp,
                                                          )
                                                    : undefined
                                            }
                                        />
                                    </div>
                                );
                            })}
                        </div>
                        {!field.hide_remove_button && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Remove ${field.label} item ${index + 1}`}
                                title="Remove item"
                                className="mt-5 shrink-0 cursor-pointer"
                                onClick={() => handleRemove(index)}
                            >
                                <Trash2
                                    className="text-destructive h-4 w-4"
                                    aria-hidden="true"
                                />
                            </Button>
                        )}
                    </div>
                ))
            )}
            {!field.hide_add_button && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="cursor-pointer"
                    onClick={handleAdd}
                >
                    <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Add Item
                </Button>
            )}
        </div>
    );
}

// ── Standard File & Image Upload Field (Single Dropzone, Drag & Drop, Preview & Remove) ─

function StandardFileField({
    id,
    field,
    value,
    isImage,
    hasError,
    describedBy,
    onChange,
}: {
    id: string;
    field: FieldConfig;
    value: any;
    isImage: boolean;
    hasError: boolean;
    describedBy?: string;
    onChange: (value: any) => void;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const dragDepthRef = useRef(0);
    const [isDragging, setIsDragging] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [removed, setRemoved] = useState(false);

    useEffect(() => {
        if (value instanceof File && isImage) {
            const url = URL.createObjectURL(value);
            setPreviewUrl(url);
            return () => URL.revokeObjectURL(url);
        }
        setPreviewUrl(null);
        return undefined;
    }, [value, isImage]);

    const existing = !removed ? field.existing_file : null;
    const selectedFile = value instanceof File ? value : null;
    const displayImageUrl = previewUrl || (isImage ? existing?.url : null);
    const hasCurrentSelection =
        (isImage && Boolean(displayImageUrl)) ||
        (!isImage && Boolean(selectedFile || existing));

    const acceptFile = (file: File | undefined) => {
        if (!file) return;
        setRemoved(false);
        onChange(file);
    };

    const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        acceptFile(e.target.files?.[0]);
    };

    const handleRemove = () => {
        setRemoved(true);
        if (inputRef.current) inputRef.current.value = '';
        onChange({ removed: true });
    };

    return (
        <div className="mt-1.5 space-y-2">
            {isImage && displayImageUrl && (
                <div className="bg-muted/20 flex items-center justify-between gap-3 rounded-lg border p-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <img
                            src={displayImageUrl}
                            alt={field.label}
                            width={64}
                            height={64}
                            className="h-16 w-16 shrink-0 rounded-md border object-cover"
                        />
                        <div className="min-w-0 text-xs">
                            <p className="truncate font-medium">
                                {selectedFile?.name ||
                                    existing?.name ||
                                    'Current Image'}
                            </p>
                            {selectedFile && (
                                <p className="text-muted-foreground tabular-nums">
                                    {(selectedFile.size / 1024).toFixed(1)} KB
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 cursor-pointer text-xs"
                            disabled={field.disabled}
                            onClick={() => inputRef.current?.click()}
                        >
                            Replace
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${field.label}`}
                            title="Remove"
                            className="text-muted-foreground hover:text-destructive h-8 w-8 cursor-pointer"
                            disabled={field.disabled}
                            onClick={handleRemove}
                        >
                            <X className="h-4 w-4" aria-hidden="true" />
                        </Button>
                    </div>
                </div>
            )}

            {!isImage && (selectedFile || existing) && (
                <div className="bg-muted/20 flex items-center justify-between gap-3 rounded-lg border p-3">
                    <div className="flex min-w-0 items-center gap-2.5 text-sm">
                        <FileCheck
                            className="text-primary h-4 w-4 shrink-0"
                            aria-hidden="true"
                        />
                        <span className="truncate font-medium">
                            {selectedFile?.name || existing?.name}
                        </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                        {!selectedFile && existing?.url && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                asChild
                                className="h-7 cursor-pointer text-xs"
                            >
                                <a
                                    href={existing.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <Download
                                        className="mr-1 h-3.5 w-3.5"
                                        aria-hidden="true"
                                    />
                                    Download
                                </a>
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 cursor-pointer text-xs"
                            disabled={field.disabled}
                            onClick={() => inputRef.current?.click()}
                        >
                            Replace
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${field.label}`}
                            title="Remove"
                            className="text-muted-foreground hover:text-destructive h-7 w-7 cursor-pointer"
                            disabled={field.disabled}
                            onClick={handleRemove}
                        >
                            <X className="h-4 w-4" aria-hidden="true" />
                        </Button>
                    </div>
                </div>
            )}

            <input
                ref={inputRef}
                id={id}
                name={field.key}
                type="file"
                tabIndex={-1}
                accept={field.accept ?? (isImage ? 'image/*' : undefined)}
                onChange={handleSelect}
                disabled={field.disabled}
                aria-invalid={hasError}
                aria-describedby={describedBy}
                className="hidden"
            />

            {!hasCurrentSelection && (
                <button
                    type="button"
                    disabled={field.disabled}
                    aria-invalid={hasError}
                    aria-describedby={describedBy}
                    onClick={() => inputRef.current?.click()}
                    onDragEnter={(e) => {
                        e.preventDefault();
                        dragDepthRef.current += 1;
                        setIsDragging(true);
                    }}
                    onDragOver={(e) => {
                        e.preventDefault();
                    }}
                    onDragLeave={(e) => {
                        e.preventDefault();
                        dragDepthRef.current = Math.max(
                            0,
                            dragDepthRef.current - 1,
                        );
                        if (dragDepthRef.current === 0) setIsDragging(false);
                    }}
                    onDrop={(e) => {
                        e.preventDefault();
                        dragDepthRef.current = 0;
                        setIsDragging(false);
                        if (!field.disabled) {
                            acceptFile(e.dataTransfer.files?.[0]);
                        }
                    }}
                    className={cn(
                        'focus-visible:border-ring focus-visible:ring-ring/50 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-5 text-xs font-medium transition-colors focus-visible:ring-[3px] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
                        isDragging
                            ? 'border-primary bg-primary/10 text-primary'
                            : hasError
                              ? 'border-destructive bg-destructive/5 text-destructive'
                              : 'border-border/80 bg-muted/10 text-muted-foreground hover:border-primary/50 hover:bg-muted/30 hover:text-foreground',
                    )}
                >
                    <UploadCloud
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                    />
                    <span>
                        {field.placeholder ||
                            (isImage
                                ? 'Click to choose an image or drag & drop'
                                : 'Click to choose a file or drag & drop')}
                    </span>
                </button>
            )}
        </div>
    );
}

// ── Slug Auto-Sync Field ─────────────────────────────────────────────

function SlugField({
    id,
    field,
    value,
    hasError,
    describedBy,
    sourceValue,
    onChange,
}: {
    id: string;
    field: FieldConfig;
    value: string;
    hasError: boolean;
    describedBy?: string;
    sourceValue?: string;
    onChange: (val: string) => void;
}) {
    const [manuallyEdited, setManuallyEdited] = useState(Boolean(value));

    useEffect(() => {
        if (!manuallyEdited && sourceValue !== undefined) {
            const next = slugifyText(sourceValue);
            if (next !== value) {
                onChange(next);
            }
        }
    }, [sourceValue, manuallyEdited]);

    return (
        <div className="mt-1.5 flex items-center gap-2">
            <Input
                id={id}
                name={field.key}
                type="text"
                spellCheck={false}
                value={value}
                onChange={(e) => {
                    setManuallyEdited(true);
                    onChange(e.target.value);
                }}
                placeholder={field.placeholder ?? 'auto-generated-slug'}
                disabled={field.disabled}
                aria-invalid={hasError}
                aria-describedby={describedBy}
                className={cn(
                    'font-mono text-sm',
                    hasError &&
                        'border-destructive focus-visible:ring-destructive/30',
                )}
            />
            {sourceValue !== undefined && (
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={field.disabled}
                    title="Regenerate slug"
                    aria-label="Regenerate slug from source"
                    className="shrink-0 cursor-pointer"
                    onClick={() => {
                        setManuallyEdited(false);
                        onChange(slugifyText(sourceValue));
                    }}
                >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                </Button>
            )}
        </div>
    );
}

// ── Tags Chip Input ──────────────────────────────────────────────────

function TagsField({
    id,
    name,
    value,
    placeholder,
    disabled,
    hasError,
    describedBy,
    onChange,
}: {
    id: string;
    name: string;
    value: any;
    placeholder?: string;
    disabled?: boolean;
    hasError: boolean;
    describedBy?: string;
    onChange: (tags: string[]) => void;
}) {
    const [inputVal, setInputVal] = useState('');
    const tags: string[] = Array.isArray(value)
        ? value.map(String)
        : typeof value === 'string' && value.trim() !== ''
          ? value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
          : [];

    const addTag = (raw: string) => {
        const clean = raw.trim();
        if (!clean || tags.includes(clean)) {
            setInputVal('');
            return;
        }
        onChange([...tags, clean]);
        setInputVal('');
    };

    return (
        <div
            className={cn(
                'border-input dark:bg-input/30 focus-within:border-ring focus-within:ring-ring/50 mt-1.5 rounded-md border bg-transparent px-2.5 py-1.5 shadow-xs transition-[color,box-shadow] focus-within:ring-[3px]',
                hasError &&
                    'border-destructive focus-within:border-destructive focus-within:ring-destructive/30',
                disabled && 'opacity-50',
            )}
        >
            <div className="flex flex-wrap items-center gap-1.5">
                {tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="pr-1">
                        <span>{tag}</span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={disabled}
                            aria-label={`Remove tag ${tag}`}
                            className="ml-1 h-4 w-4 cursor-pointer rounded-full p-0"
                            onClick={() =>
                                onChange(tags.filter((t) => t !== tag))
                            }
                        >
                            <X className="h-3 w-3" aria-hidden="true" />
                        </Button>
                    </Badge>
                ))}
                <input
                    id={id}
                    name={name}
                    type="text"
                    value={inputVal}
                    disabled={disabled}
                    aria-invalid={hasError}
                    aria-describedby={describedBy}
                    placeholder={
                        tags.length === 0
                            ? (placeholder ?? 'Type and press Enter…')
                            : ''
                    }
                    onChange={(e) => setInputVal(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            addTag(inputVal);
                        } else if (
                            e.key === 'Backspace' &&
                            inputVal === '' &&
                            tags.length > 0
                        ) {
                            onChange(tags.slice(0, -1));
                        }
                    }}
                    onBlur={() => {
                        if (inputVal.trim() !== '') addTag(inputVal);
                    }}
                    className="placeholder:text-muted-foreground min-w-[120px] flex-1 bg-transparent px-0.5 py-0.5 text-sm outline-none"
                />
            </div>
        </div>
    );
}

// ── Key-Value JSON Editor ────────────────────────────────────────────

function KeyValueField({
    idPrefix,
    name,
    value,
    disabled,
    hasError,
    onChange,
}: {
    idPrefix: string;
    name: string;
    value: any;
    disabled?: boolean;
    hasError: boolean;
    onChange: (val: Record<string, string>) => void;
}) {
    const toPairs = (val: any): { k: string; v: string }[] => {
        const obj: Record<string, string> =
            val && typeof val === 'object' && !Array.isArray(val) ? val : {};
        return Object.entries(obj).map(([k, v]) => ({ k, v: String(v ?? '') }));
    };

    const [pairs, setPairs] = useState<{ k: string; v: string }[]>(() =>
        toPairs(value),
    );
    const lastEmittedRef = useRef<string>(JSON.stringify(value ?? {}));

    useEffect(() => {
        const serialized = JSON.stringify(value ?? {});
        if (serialized !== lastEmittedRef.current) {
            lastEmittedRef.current = serialized;
            setPairs(toPairs(value));
        }
    }, [value]);

    const emit = (next: { k: string; v: string }[]) => {
        setPairs(next);
        const record: Record<string, string> = {};
        for (const row of next) {
            if (row.k.trim() !== '') {
                record[row.k.trim()] = row.v;
            }
        }
        lastEmittedRef.current = JSON.stringify(record);
        onChange(record);
    };

    return (
        <div
            className={cn(
                'bg-muted/10 mt-1.5 space-y-2 rounded-md border p-3',
                hasError && 'border-destructive',
            )}
        >
            {pairs.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                    No key-value pairs yet.
                </p>
            ) : (
                pairs.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                        <Input
                            id={`${idPrefix}-k-${idx}`}
                            name={`${name}_key_${idx}`}
                            aria-label={`Key ${idx + 1}`}
                            value={row.k}
                            placeholder="Key"
                            disabled={disabled}
                            onChange={(e) => {
                                const next = [...pairs];
                                next[idx] = { ...next[idx], k: e.target.value };
                                emit(next);
                            }}
                        />
                        <Input
                            id={`${idPrefix}-v-${idx}`}
                            name={`${name}_val_${idx}`}
                            aria-label={`Value ${idx + 1}`}
                            value={row.v}
                            placeholder="Value"
                            disabled={disabled}
                            onChange={(e) => {
                                const next = [...pairs];
                                next[idx] = { ...next[idx], v: e.target.value };
                                emit(next);
                            }}
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={disabled}
                            aria-label={`Remove pair ${idx + 1}`}
                            className="shrink-0 cursor-pointer"
                            onClick={() =>
                                emit(pairs.filter((_, i) => i !== idx))
                            }
                        >
                            <Trash2
                                className="text-destructive h-4 w-4"
                                aria-hidden="true"
                            />
                        </Button>
                    </div>
                ))
            )}
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                className="cursor-pointer"
                onClick={() => emit([...pairs, { k: '', v: '' }])}
            >
                <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Add Pair
            </Button>
        </div>
    );
}

// ── Zero-Dependency Markdown Rich-Text Field with Block-Aware Live Preview ─

function RichTextMarkdownField({
    id,
    name,
    value,
    placeholder,
    disabled,
    hasError,
    describedBy,
    onChange,
}: {
    id: string;
    name: string;
    value: string;
    placeholder?: string;
    disabled?: boolean;
    hasError: boolean;
    describedBy?: string;
    onChange: (value: string) => void;
}) {
    const [preview, setPreview] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const wrapSelection = (before: string, after = '', fallback = 'text') => {
        const el = textareaRef.current;
        if (!el) {
            onChange(`${value}${before}${fallback}${after}`);
            return;
        }
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const selected = value.slice(start, end) || fallback;
        const next =
            value.slice(0, start) + before + selected + after + value.slice(end);
        onChange(next);
        setTimeout(() => {
            el.focus();
            el.setSelectionRange(
                start + before.length,
                start + before.length + selected.length,
            );
        }, 0);
    };

    return (
        <div
            className={cn(
                'border-input focus-within:border-ring focus-within:ring-ring/50 mt-1.5 overflow-hidden rounded-md border transition-[color,box-shadow] focus-within:ring-[3px]',
                hasError &&
                    'border-destructive focus-within:border-destructive focus-within:ring-destructive/30',
            )}
        >
            <div className="bg-muted/30 flex flex-wrap items-center justify-between gap-1 border-b px-2 py-1.5">
                <div
                    role="toolbar"
                    aria-label="Markdown formatting toolbar"
                    className="flex flex-wrap items-center gap-0.5"
                >
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 cursor-pointer"
                        disabled={disabled || preview}
                        title="Bold"
                        aria-label="Bold"
                        onClick={() => wrapSelection('**', '**', 'bold text')}
                    >
                        <Bold className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 cursor-pointer"
                        disabled={disabled || preview}
                        title="Italic"
                        aria-label="Italic"
                        onClick={() => wrapSelection('*', '*', 'italic text')}
                    >
                        <Italic className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 cursor-pointer"
                        disabled={disabled || preview}
                        title="Heading"
                        aria-label="Heading"
                        onClick={() => wrapSelection('\n## ', '', 'Heading')}
                    >
                        <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 cursor-pointer"
                        disabled={disabled || preview}
                        title="Bullet List"
                        aria-label="Bullet list"
                        onClick={() => wrapSelection('\n- ', '', 'List item')}
                    >
                        <List className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 cursor-pointer"
                        disabled={disabled || preview}
                        title="Numbered List"
                        aria-label="Numbered list"
                        onClick={() => wrapSelection('\n1. ', '', 'List item')}
                    >
                        <ListOrdered
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                        />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 cursor-pointer"
                        disabled={disabled || preview}
                        title="Link"
                        aria-label="Insert link"
                        onClick={() =>
                            wrapSelection('[', '](https://example.com)', 'link')
                        }
                    >
                        <LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 cursor-pointer"
                        disabled={disabled || preview}
                        title="Inline Code"
                        aria-label="Inline code"
                        onClick={() => wrapSelection('`', '`', 'code')}
                    >
                        <Code className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                </div>

                <Button
                    type="button"
                    variant={preview ? 'secondary' : 'ghost'}
                    size="sm"
                    className="h-7 cursor-pointer gap-1 px-2 text-xs"
                    onClick={() => setPreview((p) => !p)}
                >
                    {preview ? (
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {preview ? 'Write' : 'Preview'}
                </Button>
            </div>

            {preview ? (
                <div
                    className="min-h-[140px] p-3 text-sm leading-relaxed"
                    dangerouslySetInnerHTML={{
                        __html: value.trim()
                            ? renderMarkdownSafe(value)
                            : '<span class="text-muted-foreground italic">Nothing to preview.</span>',
                    }}
                />
            ) : (
                <Textarea
                    ref={textareaRef}
                    id={id}
                    name={name}
                    value={value}
                    aria-invalid={hasError}
                    aria-describedby={describedBy}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                        onChange(e.target.value)
                    }
                    placeholder={
                        placeholder ?? 'Write content using Markdown…'
                    }
                    disabled={disabled}
                    rows={6}
                    className="rounded-none border-0 shadow-none focus-visible:ring-0"
                />
            )}
        </div>
    );
}

// ── Searchable & Async Combobox Select ───────────────────────────────

function ComboboxField({
    field,
    value,
    onChange,
    id,
    hasError,
    describedBy,
}: {
    field: FieldConfig;
    value: any;
    onChange: (key: string, value: any) => void;
    id: string;
    hasError: boolean;
    describedBy?: string;
}) {
    const [open, setOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [asyncOptions, setAsyncOptions] = useState<
        { label: string; value: string }[]
    >(field.options || []);
    const [loading, setLoading] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [retryTick, setRetryTick] = useState(0);

    const isAsync = Boolean(field.options_endpoint && field.options_config);
    const isMultiple = Boolean(field.multiple);

    // Keep local options in sync when static options change
    useEffect(() => {
        if (!isAsync) {
            setAsyncOptions(field.options || []);
        }
    }, [field.options, isAsync]);

    // Fetch async options with debounce when popover is open
    useEffect(() => {
        if (!isAsync || !open) return;

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setLoading(true);
            setFetchError(null);
            try {
                const url = new URL(
                    field.options_endpoint!,
                    window.location.origin,
                );
                url.searchParams.set('config', field.options_config!);
                if (searchQuery.trim() !== '') {
                    url.searchParams.set('search', searchQuery.trim());
                }
                const selectedParam = Array.isArray(value)
                    ? value.join(',')
                    : value
                      ? String(value)
                      : '';
                if (selectedParam) {
                    url.searchParams.set('selected', selectedParam);
                }

                const res = await fetch(url.toString(), {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                    signal: controller.signal,
                });
                if (res.ok) {
                    const json = await res.json();
                    if (Array.isArray(json.options)) {
                        setAsyncOptions(json.options);
                    }
                } else {
                    setFetchError('Failed to load options.');
                }
            } catch (err: any) {
                if (err?.name !== 'AbortError') {
                    setFetchError('Could not load options. Please retry.');
                }
            } finally {
                setLoading(false);
            }
        }, 250);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [
        isAsync,
        open,
        searchQuery,
        retryTick,
        field.options_endpoint,
        field.options_config,
    ]);

    const options = isAsync ? asyncOptions : field.options || [];

    const renderAsyncError = () => (
        <div
            role="alert"
            className="flex flex-col items-center gap-2 px-3 py-4 text-center text-xs"
        >
            <div className="text-destructive flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{fetchError}</span>
            </div>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 cursor-pointer text-xs"
                onClick={() => setRetryTick((t) => t + 1)}
            >
                Retry
            </Button>
        </div>
    );

    if (isMultiple) {
        const selectedValues = Array.isArray(value) ? value.map(String) : [];

        return (
            <div className="mt-1.5 flex flex-col gap-2">
                <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>
                        <Button
                            id={id}
                            type="button"
                            variant="outline"
                            role="combobox"
                            aria-expanded={open}
                            aria-invalid={hasError}
                            aria-describedby={describedBy}
                            className={cn(
                                'w-full cursor-pointer justify-between font-normal',
                                selectedValues.length === 0 &&
                                    'text-muted-foreground',
                                hasError && 'border-destructive',
                            )}
                            disabled={field.disabled}
                        >
                            <span className="truncate">
                                {selectedValues.length > 0
                                    ? `${selectedValues.length} selected`
                                    : (field.placeholder ??
                                      `Select ${field.label}`)}
                            </span>
                            <ChevronsUpDown
                                className="ml-2 h-4 w-4 shrink-0 opacity-50"
                                aria-hidden="true"
                            />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        className="w-[var(--radix-popover-trigger-width)] p-0"
                        align="start"
                    >
                        <Command shouldFilter={!isAsync}>
                            <CommandInput
                                placeholder={`Search ${field.label}…`}
                                value={isAsync ? searchQuery : undefined}
                                onValueChange={
                                    isAsync ? setSearchQuery : undefined
                                }
                            />
                            <CommandList>
                                {loading ? (
                                    <div className="text-muted-foreground flex items-center justify-center gap-2 py-4 text-xs">
                                        <Loader2
                                            className="h-3.5 w-3.5 animate-spin"
                                            aria-hidden="true"
                                        />
                                        Loading…
                                    </div>
                                ) : fetchError ? (
                                    renderAsyncError()
                                ) : (
                                    <>
                                        <CommandEmpty>
                                            No results found.
                                        </CommandEmpty>
                                        <CommandGroup>
                                            {options.map((opt) => {
                                                const optVal = String(opt.value);
                                                const isSelected =
                                                    selectedValues.includes(
                                                        optVal,
                                                    );
                                                return (
                                                    <CommandItem
                                                        key={optVal}
                                                        value={`${opt.label} ${optVal}`}
                                                        className="cursor-pointer"
                                                        onSelect={() => {
                                                            if (isSelected) {
                                                                onChange(
                                                                    field.key,
                                                                    selectedValues.filter(
                                                                        (v) =>
                                                                            v !==
                                                                            optVal,
                                                                    ),
                                                                );
                                                            } else {
                                                                onChange(
                                                                    field.key,
                                                                    [
                                                                        ...selectedValues,
                                                                        optVal,
                                                                    ],
                                                                );
                                                            }
                                                        }}
                                                    >
                                                        <Check
                                                            className={cn(
                                                                'mr-2 h-4 w-4',
                                                                isSelected
                                                                    ? 'opacity-100'
                                                                    : 'opacity-0',
                                                            )}
                                                            aria-hidden="true"
                                                        />
                                                        {opt.label}
                                                    </CommandItem>
                                                );
                                            })}
                                        </CommandGroup>
                                    </>
                                )}
                            </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>

                {selectedValues.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                        {selectedValues.map((val) => {
                            const opt = options.find(
                                (o) => String(o.value) === val,
                            );
                            const chipLabel = opt?.label ?? humanizeLabel(val);
                            return (
                                <Badge
                                    key={val}
                                    variant="secondary"
                                    className="pr-1 font-normal"
                                >
                                    <span>{chipLabel}</span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`Remove ${chipLabel}`}
                                        className="ml-1 h-4 w-4 cursor-pointer rounded-full p-0"
                                        onClick={() => {
                                            onChange(
                                                field.key,
                                                selectedValues.filter(
                                                    (v) => v !== val,
                                                ),
                                            );
                                        }}
                                        disabled={field.disabled}
                                    >
                                        <X
                                            className="h-3 w-3"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                </Badge>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    }

    // Single Select
    const selectValue =
        value === null || value === undefined || value === ''
            ? ''
            : String(value);
    const matchedOption = selectValue
        ? options.find((opt) => String(opt.value) === selectValue)
        : undefined;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    aria-invalid={hasError}
                    aria-describedby={describedBy}
                    className={cn(
                        'mt-1.5 w-full cursor-pointer justify-between font-normal',
                        !selectValue && 'text-muted-foreground',
                        hasError && 'border-destructive',
                    )}
                    disabled={field.disabled}
                >
                    <span className="truncate">
                        {selectValue
                            ? (matchedOption?.label ??
                              humanizeLabel(selectValue))
                            : (field.placeholder ?? `Select ${field.label}`)}
                    </span>
                    <ChevronsUpDown
                        className="ml-2 h-4 w-4 shrink-0 opacity-50"
                        aria-hidden="true"
                    />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                className="w-[var(--radix-popover-trigger-width)] p-0"
                align="start"
            >
                <Command shouldFilter={!isAsync}>
                    <CommandInput
                        placeholder={`Search ${field.label}…`}
                        value={isAsync ? searchQuery : undefined}
                        onValueChange={isAsync ? setSearchQuery : undefined}
                    />
                    <CommandList>
                        {loading ? (
                            <div className="text-muted-foreground flex items-center justify-center gap-2 py-4 text-xs">
                                <Loader2
                                    className="h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                />
                                Loading…
                            </div>
                        ) : fetchError ? (
                            renderAsyncError()
                        ) : (
                            <>
                                <CommandEmpty>No results found.</CommandEmpty>
                                <CommandGroup>
                                    {!field.required && (
                                        <CommandItem
                                            value="__empty__ None"
                                            className="cursor-pointer"
                                            onSelect={() => {
                                                onChange(field.key, '');
                                                setOpen(false);
                                            }}
                                        >
                                            <Check
                                                className={cn(
                                                    'mr-2 h-4 w-4',
                                                    selectValue === ''
                                                        ? 'opacity-100'
                                                        : 'opacity-0',
                                                )}
                                                aria-hidden="true"
                                            />
                                            <span className="text-muted-foreground italic">
                                                None
                                            </span>
                                        </CommandItem>
                                    )}
                                    {options.map((opt) => {
                                        const optVal = String(opt.value);
                                        return (
                                            <CommandItem
                                                key={optVal}
                                                value={`${opt.label} ${optVal}`}
                                                className="cursor-pointer"
                                                onSelect={() => {
                                                    onChange(field.key, optVal);
                                                    setOpen(false);
                                                }}
                                            >
                                                <Check
                                                    className={cn(
                                                        'mr-2 h-4 w-4',
                                                        selectValue === optVal
                                                            ? 'opacity-100'
                                                            : 'opacity-0',
                                                    )}
                                                    aria-hidden="true"
                                                />
                                                {opt.label}
                                            </CommandItem>
                                        );
                                    })}
                                </CommandGroup>
                            </>
                        )}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}

/**
 * Password input with an accessible show/hide visibility toggle (`Eye` / `EyeOff`).
 * Enabled by default; set `revealable: false` in field config to disable.
 */
function PasswordField({
    id,
    field,
    value,
    hasError,
    describedBy,
    invalidInputClass,
    onChange,
}: {
    id: string;
    field: FieldConfig;
    value: string;
    hasError: boolean;
    describedBy?: string;
    invalidInputClass?: string;
    onChange: (value: string) => void;
}) {
    const [visible, setVisible] = useState(false);
    const canReveal = field.revealable !== false;

    useEffect(() => {
        if (field.disabled && visible) {
            setVisible(false);
        }
    }, [field.disabled, visible]);

    return (
        <div className="relative mt-1.5">
            <Input
                id={id}
                name={field.key}
                type={canReveal && visible ? 'text' : 'password'}
                value={value}
                autoComplete={resolveAutoComplete(field)}
                spellCheck={false}
                onChange={(e) => onChange(e.target.value)}
                placeholder={field.placeholder}
                disabled={field.disabled}
                aria-invalid={hasError}
                aria-describedby={describedBy}
                className={cn(canReveal && 'pr-9', invalidInputClass)}
            />
            {canReveal && (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={field.disabled}
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    aria-pressed={visible}
                    title={visible ? 'Hide password' : 'Show password'}
                    onClick={() => setVisible((prev) => !prev)}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1 h-7 w-7 -translate-y-1/2 cursor-pointer"
                >
                    {visible ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                </Button>
            )}
        </div>
    );
}

/**
 * Lightweight list of strings (URLs, domains, bullet items) with stable row keys,
 * inline per-item validation errors, and optional `add_label` / `max_items` / `input_type`.
 */
function StringListField({
    idPrefix,
    field,
    value,
    errors,
    hasError,
    onChange,
}: {
    idPrefix: string;
    field: FieldConfig;
    value: any;
    errors?: Record<string, string>;
    hasError: boolean;
    onChange: (items: string[]) => void;
}) {
    const normalized: string[] = (() => {
        if (Array.isArray(value)) {
            return value.map((v) => (v === null || v === undefined ? '' : String(v)));
        }
        if (typeof value === 'string' && value.trim() !== '') {
            try {
                const parsed = JSON.parse(value);
                if (Array.isArray(parsed)) {
                    return parsed.map((v) => String(v ?? ''));
                }
            } catch {
                // Fall back to single entry
            }
            return [value];
        }
        return [];
    })();

    const nextKeyRef = useRef(0);
    const [rowKeys, setRowKeys] = useState<string[]>(() =>
        normalized.map(() => `slist-${nextKeyRef.current++}`),
    );

    useEffect(() => {
        setRowKeys((prev) => {
            if (prev.length === normalized.length) return prev;
            if (prev.length < normalized.length) {
                const extra = Array.from(
                    { length: normalized.length - prev.length },
                    () => `slist-${nextKeyRef.current++}`,
                );
                return [...prev, ...extra];
            }
            return prev.slice(0, normalized.length);
        });
    }, [normalized.length]);

    const maxItems = field.max_items;
    const canAdd =
        !field.disabled &&
        (maxItems === undefined || normalized.length < maxItems);

    const handleChange = (index: number, nextVal: string) => {
        const next = [...normalized];
        next[index] = nextVal;
        onChange(next);
    };

    const handleAdd = () => {
        if (!canAdd) return;
        setRowKeys((prev) => [...prev, `slist-${nextKeyRef.current++}`]);
        onChange([...normalized, '']);
    };

    const handleRemove = (index: number) => {
        if (field.disabled) return;
        setRowKeys((prev) => prev.filter((_, i) => i !== index));
        onChange(normalized.filter((_, i) => i !== index));
    };

    return (
        <div
            className={cn(
                'mt-1.5 space-y-2',
                hasError && 'border-destructive/50 rounded-lg border p-2.5',
            )}
        >
            {normalized.map((item, idx) => {
                const itemError = errors?.[`${field.key}.${idx}`];
                const itemId = `${idPrefix}-item-${idx}`;
                return (
                    <div
                        key={rowKeys[idx] ?? `fallback-${idx}`}
                        className="space-y-1"
                    >
                        <div className="flex items-center gap-2">
                            <Input
                                id={itemId}
                                name={`${field.key}[${idx}]`}
                                type={field.input_type ?? 'text'}
                                value={item}
                                placeholder={
                                    field.placeholder ??
                                    `${field.label} #${idx + 1}`
                                }
                                disabled={field.disabled}
                                aria-label={`${field.label} ${idx + 1}`}
                                aria-invalid={Boolean(itemError)}
                                onChange={(e) =>
                                    handleChange(idx, e.target.value)
                                }
                                className={cn(
                                    itemError &&
                                        'border-destructive focus-visible:ring-destructive/30',
                                )}
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={field.disabled}
                                aria-label={`Remove ${field.label} ${idx + 1}`}
                                className="h-9 w-9 shrink-0 cursor-pointer"
                                onClick={() => handleRemove(idx)}
                            >
                                <Trash2
                                    className="text-destructive h-4 w-4"
                                    aria-hidden="true"
                                />
                            </Button>
                        </div>
                        {itemError && (
                            <p
                                role="alert"
                                className="text-destructive text-xs"
                            >
                                {itemError}
                            </p>
                        )}
                    </div>
                );
            })}

            {canAdd && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 cursor-pointer"
                    onClick={handleAdd}
                >
                    <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    {field.add_label ?? `Add ${field.label}`}
                </Button>
            )}
        </div>
    );
}

/**
 * HTML code editor paired with clickable dynamic placeholder chips and live sandboxed `<HtmlPreview />`.
 * Supports Write, Preview, and Split (side-by-side on wide screens) modes.
 */
function HtmlPreviewEditorField({
    id,
    field,
    value,
    allValues,
    hasError,
    describedBy,
    onChange,
}: {
    id: string;
    field: FieldConfig;
    value: string;
    allValues?: Record<string, any>;
    hasError: boolean;
    describedBy?: string;
    onChange: (next: string) => void;
}) {
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const [viewMode, setViewMode] = useState<'write' | 'preview' | 'split'>(
        field.default_view ?? 'split',
    );

    const prefix = field.placeholder_prefix ?? ':';
    const previewHeight = field.preview_height ?? 460;

    // Resolve dynamic placeholder chips from sibling `placeholders_field` or static `field.placeholders`
    const placeholderChips: string[] = (() => {
        if (field.placeholders_field && allValues) {
            const siblingVal = allValues[field.placeholders_field];
            if (Array.isArray(siblingVal) && siblingVal.length > 0) {
                return siblingVal
                    .map((p) => String(p).trim())
                    .filter(Boolean);
            }
            if (typeof siblingVal === 'string' && siblingVal.trim() !== '') {
                const parsed = siblingVal
                    .split(',')
                    .map((p) => p.trim())
                    .filter(Boolean);
                if (parsed.length > 0) return parsed;
            }
        }
        return Array.isArray(field.placeholders) ? field.placeholders : [];
    })();

    const liveSubject =
        field.subject_field && allValues
            ? String(allValues[field.subject_field] ?? '')
            : undefined;

    const insertPlaceholder = (rawKey: string) => {
        if (field.disabled) return;
        const token = formatPlaceholderToken(rawKey, prefix);
        if (!token) return;

        const el = textareaRef.current;
        if (!el) {
            onChange(`${value}${token}`);
            return;
        }

        const start = el.selectionStart ?? value.length;
        const end = el.selectionEnd ?? value.length;
        const nextValue = value.slice(0, start) + token + value.slice(end);
        onChange(nextValue);

        window.requestAnimationFrame(() => {
            el.focus();
            const cursor = start + token.length;
            el.setSelectionRange(cursor, cursor);
        });
    };

    const editorPane = (
        <div className="flex flex-col gap-2">
            {placeholderChips.length > 0 && (
                <div className="bg-muted/30 flex flex-wrap items-center gap-1.5 rounded-lg border p-2">
                    <span className="text-muted-foreground mr-1 text-[11px] font-medium">
                        Insert:
                    </span>
                    {placeholderChips.map((chip) => {
                        const token = formatPlaceholderToken(chip, prefix);
                        return (
                            <button
                                key={chip}
                                type="button"
                                disabled={field.disabled}
                                onClick={() => insertPlaceholder(chip)}
                                className="bg-background text-foreground hover:border-primary hover:bg-primary/10 hover:text-primary cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {token}
                            </button>
                        );
                    })}
                </div>
            )}

            <Textarea
                ref={textareaRef}
                id={id}
                name={field.key}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={field.placeholder ?? '<p>Write HTML content…</p>'}
                disabled={field.disabled}
                aria-invalid={hasError}
                aria-describedby={describedBy}
                spellCheck={false}
                className={cn(
                    'resize-y overflow-y-auto font-mono text-xs leading-relaxed [field-sizing:fixed]',
                    hasError &&
                        'border-destructive focus-visible:ring-destructive/30',
                )}
                style={{
                    height: `${Math.max(300, previewHeight)}px`,
                    minHeight: '240px',
                }}
            />
        </div>
    );

    const previewPane = (
        <HtmlPreview
            html={value}
            subject={liveSubject}
            headers={field.preview_headers}
            sampleData={field.sample_data}
            placeholderPrefix={prefix}
            wrapperHtml={field.wrapper_html}
            height={previewHeight}
            sandbox={field.sandbox}
            title={`${field.label} live preview`}
        />
    );

    return (
        <div className="mt-1.5 space-y-2.5">
            {/* View Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="bg-muted/50 inline-flex items-center rounded-lg border p-0.5">
                    {(
                        [
                            { key: 'write', label: 'Write', icon: Pencil },
                            { key: 'split', label: 'Split', icon: Code },
                            { key: 'preview', label: 'Preview', icon: Eye },
                        ] as const
                    ).map((tab) => {
                        const TabIcon = tab.icon;
                        const active = viewMode === tab.key;
                        return (
                            <Button
                                key={tab.key}
                                type="button"
                                size="sm"
                                variant={active ? 'default' : 'ghost'}
                                className={cn(
                                    'h-7 cursor-pointer gap-1.5 px-2.5 text-xs',
                                    !active &&
                                        'text-muted-foreground hover:text-foreground',
                                )}
                                onClick={() => setViewMode(tab.key)}
                            >
                                <TabIcon
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                                <span>{tab.label}</span>
                            </Button>
                        );
                    })}
                </div>
            </div>

            {viewMode === 'write' && editorPane}
            {viewMode === 'preview' && previewPane}
            {viewMode === 'split' && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {editorPane}
                    {previewPane}
                </div>
            )}
        </div>
    );
}
