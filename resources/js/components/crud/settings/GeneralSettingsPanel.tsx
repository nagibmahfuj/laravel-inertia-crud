import { Badge } from '@/components/ui/badge';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import {
    Check,
    ChevronsUpDown,
    Clock,
    Coins,
    Mail,
    MapPin,
    Phone,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { SettingsCard, SettingsSaveBar } from './SettingsCard';

export interface GeneralSettingsValues {
    site_name: string;
    copyright_text: string;
    site_email: string;
    company_phone: string;
    address: string;
    city: string;
    postal_code: string;
    support_url?: string;
    docs_url?: string;
    timezone: string;
    date_format: string;
    time_format: string;
    currency_code: string;
    currency_symbol: string;
    currency_position: 'before' | 'after' | string;
    number_locale: string;
}

export interface GeneralEnvDefaults {
    site_name: string;
    site_email: string;
    timezone: string;
    number_locale: string;
}

export interface GeneralSettingsPanelProps {
    values: GeneralSettingsValues;
    envDefaults?: GeneralEnvDefaults;
    timezones: string[];
    dateFormats: string[];
    timeFormats: string[];
    settingsBaseUrl?: string;
}

function EnvSourceBadge({
    current,
    envValue,
    envKey,
}: {
    current: string;
    envValue?: string;
    envKey: string;
}) {
    if (envValue === undefined) return null;
    const isFromEnv = (current ?? '').trim() === envValue.trim();

    if (isFromEnv && envValue.trim() === '') return null;

    return isFromEnv ? (
        <Badge
            variant="outline"
            title={`Inherited from .env (${envKey})`}
            className="text-muted-foreground rounded-full px-2 py-0 text-[10px] font-normal"
        >
            From .env ({envKey})
        </Badge>
    ) : (
        <Badge
            variant="secondary"
            title={
                envValue
                    ? `.env (${envKey}) default: ${envValue}`
                    : `Custom value (not set in .env ${envKey})`
            }
            className="rounded-full px-2 py-0 text-[10px] font-medium"
        >
            Overridden
        </Badge>
    );
}

const CURRENCY_PRESETS: Array<{
    code: string;
    symbol: string;
    locale: string;
    label: string;
}> = [
    { code: 'USD', symbol: '$', locale: 'en-US', label: 'USD ($) — US Dollar' },
    { code: 'EUR', symbol: '€', locale: 'de-DE', label: 'EUR (€) — Euro' },
    { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'GBP (£) — British Pound' },
    { code: 'BDT', symbol: '৳', locale: 'en-BD', label: 'BDT (৳) — Bangladeshi Taka' },
    { code: 'INR', symbol: '₹', locale: 'en-IN', label: 'INR (₹) — Indian Rupee' },
    { code: 'CAD', symbol: 'CA$', locale: 'en-CA', label: 'CAD (CA$) — Canadian Dollar' },
    { code: 'AUD', symbol: 'A$', locale: 'en-AU', label: 'AUD (A$) — Australian Dollar' },
    { code: 'JPY', symbol: '¥', locale: 'ja-JP', label: 'JPY (¥) — Japanese Yen' },
    { code: 'AED', symbol: 'AED', locale: 'en-AE', label: 'AED — UAE Dirham' },
    { code: 'SAR', symbol: 'SAR', locale: 'en-SA', label: 'SAR — Saudi Riyal' },
];

function formatPhpTokenPreview(
    date: Date,
    tz: string,
    dateFmt: string,
    timeFmt: string,
): string {
    try {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: tz || 'UTC',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
        }).formatToParts(date);

        const monthShort = new Intl.DateTimeFormat('en-US', {
            timeZone: tz || 'UTC',
            month: 'short',
        }).format(date);

        const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
        const Y = map.year ?? '2026';
        const y = Y.slice(-2);
        const m = map.month ?? '01';
        const d = map.day ?? '01';
        const H24 = Number(map.hour === '24' ? '0' : (map.hour ?? '0'));
        const H = String(H24).padStart(2, '0');
        const h12 = String(H24 % 12 || 12).padStart(2, '0');
        const i = map.minute ?? '00';
        const s = map.second ?? '00';
        const A = H24 >= 12 ? 'PM' : 'AM';

        const renderedDate = dateFmt
            .replace('Y', Y)
            .replace('y', y)
            .replace('M', monthShort)
            .replace('m', m)
            .replace('d', d);

        const renderedTime = timeFmt
            .replace('H', H)
            .replace('h', h12)
            .replace('i', i)
            .replace('s', s)
            .replace('A', A);

        return `${renderedDate} • ${renderedTime}`;
    } catch {
        return date.toLocaleString();
    }
}

