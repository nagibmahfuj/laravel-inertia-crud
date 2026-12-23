import { CrudSwitch } from '@/components/crud/CrudSwitch';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { router, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { SettingsCard, SettingsSaveBar } from './SettingsCard';

export interface SecuritySettingsValues {
    delete_confirm_mode: 'simple' | 'typed_keyword' | 'record_label' | string;
    delete_confirm_keyword: string;
    delete_confirm_warning: string;
    password_min_length: number;
    password_require_mixed_case: boolean;
    password_require_numbers: boolean;
    password_require_symbols: boolean;
    allow_registration: boolean;
    require_email_verification_banner: boolean;
}

export interface PermissionsMatrixSummary {
    role_resolver: string;
    manage_roles: string[];
    read_only_roles: string[];
    no_delete_roles: string[];
    resources: Array<{
        resource: string;
        roles: string[];
        read_only: string[];
        create_only: string[];
        no_delete: string[];
    }>;
}

export interface SecuritySettingsPanelProps {
    values: SecuritySettingsValues;
    permissionsMatrix: PermissionsMatrixSummary;
    settingsBaseUrl?: string;
}

export function SecuritySettingsPanel({
    values,
    permissionsMatrix,
    settingsBaseUrl = '/dashboard/settings',
}: SecuritySettingsPanelProps) {
    const form = useForm<SecuritySettingsValues>({ ...values });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post(`${settingsBaseUrl}/security`, { preserveScroll: true });
    };

    const handleReset = () => {
        router.delete(`${settingsBaseUrl}/security`, {
            preserveScroll: true,
            preserveState: false,
        });
    };

    return (
        <div className="space-y-6">
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Card 1: Destructive Action Safety */}
                <SettingsCard
                    title="Destructive Delete Confirmation Default"
                    description="Applies across all CRUD resources unless overridden via resourceConfig()['delete_confirm']."
                    icon="AlertTriangle"
                    iconClassName="text-amber-500"
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="crud-delete-mode">
                                Confirmation Mode
                            </Label>
                            <Select
                                value={form.data.delete_confirm_mode}
                                onValueChange={(v) =>
                                    form.setData('delete_confirm_mode', v)
                                }
                            >
                                <SelectTrigger
                                    id="crud-delete-mode"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="simple">
                                        Simple Confirm Dialog
                                    </SelectItem>
                                    <SelectItem value="typed_keyword">
                                        Type Keyword (e.g. DELETE)
                                    </SelectItem>
                                    <SelectItem value="record_label">
                                        Type Record Title / Label
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {form.data.delete_confirm_mode === 'typed_keyword' && (
                            <div className="space-y-2">
                                <Label htmlFor="crud-delete-keyword">
                                    Required Keyword
                                </Label>
                                <Input
                                    id="crud-delete-keyword"
                                    maxLength={32}
                                    value={form.data.delete_confirm_keyword}
                                    onChange={(e) =>
                                        form.setData(
                                            'delete_confirm_keyword',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="DELETE"
                                />
                            </div>
                        )}
                    </div>

                    {form.data.delete_confirm_mode !== 'simple' && (
                        <div className="space-y-2">
                            <Label htmlFor="crud-delete-warning">
                                Warning Callout Message (Optional)
                            </Label>
                            <Input
                                id="crud-delete-warning"
                                value={form.data.delete_confirm_warning}
                                onChange={(e) =>
                                    form.setData(
                                        'delete_confirm_warning',
                                        e.target.value,
                                    )
                                }
                                placeholder="This action permanently removes the record and cannot be undone."
                            />
                        </div>
                    )}
                </SettingsCard>

                {/* Card 2: Password Policy & Auth */}
                <SettingsCard
                    title="Password Policy & Registration Controls"
                    description="Reusable across user creation & profile forms via CrudSettings::passwordRules()."
                    icon="Lock"
                    iconClassName="text-blue-500"
                >
                    <div className="space-y-2 sm:max-w-xs">
                        <Label htmlFor="crud-pw-min">
                            Minimum Password Length
                        </Label>
                        <Input
                            id="crud-pw-min"
                            type="number"
                            min={6}
                            max={64}
                            value={form.data.password_min_length}
                            onChange={(e) =>
                                form.setData(
                                    'password_min_length',
                                    Number(e.target.value) || 8,
                                )
                            }
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {(
                            [
                                {
                                    key: 'password_require_mixed_case',
                                    label: 'Mixed Case',
                                    desc: 'Uppercase & lowercase',
                                },
                                {
                                    key: 'password_require_numbers',
                                    label: 'Numbers',
                                    desc: 'At least one digit (0-9)',
                                },
                                {
                                    key: 'password_require_symbols',
                                    label: 'Symbols',
                                    desc: 'Special characters (!@#)',
                                },
                            ] as const
                        ).map((item) => (
                            <div
                                key={item.key}
                                className="border-border flex items-center justify-between gap-3 rounded-lg border p-3"
                            >
                                <div className="min-w-0">
                                    <div className="text-xs font-medium">
                                        {item.label}
                                    </div>
                                    <div className="text-muted-foreground text-[11px]">
                                        {item.desc}
                                    </div>
                                </div>
                                <CrudSwitch
                                    checked={form.data[item.key]}
                                    onCheckedChange={(v) =>
                                        form.setData(item.key, v)
                                    }
                                    aria-label={item.label}
                                />
                            </div>
                        ))}
                    </div>

                    <div className="border-border grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-2">
                        <div className="border-border flex items-center justify-between gap-3 rounded-lg border p-3">
                            <div>
                                <div className="text-xs font-medium">
                                    Allow Public Registration
                                </div>
                                <div className="text-muted-foreground text-[11px]">
                                    Shared in crudSettings.security for auth
                                    links & guards.
                                </div>
                            </div>
                            <CrudSwitch
                                checked={form.data.allow_registration}
                                onCheckedChange={(v) =>
                                    form.setData('allow_registration', v)
                                }
                                aria-label="Allow public registration"
                            />
                        </div>

                        <div className="border-border flex items-center justify-between gap-3 rounded-lg border p-3">
                            <div>
                                <div className="text-xs font-medium">
                                    Email Verification Reminder Banner
                                </div>
                                <div className="text-muted-foreground text-[11px]">
                                    Remind unverified users in the workspace
                                    header.
                                </div>
                            </div>
                            <CrudSwitch
                                checked={
                                    form.data.require_email_verification_banner
                                }
                                onCheckedChange={(v) =>
                                    form.setData(
                                        'require_email_verification_banner',
                                        v,
                                    )
                                }
                                aria-label="Email verification reminder banner"
                            />
                        </div>
                    </div>
                </SettingsCard>

                <SettingsSaveBar
                    processing={form.processing}
                    dirty={form.isDirty}
                    onDiscard={() => form.reset()}
                    onReset={handleReset}
                    resetTitle="Reset Security Settings?"
                    resetDescription="Delete confirmation and password policy defaults will revert to package defaults."
                />
            </form>

            {/* Card 3: Read-Only Role Resolver & Resource Permissions Matrix */}
            <SettingsCard
                title="Role Resolver & Resource Permissions Matrix"
                description="Live read-only snapshot from config/crud.php showing which roles can access, edit, or delete each CRUD resource."
                icon="Shield"
                iconClassName="text-emerald-500"
                badge={permissionsMatrix.role_resolver}
                badgeVariant="secondary"
            >
                <div className="flex flex-wrap gap-2 text-xs">
                    <span className="text-muted-foreground">
                        Settings Managers:
                    </span>
                    {permissionsMatrix.manage_roles.map((r) => (
                        <Badge key={r} variant="default" className="text-[11px]">
                            {r}
                        </Badge>
                    ))}
                </div>

                {permissionsMatrix.resources.length > 0 ? (
                    <div className="border-border overflow-x-auto rounded-lg border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Resource</TableHead>
                                    <TableHead>Allowed Roles</TableHead>
                                    <TableHead>Read-Only</TableHead>
                                    <TableHead>No Delete</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {permissionsMatrix.resources.map((row) => (
                                    <TableRow key={row.resource}>
                                        <TableCell className="font-mono text-xs font-medium">
                                            {row.resource}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-wrap gap-1">
                                                {row.roles.map((r) => (
                                                    <Badge
                                                        key={r}
                                                        variant="secondary"
                                                        className="text-[10px]"
                                                    >
                                                        {r}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {row.read_only.length > 0 ? (
                                                <div className="flex flex-wrap gap-1">
                                                    {row.read_only.map((r) => (
                                                        <Badge
                                                            key={r}
                                                            variant="outline"
                                                            className="text-[10px]"
                                                        >
                                                            {r}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="text-muted-foreground text-xs">
                                                    —
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {row.no_delete.length > 0 ? (
                                                <div className="flex flex-wrap gap-1">
                                                    {row.no_delete.map((r) => (
                                                        <Badge
                                                            key={r}
                                                            variant="outline"
                                                            className="text-[10px]"
                                                        >
                                                            {r}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="text-muted-foreground text-xs">
                                                    —
                                                </span>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                ) : (
                    <p className="text-muted-foreground text-xs">
                        No per-resource permission overrides configured in{' '}
                        <code className="bg-muted rounded-xs px-1">
                            config/crud.php → resources
                        </code>{' '}
                        yet.
                    </p>
                )}
            </SettingsCard>
        </div>
    );
}
