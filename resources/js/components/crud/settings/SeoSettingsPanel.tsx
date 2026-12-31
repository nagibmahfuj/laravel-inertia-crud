import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import { useEffect, useMemo, type FormEvent } from 'react';
import { SettingsCard, SettingsSaveBar, SettingsSwitchRow } from './SettingsCard';
import { SettingsImageUploader } from './SettingsImageUploader';
import { SocialShareCardPreview } from './SocialShareCardPreview';

export interface SeoSettingsValues {
    meta_description: string;
    og_title: string;
    og_description: string;
    og_image_url: string | null;
    og_image_alt: string;
    og_type: 'website' | 'article' | 'product' | 'profile' | string;
    og_site_name: string;
    og_url: string;
    twitter_card: 'summary_large_image' | 'summary' | string;
    twitter_site: string;
    robots_noindex: boolean;
}

export interface SeoSettingsPanelProps {
    values: SeoSettingsValues;
    siteName?: string;
    appUrl?: string;
    settingsBaseUrl?: string;
}

interface SeoFormData {
    meta_description: string;
    og_title: string;
    og_description: string;
    og_image: File | null;
    remove_og_image: boolean;
    og_image_alt: string;
    og_type: string;
    og_site_name: string;
    og_url: string;
    twitter_card: string;
    twitter_site: string;
    robots_noindex: boolean;
}

/**
 * Dedicated **SEO & Social Sharing** settings panel managing search indexing,
 * meta description, canonical URL, Open Graph (`og:*`), and X/Twitter Card
 * metadata with an interactive live social share card preview.
 */