function formatCurrencyPreview(
    symbol: string,
    position: string,
    locale: string,
): string {
    let num = '1,234.50';
    try {
        num = new Intl.NumberFormat(locale || 'en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(1234.5);
    } catch {
        // Fallback to default formatted sample
    }
    return position === 'after' ? `${num} ${symbol}` : `${symbol}${num}`;
}

export function GeneralSettingsPanel({
    values,
    envDefaults,
    timezones,
    dateFormats,
    timeFormats,
    settingsBaseUrl = '/dashboard/settings',
}: GeneralSettingsPanelProps) {
    const form = useForm<GeneralSettingsValues>({
        ...values,
        support_url: values.support_url ?? '',
        docs_url: values.docs_url ?? '',
    });
    const [tzOpen, setTzOpen] = useState(false);

    const nowSample = useMemo(() => new Date(), []);

    const copyrightPreview = useMemo(() => {
        const year = String(nowSample.getFullYear());
        return (form.data.copyright_text || '')
            .replaceAll('{company_name}', form.data.site_name || 'Your App')
            .replaceAll('{year}', year);
    }, [form.data.copyright_text, form.data.site_name, nowSample]);

    const dateTimePreview = useMemo(
        () =>
            formatPhpTokenPreview(
                nowSample,
                form.data.timezone,
                form.data.date_format,
                form.data.time_format,
            ),
        [
            nowSample,
            form.data.timezone,
            form.data.date_format,
            form.data.time_format,
        ],
    );

    const currencyPreview = useMemo(
        () =>
            formatCurrencyPreview(
                form.data.currency_symbol || '$',
                form.data.currency_position,
                form.data.number_locale,
            ),
        [
            form.data.currency_symbol,
            form.data.currency_position,
            form.data.number_locale,
        ],
    );

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post(`${settingsBaseUrl}/general`, { preserveScroll: true });
    };

    const handleReset = () => {
        router.delete(`${settingsBaseUrl}/general`, {
            preserveScroll: true,
            preserveState: false,
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Card 1: Basic Information */}
            <SettingsCard
                title="Basic Information"
                icon="Globe"
                iconClassName="text-blue-500"
            >
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label htmlFor="crud-site-name">
                            Site Name{' '}
                            <span className="text-destructive">*</span>
                        </Label>
                        <EnvSourceBadge
                            current={form.data.site_name}
                            envValue={envDefaults?.site_name}
                            envKey="APP_NAME"
                        />
                    </div>
                    <Input
                        id="crud-site-name"
                        value={form.data.site_name}
                        onChange={(e) =>
                            form.setData('site_name', e.target.value)
                        }
                        placeholder="My Admin Workspace"
                    />
                    {form.errors.site_name && (
                        <p className="text-destructive text-xs">
                            {form.errors.site_name}
                        </p>
                    )}
                    <p className="text-muted-foreground text-xs">
                        Displayed in browser titles, sidebar fallback header,
                        and outgoing email subjects.
                    </p>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="crud-copyright-text">
                        Copyright Text{' '}
                        <span className="text-destructive">*</span>
                    </Label>
                    <Input
                        id="crud-copyright-text"
                        value={form.data.copyright_text}
                        onChange={(e) =>
                            form.setData('copyright_text', e.target.value)
                        }
                        placeholder="© {year} {company_name}. All rights reserved."
                    />
                    {form.errors.copyright_text && (
                        <p className="text-destructive text-xs">
                            {form.errors.copyright_text}
                        </p>
                    )}
                    <p className="text-muted-foreground text-xs">
                        Supports{' '}
                        <code className="bg-muted rounded-xs px-1 py-0.5 text-[11px]">
                            {'{company_name}'}
                        </code>{' '}
                        and{' '}
                        <code className="bg-muted rounded-xs px-1 py-0.5 text-[11px]">
                            {'{year}'}
                        </code>
                        . Live preview:{' '}
                        <span className="text-foreground font-medium">
                            {copyrightPreview}
                        </span>
                    </p>
                </div>
            </SettingsCard>

            {/* Card 2: Contact & Support Information */}
            <SettingsCard
                title="Contact & Support Information"
                icon="Phone"
                iconClassName="text-emerald-500"
            >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label
                                htmlFor="crud-site-email"
                                className="inline-flex items-center gap-1.5"
                            >
                                <Mail
                                    className="text-muted-foreground h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                                Site Email
                            </Label>
                            <EnvSourceBadge
                                current={form.data.site_email}
                                envValue={envDefaults?.site_email}
                                envKey="MAIL_FROM_ADDRESS"
                            />
                        </div>
                        <Input
                            id="crud-site-email"
                            type="email"
                            value={form.data.site_email}
                            onChange={(e) =>
                                form.setData('site_email', e.target.value)
                            }
                            placeholder="support@example.com"
                        />
                        {form.errors.site_email && (
                            <p className="text-destructive text-xs">
                                {form.errors.site_email}
                            </p>
                        )}
                        <p className="text-muted-foreground text-xs">
                            Primary contact email shown on support & legal pages.
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label
                            htmlFor="crud-company-phone"
                            className="inline-flex items-center gap-1.5"
                        >
                            <Phone
                                className="text-muted-foreground h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                            Company Phone
                        </Label>
                        <Input
                            id="crud-company-phone"
                            value={form.data.company_phone}
                            onChange={(e) =>
                                form.setData('company_phone', e.target.value)
                            }
                            placeholder="+1 (555) 000-0000"
                        />
                        <p className="text-muted-foreground text-xs">
                            Primary phone number for customer support inquiries.
                        </p>
                    </div>
                </div>

                <div className="space-y-2">
                    <Label
                        htmlFor="crud-address"
                        className="inline-flex items-center gap-1.5"
                    >
                        <MapPin
                            className="text-muted-foreground h-3.5 w-3.5"
                            aria-hidden="true"
                        />
                        Full Address
                    </Label>
                    <Input
                        id="crud-address"
                        value={form.data.address}
                        onChange={(e) =>
                            form.setData('address', e.target.value)
                        }
                        placeholder="123 Business Ave, Suite 400"
                    />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="crud-city">City</Label>
                        <Input
                            id="crud-city"
                            value={form.data.city}
                            onChange={(e) =>
                                form.setData('city', e.target.value)
                            }
                            placeholder="City name"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="crud-postal-code">Postal Code</Label>
                        <Input
                            id="crud-postal-code"
                            value={form.data.postal_code}
                            onChange={(e) =>
                                form.setData('postal_code', e.target.value)
                            }
                            placeholder="Postal or ZIP code"
                        />
                    </div>
                </div>

                <div className="border-border grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="crud-support-url">
                            Support URL (Optional)
                        </Label>
                        <Input
                            id="crud-support-url"
                            value={form.data.support_url ?? ''}
                            onChange={(e) =>
                                form.setData('support_url', e.target.value)
                            }
                            placeholder="https://support.example.com"
                        />
                        {form.errors.support_url && (
                            <p className="text-destructive text-xs">
                                {form.errors.support_url}
                            </p>
                        )}
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="crud-docs-url">
                            Documentation URL (Optional)
                        </Label>
                        <Input
                            id="crud-docs-url"
                            value={form.data.docs_url ?? ''}
                            onChange={(e) =>
                                form.setData('docs_url', e.target.value)
                            }
                            placeholder="https://docs.example.com"
                        />
                        {form.errors.docs_url && (
                            <p className="text-destructive text-xs">
                                {form.errors.docs_url}
                            </p>
                        )}
                    </div>
                </div>
            </SettingsCard>

            {/* Card 3: Localization, Timezone & Currency */}
            <SettingsCard
                title="Localization, Timezone & Currency"
                description="Database timestamps stay stored safely in UTC; display formatting, exports, and date filters automatically convert to the timezone selected here."
                icon="Clock"
                iconClassName="text-violet-500"
            >
                {/* Searchable Full-Width IANA Timezone Combobox */}
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label>
                            Time Zone{' '}
                            <span className="text-destructive">*</span>
                        </Label>
                        <EnvSourceBadge
                            current={form.data.timezone}
                            envValue={envDefaults?.timezone}
                            envKey="APP_TIMEZONE"
                        />
                    </div>
                    <Popover open={tzOpen} onOpenChange={setTzOpen}>
                        <PopoverTrigger asChild>
                            <button
                                type="button"
                                role="combobox"
                                aria-expanded={tzOpen}
                                aria-label="Select application timezone"
                                className="border-input bg-background hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-ring/50 flex h-9 w-full cursor-pointer items-center justify-between rounded-md border px-3 text-sm transition-colors outline-none focus-visible:ring-[3px]"
                            >
                                <span className="truncate">
                                    {form.data.timezone || 'UTC'}
                                </span>
                                <ChevronsUpDown
                                    className="text-muted-foreground h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                />
                            </button>
                        </PopoverTrigger>
                        <PopoverContent
                            align="start"
                            className="w-[var(--radix-popover-trigger-width)] p-0"
                        >
                            <Command>
                                <CommandInput placeholder="Search timezone (e.g. Asia/Dhaka, America/New_York)..." />
                                <CommandList className="max-h-64">
                                    <CommandEmpty>
                                        No timezone found.
                                    </CommandEmpty>
                                    <CommandGroup>
                                        {timezones.map((tz) => (
                                            <CommandItem
                                                key={tz}
                                                value={tz}
                                                onSelect={() => {
                                                    form.setData(
                                                        'timezone',
                                                        tz,
                                                    );
                                                    setTzOpen(false);
                                                }}
                                                className="cursor-pointer"
                                            >
                                                <Check
                                                    className={cn(
                                                        'mr-2 h-4 w-4',
                                                        form.data.timezone ===
                                                            tz
                                                            ? 'opacity-100'
                                                            : 'opacity-0',
                                                    )}
                                                    aria-hidden="true"
                                                />
                                                {tz}
                                            </CommandItem>
                                        ))}
                                    </CommandGroup>
                                </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                    {form.errors.timezone && (
                        <p className="text-destructive text-xs">
                            {form.errors.timezone}
                        </p>
                    )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="crud-date-format">
                            Date Format{' '}
                            <span className="text-destructive">*</span>
                        </Label>
                        <Select
                            value={form.data.date_format}
                            onValueChange={(v) =>
                                form.setData('date_format', v)
                            }
                        >
                            <SelectTrigger
                                id="crud-date-format"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {dateFormats.map((fmt) => (
                                    <SelectItem key={fmt} value={fmt}>
                                        {fmt}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-time-format">
                            Time Format{' '}
                            <span className="text-destructive">*</span>
                        </Label>
                        <Select
                            value={form.data.time_format}
                            onValueChange={(v) =>
                                form.setData('time_format', v)
                            }
                        >
                            <SelectTrigger
                                id="crud-time-format"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {timeFormats.map((fmt) => (
                                    <SelectItem key={fmt} value={fmt}>
                                        {fmt}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {/* Live Date/Time Format Preview */}
                <div className="bg-muted/40 border-border flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs">
                    <Clock
                        className="text-primary h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                    />
                    <span className="text-muted-foreground">Live Preview:</span>
                    <span className="text-foreground font-mono font-medium">
                        {dateTimePreview}
                    </span>
                    <span className="text-muted-foreground">
                        ({form.data.timezone})
                    </span>
                </div>

                <div className="border-border border-t pt-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-foreground inline-flex items-center gap-1.5 text-sm font-medium">
                            <Coins
                                className="text-amber-500 h-4 w-4"
                                aria-hidden="true"
                            />
                            Default Currency & Number Format
                        </span>
                        <Select
                            value=""
                            onValueChange={(code) => {
                                const preset = CURRENCY_PRESETS.find(
                                    (c) => c.code === code,
                                );
                                if (preset) {
                                    form.setData((prev) => ({
                                        ...prev,
                                        currency_code: preset.code,
                                        currency_symbol: preset.symbol,
                                        number_locale: preset.locale,
                                    }));
                                }
                            }}
                        >
                            <SelectTrigger className="h-8 w-48 text-xs">
                                <SelectValue placeholder="Quick currency preset..." />
                            </SelectTrigger>
                            <SelectContent>
                                {CURRENCY_PRESETS.map((c) => (
                                    <SelectItem key={c.code} value={c.code}>
                                        {c.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-currency-code">Code</Label>
                            <Input
                                id="crud-currency-code"
                                maxLength={3}
                                value={form.data.currency_code}
                                onChange={(e) =>
                                    form.setData(
                                        'currency_code',
                                        e.target.value.toUpperCase(),
                                    )
                                }
                                placeholder="USD"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-currency-symbol">Symbol</Label>
                            <Input
                                id="crud-currency-symbol"
                                maxLength={6}
                                value={form.data.currency_symbol}
                                onChange={(e) =>
                                    form.setData(
                                        'currency_symbol',
                                        e.target.value,
                                    )
                                }
                                placeholder="$"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-currency-position">
                                Position
                            </Label>
                            <Select
                                value={form.data.currency_position}
                                onValueChange={(v) =>
                                    form.setData('currency_position', v)
                                }
                            >
                                <SelectTrigger
                                    id="crud-currency-position"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="before">
                                        Before ($100)
                                    </SelectItem>
                                    <SelectItem value="after">
                                        After (100 $)
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-number-locale">Locale</Label>
                            <Input
                                id="crud-number-locale"
                                value={form.data.number_locale}
                                onChange={(e) =>
                                    form.setData(
                                        'number_locale',
                                        e.target.value,
                                    )
                                }
                                placeholder="en-US"
                            />
                        </div>
                    </div>

                    <p className="text-muted-foreground mt-2.5 text-xs">
                        Applies automatically to{' '}
                        <code className="bg-muted rounded-xs px-1 py-0.5 text-[11px]">
                            currency
                        </code>{' '}
                        columns unless overridden per column. Sample:{' '}
                        <span className="text-foreground font-mono font-medium">
                            {currencyPreview}
                        </span>
                    </p>
                </div>
            </SettingsCard>

            <SettingsSaveBar
                processing={form.processing}
                dirty={form.isDirty}
                onDiscard={() => form.reset()}
                onReset={handleReset}
                resetTitle="Reset General Settings?"
                resetDescription="Site info, contact fields, timezone, date/time formats, and currency defaults will revert to config defaults."
            />
        </form>
    );
}
