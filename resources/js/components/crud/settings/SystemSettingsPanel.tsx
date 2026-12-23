import { CrudSwitch } from '@/components/crud/CrudSwitch';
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
import { SettingsCard, SettingsSaveBar } from './SettingsCard';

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
    meta_description: string;
    robots_noindex: boolean;
    support_url: string;
    docs_url: string;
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

export function SystemSettingsPanel({
    values,
    systemHealth,
    settingsBaseUrl = '/dashboard/settings',
}: SystemSettingsPanelProps) {
    const form = useForm({
        ...values,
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
                    title="Site-Wide Announcement Banner"
                    description="Display a top notice banner across the entire workspace via <CrudAnnouncementBanner /> (mounted automatically inside <CrudHeader />)."
                    icon="Megaphone"
                    iconClassName="text-blue-500"
                    badge={form.data.announcement_enabled ? 'Active' : 'Off'}
                    badgeVariant={
                        form.data.announcement_enabled ? 'default' : 'secondary'
                    }
                >
                    <div className="border-border flex items-center justify-between gap-4 rounded-lg border p-3.5">
                        <div>
                            <Label htmlFor="crud-ann-enabled">
                                Show Global Announcement Banner
                            </Label>
                            <p className="text-muted-foreground text-xs">
                                Ideal for maintenance notices, release highlights,
                                or urgent operational alerts.
                            </p>
                        </div>
                        <CrudSwitch
                            id="crud-ann-enabled"
                            checked={form.data.announcement_enabled}
                            onCheckedChange={(v) =>
                                form.setData('announcement_enabled', v)
                            }
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-ann-message">Message</Label>
                        <Textarea
                            id="crud-ann-message"
                            rows={2}
                            maxLength={300}
                            value={form.data.announcement_message}
                            onChange={(e) =>
                                form.setData(
                                    'announcement_message',
                                    e.target.value,
                                )
                            }
                            placeholder="Scheduled maintenance tonight from 11:00 PM to 11:30 PM UTC."
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-ann-variant">Severity</Label>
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
                                    <SelectItem value="info">Info</SelectItem>
                                    <SelectItem value="warning">
                                        Warning
                                    </SelectItem>
                                    <SelectItem value="success">
                                        Success
                                    </SelectItem>
                                    <SelectItem value="destructive">
                                        Urgent / Destructive
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="crud-ann-link-label">
                                CTA Label (Optional)
                            </Label>
                            <Input
                                id="crud-ann-link-label"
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
                                CTA URL (Optional)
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
                                placeholder="/dashboard/status or https://..."
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-ann-starts">
                                Schedule Start (Optional)
                            </Label>
                            <Input
                                id="crud-ann-starts"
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
                            <Label htmlFor="crud-ann-ends">
                                Schedule End (Optional)
                            </Label>
                            <Input
                                id="crud-ann-ends"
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
                    </div>

                    <div className="border-border flex items-center justify-between gap-4 rounded-lg border p-3">
                        <div>
                            <div className="text-xs font-medium">
                                Allow Users to Dismiss
                            </div>
                            <div className="text-muted-foreground text-[11px]">
                                Changing the banner message automatically resets
                                dismissal so new notices always appear.
                            </div>
                        </div>
                        <CrudSwitch
                            checked={form.data.announcement_dismissible}
                            onCheckedChange={(v) =>
                                form.setData('announcement_dismissible', v)
                            }
                            aria-label="Allow users to dismiss banner"
                        />
                    </div>

                    {/* Live Banner Preview */}
                    {form.data.announcement_message.trim() !== '' && (
                        <div
                            className={cn(
                                'flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs',
                                BANNER_PREVIEW_CLASSES[
                                    form.data.announcement_variant
                                ] ?? BANNER_PREVIEW_CLASSES.info,
                            )}
                        >
                            <div className="flex items-center gap-2">
                                <Info
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                />
                                <span>{form.data.announcement_message}</span>
                            </div>
                            {form.data.announcement_link_label && (
                                <span className="font-semibold underline">
                                    {form.data.announcement_link_label} →
                                </span>
                            )}
                        </div>
                    )}
                </SettingsCard>

                {/* Card 2: SEO / Privacy & Help Links */}
                <SettingsCard
                    title="SEO Privacy & Support Links"
                    icon="Globe"
                    iconClassName="text-violet-500"
                >
                    <div className="border-border flex items-center justify-between gap-4 rounded-lg border p-3.5">
                        <div>
                            <Label htmlFor="crud-robots-noindex">
                                Block Search Engine Indexing (noindex)
                            </Label>
                            <p className="text-muted-foreground text-xs">
                                Automatically injects{' '}
                                <code className="bg-muted rounded-xs px-1">
                                    &lt;meta name=&quot;robots&quot;
                                    content=&quot;noindex, nofollow&quot;&gt;
                                </code>{' '}
                                via @crudTheme — recommended for private admin
                                dashboards.
                            </p>
                        </div>
                        <CrudSwitch
                            id="crud-robots-noindex"
                            checked={form.data.robots_noindex}
                            onCheckedChange={(v) =>
                                form.setData('robots_noindex', v)
                            }
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="crud-meta-desc">
                            Meta Description (Optional)
                        </Label>
                        <Input
                            id="crud-meta-desc"
                            maxLength={260}
                            value={form.data.meta_description}
                            onChange={(e) =>
                                form.setData('meta_description', e.target.value)
                            }
                            placeholder="Short description emitted in <meta name='description'>."
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-support-url">
                                Support URL (Optional)
                            </Label>
                            <Input
                                id="crud-support-url"
                                value={form.data.support_url}
                                onChange={(e) =>
                                    form.setData('support_url', e.target.value)
                                }
                                placeholder="https://support.example.com"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-docs-url">
                                Documentation URL (Optional)
                            </Label>
                            <Input
                                id="crud-docs-url"
                                value={form.data.docs_url}
                                onChange={(e) =>
                                    form.setData('docs_url', e.target.value)
                                }
                                placeholder="https://docs.example.com"
                            />
                        </div>
                    </div>
                </SettingsCard>

                <SettingsSaveBar
                    processing={form.processing}
                    dirty={form.isDirty}
                    onDiscard={() => form.reset()}
                    onReset={handleReset}
                    resetTitle="Reset Announcements & System Settings?"
                    resetDescription="Announcement banner, SEO meta settings, and support links will revert to defaults."
                />
            </form>

            {/* Card 3: System Health & Cache Controls */}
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
