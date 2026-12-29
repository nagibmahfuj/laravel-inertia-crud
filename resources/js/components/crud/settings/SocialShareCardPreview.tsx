import { cn } from '@/lib/utils';
import { Globe, ImageIcon } from 'lucide-react';
import { useState } from 'react';

export interface SocialShareCardPreviewProps {
    title: string;
    description: string;
    imageUrl: string | null;
    imageAlt: string;
    siteName: string;
    url: string;
    twitterCard: string;
}

function extractDomain(rawUrl: string): string {
    const trimmed = rawUrl.trim();
    if (trimmed) {
        try {
            return new URL(trimmed).host;
        } catch {
            // Fall through to window host
        }
    }
    if (typeof window !== 'undefined' && window.location.host) {
        return window.location.host;
    }
    return 'example.com';
}

/**
 * Interactive Facebook / LinkedIn and X (Twitter) social share card preview
 * used inside `<SeoSettingsPanel />`.
 */
export function SocialShareCardPreview({
    title,
    description,
    imageUrl,
    imageAlt,
    siteName,
    url,
    twitterCard,
}: SocialShareCardPreviewProps) {
    const [platform, setPlatform] = useState<'og' | 'x'>('og');
    const domain = extractDomain(url);
    const displayTitle = title.trim() || siteName || 'Your Website Title';
    const displayDesc =
        description.trim() ||
        'Add an OG description to control the snippet shown when your link is shared on Facebook, WhatsApp, LinkedIn, and X.';
    const isCompactTwitter = platform === 'x' && twitterCard === 'summary';

    return (
        <div className="border-border bg-muted/20 space-y-3 rounded-xl border p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div className="text-foreground text-xs font-semibold">
                        Live Social Share Preview
                    </div>
                    <div className="text-muted-foreground text-[11px]">
                        Preview how links appear when shared across social feeds
                        and messengers.
                    </div>
                </div>

                <div
                    role="tablist"
                    aria-label="Social preview platform"
                    className="bg-background border-border inline-flex items-center rounded-lg border p-0.5"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={platform === 'og'}
                        onClick={() => setPlatform('og')}
                        className={cn(
                            'cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
                            platform === 'og'
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        Facebook / LinkedIn
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={platform === 'x'}
                        onClick={() => setPlatform('x')}
                        className={cn(
                            'cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
                            platform === 'x'
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        X (Twitter)
                    </button>
                </div>
            </div>

            {isCompactTwitter ? (
                <div className="border-border bg-background mx-auto flex max-w-lg overflow-hidden rounded-xl border shadow-xs">
                    <div className="bg-muted flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden border-r">
                        {imageUrl ? (
                            <img
                                src={imageUrl}
                                alt={imageAlt || displayTitle}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <ImageIcon
                                className="text-muted-foreground/50 h-7 w-7"
                                aria-hidden="true"
                            />
                        )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-3">
                        <span className="text-muted-foreground truncate text-[11px]">
                            {domain}
                        </span>
                        <p className="text-foreground line-clamp-1 text-sm font-semibold">
                            {displayTitle}
                        </p>
                        <p className="text-muted-foreground line-clamp-2 text-xs leading-snug">
                            {displayDesc}
                        </p>
                    </div>
                </div>
            ) : (
                <div className="border-border bg-background mx-auto max-w-lg overflow-hidden rounded-xl border shadow-xs">
                    <div className="bg-muted relative aspect-[1.91/1] w-full overflow-hidden border-b">
                        {imageUrl ? (
                            <img
                                src={imageUrl}
                                alt={imageAlt || displayTitle}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <div className="text-muted-foreground/60 flex h-full w-full flex-col items-center justify-center gap-1.5 text-xs">
                                <ImageIcon
                                    className="h-8 w-8"
                                    aria-hidden="true"
                                />
                                <span>Recommended 1200 × 630 px OG image</span>
                            </div>
                        )}
                        {platform === 'x' && (
                            <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                                {domain}
                            </span>
                        )}
                    </div>
                    <div className="space-y-1 p-3">
                        {platform === 'og' && (
                            <div className="text-muted-foreground flex items-center gap-1 truncate text-[11px] uppercase">
                                <Globe
                                    className="h-3 w-3 shrink-0"
                                    aria-hidden="true"
                                />
                                <span className="truncate">{domain}</span>
                            </div>
                        )}
                        <p className="text-foreground line-clamp-2 text-sm leading-snug font-semibold">
                            {displayTitle}
                        </p>
                        <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                            {displayDesc}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
