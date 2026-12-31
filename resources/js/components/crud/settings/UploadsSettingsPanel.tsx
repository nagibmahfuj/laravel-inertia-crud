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
import { router, useForm } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { SettingsCard, SettingsSaveBar } from './SettingsCard';

export interface UploadsSettingsValues {
    disk: string;
    chunk_size_mb: number;
    max_file_size_mb: number;
    ttl_hours: number;
    allowed_extensions: string[];
    import_mode: 'auto' | 'sync' | 'queued' | string;
    queue_threshold_kb: number;
    import_chunk_size: number;
    max_errors_sample: number;
}

export interface UploadsSettingsPanelProps {
    values: UploadsSettingsValues;
    availableDisks: string[];
    defaultDisk?: string;
    maxChunkCeiling: number;
    storageLinked: boolean;
    queueConnection: string;
    settingsBaseUrl?: string;
}

export function UploadsSettingsPanel({
    values,
    availableDisks,
    defaultDisk,
    maxChunkCeiling,
    storageLinked,
    queueConnection,
    settingsBaseUrl = '/dashboard/settings',
}: UploadsSettingsPanelProps) {
    const form = useForm({
        ...values,
        allowed_extensions_text: (values.allowed_extensions ?? []).join(', '),
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            disk: data.disk,
            chunk_size_mb: data.chunk_size_mb,
            max_file_size_mb: data.max_file_size_mb,
            ttl_hours: data.ttl_hours,
            allowed_extensions: data.allowed_extensions_text
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            import_mode: data.import_mode,
            queue_threshold_kb: data.queue_threshold_kb,
            import_chunk_size: data.import_chunk_size,
            max_errors_sample: data.max_errors_sample,
        }));
        form.post(`${settingsBaseUrl}/uploads`, { preserveScroll: true });
    };

    const handleReset = () => {
        router.delete(`${settingsBaseUrl}/uploads`, {
            preserveScroll: true,
            preserveState: false,
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Storage & Queue Live Status Row */}
            <div
                className={
                    defaultDisk
                        ? 'grid grid-cols-1 gap-3 sm:grid-cols-3'
                        : 'grid grid-cols-1 gap-3 sm:grid-cols-2'
                }
            >
                <div className="border-border bg-card flex items-center justify-between gap-3 rounded-xl border p-3.5 shadow-xs">
                    <div className="flex items-center gap-2.5">
                        {storageLinked ? (
                            <CheckCircle2
                                className="h-4 w-4 shrink-0 text-emerald-500"
                                aria-hidden="true"
                            />
                        ) : (
                            <AlertTriangle
                                className="h-4 w-4 shrink-0 text-amber-500"
                                aria-hidden="true"
                            />
                        )}
                        <div>
                            <div className="text-xs font-semibold">
                                Public Storage Symlink
                            </div>
                            <div className="text-muted-foreground text-[11px]">
                                {storageLinked
                                    ? 'public/storage is linked'
                                    : 'Run php artisan storage:link'}
                            </div>
                        </div>
                    </div>
                    <Badge variant={storageLinked ? 'secondary' : 'destructive'}>
                        {storageLinked ? 'OK' : 'Missing'}
                    </Badge>
                </div>

                {defaultDisk && (
                    <div className="border-border bg-card flex items-center justify-between gap-3 rounded-xl border p-3.5 shadow-xs">
                        <div>
                            <div className="text-xs font-semibold">
                                Default Disk (.env)
                            </div>
                            <div className="text-muted-foreground text-[11px]">
                                Active FILESYSTEM_DISK
                            </div>
                        </div>
                        <Badge variant="outline" className="font-mono uppercase">
                            {defaultDisk}
                        </Badge>
                    </div>
                )}

                <div className="border-border bg-card flex items-center justify-between gap-3 rounded-xl border p-3.5 shadow-xs">
                    <div>
                        <div className="text-xs font-semibold">
                            Active Queue Connection
                        </div>
                        <div className="text-muted-foreground text-[11px]">
                            {queueConnection === 'sync'
                                ? 'Synchronous (switch to database/redis for background imports)'
                                : 'Asynchronous queue driver detected'}
                        </div>
                    </div>
                    <Badge variant="outline" className="font-mono uppercase">
                        {queueConnection}
                    </Badge>
                </div>
            </div>

            {/* Card 1: Chunked File Uploads */}
            <SettingsCard
                title="Chunked File Uploads"
                description="Runtime limits for native POST /crud/chunk-upload. Individual chunked-file fields can still specify stricter per-field limits."
                icon="Upload"
                iconClassName="text-blue-500"
            >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="crud-upload-disk">
                            Default Storage Disk
                        </Label>
                        <Select
                            value={form.data.disk}
                            onValueChange={(v) => form.setData('disk', v)}
                        >
                            <SelectTrigger
                                id="crud-upload-disk"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {availableDisks.map((disk) => (
                                    <SelectItem key={disk} value={disk}>
                                        {disk}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-chunk-size">
                            Chunk Size (MB, max {maxChunkCeiling} MB)
                        </Label>
                        <Input
                            id="crud-chunk-size"
                            type="number"
                            min={1}
                            max={maxChunkCeiling}
                            value={form.data.chunk_size_mb}
                            onChange={(e) =>
                                form.setData(
                                    'chunk_size_mb',
                                    Number(e.target.value) || 5,
                                )
                            }
                        />
                        {form.errors.chunk_size_mb && (
                            <p className="text-destructive text-xs">
                                {form.errors.chunk_size_mb}
                            </p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-max-file-size">
                            Max File Size (MB)
                        </Label>
                        <Input
                            id="crud-max-file-size"
                            type="number"
                            min={1}
                            max={4096}
                            value={form.data.max_file_size_mb}
                            onChange={(e) =>
                                form.setData(
                                    'max_file_size_mb',
                                    Number(e.target.value) || 512,
                                )
                            }
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-chunk-ttl">
                            Stale Chunk Cleanup TTL (Hours)
                        </Label>
                        <Input
                            id="crud-chunk-ttl"
                            type="number"
                            min={1}
                            max={168}
                            value={form.data.ttl_hours}
                            onChange={(e) =>
                                form.setData(
                                    'ttl_hours',
                                    Number(e.target.value) || 6,
                                )
                            }
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="crud-allowed-ext">
                        Global Allowed Extensions (Optional)
                    </Label>
                    <Input
                        id="crud-allowed-ext"
                        value={form.data.allowed_extensions_text}
                        onChange={(e) =>
                            form.setData(
                                'allowed_extensions_text',
                                e.target.value,
                            )
                        }
                        placeholder="Leave empty to allow per-field accept rules (e.g. pdf, png, jpg, mp4, zip)"
                    />
                    <p className="text-muted-foreground text-xs">
                        Comma-separated list without dots. Leave blank to rely
                        on each field&apos;s own{' '}
                        <code className="bg-muted rounded-xs px-1">accept</code>{' '}
                        rule.
                    </p>
                </div>
            </SettingsCard>

            {/* Card 2: CSV Import Engine */}
            <SettingsCard
                title="CSV Import Engine"
                description="Controls synchronous vs background queued processing for CRUD bulk imports."
                icon="FileSpreadsheet"
                iconClassName="text-emerald-500"
            >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="crud-import-mode">
                            Processing Mode
                        </Label>
                        <Select
                            value={form.data.import_mode}
                            onValueChange={(v) =>
                                form.setData('import_mode', v)
                            }
                        >
                            <SelectTrigger
                                id="crud-import-mode"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="auto">
                                    Auto (Queue above threshold)
                                </SelectItem>
                                <SelectItem value="sync">
                                    Always Synchronous
                                </SelectItem>
                                <SelectItem value="queued">
                                    Always Background Queue
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-queue-threshold">
                            Auto-Queue File Size Threshold (KB)
                        </Label>
                        <Input
                            id="crud-queue-threshold"
                            type="number"
                            min={64}
                            max={51200}
                            value={form.data.queue_threshold_kb}
                            onChange={(e) =>
                                form.setData(
                                    'queue_threshold_kb',
                                    Number(e.target.value) || 1024,
                                )
                            }
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-import-chunk">
                            Database Batch Chunk Size (Rows)
                        </Label>
                        <Input
                            id="crud-import-chunk"
                            type="number"
                            min={50}
                            max={5000}
                            value={form.data.import_chunk_size}
                            onChange={(e) =>
                                form.setData(
                                    'import_chunk_size',
                                    Number(e.target.value) || 500,
                                )
                            }
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="crud-max-errors">
                            Inline Error Sample Limit
                        </Label>
                        <Input
                            id="crud-max-errors"
                            type="number"
                            min={10}
                            max={500}
                            value={form.data.max_errors_sample}
                            onChange={(e) =>
                                form.setData(
                                    'max_errors_sample',
                                    Number(e.target.value) || 50,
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
                resetTitle="Reset Upload & Import Settings?"
                resetDescription="Chunked upload and CSV import runtime defaults will revert to config/crud.php."
            />
        </form>
    );
}
