import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import { Check } from 'lucide-react';
import type { FormEvent } from 'react';
import { SettingsCard, SettingsSaveBar, SettingsSwitchRow } from './SettingsCard';

export interface CrudDefaultsSettingsValues {
    per_page: number;
    max_per_page: number;
    import_format: 'csv' | 'xlsx' | string;
    export_format: 'csv' | 'xlsx' | string;
    bulk_actions_style: 'inline' | 'floating' | string;
    row_actions_style: 'inline' | 'dropdown' | string;
    column_header_menu: boolean;
    sticky_first_column: boolean;
    sticky_actions: boolean;
    show_actions_max_visible: number | null;
    pagination_position: 'inline' | 'sticky' | string;
    toggle_style: 'checkbox' | 'switch' | string;
    date_field_picker: boolean;
    toast_position: string;
    toast_duration: number;
}

export interface CrudDefaultsSettingsPanelProps {
    values: CrudDefaultsSettingsValues;
    settingsBaseUrl?: string;
}

function ChoicePair({
    value,
    onChange,
    ariaLabel,
    options,
}: {
    value: string;
    onChange: (v: string) => void;
    ariaLabel: string;
    options: Array<{ value: string; label: string; description: string }>;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={ariaLabel}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
            {options.map((opt) => {
                const selected = value === opt.value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onChange(opt.value)}
                        className={cn(
                            'relative flex cursor-pointer items-start gap-2.5 rounded-lg border-2 p-3 text-left transition-colors',
                            selected
                                ? 'border-primary bg-primary/5'
                                : 'border-border hover:border-muted-foreground/40',
                        )}
                    >
                        <div className="min-w-0 flex-1">
                            <div className="text-foreground text-xs font-semibold">
                                {opt.label}
                            </div>
                            <div className="text-muted-foreground mt-0.5 text-[11px]">
                                {opt.description}
                            </div>
                        </div>
                        {selected && (
                            <span className="bg-primary text-primary-foreground flex h-4 w-4 shrink-0 items-center justify-center rounded-full">
                                <Check className="h-2.5 w-2.5" strokeWidth={3} />
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}

export function CrudDefaultsSettingsPanel({
    values,
    settingsBaseUrl = '/dashboard/settings',
}: CrudDefaultsSettingsPanelProps) {
    const form = useForm<CrudDefaultsSettingsValues>({ ...values });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post(`${settingsBaseUrl}/crud-defaults`, { preserveScroll: true });
    };

    const handleReset = () => {
        router.delete(`${settingsBaseUrl}/crud-defaults`, {
            preserveScroll: true,
            preserveState: false,
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Card 1: Pagination & Data Formats */}
            <SettingsCard
                title="Pagination & Default Data Formats"
                description="Global defaults applied across CRUD controllers. Any controller can still override these individually inside resourceConfig()."
                icon="Table"
                iconClassName="text-blue-500"
            >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="crud-per-page">
                            Default Rows Per Page{' '}
                            <span className="text-destructive">*</span>
                        </Label>
                        <Input
                            id="crud-per-page"
                            type="number"
                            min={5}
                            max={form.data.max_per_page}
                            value={form.data.per_page}
                            onChange={(e) =>
                                form.setData(
                                    'per_page',
                                    Number(e.target.value) || 15,
                                )
                            }
                        />
                        {form.errors.per_page && (
                            <p className="text-destructive text-xs">
                                {form.errors.per_page}
                            </p>
                        )}
                        <p className="text-muted-foreground text-xs">
                            Applied when a controller omits{' '}
                            <code className="bg-muted rounded-xs px-1">
                                per_page
                            </code>
                            .
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-max-per-page">
                            Maximum Rows Per Page{' '}
                            <span className="text-destructive">*</span>
                        </Label>
                        <Input
                            id="crud-max-per-page"
                            type="number"
                            min={10}
                            max={1000}
                            value={form.data.max_per_page}
                            onChange={(e) =>
                                form.setData(
                                    'max_per_page',
                                    Number(e.target.value) || 100,
                                )
                            }
                        />
                        {form.errors.max_per_page && (
                            <p className="text-destructive text-xs">
                                {form.errors.max_per_page}
                            </p>
                        )}
                        <p className="text-muted-foreground text-xs">
                            Upper safety cap for{' '}
                            <code className="bg-muted rounded-xs px-1">
                                ?per_page=
                            </code>{' '}
                            queries (10–1000).
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="crud-import-format">
                            Default Bulk Import Format
                        </Label>
                        <Select
                            value={form.data.import_format}
                            onValueChange={(v) =>
                                form.setData('import_format', v)
                            }
                        >
                            <SelectTrigger
                                id="crud-import-format"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="csv">CSV (.csv)</SelectItem>
                                <SelectItem value="xlsx">
                                    Excel (.xlsx)
                                </SelectItem>
                            </SelectContent>
                        </Select>
                        <p className="text-muted-foreground text-xs">
                            Overridable per controller via{' '}
                            <code className="bg-muted rounded-xs px-1">
                                import.format
                            </code>
                            .
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-export-format">
                            Default Export Format
                        </Label>
                        <Select
                            value={form.data.export_format}
                            onValueChange={(v) =>
                                form.setData('export_format', v)
                            }
                        >
                            <SelectTrigger
                                id="crud-export-format"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="csv">CSV (.csv)</SelectItem>
                                <SelectItem value="xlsx">
                                    Excel (.xlsx)
                                </SelectItem>
                            </SelectContent>
                        </Select>
                        <p className="text-muted-foreground text-xs">
                            Overridable per controller via{' '}
                            <code className="bg-muted rounded-xs px-1">
                                export_format
                            </code>
                            .
                        </p>
                    </div>
                </div>
            </SettingsCard>

            {/* Card 2: Table & Action UX Defaults */}
            <SettingsCard
                title="Table & Row Interaction Defaults"
                icon="SlidersHorizontal"
                iconClassName="text-violet-500"
            >
                <div className="space-y-2">
                    <Label>Bulk Actions Toolbar Style</Label>
                    <ChoicePair
                        ariaLabel="Bulk actions toolbar style"
                        value={form.data.bulk_actions_style}
                        onChange={(v) => form.setData('bulk_actions_style', v)}
                        options={[
                            {
                                value: 'inline',
                                label: 'Inline Bar',
                                description:
                                    'Renders directly above the data table when rows are selected.',
                            },
                            {
                                value: 'floating',
                                label: 'Floating Bottom Bar',
                                description:
                                    'Zero-layout-shift pill anchored at bottom-center with Esc clear.',
                            },
                        ]}
                    />
                </div>

                <div className="space-y-2">
                    <Label>Row Actions Display Style</Label>
                    <ChoicePair
                        ariaLabel="Row actions style"
                        value={form.data.row_actions_style}
                        onChange={(v) => form.setData('row_actions_style', v)}
                        options={[
                            {
                                value: 'inline',
                                label: 'Inline Icon Buttons',
                                description:
                                    'Direct Show, Edit, Duplicate, and Delete buttons per row.',
                            },
                            {
                                value: 'dropdown',
                                label: 'Compact Dropdown (⋯)',
                                description:
                                    'Single clean trigger menu ideal for dense multi-column tables.',
                            },
                        ]}
                    />
                </div>

                <div className="space-y-2">
                    <Label>Pagination Bar Position</Label>
                    <ChoicePair
                        ariaLabel="Pagination bar position"
                        value={form.data.pagination_position}
                        onChange={(v) => form.setData('pagination_position', v)}
                        options={[
                            {
                                value: 'inline',
                                label: 'Below Table (Default)',
                                description:
                                    'Renders directly underneath the data table rows.',
                            },
                            {
                                value: 'sticky',
                                label: 'Sticky Bottom Bar',
                                description:
                                    'Pins pagination to the bottom edge of the viewport while scrolling.',
                            },
                        ]}
                    />
                </div>

                <div className="space-y-2">
                    <Label>Inline Boolean Toggle Style</Label>
                    <ChoicePair
                        ariaLabel="Inline boolean toggle style"
                        value={form.data.toggle_style}
                        onChange={(v) => form.setData('toggle_style', v)}
                        options={[
                            {
                                value: 'checkbox',
                                label: 'Checkbox (Default)',
                                description:
                                    'Compact shadcn Checkbox for inline table toggles.',
                            },
                            {
                                value: 'switch',
                                label: 'Switch Pill',
                                description:
                                    'Accessible <CrudSwitch /> toggle pill inside table cells.',
                            },
                        ]}
                    />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="crud-show-actions-max-visible">
                        Show Page Visible Header Actions
                    </Label>
                    <Select
                        value={
                            form.data.show_actions_max_visible === null ||
                            form.data.show_actions_max_visible === undefined
                                ? 'all'
                                : String(form.data.show_actions_max_visible)
                        }
                        onValueChange={(v) =>
                            form.setData(
                                'show_actions_max_visible',
                                v === 'all' ? null : Number(v),
                            )
                        }
                    >
                        <SelectTrigger
                            id="crud-show-actions-max-visible"
                            className="w-full sm:max-w-sm"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="0">
                                All in &ldquo;More&rdquo; menu (0 inline)
                            </SelectItem>
                            <SelectItem value="1">
                                1 primary button + More dropdown
                            </SelectItem>
                            <SelectItem value="2">
                                2 primary buttons + More dropdown (Default)
                            </SelectItem>
                            <SelectItem value="3">
                                3 primary buttons + More dropdown
                            </SelectItem>
                            <SelectItem value="all">
                                Show all buttons inline
                            </SelectItem>
                        </SelectContent>
                    </Select>
                    <p className="text-muted-foreground text-xs">
                        Keeps Show page headers clean by grouping overflow
                        actions into a compact More dropdown. Overridable per
                        controller via{' '}
                        <code className="bg-muted rounded-xs px-1">
                            show_actions_max_visible
                        </code>
                        .
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                    {(
                        [
                            {
                                key: 'column_header_menu',
                                label: 'Column Header Menu',
                                desc: 'Asc / Desc / Hide dropdown',
                            },
                            {
                                key: 'sticky_first_column',
                                label: 'Sticky First Column',
                                desc: 'Pin first data column left',
                            },
                            {
                                key: 'sticky_actions',
                                label: 'Sticky Actions Column',
                                desc: 'Pin Actions column right',
                            },
                            {
                                key: 'date_field_picker',
                                label: 'Calendar DatePicker',
                                desc: 'Interactive calendar popover',
                            },
                        ] as const
                    ).map((item) => (
                        <SettingsSwitchRow
                            key={item.key}
                            id={`crud-default-${item.key}`}
                            label={item.label}
                            description={item.desc}
                            checked={form.data[item.key]}
                            onCheckedChange={(v) => form.setData(item.key, v)}
                            compact
                        />
                    ))}
                </div>
            </SettingsCard>

            {/* Card 3: Toast Notifications */}
            <SettingsCard
                title="Flash Toast Notifications"
                icon="Bell"
                iconClassName="text-emerald-500"
            >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="crud-toast-position">Position</Label>
                        <Select
                            value={form.data.toast_position}
                            onValueChange={(v) =>
                                form.setData('toast_position', v)
                            }
                        >
                            <SelectTrigger
                                id="crud-toast-position"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="top-center">
                                    Top Center
                                </SelectItem>
                                <SelectItem value="top-right">
                                    Top Right
                                </SelectItem>
                                <SelectItem value="top-left">
                                    Top Left
                                </SelectItem>
                                <SelectItem value="bottom-right">
                                    Bottom Right
                                </SelectItem>
                                <SelectItem value="bottom-center">
                                    Bottom Center
                                </SelectItem>
                                <SelectItem value="bottom-left">
                                    Bottom Left
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-toast-duration">
                            Duration (milliseconds)
                        </Label>
                        <Input
                            id="crud-toast-duration"
                            type="number"
                            min={1500}
                            max={15000}
                            step={500}
                            value={form.data.toast_duration}
                            onChange={(e) =>
                                form.setData(
                                    'toast_duration',
                                    Number(e.target.value) || 4000,
                                )
                            }
                        />
                    </div>
                </div>
            </SettingsCard>

            <SettingsSaveBar
                processing={form.processing}
                dirty={form.isDirty}
                onDiscard={() => form.reset()}
                onReset={handleReset}
                resetTitle="Reset CRUD & Table Defaults?"
                resetDescription="All workspace-wide table, format, and toast defaults will return to config/crud.php values."
            />
        </form>
    );
}
