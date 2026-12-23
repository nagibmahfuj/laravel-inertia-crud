import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
    CheckCircle2,
    Globe,
    ImageIcon,
    Moon,
    Sparkles,
    Sun,
    Trash2,
    Undo2,
    Upload,
    X,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

export type SettingsPreviewMode =
    | 'logo'
    | 'icon-dual'
    | 'favicon'
    | 'square'
    | 'banner';

type PreviewSurface = 'light' | 'dark' | 'checker';

export interface SettingsImageUploaderProps {
    label: string;
    helperText?: string;
    currentUrl: string | null;
    file: File | null;
    markedForRemoval: boolean;
    onFileChange: (file: File | null) => void;
    onRemoveChange: (remove: boolean) => void;
    accept?: string;
    maxSizeMb?: number;
    previewMode?: SettingsPreviewMode;
    defaultSurface?: PreviewSurface;
    siteName?: string;
    error?: string;
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Drag-and-drop image uploader for Logo & Branding + Auth Visual assets.
 * Distinguishes clearly between Saved, New File Selected (unsaved), and
 * Marked for Removal (with 1-click Undo), and includes a Light / Dark / Checker
 * preview surface toggle to verify transparent assets before saving.
 */
export function SettingsImageUploader({
    label,
    helperText,
    currentUrl,
    file,
    markedForRemoval,
    onFileChange,
    onRemoveChange,
    accept = 'image/png,image/jpeg,image/webp,image/svg+xml',
    maxSizeMb = 2,
    previewMode = 'logo',
    defaultSurface = 'light',
    siteName = 'Dashboard',
    error,
}: SettingsImageUploaderProps) {
    const inputId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const [localError, setLocalError] = useState<string | null>(null);
    const [surface, setSurface] = useState<PreviewSurface>(defaultSurface);

    const objectUrl = useMemo(
        () => (file ? URL.createObjectURL(file) : null),
        [file],
    );

    useEffect(() => {
        return () => {
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [objectUrl]);

    const activePreviewUrl = markedForRemoval
        ? null
        : (objectUrl ?? currentUrl);

    const handlePickedFile = (picked: File | null) => {
        setLocalError(null);
        if (!picked) return;

        if (picked.size > maxSizeMb * 1024 * 1024) {
            setLocalError(
                `File is too large (${formatFileSize(picked.size)}). Max allowed is ${maxSizeMb} MB.`,
            );
            return;
        }

        onRemoveChange(false);
        onFileChange(picked);
    };

    const handleClear = () => {
        setLocalError(null);
        if (inputRef.current) {
            inputRef.current.value = '';
        }
        if (file) {
            onFileChange(null);
            return;
        }
        if (currentUrl) {
            onRemoveChange(true);
        }
    };

    const surfaceClass =
        surface === 'dark'
            ? 'bg-zinc-950 text-zinc-100 border-zinc-800'
            : surface === 'checker'
              ? 'border-border bg-[linear-gradient(45deg,rgba(128,128,128,0.12)_25%,transparent_25%,transparent_75%,rgba(128,128,128,0.12)_75%,rgba(128,128,128,0.12)),linear-gradient(45deg,rgba(128,128,128,0.12)_25%,transparent_25%,transparent_75%,rgba(128,128,128,0.12)_75%,rgba(128,128,128,0.12))] bg-[length:14px_14px] bg-[position:0_0,7px_7px]'
              : 'bg-white text-zinc-900 border-zinc-200';

    const statusKind: 'unsaved' | 'removing' | 'saved' | 'empty' = file
        ? 'unsaved'
        : markedForRemoval
          ? 'removing'
          : currentUrl
            ? 'saved'
            : 'empty';

    const displayError = error ?? localError;

    return (
        <div className="space-y-3">
            {/* Label + Status Pill + Remove / Undo */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <label
                        htmlFor={inputId}
                        className="text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
                    >
                        <Upload
                            className="text-muted-foreground h-3.5 w-3.5"
                            aria-hidden="true"
                        />
                        {label}
                    </label>

                    {statusKind === 'saved' && (
                        <Badge
                            variant="secondary"
                            className="gap-1 rounded-full bg-emerald-500/12 px-2 py-0 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                        >
                            <CheckCircle2
                                className="h-3 w-3"
                                aria-hidden="true"
                            />
                            Saved
                        </Badge>
                    )}
                    {statusKind === 'unsaved' && (
                        <Badge
                            variant="secondary"
                            className="bg-primary/12 text-primary gap-1 rounded-full px-2 py-0 text-[10px] font-medium"
                        >
                            <Sparkles
                                className="h-3 w-3"
                                aria-hidden="true"
                            />
                            New file selected (unsaved)
                        </Badge>
                    )}
                    {statusKind === 'removing' && (
                        <Badge
                            variant="destructive"
                            className="rounded-full px-2 py-0 text-[10px] font-medium"
                        >
                            Will be removed on save
                        </Badge>
                    )}
                </div>

                <div className="flex items-center gap-1.5">
                    {markedForRemoval ? (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onRemoveChange(false)}
                            className="h-7 cursor-pointer px-2.5 text-xs"
                        >
                            <Undo2
                                className="mr-1 h-3 w-3"
                                aria-hidden="true"
                            />
                            Undo
                        </Button>
                    ) : (file || currentUrl) && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleClear}
                            className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive h-7 cursor-pointer px-2.5 text-xs"
                        >
                            {file ? (
                                <>
                                    <X
                                        className="mr-1 h-3 w-3"
                                        aria-hidden="true"
                                    />
                                    Cancel file
                                </>
                            ) : (
                                <>
                                    <Trash2
                                        className="mr-1 h-3 w-3"
                                        aria-hidden="true"
                                    />
                                    Remove
                                </>
                            )}
                        </Button>
                    )}
                </div>
            </div>

            {/* Drag-and-Drop Zone */}
            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const dropped = e.dataTransfer.files?.[0] ?? null;
                    handlePickedFile(dropped);
                }}
                className={cn(
                    'flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed p-3.5 transition-colors sm:flex-row sm:items-center',
                    dragging
                        ? 'border-primary bg-primary/8'
                        : 'border-border bg-muted/20 hover:border-muted-foreground/40',
                )}
            >
                <div className="flex min-w-0 items-center gap-3">
                    <div className="bg-background border-border flex h-9 w-9 shrink-0 items-center justify-center rounded-md border shadow-xs">
                        <ImageIcon
                            className="text-muted-foreground h-4 w-4"
                            aria-hidden="true"
                        />
                    </div>
                    <div className="min-w-0">
                        <p className="text-foreground truncate text-xs font-medium">
                            {file
                                ? `${file.name} (${formatFileSize(file.size)})`
                                : 'Drag & drop an image here, or browse'}
                        </p>
                        <p className="text-muted-foreground text-[11px]">
                            Max {maxSizeMb} MB
                        </p>
                    </div>
                </div>

