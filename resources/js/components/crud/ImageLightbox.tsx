import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
    ChevronLeft,
    ChevronRight,
    Download,
    ExternalLink,
    ImageOff,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { type NormalizedMediaItem } from './utils';

export interface ImageLightboxProps {
    images: NormalizedMediaItem[];
    initialIndex?: number;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    downloadable?: boolean;
}

/**
 * Accessible, zero-dependency modal lightbox with Next/Prev navigation,
 * keyboard arrows, zoom toggle, download, open-original, and thumbnail filmstrip.
 */
export function ImageLightbox({
    images,
    initialIndex = 0,
    open,
    onOpenChange,
    downloadable = true,
}: ImageLightboxProps) {
    const [currentIndex, setCurrentIndex] = useState(initialIndex);
    const [zoomed, setZoomed] = useState(false);
    const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());

    useEffect(() => {
        if (open) {
            const clamped = Math.max(
                0,
                Math.min(initialIndex, Math.max(0, images.length - 1)),
            );
            setCurrentIndex(clamped);
            setZoomed(false);
        }
    }, [open, initialIndex, images.length]);

    const hasMultiple = images.length > 1;

    const goPrev = useCallback(() => {
        if (images.length <= 1) return;
        setZoomed(false);
        setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
    }, [images.length]);

    const goNext = useCallback(() => {
        if (images.length <= 1) return;
        setZoomed(false);
        setCurrentIndex((prev) => (prev + 1) % images.length);
    }, [images.length]);

    useEffect(() => {
        if (!open || !hasMultiple) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                goPrev();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                goNext();
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, hasMultiple, goPrev, goNext]);

    if (images.length === 0) {
        return null;
    }

    const current = images[currentIndex] ?? images[0];
    const isFailed = failedUrls.has(current.url);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[94dvh] w-full max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
                <DialogTitle className="sr-only">
                    {current.caption || current.name || 'Image preview'}
                </DialogTitle>
                <DialogDescription className="sr-only">
                    {hasMultiple
                        ? `Viewing image ${currentIndex + 1} of ${images.length}. Use left and right arrow keys to navigate.`
                        : 'Full-size image preview.'}
                </DialogDescription>

                {/* Header Toolbar (right-padded for Dialog built-in Close X button) */}
                <div className="bg-background flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 pr-12">
                    <div className="flex min-w-0 items-center gap-2.5">
                        {hasMultiple && (
                            <span className="bg-muted text-muted-foreground shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
                                {currentIndex + 1} / {images.length}
                            </span>
                        )}
                        <span
                            className="text-foreground truncate text-sm font-medium"
                            title={current.caption || current.name}
                        >
                            {current.caption || current.name}
                        </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                        {!isFailed && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                                onClick={() => setZoomed((prev) => !prev)}
                                aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                            >
                                {zoomed ? (
                                    <>
                                        <ZoomOut
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                        <span className="hidden sm:inline">
                                            Fit
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <ZoomIn
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                        <span className="hidden sm:inline">
                                            Zoom
                                        </span>
                                    </>
                                )}
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                        >
                            <a
                                href={current.url}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <ExternalLink
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                                <span className="hidden sm:inline">Open</span>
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
                                    href={current.downloadUrl}
                                    download={current.name || undefined}
                                >
                                    <Download
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                    />
                                    <span className="hidden sm:inline">
                                        Download
                                    </span>
                                </a>
                            </Button>
                        )}
                    </div>
                </div>

                {/* Main Viewport */}
                <div className="bg-muted/30 relative flex min-h-[320px] flex-1 items-center justify-center overflow-auto p-4 sm:min-h-[460px]">
                    {hasMultiple && (
                        <Button
                            type="button"
                            variant="secondary"
                            size="icon"
                            aria-label="Previous image"
                            onClick={goPrev}
                            className="bg-background/90 hover:bg-background absolute top-1/2 left-3 z-10 h-9 w-9 -translate-y-1/2 cursor-pointer rounded-full border shadow-sm"
                        >
                            <ChevronLeft
                                className="h-5 w-5"
                                aria-hidden="true"
                            />
                        </Button>
                    )}

                    {isFailed ? (
                        <div className="text-muted-foreground flex flex-col items-center gap-2 py-12 text-sm">
                            <ImageOff className="h-8 w-8" aria-hidden="true" />
                            <span>Image unavailable</span>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setZoomed((prev) => !prev)}
                            aria-label={
                                zoomed ? 'Reset image zoom' : 'Zoom into image'
                            }
                            className={cn(
                                'flex items-center justify-center outline-none',
                                zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in',
                            )}
                        >
                            <img
                                src={current.url}
                                alt={current.caption || current.name}
                                onError={() =>
                                    setFailedUrls((prev) =>
                                        new Set(prev).add(current.url),
                                    )
                                }
                                className={cn(
                                    'rounded-md shadow-xs transition-all duration-200 select-none',
                                    zoomed
                                        ? 'max-h-none max-w-none scale-100'
                                        : 'max-h-[68dvh] max-w-full object-contain',
                                )}
                                style={
                                    zoomed
                                        ? {
                                              maxHeight: '140dvh',
                                              width: 'auto',
                                          }
                                        : undefined
                                }
                            />
                        </button>
                    )}

                    {hasMultiple && (
                        <Button
                            type="button"
                            variant="secondary"
                            size="icon"
                            aria-label="Next image"
                            onClick={goNext}
                            className="bg-background/90 hover:bg-background absolute top-1/2 right-3 z-10 h-9 w-9 -translate-y-1/2 cursor-pointer rounded-full border shadow-sm"
                        >
                            <ChevronRight
                                className="h-5 w-5"
                                aria-hidden="true"
                            />
                        </Button>
                    )}
                </div>

                {/* Bottom Thumbnail Filmstrip */}
                {hasMultiple && (
                    <div className="bg-background flex items-center gap-2 overflow-x-auto border-t px-4 py-2.5">
                        {images.map((img, idx) => {
                            const active = idx === currentIndex;
                            return (
                                <button
                                    key={`${img.url}-${idx}`}
                                    type="button"
                                    onClick={() => {
                                        setZoomed(false);
                                        setCurrentIndex(idx);
                                    }}
                                    aria-label={`View image ${idx + 1}: ${img.name}`}
                                    aria-current={active ? 'true' : undefined}
                                    className={cn(
                                        'relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-md border-2 transition-all',
                                        active
                                            ? 'border-primary ring-primary/25 ring-2'
                                            : 'border-transparent opacity-65 hover:opacity-100',
                                    )}
                                >
                                    <img
                                        src={img.url}
                                        alt={img.name}
                                        loading="lazy"
                                        className="h-full w-full object-cover"
                                    />
                                </button>
                            );
                        })}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

const GRID_COLUMNS_MAP: Record<number, string> = {
    1: 'grid-cols-1',
    2: 'grid-cols-2',
    3: 'grid-cols-2 sm:grid-cols-3',
    4: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4',
    5: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5',
    6: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6',
};

export interface ImageGalleryProps {
    images: NormalizedMediaItem[];
    label?: string;
    gridColumns?: number | null;
    previewable?: boolean;
    downloadable?: boolean;
    singleMode?: boolean;
    className?: string;
}

/**
 * Renders either a single clickable image thumbnail or a responsive multi-photo gallery grid,
 * opening `<ImageLightbox />` on click with Next/Prev controls when multiple images exist.
 */
export function ImageGallery({
    images,
    label = 'Image',
    gridColumns = 4,
    previewable = true,
    downloadable = true,
    singleMode = false,
    className,
}: ImageGalleryProps) {
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());

    if (images.length === 0) {
        return <span className="text-muted-foreground">—</span>;
    }

    const openAt = (idx: number) => {
        if (!previewable) return;
        setActiveIndex(idx);
        setLightboxOpen(true);
    };

    // Single image presentation (compact thumbnail matching classic ShowImage footprint)
    if (singleMode && images.length === 1) {
        const img = images[0];
        const failed = failedUrls.has(img.url);

        if (failed) {
            return (
                <div className="bg-muted/40 text-muted-foreground inline-flex items-center gap-2 rounded-lg border px-4 py-3 text-xs">
                    <ImageOff className="h-4 w-4" aria-hidden="true" />
                    <span>Image unavailable</span>
                </div>
            );
        }

        return (
            <>
                {previewable ? (
                    <button
                        type="button"
                        onClick={() => openAt(0)}
                        aria-label={`Preview ${img.caption || label}`}
                        className={cn(
                            'group relative inline-block cursor-pointer overflow-hidden rounded-lg border text-left focus-visible:ring-2 focus-visible:outline-hidden',
                            className,
                        )}
                    >
                        <img
                            src={img.url}
                            alt={img.caption || label}
                            loading="lazy"
                            onError={() =>
                                setFailedUrls((prev) =>
                                    new Set(prev).add(img.url),
                                )
                            }
                            className="max-h-48 rounded-lg object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                        />
                        <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                            <ZoomIn className="h-3 w-3" aria-hidden="true" />
                            <span>Preview</span>
                        </span>
                    </button>
                ) : (
                    <a
                        href={img.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block"
                    >
                        <img
                            src={img.url}
                            alt={img.caption || label}
                            loading="lazy"
                            onError={() =>
                                setFailedUrls((prev) =>
                                    new Set(prev).add(img.url),
                                )
                            }
                            className="max-h-48 rounded-lg border object-cover"
                        />
                    </a>
                )}

                {previewable && (
                    <ImageLightbox
                        images={images}
                        initialIndex={activeIndex}
                        open={lightboxOpen}
                        onOpenChange={setLightboxOpen}
                        downloadable={downloadable}
                    />
                )}
            </>
        );
    }

    const colClass =
        GRID_COLUMNS_MAP[Math.max(1, Math.min(6, gridColumns ?? 4))] ??
        GRID_COLUMNS_MAP[4];

    return (
        <>
            <div className={cn('grid gap-3', colClass, className)}>
                {images.map((img, idx) => {
                    const failed = failedUrls.has(img.url);
                    return (
                        <button
                            key={`${img.url}-${idx}`}
                            type="button"
                            disabled={!previewable || failed}
                            onClick={() => openAt(idx)}
                            aria-label={`Preview ${img.caption || img.name || `${label} ${idx + 1}`}`}
                            className={cn(
                                'bg-muted/40 group relative block aspect-square w-full overflow-hidden rounded-xl border text-left focus-visible:ring-2 focus-visible:outline-hidden',
                                previewable && !failed
                                    ? 'cursor-pointer'
                                    : 'cursor-default',
                            )}
                        >
                            {failed ? (
                                <div className="text-muted-foreground flex h-full w-full flex-col items-center justify-center gap-1.5 p-3 text-xs">
                                    <ImageOff
                                        className="h-5 w-5"
                                        aria-hidden="true"
                                    />
                                    <span className="truncate">
                                        Unavailable
                                    </span>
                                </div>
                            ) : (
                                <>
                                    <img
                                        src={img.url}
                                        alt={
                                            img.caption ||
                                            `${label} ${idx + 1}`
                                        }
                                        loading="lazy"
                                        onError={() =>
                                            setFailedUrls((prev) =>
                                                new Set(prev).add(img.url),
                                            )
                                        }
                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                    />
                                    {previewable && (
                                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover:bg-black/25">
                                            <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-xs backdrop-blur-xs transition-opacity duration-200 group-hover:opacity-100">
                                                <ZoomIn
                                                    className="h-3.5 w-3.5"
                                                    aria-hidden="true"
                                                />
                                                <span>Preview</span>
                                            </span>
                                        </span>
                                    )}
                                    {img.caption && (
                                        <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2.5 pt-4 pb-2 text-xs text-white">
                                            {img.caption}
                                        </span>
                                    )}
                                </>
                            )}
                        </button>
                    );
                })}
            </div>

            {previewable && (
                <ImageLightbox
                    images={images}
                    initialIndex={activeIndex}
                    open={lightboxOpen}
                    onOpenChange={setLightboxOpen}
                    downloadable={downloadable}
                />
            )}
        </>
    );
}
