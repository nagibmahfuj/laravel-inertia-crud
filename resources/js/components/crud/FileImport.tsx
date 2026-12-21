import ChunkedFileInput from '@/components/crud/ChunkedFileInput';
import type { ImportProgressState } from '@/components/crud/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { usePage } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    Download,
    FileText,
    Loader2,
    Upload,
    UploadCloud,
    X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

interface FileImportProps {
    accept?: string;
    label?: string;
    onUpload: (file: File) => void;
    onUploadToken?: (token: string, fileName: string) => void;
    onCancel?: () => void;
    uploading?: boolean;
    progress?: number;
    maxSizeMB?: number;
    formatDownloadUrl?: string;
    chunked?: boolean;
    chunkEndpoint?: string;
    importProgress?: ImportProgressState | null;
    externalError?: string | null;
    onResetProgress?: () => void;
}

export function FileImport({
    accept = '.csv,.txt',
    label = 'Import File',
    onUpload,
    onUploadToken,
    onCancel,
    uploading = false,
    progress = 0,
    maxSizeMB = 100,
    formatDownloadUrl,
    chunked = false,
    chunkEndpoint,
    importProgress,
    externalError,
    onResetProgress,
}: FileImportProps) {
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [chunkedToken, setChunkedToken] = useState<{
        token: string;
        name: string;
    } | null>(null);
    const [isChunkUploading, setIsChunkUploading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const dragDepthRef = useRef(0);
    const inputId = useId();
    const { errors } = usePage().props as any;

    useEffect(() => {
        if (externalError) {
            setError(externalError);
        }
    }, [externalError]);

    useEffect(() => {
        if (errors?.file) {
            setError(errors.file);
        }
    }, [errors?.file]);

    const acceptFile = (file: File | undefined) => {
        setError(null);
        if (!file) return;

        if (file.size > maxSizeMB * 1024 * 1024) {
            setError(`File size exceeds ${maxSizeMB} MB limit.`);
            return;
        }

        setSelectedFile(file);
    };

    const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        acceptFile(e.target.files?.[0]);
    };

    const handleUpload = () => {
        if (chunked && chunkedToken && onUploadToken) {
            onUploadToken(chunkedToken.token, chunkedToken.name);
            return;
        }
        if (selectedFile) {
            onUpload(selectedFile);
        }
    };

    const handleClear = () => {
        setSelectedFile(null);
        setChunkedToken(null);
        setError(null);
        if (inputRef.current) inputRef.current.value = '';
    };

    // Background / completed import progress view
    if (importProgress) {
        const isRunning =
            importProgress.status === 'queued' ||
            importProgress.status === 'processing';
        const isDone = importProgress.status === 'completed';
        const isFailed = importProgress.status === 'failed';
        const totalSampledErrors = importProgress.errors_sample?.length ?? 0;

        return (
            <div className="space-y-4" role="status" aria-live="polite">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                        {isRunning && (
                            <Loader2
                                className="text-primary h-4 w-4 shrink-0 animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {isDone && (
                            <CheckCircle2
                                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                aria-hidden="true"
                            />
                        )}
                        {isFailed && (
                            <AlertCircle
                                className="text-destructive h-4 w-4 shrink-0"
                                aria-hidden="true"
                            />
                        )}
                        <span
                            className="truncate text-sm font-semibold"
                            title={importProgress.file_name}
                        >
                            {importProgress.file_name}
                        </span>
                    </div>
                    <Badge
                        variant={
                            isFailed
                                ? 'destructive'
                                : isDone
                                  ? 'default'
                                  : 'secondary'
                        }
                        className="shrink-0 capitalize"
                    >
                        {importProgress.status}
                    </Badge>
                </div>

                <Progress value={importProgress.progress} className="h-2.5" />

                <div className="grid grid-cols-3 gap-2 rounded-lg border p-3 text-center text-xs">
                    <div>
                        <p className="text-muted-foreground">Processed</p>
                        <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                            {importProgress.processed_rows}
                            {importProgress.total_rows > 0
                                ? ` / ${importProgress.total_rows}`
                                : ''}
                        </p>
                    </div>
                    <div>
                        <p className="text-muted-foreground">Imported</p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                            {importProgress.successful_rows}
                        </p>
                    </div>
                    <div>
                        <p className="text-muted-foreground">Failed</p>
                        <p className="text-destructive mt-0.5 font-mono text-sm font-semibold tabular-nums">
                            {importProgress.failed_rows}
                        </p>
                    </div>
                </div>

                {importProgress.error_message && (
                    <p
                        role="alert"
                        className="text-destructive bg-destructive/10 rounded-md p-2.5 text-xs"
                    >
                        {importProgress.error_message}
                    </p>
                )}

                {totalSampledErrors > 0 && (
                    <div className="bg-muted/30 max-h-36 space-y-1 overflow-y-auto rounded-md border p-2.5 text-xs">
                        <p className="text-muted-foreground font-medium">
                            Sample Row Errors
                            {importProgress.failed_rows > 10
                                ? ` (showing first 10 of ${importProgress.failed_rows})`
                                : ''}
                            :
                        </p>
                        {importProgress.errors_sample
                            .slice(0, 10)
                            .map((err, i) => (
                                <p key={i} className="text-destructive">
                                    Row {err.row}: {err.message}
                                </p>
                            ))}
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {importProgress.error_report_url ? (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            asChild
                            className="cursor-pointer"
                        >
                            <a href={importProgress.error_report_url} download>
                                <Download
                                    className="mr-1.5 h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                                Download Error CSV
                            </a>
                        </Button>
                    ) : (
                        <div />
                    )}

                    <div className="flex items-center gap-2">
                        {!isRunning && onResetProgress && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="cursor-pointer"
                                onClick={() => {
                                    handleClear();
                                    onResetProgress();
                                }}
                            >
                                Import Another File
                            </Button>
                        )}
                        {onCancel && (
                            <Button
                                type="button"
                                variant="default"
                                size="sm"
                                className="cursor-pointer"
                                onClick={onCancel}
                            >
                                Close
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    const canStartImport = Boolean(
        (chunked ? chunkedToken : selectedFile) &&
            !uploading &&
            !isChunkUploading,
    );

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
                <Label htmlFor={inputId}>{label}</Label>
                {formatDownloadUrl && (
                    <a
                        href={formatDownloadUrl}
                        download
                        className="text-primary inline-flex items-center text-xs hover:underline"
                    >
                        <Download
                            className="mr-1 h-3 w-3"
                            aria-hidden="true"
                        />
                        Download Sample Format
                    </a>
                )}
            </div>

            {chunked ? (
                <ChunkedFileInput
                    id={inputId}
                    accept={accept}
                    endpoint={chunkEndpoint}
                    maxSizeMB={maxSizeMB}
                    disabled={uploading}
                    placeholder="Select or drop a large CSV file to upload in chunks"
                    onChange={(val) => {
                        setError(null);
                        if (val && 'token' in val && val.token) {
                            setChunkedToken({
                                token: val.token,
                                name: val.name,
                            });
                        } else {
                            setChunkedToken(null);
                        }
                    }}
                    onUploadingChange={setIsChunkUploading}
                />
            ) : (
                <>
                    <input
                        ref={inputRef}
                        id={inputId}
                        type="file"
                        tabIndex={-1}
                        accept={accept}
                        onChange={handleSelect}
                        disabled={uploading}
                        className="hidden"
                    />

                    {selectedFile ? (
                        <div className="bg-muted/20 flex items-center justify-between gap-3 rounded-lg border p-3">
                            <div className="flex min-w-0 items-center gap-2.5 text-sm">
                                <FileText
                                    className="text-primary h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                />
                                <div className="min-w-0">
                                    <p
                                        className="truncate font-medium"
                                        title={selectedFile.name}
                                    >
                                        {selectedFile.name}
                                    </p>
                                    <p className="text-muted-foreground text-xs tabular-nums">
                                        {selectedFile.size < 1024 * 1024
                                            ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                                            : `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB`}
                                    </p>
                                </div>
                            </div>
                            {!uploading && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Clear selected file"
                                    title="Remove file"
                                    className="h-8 w-8 shrink-0 cursor-pointer"
                                    onClick={handleClear}
                                >
                                    <X className="h-4 w-4" aria-hidden="true" />
                                </Button>
                            )}
                        </div>
                    ) : (
                        <button
                            type="button"
                            disabled={uploading}
                            onClick={() => inputRef.current?.click()}
                            onDragEnter={(e) => {
                                e.preventDefault();
                                dragDepthRef.current += 1;
                                setIsDragging(true);
                            }}
                            onDragOver={(e) => e.preventDefault()}
                            onDragLeave={(e) => {
                                e.preventDefault();
                                dragDepthRef.current = Math.max(
                                    0,
                                    dragDepthRef.current - 1,
                                );
                                if (dragDepthRef.current === 0)
                                    setIsDragging(false);
                            }}
                            onDrop={(e) => {
                                e.preventDefault();
                                dragDepthRef.current = 0;
                                setIsDragging(false);
                                if (!uploading) {
                                    acceptFile(e.dataTransfer.files?.[0]);
                                }
                            }}
                            className={cn(
                                'focus-visible:border-ring focus-visible:ring-ring/50 flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors focus-visible:ring-[3px] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
                                isDragging
                                    ? 'border-primary bg-primary/10'
                                    : 'border-border/80 bg-muted/10 hover:border-primary/50 hover:bg-muted/30',
                            )}
                        >
                            <div className="bg-primary/10 text-primary rounded-full p-2.5">
                                <UploadCloud
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                />
                            </div>
                            <div>
                                <p className="text-foreground text-sm font-medium">
                                    Click to choose a file or drag & drop here
                                </p>
                                <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">
                                    Accepted: {accept.split(',').join(', ')} •
                                    Up to {maxSizeMB} MB
                                </p>
                            </div>
                        </button>
                    )}
                </>
            )}

            {error && (
                <p role="alert" className="text-destructive text-xs font-medium">
                    {error}
                </p>
            )}

            {uploading && progress > 0 && (
                <Progress value={progress} className="h-2" />
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
                {onCancel && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploading || isChunkUploading}
                        onClick={onCancel}
                        className="cursor-pointer"
                    >
                        Cancel
                    </Button>
                )}
                <Button
                    type="button"
                    onClick={handleUpload}
                    disabled={!canStartImport}
                    aria-busy={uploading}
                    size="sm"
                    className="cursor-pointer"
                >
                    {uploading ? (
                        <Loader2
                            className="mr-1.5 h-4 w-4 animate-spin"
                            aria-hidden="true"
                        />
                    ) : (
                        <Upload
                            className="mr-1.5 h-4 w-4"
                            aria-hidden="true"
                        />
                    )}
                    {uploading ? 'Starting Import…' : 'Start Import'}
                </Button>
            </div>
        </div>
    );
}
