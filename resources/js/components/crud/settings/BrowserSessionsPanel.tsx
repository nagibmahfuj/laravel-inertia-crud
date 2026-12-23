import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { CrudBrowserSession } from '@/hooks/use-crud-settings';
import { useForm } from '@inertiajs/react';
import {
    Eye,
    EyeOff,
    Info,
    Laptop,
    Loader2,
    LogOut,
    Smartphone,
    Tablet,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';

export interface BrowserSessionsPanelProps {
    sessions: CrudBrowserSession[];
    driver: string;
    supportsMultiSession: boolean;
    hasPassword: boolean;
    sessionsBaseUrl?: string;
}

function DeviceIcon({ type }: { type: CrudBrowserSession['device_type'] }) {
    if (type === 'mobile') {
        return (
            <Smartphone
                className="text-muted-foreground h-6 w-6 shrink-0"
                aria-hidden="true"
            />
        );
    }
    if (type === 'tablet') {
        return (
            <Tablet
                className="text-muted-foreground h-6 w-6 shrink-0"
                aria-hidden="true"
            />
        );
    }
    return (
        <Laptop
            className="text-muted-foreground h-6 w-6 shrink-0"
            aria-hidden="true"
        />
    );
}

/**
 * Active Browser Sessions manager rendered on `/dashboard/account/sessions`.
 * Supports per-session Revoke + bulk Log Out Other Browser Sessions behind
 * password confirmation (auto-skipped for passwordless/OAuth accounts).
 */
export function BrowserSessionsPanel({
    sessions,
    driver,
    supportsMultiSession,
    hasPassword,
    sessionsBaseUrl = '/dashboard/account/sessions',
}: BrowserSessionsPanelProps) {
    const [target, setTarget] = useState<'others' | string | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    const form = useForm({
        password: '',
    });

    const otherSessionsCount = sessions.filter(
        (s) => !s.is_current_device,
    ).length;

    const closeModal = () => {
        setTarget(null);
        setShowPassword(false);
        form.reset();
        form.clearErrors();
    };

    const executeRevoke = (revokeTarget: 'others' | string) => {
        const url =
            revokeTarget === 'others'
                ? sessionsBaseUrl
                : `${sessionsBaseUrl}/${encodeURIComponent(revokeTarget)}`;

        form.delete(url, {
            preserveScroll: true,
            onSuccess: () => closeModal(),
        });
    };

    const handleTriggerRevoke = (revokeTarget: 'others' | string) => {
        form.clearErrors();
        if (!hasPassword) {
            executeRevoke(revokeTarget);
            return;
        }
        setTarget(revokeTarget);
    };

    const handleConfirmSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!target) return;
        executeRevoke(target);
    };

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h3 className="text-foreground text-base font-semibold">
                    Browser Sessions
                </h3>
                <p className="text-muted-foreground text-sm">
                    Manage and log out of your active browser sessions across
                    other devices.
                </p>
            </div>

            {!supportsMultiSession && (
                <div
                    role="note"
                    className="border-amber-500/30 bg-amber-500/10 flex items-start gap-2.5 rounded-lg border p-3.5 text-xs text-amber-900 dark:text-amber-200"
                >
                    <Info
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                    />
                    <div>
                        Multi-device session listing requires{' '}
                        <code className="bg-background/60 rounded-xs px-1 py-0.5 font-mono">
                            SESSION_DRIVER=database
                        </code>{' '}
                        (currently using{' '}
                        <code className="bg-background/60 rounded-xs px-1 py-0.5 font-mono">
                            {driver}
                        </code>
                        ). Showing your current device only.
                    </div>
                </div>
            )}

            {/* Sessions List */}
            <div className="divide-border border-border bg-card divide-y rounded-xl border shadow-xs">
                {sessions.map((session) => (
                    <div
                        key={session.id}
                        className="flex flex-wrap items-center justify-between gap-4 p-4"
                    >
                        <div className="flex min-w-0 items-center gap-3.5">
                            <div className="bg-muted/60 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                                <DeviceIcon type={session.device_type} />
                            </div>
                            <div className="min-w-0">
                                <div className="text-foreground flex flex-wrap items-center gap-2 text-sm font-medium">
                                    <span>{session.label}</span>
                                    {session.is_current_device && (
                                        <Badge
                                            variant="secondary"
                                            className="rounded-full bg-emerald-500/12 px-2 py-0 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                                        >
                                            This device
                                        </Badge>
                                    )}
                                </div>
                                <div className="text-muted-foreground mt-0.5 text-xs">
                                    <span>{session.ip_address || 'Unknown IP'}</span>
                                    {!session.is_current_device && (
                                        <>
                                            <span className="mx-1.5">•</span>
                                            <span>
                                                Last active{' '}
                                                {session.last_active_human}
                                            </span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        {!session.is_current_device && supportsMultiSession && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => handleTriggerRevoke(session.id)}
                                className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive cursor-pointer text-xs"
                            >
                                <LogOut
                                    className="mr-1.5 h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                                Revoke
                            </Button>
                        )}
                    </div>
                ))}
            </div>

            {/* Bulk Logout Button */}
            <div className="flex flex-wrap items-center gap-3">
                <Button
                    type="button"
                    disabled={
                        !supportsMultiSession ||
                        otherSessionsCount === 0 ||
                        form.processing
                    }
                    onClick={() => handleTriggerRevoke('others')}
                    className="cursor-pointer"
                >
                    <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                    Log Out Other Browser Sessions
                </Button>
                {supportsMultiSession && otherSessionsCount === 0 && (
                    <span className="text-muted-foreground text-xs">
                        No other active browser sessions.
                    </span>
                )}
            </div>

            {/* Password Confirmation Modal */}
            <Dialog
                open={target !== null}
                onOpenChange={(open) => {
                    if (!open) closeModal();
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <form onSubmit={handleConfirmSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>
                                {target === 'others'
                                    ? 'Log Out Other Browser Sessions'
                                    : 'Revoke Browser Session'}
                            </DialogTitle>
                            <DialogDescription>
                                Please enter your current password to confirm
                                you would like to{' '}
                                {target === 'others'
                                    ? 'log out of all other browser sessions across your devices'
                                    : 'revoke access for this browser session'}
                                .
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-2">
                            <Label htmlFor="crud-session-confirm-pw">
                                Current Password
                            </Label>
                            <div className="relative">
                                <Input
                                    id="crud-session-confirm-pw"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    autoFocus
                                    required
                                    value={form.data.password}
                                    onChange={(e) =>
                                        form.setData('password', e.target.value)
                                    }
                                    placeholder="Enter your password"
                                    className="pr-9"
                                />
                                <button
                                    type="button"
                                    aria-label={
                                        showPassword
                                            ? 'Hide password'
                                            : 'Show password'
                                    }
                                    onClick={() =>
                                        setShowPassword((prev) => !prev)
                                    }
                                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
                                >
                                    {showPassword ? (
                                        <EyeOff
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <Eye
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                    )}
                                </button>
                            </div>
                            {form.errors.password && (
                                <p
                                    role="alert"
                                    className="text-destructive text-xs font-medium"
                                >
                                    {form.errors.password}
                                </p>
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                onClick={closeModal}
                                className="cursor-pointer"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="destructive"
                                disabled={form.processing}
                                className="cursor-pointer"
                            >
                                {form.processing && (
                                    <Loader2
                                        className="mr-1.5 h-4 w-4 animate-spin"
                                        aria-hidden="true"
                                    />
                                )}
                                {target === 'others'
                                    ? 'Log Out Other Sessions'
                                    : 'Revoke Session'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
