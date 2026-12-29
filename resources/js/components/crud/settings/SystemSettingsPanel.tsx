import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    Info,
    Loader2,
    RefreshCw,
    XCircle,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { SettingsCard, SettingsSaveBar, SettingsSwitchRow } from './SettingsCard';

export interface SystemSettingsValues {
    announcement_enabled: boolean;
    announcement_id: string;
    announcement_message: string;
    announcement_variant: 'info' | 'warning' | 'success' | 'destructive' | string;
    announcement_link_label: string;
    announcement_link_url: string;
    announcement_dismissible: boolean;
    announcement_starts_at: string | null;
    announcement_ends_at: string | null;
}

export interface SystemHealthCheck {
    label: string;
    status: 'ok' | 'warn' | 'error';
    value: string;
    hint?: string | null;
}

export interface SystemSettingsPanelProps {
    values: SystemSettingsValues;
    systemHealth: SystemHealthCheck[];
    settingsBaseUrl?: string;
}

const BANNER_PREVIEW_CLASSES: Record<string, string> = {
    info: 'border-blue-500/30 bg-blue-500/10 text-blue-800 dark:text-blue-200',
    warning:
        'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200',
    success:
        'border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200',
    destructive:
        'border-destructive/30 bg-destructive/10 text-destructive',
};

/**
 * Operational **Announcements & System** panel managing scheduled workspace
 * announcement banners alongside live runtime health diagnostics and cache clearing.
 */