export function SeoSettingsPanel({
    values,
    siteName = 'Application',
    appUrl = '',
    settingsBaseUrl = '/dashboard/settings',
}: SeoSettingsPanelProps) {
    const form = useForm<SeoFormData>({
        meta_description: values.meta_description ?? '',
        og_title: values.og_title ?? '',
        og_description: values.og_description ?? '',
        og_image: null,
        remove_og_image: false,
        og_image_alt: values.og_image_alt ?? '',
        og_type: values.og_type ?? 'website',
        og_site_name: values.og_site_name ?? '',
        og_url: values.og_url ?? '',
        twitter_card: values.twitter_card ?? 'summary_large_image',
        twitter_site: values.twitter_site ?? '',
        robots_noindex: values.robots_noindex ?? true,
    });

    const ogObjectUrl = useMemo(
        () =>
            form.data.og_image ? URL.createObjectURL(form.data.og_image) : null,
        [form.data.og_image],
    );

    useEffect(() => {
        return () => {
            if (ogObjectUrl) {
                URL.revokeObjectURL(ogObjectUrl);
            }
        };
    }, [ogObjectUrl]);

    const liveOgImageUrl = form.data.remove_og_image
        ? null
        : (ogObjectUrl ?? values.og_image_url ?? null);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        const hasFile = form.data.og_image instanceof File;
        form.transform((data) => {
            const payload: Record<string, unknown> = { ...data };
            if (!hasFile) {
                delete payload.og_image;
            }
            return payload as unknown as SeoFormData;
        });

        form.post(`${settingsBaseUrl}/seo`, {
            preserveScroll: true,
            forceFormData: hasFile,
            onSuccess: () => {
                form.setData((prev) => ({
                    ...prev,
                    og_image: null,
                    remove_og_image: false,
                }));
            },
        });
    };

    const handleReset = () => {
        router.delete(`${settingsBaseUrl}/seo`, {
            preserveScroll: true,
            preserveState: false,
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Card 1: Search Engine & Indexing */}
            <SettingsCard
                title="Search Engine & Indexing"
                description="Control search crawler indexing, canonical URLs, and default meta descriptions rendered server-side via @crudTheme or @crudSeo."
                icon="Globe"
                iconClassName="text-blue-500"
            >
                <SettingsSwitchRow
                    id="crud-robots-noindex"
                    label="Prevent Search Engine Indexing (noindex, nofollow)"
                    description="Adds a server-side robots meta tag. Enable for private internal admin tools; disable for public marketing or campaign sites."
                    checked={form.data.robots_noindex}
                    onCheckedChange={(v) => form.setData('robots_noindex', v)}
                />

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="crud-meta-desc">
                            Meta Description (Search Snippet)
                        </Label>
                        <span
                            className={cn(
                                'text-[11px]',
                                form.data.meta_description.length > 160
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-muted-foreground',
                            )}
                        >
                            {form.data.meta_description.length} / 160 rec.
                        </span>
                    </div>
                    <Textarea
                        id="crud-meta-desc"
                        rows={2}
                        maxLength={260}
                        value={form.data.meta_description}
                        onChange={(e) =>
                            form.setData('meta_description', e.target.value)
                        }
                        placeholder="Short summary shown in Google search results (also used as fallback when OG description is blank)."
                    />
                    {form.errors.meta_description && (
                        <p className="text-destructive text-xs">
                            {form.errors.meta_description}
                        </p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="crud-og-url">
                        Canonical / Share URL (Optional)
                    </Label>
                    <Input
                        id="crud-og-url"
                        maxLength={255}
                        value={form.data.og_url}
                        onChange={(e) => form.setData('og_url', e.target.value)}
                        placeholder={
                            appUrl
                                ? `${appUrl} (blank = current page URL)`
                                : 'https://example.com (blank = current page URL)'
                        }
                    />
                    {form.errors.og_url && (
                        <p className="text-destructive text-xs">
                            {form.errors.og_url}
                        </p>
                    )}
                    <p className="text-muted-foreground text-xs">
                        Emits both{' '}
                        <code className="bg-muted rounded-xs px-1">
                            &lt;link rel=&quot;canonical&quot;&gt;
                        </code>{' '}
                        and{' '}
                        <code className="bg-muted rounded-xs px-1">og:url</code>
                        . Leave blank to automatically use the active request
                        URL.
                    </p>
                </div>
            </SettingsCard>

            {/* Card 2: Open Graph & X (Twitter) Social Sharing */}
            <SettingsCard
                title="Open Graph & X (Twitter) Social Sharing"
                description="Customize how links render when shared on Facebook, WhatsApp, LinkedIn, Slack, and X."
                icon="Sparkles"
                iconClassName="text-violet-500"
            >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="crud-og-title">
                                OG / Social Title
                            </Label>
                            <span
                                className={cn(
                                    'text-[11px]',
                                    form.data.og_title.length > 65
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-muted-foreground',
                                )}
                            >
                                {form.data.og_title.length} / 65 rec.
                            </span>
                        </div>
                        <Input
                            id="crud-og-title"
                            maxLength={160}
                            value={form.data.og_title}
                            onChange={(e) =>
                                form.setData('og_title', e.target.value)
                            }
                            placeholder={siteName}
                        />
                        {form.errors.og_title && (
                            <p className="text-destructive text-xs">
                                {form.errors.og_title}
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="crud-og-site-name">
                            OG Site Name (Optional)
                        </Label>
                        <Input
                            id="crud-og-site-name"
                            maxLength={120}
                            value={form.data.og_site_name}
                            onChange={(e) =>
                                form.setData('og_site_name', e.target.value)
                            }
                            placeholder={siteName}
                        />
                        {form.errors.og_site_name && (
                            <p className="text-destructive text-xs">
                                {form.errors.og_site_name}
                            </p>
                        )}
                    </div>
                </div>

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="crud-og-description">
                            OG / Social Description
                        </Label>
                        <span
                            className={cn(
                                'text-[11px]',
                                form.data.og_description.length > 160
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-muted-foreground',
                            )}
                        >
                            {form.data.og_description.length} / 160 rec.
                        </span>
                    </div>
                    <Textarea
                        id="crud-og-description"
                        rows={2}
                        maxLength={320}
                        value={form.data.og_description}
                        onChange={(e) =>
                            form.setData('og_description', e.target.value)
                        }
                        placeholder="Compelling summary displayed inside Facebook, WhatsApp, LinkedIn, and X share cards."
                    />
                    {form.errors.og_description && (
                        <p className="text-destructive text-xs">
                            {form.errors.og_description}
                        </p>
                    )}
                </div>

                <SettingsImageUploader
                    label="Social Share Image (og:image / twitter:image)"
                    helperText="Recommended 1200 × 630 px (1.91:1). JPG, PNG, or WebP up to 4 MB — emitted as an absolute URL for social crawlers."
                    previewMode="banner"
                    accept="image/png,image/jpeg,image/webp"
                    maxSizeMb={4}
                    currentUrl={values.og_image_url}
                    file={form.data.og_image}
                    markedForRemoval={form.data.remove_og_image}
                    onFileChange={(file) => {
                        form.setData((prev) => ({
                            ...prev,
                            og_image: file,
                            remove_og_image: false,
                        }));
                    }}
                    onRemoveChange={(remove) => {
                        form.setData((prev) => ({
                            ...prev,
                            og_image: null,
                            remove_og_image: remove,
                        }));
                    }}
                    error={form.errors.og_image}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="crud-og-image-alt">
                            Share Image Alt Text (Optional)
                        </Label>
                        <Input
                            id="crud-og-image-alt"
                            maxLength={160}
                            value={form.data.og_image_alt}
                            onChange={(e) =>
                                form.setData('og_image_alt', e.target.value)
                            }
                            placeholder="Descriptive text for accessibility & social crawlers"
                        />
                        {form.errors.og_image_alt && (
                            <p className="text-destructive text-xs">
                                {form.errors.og_image_alt}
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="crud-twitter-site">
                            X / Twitter Handle (Optional)
                        </Label>
                        <Input
                            id="crud-twitter-site"
                            maxLength={60}
                            value={form.data.twitter_site}
                            onChange={(e) =>
                                form.setData('twitter_site', e.target.value)
                            }
                            placeholder="@yourbrand"
                        />
                        {form.errors.twitter_site && (
                            <p className="text-destructive text-xs">
                                {form.errors.twitter_site}
                            </p>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="crud-og-type">OG Type</Label>
                        <Select
                            value={form.data.og_type}
                            onValueChange={(v) => form.setData('og_type', v)}
                        >
                            <SelectTrigger id="crud-og-type" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="website">
                                    Website (Default)
                                </SelectItem>
                                <SelectItem value="article">Article</SelectItem>
                                <SelectItem value="product">Product</SelectItem>
                                <SelectItem value="profile">Profile</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="crud-twitter-card">
                            X / Twitter Card Style
                        </Label>
                        <Select
                            value={form.data.twitter_card}
                            onValueChange={(v) =>
                                form.setData('twitter_card', v)
                            }
                        >
                            <SelectTrigger
                                id="crud-twitter-card"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="summary_large_image">
                                    Large Image Card
                                </SelectItem>
                                <SelectItem value="summary">
                                    Compact Summary Card
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <SocialShareCardPreview
                    title={form.data.og_title}
                    description={
                        form.data.og_description || form.data.meta_description
                    }
                    imageUrl={liveOgImageUrl}
                    imageAlt={form.data.og_image_alt}
                    siteName={form.data.og_site_name || siteName}
                    url={form.data.og_url || appUrl}
                    twitterCard={form.data.twitter_card}
                />
            </SettingsCard>

            <SettingsSaveBar
                processing={form.processing}
                dirty={form.isDirty}
                onDiscard={() => form.reset()}
                onReset={handleReset}
                resetTitle="Reset SEO & Social Sharing Settings?"
                resetDescription="Meta description, indexing mode, Open Graph copy, share image, and X Card settings will revert to defaults."
            />
        </form>
    );
}
