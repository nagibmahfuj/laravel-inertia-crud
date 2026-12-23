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
import { router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    Eye,
    EyeOff,
    Loader2,
    Lock,
    Send,
    X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { SettingsCard, SettingsSaveBar } from './SettingsCard';

export interface MaskedMailSettingsValues {
    override_enabled: boolean;
    mailer: string;
    host: string;
    port: number;
    encryption: string;
    username: string;
    has_password: boolean;
    from_address: string;
    from_name: string;
    reply_to_address: string;
    has_resend_key: boolean;
    has_postmark_token: boolean;
    mailgun_domain: string;
    mailgun_endpoint: string;
    has_mailgun_secret: boolean;
    ses_key: string;
    has_ses_secret: boolean;
    ses_region: string;
    env_default_mailer: string;
    env_from_address: string;
}

export interface MailSettingsPanelProps {
    values: MaskedMailSettingsValues;
    mailers: string[];
    defaultTestEmail?: string;
    settingsBaseUrl?: string;
}

const MAILER_LABELS: Record<string, string> = {
    smtp: 'SMTP Server',
    resend: 'Resend API',
    postmark: 'Postmark API',
    mailgun: 'Mailgun API',
    ses: 'Amazon SES',
    sendmail: 'Sendmail',
    log: 'Laravel Log (Local Debug)',
    array: 'Array (In-Memory Testing)',
};

function SecretInput({
    id,
    label,
    value,
    onChange,
    hasSaved,
    cleared,
    onToggleClear,
    placeholder,
    error,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (val: string) => void;
    hasSaved: boolean;
    cleared: boolean;
    onToggleClear: () => void;
    placeholder: string;
    error?: string;
}) {
    const [revealed, setRevealed] = useState(false);

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
                <Label htmlFor={id} className="inline-flex items-center gap-1.5">
                    <Lock
                        className="text-muted-foreground h-3.5 w-3.5"
                        aria-hidden="true"
                    />
                    {label}
                </Label>
                {hasSaved && !cleared && (
                    <div className="flex items-center gap-1.5">
                        <Badge
                            variant="secondary"
                            className="gap-1 rounded-full bg-emerald-500/12 px-2 py-0 text-[10px] text-emerald-700 dark:text-emerald-300"
                        >
                            <CheckCircle2
                                className="h-3 w-3"
                                aria-hidden="true"
                            />
                            Encrypted
                        </Badge>
                        <button
                            type="button"
                            onClick={onToggleClear}
                            className="text-destructive hover:underline cursor-pointer text-[11px] font-medium"
                        >
                            Clear
                        </button>
                    </div>
                )}
                {cleared && (
                    <button
                        type="button"
                        onClick={onToggleClear}
                        className="text-primary hover:underline inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-medium"
                    >
                        <X className="h-3 w-3" aria-hidden="true" />
                        Undo clear
                    </button>
                )}
            </div>
            <div className="relative">
                <Input
                    id={id}
                    type={revealed ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={value}
                    disabled={cleared}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={
                        cleared
                            ? 'Will be cleared on save'
                            : hasSaved
                              ? '•••••••• (leave blank to keep saved secret)'
                              : placeholder
                    }
                    className="pr-9"
                />
                <button
                    type="button"
                    aria-label={revealed ? 'Hide secret' : 'Show secret'}
                    onClick={() => setRevealed((r) => !r)}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
                >
                    {revealed ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                </button>
            </div>
            {error && <p className="text-destructive text-xs">{error}</p>}
        </div>
    );
}

export function MailSettingsPanel({
    values,
    mailers,
    defaultTestEmail = '',
    settingsBaseUrl = '/dashboard/settings',
}: MailSettingsPanelProps) {
    const form = useForm({
        override_enabled: values.override_enabled,
        mailer: values.mailer || 'smtp',
        host: values.host || '',
        port: values.port || 587,
        encryption: values.encryption || 'tls',
        username: values.username || '',
        password: '',
        clear_password: false,
        from_address: values.from_address || '',
        from_name: values.from_name || '',
        reply_to_address: values.reply_to_address || '',
        resend_key: '',
        clear_resend_key: false,
        postmark_token: '',
        clear_postmark_token: false,
        mailgun_domain: values.mailgun_domain || '',
        mailgun_endpoint: values.mailgun_endpoint || 'api.mailgun.net',
        mailgun_secret: '',
        clear_mailgun_secret: false,
        ses_key: values.ses_key || '',
        ses_secret: '',
        clear_ses_secret: false,
        ses_region: values.ses_region || 'us-east-1',
    });

    const testForm = useForm({
        recipient: defaultTestEmail,
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post(`${settingsBaseUrl}/mail`, {
            preserveScroll: true,
            onSuccess: () => {
                form.setData((prev) => ({
                    ...prev,
                    password: '',
                    clear_password: false,
                    resend_key: '',
                    clear_resend_key: false,
                    postmark_token: '',
                    clear_postmark_token: false,
                    mailgun_secret: '',
                    clear_mailgun_secret: false,
                    ses_secret: '',
                    clear_ses_secret: false,
                }));
            },
        });
    };

    const handleSendTest = (e: FormEvent) => {
        e.preventDefault();
        testForm.post(`${settingsBaseUrl}/mail/test`, { preserveScroll: true });
    };

    const handleReset = () => {
        router.delete(`${settingsBaseUrl}/mail`, {
            preserveScroll: true,
            preserveState: false,
        });
    };

    return (
        <div className="space-y-6">
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Card 1: Runtime Override Source */}
                <SettingsCard
                    title="Mail Delivery Source"
                    description="Credentials are encrypted at rest with Laravel APP_KEY and applied at runtime — your .env file is never modified."
                    icon="Mail"
                    iconClassName="text-blue-500"
                    badge={
                        form.data.override_enabled
                            ? `App Settings (${form.data.mailer.toUpperCase()})`
                            : `.env (${values.env_default_mailer.toUpperCase()})`
                    }
                    badgeVariant={
                        form.data.override_enabled ? 'default' : 'secondary'
                    }
                >
                    <div className="border-border flex items-center justify-between gap-4 rounded-lg border p-3.5">
                        <div className="space-y-0.5">
                            <Label htmlFor="crud-mail-override">
                                Enable Runtime Mail Override
                            </Label>
                            <p className="text-muted-foreground text-xs">
                                When disabled, Laravel uses your stock{' '}
                                <code className="bg-muted rounded-xs px-1">
                                    .env
                                </code>{' '}
                                /{' '}
                                <code className="bg-muted rounded-xs px-1">
                                    config/mail.php
                                </code>{' '}
                                mailer ({values.env_default_mailer}).
                            </p>
                        </div>
                        <CrudSwitch
                            id="crud-mail-override"
                            checked={form.data.override_enabled}
                            onCheckedChange={(v) =>
                                form.setData('override_enabled', v)
                            }
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-mail-driver">Mail Transport</Label>
                        <Select
                            value={form.data.mailer}
                            onValueChange={(v) => form.setData('mailer', v)}
                        >
                            <SelectTrigger
                                id="crud-mail-driver"
                                className="w-full sm:max-w-sm"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {mailers.map((m) => (
                                    <SelectItem key={m} value={m}>
                                        {MAILER_LABELS[m] ?? m.toUpperCase()}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Conditional Driver Fields */}
                    {form.data.mailer === 'smtp' && (
                        <div className="border-border space-y-4 border-t pt-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="crud-smtp-host">
                                        SMTP Host
                                    </Label>
                                    <Input
                                        id="crud-smtp-host"
                                        value={form.data.host}
                                        onChange={(e) =>
                                            form.setData('host', e.target.value)
                                        }
                                        placeholder="smtp.mailgun.org"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="crud-smtp-port">Port</Label>
                                    <Input
                                        id="crud-smtp-port"
                                        type="number"
                                        min={1}
                                        max={65535}
                                        value={form.data.port}
                                        onChange={(e) =>
                                            form.setData(
                                                'port',
                                                Number(e.target.value) || 587,
                                            )
                                        }
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="crud-smtp-enc">
                                        Encryption
                                    </Label>
                                    <Select
                                        value={form.data.encryption}
                                        onValueChange={(v) =>
                                            form.setData('encryption', v)
                                        }
                                    >
                                        <SelectTrigger
                                            id="crud-smtp-enc"
                                            className="w-full"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="tls">
                                                TLS (STARTTLS — port 587)
                                            </SelectItem>
                                            <SelectItem value="ssl">
                                                SSL / SMTPS (port 465)
                                            </SelectItem>
                                            <SelectItem value="none">
                                                None
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="crud-smtp-user">
                                        Username
                                    </Label>
                                    <Input
                                        id="crud-smtp-user"
                                        autoComplete="off"
                                        value={form.data.username}
                                        onChange={(e) =>
                                            form.setData(
                                                'username',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="SMTP username"
                                    />
                                </div>
                            </div>

                            <SecretInput
                                id="crud-smtp-pass"
                                label="SMTP Password"
                                value={form.data.password}
                                onChange={(v) => form.setData('password', v)}
                                hasSaved={values.has_password}
                                cleared={form.data.clear_password}
                                onToggleClear={() =>
                                    form.setData(
                                        'clear_password',
                                        !form.data.clear_password,
                                    )
                                }
                                placeholder="Enter SMTP password"
                                error={form.errors.password}
                            />
                        </div>
                    )}

                    {form.data.mailer === 'resend' && (
                        <div className="border-border border-t pt-4">
                            <SecretInput
                                id="crud-resend-key"
                                label="Resend API Key"
                                value={form.data.resend_key}
                                onChange={(v) => form.setData('resend_key', v)}
                                hasSaved={values.has_resend_key}
                                cleared={form.data.clear_resend_key}
                                onToggleClear={() =>
                                    form.setData(
                                        'clear_resend_key',
                                        !form.data.clear_resend_key,
                                    )
                                }
                                placeholder="re_xxxxxxxxxxxx"
                                error={form.errors.resend_key}
                            />
                        </div>
                    )}

                    {form.data.mailer === 'postmark' && (
                        <div className="border-border border-t pt-4">
                            <SecretInput
                                id="crud-postmark-token"
                                label="Postmark Server Token"
                                value={form.data.postmark_token}
                                onChange={(v) =>
                                    form.setData('postmark_token', v)
                                }
                                hasSaved={values.has_postmark_token}
                                cleared={form.data.clear_postmark_token}
                                onToggleClear={() =>
                                    form.setData(
                                        'clear_postmark_token',
                                        !form.data.clear_postmark_token,
                                    )
                                }
                                placeholder="Postmark API token"
                                error={form.errors.postmark_token}
                            />
                        </div>
                    )}

                    {form.data.mailer === 'mailgun' && (
                        <div className="border-border space-y-4 border-t pt-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="crud-mg-domain">
                                        Mailgun Domain
                                    </Label>
                                    <Input
                                        id="crud-mg-domain"
                                        value={form.data.mailgun_domain}
                                        onChange={(e) =>
                                            form.setData(
                                                'mailgun_domain',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="mg.example.com"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="crud-mg-endpoint">
                                        API Endpoint
                                    </Label>
                                    <Input
                                        id="crud-mg-endpoint"
                                        value={form.data.mailgun_endpoint}
                                        onChange={(e) =>
                                            form.setData(
                                                'mailgun_endpoint',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="api.mailgun.net"
                                    />
                                </div>
                            </div>
                            <SecretInput
                                id="crud-mg-secret"
                                label="Mailgun API Secret"
                                value={form.data.mailgun_secret}
                                onChange={(v) =>
                                    form.setData('mailgun_secret', v)
                                }
                                hasSaved={values.has_mailgun_secret}
                                cleared={form.data.clear_mailgun_secret}
                                onToggleClear={() =>
                                    form.setData(
                                        'clear_mailgun_secret',
                                        !form.data.clear_mailgun_secret,
                                    )
                                }
                                placeholder="key-xxxxxxxxxxxx"
                                error={form.errors.mailgun_secret}
                            />
                        </div>
                    )}

                    {form.data.mailer === 'ses' && (
                        <div className="border-border space-y-4 border-t pt-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="crud-ses-key">
                                        AWS Access Key ID
                                    </Label>
                                    <Input
                                        id="crud-ses-key"
                                        value={form.data.ses_key}
                                        onChange={(e) =>
                                            form.setData(
                                                'ses_key',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="AKIA..."
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="crud-ses-region">
                                        AWS Region
                                    </Label>
                                    <Input
                                        id="crud-ses-region"
                                        value={form.data.ses_region}
                                        onChange={(e) =>
                                            form.setData(
                                                'ses_region',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="us-east-1"
                                    />
                                </div>
                            </div>
                            <SecretInput
                                id="crud-ses-secret"
                                label="AWS Secret Access Key"
                                value={form.data.ses_secret}
                                onChange={(v) => form.setData('ses_secret', v)}
                                hasSaved={values.has_ses_secret}
                                cleared={form.data.clear_ses_secret}
                                onToggleClear={() =>
                                    form.setData(
                                        'clear_ses_secret',
                                        !form.data.clear_ses_secret,
                                    )
                                }
                                placeholder="AWS secret key"
                                error={form.errors.ses_secret}
                            />
                        </div>
                    )}
                </SettingsCard>

                {/* Card 2: Sender Identity */}
                <SettingsCard
                    title="Sender Identity"
                    icon="User"
                    iconClassName="text-emerald-500"
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-from-name">From Name</Label>
                            <Input
                                id="crud-from-name"
                                value={form.data.from_name}
                                onChange={(e) =>
                                    form.setData('from_name', e.target.value)
                                }
                                placeholder="My App Notifications"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="crud-from-address">
                                From Email Address
                            </Label>
                            <Input
                                id="crud-from-address"
                                type="email"
                                value={form.data.from_address}
                                onChange={(e) =>
                                    form.setData('from_address', e.target.value)
                                }
                                placeholder={
                                    values.env_from_address ||
                                    'no-reply@example.com'
                                }
                            />
                            {form.errors.from_address && (
                                <p className="text-destructive text-xs">
                                    {form.errors.from_address}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="crud-reply-to">
                            Reply-To Address (Optional)
                        </Label>
                        <Input
                            id="crud-reply-to"
                            type="email"
                            value={form.data.reply_to_address}
                            onChange={(e) =>
                                form.setData('reply_to_address', e.target.value)
                            }
                            placeholder="support@example.com"
                        />
                    </div>
                </SettingsCard>

                <SettingsSaveBar
                    processing={form.processing}
                    dirty={form.isDirty}
                    onDiscard={() => form.reset()}
                    onReset={handleReset}
                    resetTitle="Reset Email Settings to .env?"
                    resetDescription="Saved mail credentials will be deleted and Laravel will revert cleanly to your .env mail configuration."
                    resetLabel="Restore .env Defaults"
                />
            </form>

            {/* Card 3: Built-In Test Email Sender */}
            <SettingsCard
                title="Send Test Email"
                description="Save your changes above first, then send a test email to verify transport connectivity and sender headers."
                icon="Send"
                iconClassName="text-violet-500"
            >
                <form
                    onSubmit={handleSendTest}
                    className="flex flex-col gap-3 sm:flex-row sm:items-end"
                >
                    <div className="flex-1 space-y-1.5">
                        <Label htmlFor="crud-test-email">
                            Recipient Email Address
                        </Label>
                        <Input
                            id="crud-test-email"
                            type="email"
                            required
                            value={testForm.data.recipient}
                            onChange={(e) =>
                                testForm.setData('recipient', e.target.value)
                            }
                            placeholder="admin@example.com"
                        />
                        {testForm.errors.recipient && (
                            <p className="text-destructive text-xs">
                                {testForm.errors.recipient}
                            </p>
                        )}
                    </div>
                    <Button
                        type="submit"
                        variant="secondary"
                        disabled={testForm.processing}
                        className="shrink-0 cursor-pointer"
                    >
                        {testForm.processing ? (
                            <Loader2
                                className="mr-1.5 h-4 w-4 animate-spin"
                                aria-hidden="true"
                            />
                        ) : (
                            <Send
                                className="mr-1.5 h-4 w-4"
                                aria-hidden="true"
                            />
                        )}
                        Send Test Email
                    </Button>
                </form>
            </SettingsCard>
        </div>
    );
}