export function SystemSettingsPanel({
    values,
    systemHealth,
    settingsBaseUrl = '/dashboard/settings',
}: SystemSettingsPanelProps) {
    const form = useForm({
        announcement_enabled: values.announcement_enabled,
        announcement_id: values.announcement_id,
        announcement_message: values.announcement_message,
        announcement_variant: values.announcement_variant,
        announcement_link_label: values.announcement_link_label,
        announcement_link_url: values.announcement_link_url,
        announcement_dismissible: values.announcement_dismissible,
        announcement_starts_at: values.announcement_starts_at ?? '',
        announcement_ends_at: values.announcement_ends_at ?? '',
    });

    const [clearingCache, setClearingCache] = useState(false);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            announcement_starts_at: data.announcement_starts_at || null,
            announcement_ends_at: data.announcement_ends_at || null,
        }));
        form.post(`${settingsBaseUrl}/system`, { preserveScroll: true });
    };

    const handleClearCache = () => {
        setClearingCache(true);
        router.post(
            `${settingsBaseUrl}/system/clear-cache`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setClearingCache(false),
            },
        );
    };

    const handleReset = () => {
        router.delete(`${settingsBaseUrl}/system`, {
            preserveScroll: true,
            preserveState: false,
        });
    };

    return (
        <div className="space-y-6">
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Card 1: Global Announcement Banner */}
                <SettingsCard
                    title="Global Announcement Banner"
                    description="Display a dismissible, scheduled notice bar across every dashboard page via <CrudAnnouncementBanner />."
                    icon="Megaphone"
                    iconClassName="text-amber-500"
                    badge={form.data.announcement_enabled ? 'Active' : 'Inactive'}
                    badgeVariant={
                        form.data.announcement_enabled ? 'default' : 'secondary'
                    }
                >
                    <SettingsSwitchRow
                        id="crud-ann-enabled"
                        label="Enable Site-Wide Announcement Banner"
                        description="Visible to all authenticated users until dismissed or outside its schedule window."
                        checked={form.data.announcement_enabled}
                        onCheckedChange={(v) =>
                            form.setData('announcement_enabled', v)
                        }
                    />

                    {/* Live Banner Preview */}
                    {form.data.announcement_message.trim() !== '' && (
                        <div
                            className={cn(
                                'flex flex-wrap items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs',
                                BANNER_PREVIEW_CLASSES[
                                    form.data.announcement_variant
                                ] ?? BANNER_PREVIEW_CLASSES.info,
                            )}
                        >
                            <Info
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                            />
                            <span>{form.data.announcement_message}</span>
                            {form.data.announcement_link_label && (
                                <span className="font-semibold underline underline-offset-2">
                                    {form.data.announcement_link_label} →
                                </span>
                            )}
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="crud-ann-msg">Banner Message</Label>
                            <Textarea
                                id="crud-ann-msg"
                                rows={2}
                                maxLength={300}
                                value={form.data.announcement_message}
                                onChange={(e) =>
                                    form.setData(
                                        'announcement_message',
                                        e.target.value,
                                    )
                                }
                                placeholder="Scheduled maintenance this Sunday 02:00–03:00 UTC."
                            />
                            {form.errors.announcement_message && (
                                <p className="text-destructive text-xs">
                                    {form.errors.announcement_message}
                                </p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-ann-variant">Style</Label>
                            <Select
                                value={form.data.announcement_variant}
                                onValueChange={(v) =>
                                    form.setData('announcement_variant', v)
                                }
                            >
                                <SelectTrigger
                                    id="crud-ann-variant"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="info">
                                        Info (Blue)
                                    </SelectItem>
                                    <SelectItem value="warning">
                                        Warning (Amber)
                                    </SelectItem>
                                    <SelectItem value="success">
                                        Success (Emerald)
                                    </SelectItem>
                                    <SelectItem value="destructive">
                                        Alert (Red)
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-ann-link-label">
                                Optional CTA Label
                            </Label>
                            <Input
                                id="crud-ann-link-label"
                                maxLength={60}
                                value={form.data.announcement_link_label}
                                onChange={(e) =>
                                    form.setData(
                                        'announcement_link_label',
                                        e.target.value,
                                    )
                                }
                                placeholder="Learn more"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-ann-link-url">
                                Optional CTA URL
                            </Label>
                            <Input
                                id="crud-ann-link-url"
                                value={form.data.announcement_link_url}
                                onChange={(e) =>
                                    form.setData(
                                        'announcement_link_url',
                                        e.target.value,
                                    )
                                }
                                placeholder="https://status.example.com"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-ann-start">
                                Starts At (Optional)
                            </Label>
                            <Input
                                id="crud-ann-start"
                                type="datetime-local"
                                value={form.data.announcement_starts_at}
                                onChange={(e) =>
                                    form.setData(
                                        'announcement_starts_at',
                                        e.target.value,
                                    )
                                }
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-ann-end">
                                Ends At (Optional)
                            </Label>
                            <Input
                                id="crud-ann-end"
                                type="datetime-local"
                                value={form.data.announcement_ends_at}
                                onChange={(e) =>
                                    form.setData(
                                        'announcement_ends_at',
                                        e.target.value,
                                    )
                                }
                            />
                            {form.errors.announcement_ends_at && (
                                <p className="text-destructive text-xs">
                                    {form.errors.announcement_ends_at}
                                </p>
                            )}
                        </div>
                        <div className="flex items-end">
                            <SettingsSwitchRow
                                id="crud-ann-dismissible"
                                label="Dismissible"
                                checked={form.data.announcement_dismissible}
                                onCheckedChange={(v) =>
                                    form.setData('announcement_dismissible', v)
                                }
                                compact
                                className="h-9 w-full px-3 py-0"
                            />
                        </div>
                    </div>
                </SettingsCard>

                <SettingsSaveBar
                    processing={form.processing}
                    dirty={form.isDirty}
                    onDiscard={() => form.reset()}
                    onReset={handleReset}
                    resetTitle="Reset Announcement Settings?"
                    resetDescription="The site-wide announcement banner message, style, links, and schedule will be cleared."
                />
            </form>

            {/* Card 2: System Health & Cache Controls */}
            <SettingsCard
                title="System Health & Cache Controls"
                description="Live runtime diagnostics mirroring php artisan crud:doctor."
                icon="Activity"
                iconClassName="text-emerald-500"
                headerAction={
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={clearingCache}
                        onClick={handleClearCache}
                        className="cursor-pointer"
                    >
                        {clearingCache ? (
                            <Loader2
                                className="mr-1.5 h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                            />
                        ) : (
                            <RefreshCw
                                className="mr-1.5 h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                        )}
                        Clear Settings & Theme Cache
                    </Button>
                }
            >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {systemHealth.map((check) => (
                        <div
                            key={check.label}
                            className="border-border flex items-start justify-between gap-3 rounded-lg border p-3"
                        >
                            <div className="flex min-w-0 items-start gap-2">
                                {check.status === 'ok' ? (
                                    <CheckCircle2
                                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                                        aria-hidden="true"
                                    />
                                ) : check.status === 'warn' ? (
                                    <AlertTriangle
                                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <XCircle
                                        className="text-destructive mt-0.5 h-4 w-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                )}
                                <div className="min-w-0">
                                    <div className="text-foreground text-xs font-medium">
                                        {check.label}
                                    </div>
                                    <div className="text-muted-foreground truncate text-[11px]">
                                        {check.value}
                                    </div>
                                    {check.hint && (
                                        <div className="mt-0.5 text-[10px] text-amber-600 dark:text-amber-400">
                                            {check.hint}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <Badge
                                variant={
                                    check.status === 'ok'
                                        ? 'secondary'
                                        : check.status === 'warn'
                                          ? 'outline'
                                          : 'destructive'
                                }
                                className="shrink-0 text-[10px] uppercase"
                            >
                                {check.status}
                            </Badge>
                        </div>
                    ))}
                </div>
            </SettingsCard>
        </div>
    );
}