                <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => inputRef.current?.click()}
                    className="h-8 shrink-0 cursor-pointer text-xs"
                >
                    <Upload className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Choose File
                </Button>

                <input
                    ref={inputRef}
                    id={inputId}
                    type="file"
                    accept={accept}
                    className="sr-only"
                    onChange={(e) =>
                        handlePickedFile(e.target.files?.[0] ?? null)
                    }
                />
            </div>

            {/* Preview Box + Surface Switcher */}
            {(activePreviewUrl ||
                previewMode === 'logo' ||
                previewMode === 'favicon') && (
                <div className="border-border bg-muted/20 rounded-lg border p-3">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                        <span className="text-muted-foreground text-[11px] font-medium">
                            {activePreviewUrl
                                ? 'Live Preview'
                                : 'Fallback Preview'}
                        </span>
                        <div
                            role="group"
                            aria-label="Preview background surface"
                            className="bg-background border-border inline-flex items-center gap-0.5 rounded-md border p-0.5"
                        >
                            {(
                                [
                                    {
                                        key: 'light',
                                        label: 'Light',
                                        icon: Sun,
                                    },
                                    {
                                        key: 'dark',
                                        label: 'Dark',
                                        icon: Moon,
                                    },
                                    {
                                        key: 'checker',
                                        label: 'Grid',
                                        icon: null,
                                    },
                                ] as const
                            ).map((opt) => (
                                <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => setSurface(opt.key)}
                                    className={cn(
                                        'inline-flex cursor-pointer items-center gap-1 rounded-xs px-1.5 py-0.5 text-[10px] font-medium transition-colors',
                                        surface === opt.key
                                            ? 'bg-primary text-primary-foreground'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {opt.icon && (
                                        <opt.icon
                                            className="h-2.5 w-2.5"
                                            aria-hidden="true"
                                        />
                                    )}
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {previewMode === 'logo' && (
                        <div
                            className={cn(
                                'flex min-h-20 items-center justify-center rounded-md border p-4',
                                surfaceClass,
                            )}
                        >
                            {activePreviewUrl ? (
                                <img
                                    src={activePreviewUrl}
                                    alt={`${label} preview`}
                                    className="max-h-14 max-w-[220px] object-contain"
                                />
                            ) : (
                                <div className="inline-flex items-center gap-2.5 opacity-80">
                                    <span className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-md text-xs font-bold">
                                        {siteName.slice(0, 2).toUpperCase()}
                                    </span>
                                    <span className="text-sm font-semibold tracking-tight">
                                        {siteName}
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {previewMode === 'icon-dual' && activePreviewUrl && (
                        <div
                            className={cn(
                                'flex flex-wrap items-center gap-6 rounded-md border p-4',
                                surfaceClass,
                            )}
                        >
                            <div className="flex items-center gap-2.5">
                                <img
                                    src={activePreviewUrl}
                                    alt={`${label} small preview`}
                                    className="h-6 w-6 rounded-sm object-contain"
                                />
                                <span className="text-[11px] opacity-75">
                                    Small (24px)
                                </span>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <img
                                    src={activePreviewUrl}
                                    alt={`${label} large preview`}
                                    className="h-12 w-12 rounded-md object-contain"
                                />
                                <span className="text-[11px] opacity-75">
                                    Large (48px)
                                </span>
                            </div>
                        </div>
                    )}

                    {previewMode === 'favicon' && (
                        <div
                            className={cn(
                                'flex flex-wrap items-center gap-6 rounded-md border p-4',
                                surfaceClass,
                            )}
                        >
                            {/* Mock Browser Tab */}
                            <div className="flex flex-col gap-1">
                                <div className="border-border/70 bg-background/90 text-foreground inline-flex max-w-[190px] items-center gap-2 rounded-t-md border px-2.5 py-1.5 text-xs shadow-xs">
                                    {activePreviewUrl ? (
                                        <img
                                            src={activePreviewUrl}
                                            alt="Browser tab favicon preview"
                                            className="h-4 w-4 shrink-0 object-contain"
                                        />
                                    ) : (
                                        <Globe
                                            className="text-primary h-4 w-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span className="truncate font-medium">
                                        {siteName}
                                    </span>
                                    <X
                                        className="text-muted-foreground ms-1 h-3 w-3 shrink-0"
                                        aria-hidden="true"
                                    />
                                </div>
                                <span className="text-[10px] opacity-70">
                                    Browser Tab (16px)
                                </span>
                            </div>

                            {/* Bookmark Icon */}
                            <div className="flex items-center gap-2.5">
                                <div className="border-border/70 bg-background/90 flex h-10 w-10 items-center justify-center rounded-lg border shadow-xs">
                                    {activePreviewUrl ? (
                                        <img
                                            src={activePreviewUrl}
                                            alt="Bookmark favicon preview"
                                            className="h-7 w-7 object-contain"
                                        />
                                    ) : (
                                        <Globe
                                            className="text-primary h-5 w-5"
                                            aria-hidden="true"
                                        />
                                    )}
                                </div>
                                <div className="text-[11px] opacity-75">
                                    <div className="flex items-center gap-1 font-medium">
                                        <Globe
                                            className="h-3 w-3"
                                            aria-hidden="true"
                                        />
                                        Bookmarks
                                    </div>
                                    <div className="text-[10px] opacity-75">
                                        32×32 px
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {previewMode === 'square' && activePreviewUrl && (
                        <div
                            className={cn(
                                'inline-flex items-center gap-4 rounded-md border p-3',
                                surfaceClass,
                            )}
                        >
                            <img
                                src={activePreviewUrl}
                                alt={`${label} preview`}
                                className="h-24 w-24 rounded-md object-cover shadow-xs"
                            />
                            <div className="text-[11px] opacity-80">
                                <div className="font-medium">
                                    Fallback Thumbnail
                                </div>
                                <div className="text-[10px] opacity-75">
                                    Shown when records have no image
                                </div>
                            </div>
                        </div>
                    )}

                    {previewMode === 'banner' && activePreviewUrl && (
                        <div
                            className={cn(
                                'overflow-hidden rounded-md border p-2',
                                surfaceClass,
                            )}
                        >
                            <img
                                src={activePreviewUrl}
                                alt={`${label} preview`}
                                className="aspect-[16/10] max-h-48 w-full rounded-sm object-cover"
                            />
                        </div>
                    )}
                </div>
            )}

            {displayError && (
                <p role="alert" className="text-destructive text-xs font-medium">
                    {displayError}
                </p>
            )}

            {helperText && (
                <p className="text-muted-foreground text-xs leading-relaxed">
                    {helperText}
                </p>
            )}
        </div>
    );
}
