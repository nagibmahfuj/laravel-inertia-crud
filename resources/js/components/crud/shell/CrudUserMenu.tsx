import { ConfirmDialog } from '@/components/crud/ConfirmDialog';
import { resolveLucideIcon } from '@/components/crud/icon-map';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCrudSettings } from '@/hooks/use-crud-settings';
import { cn } from '@/lib/utils';
import { Link, router, usePage } from '@inertiajs/react';
import {
    Laptop,
    LogOut,
    Palette,
    Shield,
    User as UserIcon,
    type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';

export interface CrudUserMenuItem {
    label: string;
    href: string;
    icon?: LucideIcon | string | null;
    shortcut?: string;
    external?: boolean;
}

export interface CrudUserShape {
    name?: string | null;
    email?: string | null;
    avatar?: string | null;
    profile_photo_url?: string | null;
    role?: string | null;
    roles?: Array<string | { name?: string | null }> | null;
}

export interface CrudUserMenuProps {
    user?: CrudUserShape | null;
    items?: CrudUserMenuItem[];
    logoutHref?: string;
    /** Show a confirmation dialog before signing out (default: false). */
    confirmLogout?: boolean;
    className?: string;
}

const DEFAULT_MENU_ITEMS: CrudUserMenuItem[] = [
    { label: 'Profile', href: '/settings/profile', icon: UserIcon },
    { label: 'Security', href: '/settings/security', icon: Shield },
    { label: 'Appearance', href: '/settings/appearance', icon: Palette },
];

const ACCOUNT_HUB_MENU_ITEMS: CrudUserMenuItem[] = [
    { label: 'Profile', href: '/dashboard/account/profile', icon: UserIcon },
    { label: 'Sessions', href: '/dashboard/account/sessions', icon: Laptop },
    { label: 'Security', href: '/dashboard/account/security', icon: Shield },
    { label: 'Appearance', href: '/dashboard/account/appearance', icon: Palette },
];

function getInitials(name?: string | null): string {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function extractRoleLabels(user: CrudUserShape): string[] {
    const labels: string[] = [];
    if (typeof user.role === 'string' && user.role.trim() !== '') {
        labels.push(user.role.trim());
    }
    if (Array.isArray(user.roles)) {
        for (const entry of user.roles) {
            if (typeof entry === 'string' && entry.trim() !== '') {
                labels.push(entry.trim());
            } else if (
                entry &&
                typeof entry === 'object' &&
                typeof entry.name === 'string' &&
                entry.name.trim() !== ''
            ) {
                labels.push(entry.name.trim());
            }
        }
    }
    return Array.from(new Set(labels));
}

function formatRoleLabel(role: string): string {
    return role
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

function isExternalUrl(href: string, explicitExternal?: boolean): boolean {
    if (explicitExternal) return true;
    if (!/^https?:\/\//i.test(href)) return false;
    if (typeof window === 'undefined') return true;
    try {
        return new URL(href, window.location.origin).origin !== window.location.origin;
    } catch {
        return false;
    }
}

export function CrudUserMenu({
    user: userProp,
    items: itemsProp,
    logoutHref,
    confirmLogout = false,
    className,
}: CrudUserMenuProps) {
    const crudSettings = useCrudSettings();
    const items =
        itemsProp ??
        (crudSettings.enabled ? ACCOUNT_HUB_MENU_ITEMS : DEFAULT_MENU_ITEMS);
    const pageProps = usePage<{
        auth?: { user?: CrudUserShape | null };
        crudAuth?: { logoutUrl?: string | null };
    }>().props;
    const user = userProp !== undefined ? userProp : pageProps.auth?.user;
    const effectiveLogoutHref =
        logoutHref ?? pageProps.crudAuth?.logoutUrl ?? '/logout';

    const [avatarFailed, setAvatarFailed] = useState(false);
    const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    if (!user) {
        return null;
    }

    const avatarSrc = !avatarFailed
        ? (user.avatar || user.profile_photo_url || null)
        : null;
    const initials = getInitials(user.name);
    const roles = extractRoleLabels(user);

    const performLogout = () => {
        setLoggingOut(true);
        router.post(
            effectiveLogoutHref,
            {},
            {
                onFinish: () => {
                    router.flushAll();
                    setLoggingOut(false);
                    setLogoutDialogOpen(false);
                },
            },
        );
    };

    return (
        <>
            <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        aria-label={`Account menu for ${user.name || 'user'}`}
                        className={cn(
                            'border-border bg-muted/60 hover:bg-muted relative h-8 w-8 cursor-pointer overflow-hidden rounded-full border p-0',
                            className,
                        )}
                    >
                        {avatarSrc ? (
                            <img
                                src={avatarSrc}
                                alt={user.name || 'User avatar'}
                                onError={() => setAvatarFailed(true)}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <span className="text-foreground text-xs font-semibold tracking-tight select-none">
                                {initials}
                            </span>
                        )}
                    </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col gap-1">
                            <p className="truncate text-sm leading-none font-medium">
                                {user.name || 'Account'}
                            </p>
                            {user.email && (
                                <p className="text-muted-foreground truncate text-xs leading-none">
                                    {user.email}
                                </p>
                            )}
                            {roles.length > 0 && (
                                <div className="mt-1 flex flex-wrap gap-1">
                                    {roles.slice(0, 3).map((role) => (
                                        <Badge
                                            key={role}
                                            variant="secondary"
                                            className="rounded-full px-1.5 py-0 text-[10px] font-medium"
                                        >
                                            {formatRoleLabel(role)}
                                        </Badge>
                                    ))}
                                </div>
                            )}
                        </div>
                    </DropdownMenuLabel>

                    {items.length > 0 && (
                        <>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                                {items.map((item) => {
                                    const Icon =
                                        typeof item.icon === 'string'
                                            ? resolveLucideIcon(item.icon)
                                            : item.icon;
                                    const isExternal = isExternalUrl(
                                        item.href,
                                        item.external,
                                    );

                                    const inner = (
                                        <>
                                            {Icon && (
                                                <Icon
                                                    className="text-muted-foreground h-4 w-4 shrink-0"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            <span className="flex-1 truncate">
                                                {item.label}
                                            </span>
                                            {item.shortcut && (
                                                <span className="text-muted-foreground ml-auto text-[11px] tracking-widest">
                                                    {item.shortcut}
                                                </span>
                                            )}
                                        </>
                                    );

                                    return (
                                        <DropdownMenuItem
                                            key={`${item.label}-${item.href}`}
                                            asChild
                                        >
                                            {isExternal ? (
                                                <a
                                                    href={item.href}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex w-full cursor-pointer items-center gap-2"
                                                >
                                                    {inner}
                                                </a>
                                            ) : (
                                                <Link
                                                    href={item.href}
                                                    className="flex w-full cursor-pointer items-center gap-2"
                                                >
                                                    {inner}
                                                </Link>
                                            )}
                                        </DropdownMenuItem>
                                    );
                                })}
                            </DropdownMenuGroup>
                        </>
                    )}

                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        variant="destructive"
                        disabled={loggingOut}
                        onSelect={(e) => {
                            if (confirmLogout) {
                                e.preventDefault();
                                setLogoutDialogOpen(true);
                                return;
                            }
                            performLogout();
                        }}
                        className="flex cursor-pointer items-center gap-2"
                    >
                        <LogOut
                            className="text-destructive h-4 w-4 shrink-0"
                            aria-hidden="true"
                        />
                        <span>Log out</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            {confirmLogout && (
                <ConfirmDialog
                    open={logoutDialogOpen}
                    onOpenChange={setLogoutDialogOpen}
                    title="Sign out"
                    description="Are you sure you want to sign out of your account?"
                    confirmLabel="Sign out"
                    variant="destructive"
                    loading={loggingOut}
                    onConfirm={performLogout}
                />
            )}
        </>
    );
}
