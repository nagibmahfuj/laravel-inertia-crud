import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
    Archive,
    Download,
    ExternalLink,
    Eye,
    File,
    FileSpreadsheet,
    FileText,
    Music,
    Video,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ImageLightbox } from './ImageLightbox';
import {
    formatFileSize,
    type CrudMediaKind,
    type NormalizedMediaItem,
} from './utils';

export interface FilePreviewListProps {
    files: NormalizedMediaItem[];
    previewable?: boolean;
    downloadable?: boolean;
    className?: string;
}

function FileKindIcon({ kind }: { kind: CrudMediaKind }) {
    switch (kind) {
        case 'pdf':
            return (
                <FileText
                    className="h-4 w-4 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                />
            );
        case 'spreadsheet':
            return (
                <FileSpreadsheet
                    className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                />
            );
        case 'video':
            return (
                <Video
                    className="h-4 w-4 text-violet-600 dark:text-violet-400"
                    aria-hidden="true"
                />
            );
        case 'audio':
            return (
                <Music
                    className="h-4 w-4 text-sky-600 dark:text-sky-400"
                    aria-hidden="true"
                />
            );
        case 'archive':
            return (
                <Archive
                    className="h-4 w-4 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                />
            );
        case 'document':
            return (
                <FileText
                    className="h-4 w-4 text-blue-600 dark:text-blue-400"
                    aria-hidden="true"
                />
            );
        default:
            return (
                <File
                    className="text-muted-foreground h-4 w-4"
                    aria-hidden="true"
                />
            );
    }
}

function isInlinePreviewSupported(kind: CrudMediaKind): boolean {
    return (
        kind === 'image' ||
        kind === 'pdf' ||
        kind === 'video' ||
        kind === 'audio'
    );
}

/**
 * Renders one or more file attachments with smart file-type icons, image thumbnails
 * (opening `<ImageLightbox />` with Next/Prev across all images in the list),
 * inline modal preview for PDF/video/audio, and direct download links.
 */
export function FilePreviewList({
    files,
    previewable = true,
    downloadable = true,
    className,
}: FilePreviewListProps) {
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [lightboxIndex, setLightboxIndex] = useState(0);
    const [previewMedia, setPreviewMedia] =
        useState<NormalizedMediaItem | null>(null);
    const [failedThumbs, setFailedThumbs] = useState<Set<string>>(
        () => new Set(),
    );

    const imageFiles = useMemo(
        () => files.filter((f) => f.kind === 'image'),
        [files],
    );

    if (files.length === 0) {
        return <span className="text-muted-foreground">—</span>;
    }

    const openFilePreview = (item: NormalizedMediaItem) => {
        if (!previewable) return;
        if (item.kind === 'image') {
            const imgIdx = imageFiles.findIndex((f) => f.url === item.url);
            setLightboxIndex(imgIdx >= 0 ? imgIdx : 0);
            setLightboxOpen(true);
            return;
        }
        if (
            item.kind === 'pdf' ||
            item.kind === 'video' ||
            item.kind === 'audio'
        ) {
            setPreviewMedia(item);
        }
    };

    return (
        <>
            <div className={cn('space-y-2', className)}>
                {files.length > 1 && (
                    <div className="text-muted-foreground text-xs font-medium">
                        {files.length} files
                    </div>
                )}

                <ul className="space-y-2">
                    {files.map((item, idx) => {
                        const canPreview =
                            previewable && isInlinePreviewSupported(item.kind);
                        const formattedSize = formatFileSize(item.size);
                        const thumbFailed = failedThumbs.has(item.url);

                        return (
                            <li
                                key={`${item.url}-${idx}`}
                                className="bg-muted/20 hover:bg-muted/35 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors"
                            >
                                <div className="flex min-w-0 flex-1 items-center gap-3">
                                    {item.kind === 'image' && !thumbFailed ? (
                                        <button
                                            type="button"
                                            disabled={!canPreview}
                                            onClick={() =>
                                                openFilePreview(item)
                                            }
                                            aria-label={`Preview ${item.name}`}
                                            className={cn(
                                                'h-10 w-10 shrink-0 overflow-hidden rounded-md border',
                                                canPreview && 'cursor-pointer',
                                            )}
                                        >
                                            <img
                                                src={item.url}
                                                alt={item.name}
                                                loading="lazy"
                                                onError={() =>
                                                    setFailedThumbs((prev) =>
                                                        new Set(prev).add(
                                                            item.url,
                                                        ),
                                                    )
                                                }
                                                className="h-full w-full object-cover"
                                            />
                                        </button>
                                    ) : (
                                        <span className="bg-background flex h-10 w-10 shrink-0 items-center justify-center rounded-md border">
                                            <FileKindIcon kind={item.kind} />
                                        </span>
                                    )}

                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <span
                                                className="text-foreground truncate text-sm font-medium"
                                                title={item.name}
                                            >
                                                {item.name}
                                            </span>
                                            {item.extension && (
                                                <Badge
                                                    variant="secondary"
                                                    className="shrink-0 px-1.5 py-0 text-[10px] font-medium uppercase"
                                                >
                                                    {item.extension}
                                                </Badge>
                                            )}
                                        </div>
                                        {(formattedSize || item.caption) && (
                                            <p className="text-muted-foreground mt-0.5 truncate text-xs">
                                                {[formattedSize, item.caption]
                                                    .filter(Boolean)
                                                    .join(' • ')}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                    {canPreview ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                                            onClick={() =>
                                                openFilePreview(item)
                                            }
                                        >
                                            <Eye
                                                className="h-3.5 w-3.5"
                                                aria-hidden="true"
                                            />
                                            <span>Preview</span>
                                        </Button>
                                    ) : (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            asChild
                                            className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                                        >
                                            <a
                                                href={item.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                <ExternalLink
                                                    className="h-3.5 w-3.5"
                                                    aria-hidden="true"
                                                />
                                                <span>Open</span>
                                            </a>
                                        </Button>
                                    )}

                                    {downloadable && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            asChild
                                            className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                                        >
                                            <a
                                                href={item.downloadUrl}
                                                download={
                                                    item.name || undefined
                                                }
                                            >
                                                <Download
                                                    className="h-3.5 w-3.5"
                                                    aria-hidden="true"
                                                />
                                                <span>Download</span>
                                            </a>
                                        </Button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>

            {previewable && imageFiles.length > 0 && (
                <ImageLightbox
                    images={imageFiles}
                    initialIndex={lightboxIndex}
                    open={lightboxOpen}
                    onOpenChange={setLightboxOpen}
                    downloadable={downloadable}
                />
            )}

            {/* Modal Previewer for PDF, Video & Audio */}
            <Dialog
                open={Boolean(previewMedia)}
                onOpenChange={(open) => {
                    if (!open) setPreviewMedia(null);
                }}
            >
                <DialogContent className="flex max-h-[92dvh] w-full max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
                    <DialogTitle className="sr-only">
                        {previewMedia?.name ?? 'File preview'}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        Inline media preview dialog.
                    </DialogDescription>

                    {previewMedia && (
                        <>
                            <div className="bg-background flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 pr-12">
                                <div className="flex min-w-0 items-center gap-2">
                                    <FileKindIcon kind={previewMedia.kind} />
                                    <span
                                        className="truncate text-sm font-medium"
                                        title={previewMedia.name}
                                    >
                                        {previewMedia.name}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        asChild
                                        className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                                    >
                                        <a
                                            href={previewMedia.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <ExternalLink
                                                className="h-3.5 w-3.5"
                                                aria-hidden="true"
                                            />
                                            <span>Open</span>
                                        </a>
                                    </Button>
                                    {downloadable && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            asChild
                                            className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                                        >
                                            <a
                                                href={previewMedia.downloadUrl}
                                                download={
                                                    previewMedia.name ||
                                                    undefined
                                                }
                                            >
                                                <Download
                                                    className="h-3.5 w-3.5"
                                                    aria-hidden="true"
                                                />
                                                <span>Download</span>
                                            </a>
                                        </Button>
                                    )}
                                </div>
                            </div>

                            <div className="bg-muted/30 flex min-h-[280px] flex-1 items-center justify-center overflow-auto p-4">
                                {previewMedia.kind === 'pdf' && (
                                    <iframe
                                        title={previewMedia.name}
                                        src={previewMedia.url}
                                        className="h-[72dvh] w-full rounded-md border bg-white"
                                    />
                                )}
                                {previewMedia.kind === 'video' && (
                                    <video
                                        src={previewMedia.url}
                                        controls
                                        className="max-h-[72dvh] w-full rounded-md bg-black"
                                    />
                                )}
                                {previewMedia.kind === 'audio' && (
                                    <div className="bg-background w-full max-w-lg rounded-xl border p-6 shadow-xs">
                                        <p className="mb-3 truncate text-sm font-medium">
                                            {previewMedia.name}
                                        </p>
                                        <audio
                                            src={previewMedia.url}
                                            controls
                                            className="w-full"
                                        />
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
