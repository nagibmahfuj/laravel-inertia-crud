import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import {
    contrastingForegroundForHex,
    getCrudThemeRegistry,
    isHexColor,
    useCrudPreferences,
    type CrudAppearance,
    type CrudBrandPreferences,
    type CrudDensity,
    type CrudDirection,
    type CrudFontCategory,
    type CrudFontKey,
    type CrudFontPreset,
    type CrudMenuAccent,
    type CrudMenuColor,
    type CrudSidebarLayout,
    type CrudSidebarVariant,
    type CrudStylePreset,
} from '@/lib/crud-theme';
import { cn } from '@/lib/utils';
import {
    AlertCircle,
    Check,
    CheckCircle2,
    ChevronsUpDown,
    Globe,
    Loader2,
    Palette,
    RotateCcw,
    Save,
    SlidersHorizontal,
    Sparkles,
} from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';

export type ThemeSettingsTab = 'brand' | 'personal';

export interface ThemeSettingsPanelProps {
    /**
     * - `'drawer'`: Compact single-column layout used inside `<ThemeSettingsDrawer />` (footer rendered separately by drawer).
     * - `'page'`: Full inline settings page layout (e.g., `/settings/appearance`) with its own action footer.
     */
    variant?: 'drawer' | 'page';
    /** Hide inline footer actions (used when `<ThemeSettingsDrawer />` renders `<ThemeSettingsFooter />` in its sticky footer). */
    hideFooter?: boolean;
    /** Optional controlled active tab (`'brand'` or `'personal'`). Always falls back to `'personal'` when `canCustomize` is false. */
    activeTab?: ThemeSettingsTab;
    /** Callback invoked when the user switches tabs (only emitted when `canCustomize` is true). */
    onActiveTabChange?: (tab: ThemeSettingsTab) => void;
    className?: string;
}

const MENU_COLOR_OPTIONS: Array<{
    value: CrudMenuColor;
    label: string;
    description: string;
    previewClass: string;
}> = [
    {
        value: 'default',
        label: 'Default',
        description: 'Solid popover',
        previewClass: 'bg-popover border-border',
    },
    {
        value: 'translucent',
        label: 'Translucent',
        description: 'Frosted glass',
        previewClass: 'bg-popover/70 border-border backdrop-blur-sm',
    },
    {
        value: 'inverted',
        label: 'Inverted',
        description: 'High contrast',
        previewClass: 'bg-foreground border-foreground/30',
    },
    {
        value: 'inverted-translucent',
        label: 'Inverted Glass',
        description: 'Frosted contrast',
        previewClass: 'bg-foreground/80 border-foreground/30',
    },
];

const MENU_ACCENT_OPTIONS: Array<{
    value: CrudMenuAccent;
    label: string;
    description: string;
}> = [
    {
        value: 'subtle',
        label: 'Subtle',
        description: 'Soft muted highlight',
    },
    {
        value: 'bold',
        label: 'Bold',
        description: 'Primary accent fill',
    },
];

const DENSITY_OPTIONS: Array<{
    value: CrudDensity;
    label: string;
    description: string;
}> = [
    {
        value: 'compact',
        label: 'Compact',
        description: 'More rows',
    },
    {
        value: 'comfortable',
        label: 'Default',
        description: 'Balanced',
    },
    {
        value: 'spacious',
        label: 'Spacious',
        description: 'Extra air',
    },
];

function isPresetActive(
    preset: CrudStylePreset,
    current: CrudBrandPreferences,
): boolean {
    const keys = Object.keys(preset.values) as Array<keyof CrudBrandPreferences>;
    return keys.every((key) => {
        const expected = preset.values[key];
        return expected === undefined || current[key] === expected;
    });
}

const FONT_GROUP_ORDER: Array<{
    key: CrudFontCategory;
    label: string;
    badge: string;
}> = [
    { key: 'default', label: 'Default', badge: 'Default' },
    { key: 'sans', label: 'Sans-Serif', badge: 'Sans' },
    { key: 'serif', label: 'Serif', badge: 'Serif' },
    { key: 'mono', label: 'Monospace', badge: 'Mono' },
    { key: 'custom', label: 'Custom Fonts', badge: 'Custom' },
];

function resolveFontCategory(font: CrudFontPreset): CrudFontCategory {
    if (font.category) return font.category;
    return font.key === 'default' ? 'default' : 'custom';
}

function FontPicker({
    fonts,
    value,
    onChange,
    kind,
    ariaLabel,
}: {
    fonts: CrudFontPreset[];
    value: CrudFontKey;
    onChange: (key: CrudFontKey) => void;
    kind: 'body' | 'heading';
    ariaLabel: string;
}) {
    const [open, setOpen] = useState(false);
    const isHeading = kind === 'heading';
    const selectedFont = fonts.find((f) => f.key === value) ?? fonts[0];
    const selectedCategory = selectedFont
        ? resolveFontCategory(selectedFont)
        : 'default';
    const selectedBadge = FONT_GROUP_ORDER.find(
        (g) => g.key === selectedCategory,
    )?.badge;

    const selectedLabel =
        isHeading && selectedFont?.key === 'default'
            ? 'Match Body'
            : (selectedFont?.label ?? 'App Default');
    const selectedDesc =
        isHeading && selectedFont?.key === 'default'
            ? 'Same as body font'
            : (selectedFont?.description ?? 'Host app.css font');

    const grouped = FONT_GROUP_ORDER.map((group) => ({
        ...group,
        items: fonts.filter((f) => resolveFontCategory(f) === group.key),
    })).filter((g) => g.items.length > 0);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    role="combobox"
                    aria-expanded={open}
                    aria-label={ariaLabel}
                    className={cn(
                        'border-border bg-background hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-ring/50 flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors outline-none focus-visible:ring-[3px]',
                    )}
                >
                    <span
                        aria-hidden="true"
                        style={
                            selectedFont?.stack
                                ? { fontFamily: selectedFont.stack }
                                : undefined
                        }
                        className="bg-muted text-foreground flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold"
                    >
                        {isHeading ? 'H1' : 'Aa'}
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                            <span
                                className="truncate text-xs font-medium"
                                style={
                                    selectedFont?.stack
                                        ? { fontFamily: selectedFont.stack }
                                        : undefined
                                }
                            >
                                {selectedLabel}
                            </span>
                            {selectedBadge && selectedCategory !== 'default' && (
                                <span className="bg-muted text-muted-foreground shrink-0 rounded-full px-1.5 py-0.5 text-[9px] leading-none font-medium">
                                    {selectedBadge}
                                </span>
                            )}
                        </div>
                        <div className="text-muted-foreground truncate text-[10px]">
                            {selectedDesc}
                        </div>
                    </div>
                    <ChevronsUpDown
                        className="text-muted-foreground h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                    />
                </button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="z-[60] w-[var(--radix-popover-trigger-width)] min-w-[260px] p-0"
            >
                <Command className="bg-transparent text-popover-foreground">
                    <CommandInput
                        placeholder={`Search ${fonts.length} fonts (e.g. Urbanist, Geist)...`}
                        className="text-xs"
                    />
                    <CommandList className="max-h-72">
                        <CommandEmpty className="py-5 text-center text-xs">
                            No matching font found.
                        </CommandEmpty>
                        {grouped.map((group) => (
                            <CommandGroup
                                key={group.key}
                                heading={group.label}
                                className="text-popover-foreground"
                            >
                                {group.items.map((font) => {
                                    const selected = value === font.key;
                                    const displayLabel =
                                        isHeading && font.key === 'default'
                                            ? 'Match Body'
                                            : font.label;
                                    const displayDesc =
                                        isHeading && font.key === 'default'
                                            ? 'Same as body font'
                                            : font.description;
                                    return (
                                        <CommandItem
                                            key={font.key}
                                            value={`${displayLabel} ${font.key} ${displayDesc} ${group.label}`}
                                            onSelect={() => {
                                                onChange(font.key);
                                                setOpen(false);
                                            }}
                                            className="cursor-pointer py-1.5"
                                        >
                                            <span
                                                aria-hidden="true"
                                                style={
                                                    font.stack
                                                        ? {
                                                              fontFamily:
                                                                  font.stack,
                                                          }
                                                        : undefined
                                                }
                                                className="bg-muted text-foreground flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-[11px] font-semibold"
                                            >
                                                {isHeading ? 'H1' : 'Aa'}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate text-xs font-medium">
                                                    {displayLabel}
                                                </div>
                                                <div className="text-muted-foreground truncate text-[10px]">
                                                    {displayDesc}
                                                </div>
                                            </div>
                                            {selected && (
                                                <Check
                                                    className="text-primary h-3.5 w-3.5 shrink-0"
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </CommandItem>
                                    );
                                })}
                            </CommandGroup>
                        ))}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}

function SectionHeading({
    title,
    badge,
    showReset,
    onReset,
}: {
    title: string;
    badge?: string;
    showReset?: boolean;
    onReset?: () => void;
}) {
    return (
        <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
                <h3 className="text-foreground text-xs font-semibold tracking-wide uppercase">
                    {title}
                </h3>
                {badge && (
                    <Badge
                        variant="secondary"
                        className="rounded-full px-1.5 py-0 text-[10px] font-normal"
                    >
                        {badge}
                    </Badge>
                )}
            </div>
            {showReset && onReset && (
                <button
                    type="button"
                    onClick={onReset}
                    title={`Reset ${title.toLowerCase()}`}
                    aria-label={`Reset ${title.toLowerCase()}`}
                    className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1 rounded-xs px-1 py-0.5 text-[11px] transition-colors"
                >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset
                </button>
            )}
        </div>
    );
}

function WireframeOption({
    selected,
    label,
    onClick,
    children,
}: {
    selected: boolean;
    label: string;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={onClick}
            className="group flex cursor-pointer flex-col items-center gap-1.5 text-center outline-none"
        >
            <div
                className={cn(
                    'relative w-full overflow-hidden rounded-lg border-2 p-1.5 transition-colors',
                    selected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-muted/20 group-hover:border-muted-foreground/40',
                )}
            >
                {children}
                {selected && (
                    <span
                        aria-hidden="true"
                        className="bg-primary text-primary-foreground absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full shadow-xs"
                    >
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                )}
            </div>
            <span
                className={cn(
                    'text-xs font-medium',
                    selected ? 'text-foreground' : 'text-muted-foreground',
                )}
            >
                {label}
            </span>
        </button>
    );
}

function ThemeWireframeSvg({
    mode,
    clipPrefix,
}: {
    mode: CrudAppearance;
    clipPrefix: string;
}) {
    if (mode === 'light') {
        return (
            <svg viewBox="0 0 88 52" className="h-12 w-full" aria-hidden="true">
                <rect width="88" height="52" rx="4" fill="#f8fafc" />
                <rect x="4" y="5" width="18" height="42" rx="3" fill="#e2e8f0" />
                <rect x="26" y="5" width="58" height="10" rx="2" fill="#ffffff" stroke="#e2e8f0" />
                <rect x="26" y="19" width="27" height="28" rx="3" fill="#ffffff" stroke="#e2e8f0" />
                <rect x="57" y="19" width="27" height="28" rx="3" fill="#ffffff" stroke="#e2e8f0" />
                <rect x="7" y="10" width="12" height="3" rx="1.5" fill="#94a3b8" />
                <rect x="7" y="17" width="10" height="2.5" rx="1.2" fill="#cbd5e1" />
                <rect x="7" y="23" width="11" height="2.5" rx="1.2" fill="#cbd5e1" />
            </svg>
        );
    }

    if (mode === 'dark') {
        return (
            <svg viewBox="0 0 88 52" className="h-12 w-full" aria-hidden="true">
                <rect width="88" height="52" rx="4" fill="#0f172a" />
                <rect x="4" y="5" width="18" height="42" rx="3" fill="#1e293b" />
                <rect x="26" y="5" width="58" height="10" rx="2" fill="#1e293b" stroke="#334155" />
                <rect x="26" y="19" width="27" height="28" rx="3" fill="#1e293b" stroke="#334155" />
                <rect x="57" y="19" width="27" height="28" rx="3" fill="#1e293b" stroke="#334155" />
                <rect x="7" y="10" width="12" height="3" rx="1.5" fill="#64748b" />
                <rect x="7" y="17" width="10" height="2.5" rx="1.2" fill="#475569" />
                <rect x="7" y="23" width="11" height="2.5" rx="1.2" fill="#475569" />
            </svg>
        );
    }

    return (
        <svg viewBox="0 0 88 52" className="h-12 w-full" aria-hidden="true">
            <defs>
                <clipPath id={`${clipPrefix}-left`}>
                    <rect x="0" y="0" width="44" height="52" rx="4" />
                </clipPath>
                <clipPath id={`${clipPrefix}-right`}>
                    <rect x="44" y="0" width="44" height="52" rx="4" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clipPrefix}-left)`}>
                <rect width="88" height="52" rx="4" fill="#f8fafc" />
                <rect x="4" y="5" width="18" height="42" rx="3" fill="#e2e8f0" />
                <rect x="26" y="5" width="58" height="10" rx="2" fill="#ffffff" stroke="#e2e8f0" />
                <rect x="26" y="19" width="58" height="28" rx="3" fill="#ffffff" stroke="#e2e8f0" />
            </g>
            <g clipPath={`url(#${clipPrefix}-right)`}>
                <rect width="88" height="52" rx="4" fill="#0f172a" />
                <rect x="26" y="5" width="58" height="10" rx="2" fill="#1e293b" stroke="#334155" />
                <rect x="26" y="19" width="58" height="28" rx="3" fill="#1e293b" stroke="#334155" />
            </g>
        </svg>
    );
}

function SidebarVariantSvg({ variant }: { variant: CrudSidebarVariant }) {
    if (variant === 'floating') {
        return (
            <svg viewBox="0 0 88 52" className="h-11 w-full" aria-hidden="true">
                <rect width="88" height="52" rx="4" className="fill-muted/60" />
                <rect x="5" y="5" width="18" height="42" rx="4" className="fill-background stroke-border" strokeWidth="1.5" />
                <rect x="28" y="6" width="55" height="40" rx="3" className="fill-background/80 stroke-border/70" />
                <rect x="8" y="11" width="12" height="2.5" rx="1" className="fill-muted-foreground/60" />
                <rect x="8" y="17" width="10" height="2" rx="1" className="fill-muted-foreground/35" />
                <rect x="8" y="22" width="11" height="2" rx="1" className="fill-muted-foreground/35" />
            </svg>
        );
    }

    if (variant === 'sidebar') {
        return (
            <svg viewBox="0 0 88 52" className="h-11 w-full" aria-hidden="true">
                <rect width="88" height="52" rx="4" className="fill-background stroke-border" />
                <rect x="0" y="0" width="22" height="52" rx="2" className="fill-muted" />
                <line x1="22" y1="0" x2="22" y2="52" className="stroke-border" strokeWidth="1" />
                <rect x="4" y="9" width="14" height="2.5" rx="1" className="fill-muted-foreground/60" />
                <rect x="4" y="16" width="11" height="2" rx="1" className="fill-muted-foreground/35" />
                <rect x="4" y="21" width="12" height="2" rx="1" className="fill-muted-foreground/35" />
                <rect x="28" y="8" width="54" height="8" rx="2" className="fill-muted/50" />
                <rect x="28" y="20" width="54" height="24" rx="2" className="fill-muted/35" />
            </svg>
        );
    }

    return (
        <svg viewBox="0 0 88 52" className="h-11 w-full" aria-hidden="true">
            <rect width="88" height="52" rx="4" className="fill-muted" />
            <rect x="4" y="9" width="14" height="2.5" rx="1" className="fill-muted-foreground/60" />
            <rect x="4" y="16" width="11" height="2" rx="1" className="fill-muted-foreground/35" />
            <rect x="4" y="21" width="12" height="2" rx="1" className="fill-muted-foreground/35" />
            <rect x="23" y="4" width="61" height="44" rx="4" className="fill-background stroke-border" strokeWidth="1" />
            <rect x="28" y="10" width="51" height="7" rx="2" className="fill-muted/50" />
            <rect x="28" y="21" width="51" height="21" rx="2" className="fill-muted/30" />
        </svg>
    );
}

function LayoutModeSvg({ layout }: { layout: CrudSidebarLayout }) {
    if (layout === 'compact') {
        return (
            <svg viewBox="0 0 88 52" className="h-11 w-full" aria-hidden="true">
                <rect width="88" height="52" rx="4" className="fill-muted/60" />
                <rect x="3" y="4" width="10" height="44" rx="2.5" className="fill-background stroke-border" />
                <circle cx="8" cy="11" r="2.2" className="fill-primary/70" />
                <circle cx="8" cy="19" r="1.8" className="fill-muted-foreground/40" />
                <circle cx="8" cy="26" r="1.8" className="fill-muted-foreground/40" />
                <rect x="17" y="4" width="68" height="44" rx="3" className="fill-background stroke-border" />
            </svg>
        );
    }

    if (layout === 'full') {
        return (
            <svg viewBox="0 0 88 52" className="h-11 w-full" aria-hidden="true">
                <rect width="88" height="52" rx="4" className="fill-background stroke-border" />
                <rect x="5" y="5" width="78" height="8" rx="2" className="fill-muted/60" />
                <rect x="5" y="17" width="78" height="30" rx="2.5" className="fill-muted/35" />
            </svg>
        );
    }

    return (
        <svg viewBox="0 0 88 52" className="h-11 w-full" aria-hidden="true">
            <rect width="88" height="52" rx="4" className="fill-muted/60" />
            <rect x="3" y="4" width="20" height="44" rx="3" className="fill-background stroke-border" />
            <rect x="7" y="10" width="12" height="2.5" rx="1" className="fill-primary/70" />
            <rect x="7" y="17" width="10" height="2" rx="1" className="fill-muted-foreground/40" />
            <rect x="7" y="23" width="11" height="2" rx="1" className="fill-muted-foreground/40" />
            <rect x="27" y="4" width="58" height="44" rx="3" className="fill-background stroke-border" />
        </svg>
    );
}

function DirectionSvg({ dir }: { dir: CrudDirection }) {
    const isRtl = dir === 'rtl';
    return (
        <svg viewBox="0 0 88 46" className="h-10 w-full" aria-hidden="true">
            <rect width="88" height="46" rx="4" className="fill-muted/60" />
            <rect
                x={isRtl ? 65 : 4}
                y="4"
                width="19"
                height="38"
                rx="3"
                className="fill-background stroke-border"
            />
            <rect
                x={isRtl ? 4 : 27}
                y="4"
                width="57"
                height="38"
                rx="3"
                className="fill-background stroke-border"
            />
            <rect
                x={isRtl ? 33 : 32}
                y="12"
                width="24"
                height="3"
                rx="1.5"
                className="fill-primary/70"
            />
            <rect
                x={isRtl ? 19 : 32}
                y="20"
                width="38"
                height="2.5"
                rx="1"
                className="fill-muted-foreground/40"
            />
            <rect
                x={isRtl ? 27 : 32}
                y="27"
                width="30"
                height="2.5"
                rx="1"
                className="fill-muted-foreground/30"
            />
        </svg>
    );
}

export function ThemeSettingsFooter({
    resetSignal,
    activeTab,
    className,
}: {
    resetSignal?: boolean;
    activeTab?: ThemeSettingsTab;
    className?: string;
}) {
    const {
        mode,
        canCustomize,
        hasUnsavedChanges,
        hasPersonalOverrides,
        saving,
        discardDraft,
        resetPreferences,
        resetPersonalPreferences,
        saveGlobalTheme,
        resetGlobalTheme,
    } = useCrudPreferences();

    const [feedback, setFeedback] = useState<{
        type: 'success' | 'error';
        message: string;
    } | null>(null);

    const effectiveTab: ThemeSettingsTab = canCustomize
        ? (activeTab ?? 'brand')
        : 'personal';

    useEffect(() => {
        if (resetSignal === false) {
            setFeedback(null);
        }
    }, [resetSignal]);

    useEffect(() => {
        if (!feedback) return;
        const timer = window.setTimeout(() => setFeedback(null), 4000);
        return () => window.clearTimeout(timer);
    }, [feedback]);

    const handleSaveGlobal = async () => {
        const res = await saveGlobalTheme();
        setFeedback({
            type: res.ok ? 'success' : 'error',
            message: res.message,
        });
    };

    const handleResetBrand = async () => {
        if (mode === 'global') {
            const res = await resetGlobalTheme();
            setFeedback({
                type: res.ok ? 'success' : 'error',
                message: res.message,
            });
            return;
        }
        resetPreferences();
        setFeedback({
            type: 'success',
            message: 'Brand theme reset to defaults.',
        });
    };

    const handleResetPersonal = () => {
        resetPersonalPreferences();
        setFeedback({
            type: 'success',
            message: 'Personal preferences reset to defaults.',
        });
    };

    return (
        <div className={cn('flex flex-col gap-2', className)}>
            {feedback && (
                <div
                    role="status"
                    className={cn(
                        'flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs',
                        feedback.type === 'success'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-destructive/30 bg-destructive/10 text-destructive',
                    )}
                >
                    {feedback.type === 'success' ? (
                        <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                        />
                    ) : (
                        <AlertCircle
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                        />
                    )}
                    <span className="truncate">{feedback.message}</span>
                </div>
            )}

            {effectiveTab === 'personal' ? (
                <div className="flex flex-col gap-2">
                    <p className="text-muted-foreground text-[11px]">
                        Saved locally in this browser — applies only to you.
                    </p>
                    <div>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!hasPersonalOverrides}
                            onClick={handleResetPersonal}
                            className="w-full cursor-pointer sm:w-auto"
                        >
                            <RotateCcw
                                className="mr-1.5 h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                            Reset Personal Preferences
                        </Button>
                    </div>
                </div>
            ) : mode === 'global' ? (
                <>
                    {hasUnsavedChanges && (
                        <p className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                            <Globe
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                            />
                            Previewing unsaved brand changes. Save to apply for
                            all users.
                        </p>
                    )}
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            disabled={!hasUnsavedChanges || saving}
                            onClick={handleSaveGlobal}
                            className="flex-1 cursor-pointer sm:flex-none"
                        >
                            {saving ? (
                                <Loader2
                                    className="mr-1.5 h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Save
                                    className="mr-1.5 h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                            )}
                            Save for All Users
                        </Button>
                        {hasUnsavedChanges ? (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={saving}
                                onClick={discardDraft}
                                className="cursor-pointer"
                            >
                                Discard
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={saving}
                                onClick={handleResetBrand}
                                className="cursor-pointer"
                            >
                                <RotateCcw
                                    className="mr-1.5 h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                                Reset
                            </Button>
                        )}
                    </div>
                </>
            ) : (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleResetBrand}
                    className="w-full cursor-pointer sm:w-auto"
                >
                    <RotateCcw
                        className="mr-1.5 h-3.5 w-3.5"
                        aria-hidden="true"
                    />
                    Reset Brand Theme
                </Button>
            )}
        </div>
    );
}

/**
 * Shared Theme Settings & Display Preferences studio rendered inside
 * `<ThemeSettingsDrawer />` AND inline on settings pages such as `/settings/appearance`.
 *
 * Splits controls cleanly into two scopes:
 * - **Personal** (always available to EVERY user in `global`, `locked`, and `user` modes):
 *   Appearance (`System` / `Light` / `Dark`), Sidebar style (`Inset` / `Floating` / `Sidebar`),
 *   Layout (`Default` / `Compact` / `Full layout`), and Reading Direction (`LTR` / `RTL`).
 * - **Brand Theme** (only visible when `canCustomize` is true — admins in `global` mode or all users in `user` mode):
 *   Quick Style Presets (`Nova`, `Vega`, `Maia`, `Lyra`, `Mira`), 10 Light & Dark Color Palettes,
 *   Accent Color + Custom Hex, Sidebar Color + Custom Hex, Border Radius, Body & Heading Fonts,
 *   Menu Surface (`Default` / `Translucent` / `Inverted`), Menu Accent (`Subtle` / `Bold`), and UI Density.
 */
export function ThemeSettingsPanel({
    variant = 'page',
    hideFooter = false,
    activeTab: controlledTab,
    onActiveTabChange,
    className,
}: ThemeSettingsPanelProps) {
    const {
        mode,
        canCustomize,
        preferences,
        resolvedAppearance,
        serverPreferences,
        defaults,
        hasUnsavedChanges,
        hasPersonalOverrides,
        setAppearance,
        updatePreferences,
    } = useCrudPreferences();

    const {
        palettes,
        colorPresets,
        fonts,
        radiusPresets,
        sidebarThemes,
        stylePresets,
    } = getCrudThemeRegistry();

    const [internalTab, setInternalTab] = useState<ThemeSettingsTab>(
        canCustomize ? 'brand' : 'personal',
    );

    useEffect(() => {
        if (!canCustomize) {
            setInternalTab('personal');
        }
    }, [canCustomize]);

    const resolvedTab: ThemeSettingsTab = canCustomize
        ? (controlledTab ?? internalTab)
        : 'personal';

    const handleTabSelect = (tab: ThemeSettingsTab) => {
        if (!canCustomize) return;
        setInternalTab(tab);
        onActiveTabChange?.(tab);
    };

    const instanceId = useId();
    const isCustomHex = isHexColor(preferences.colorPreset);
    const [customHexInput, setCustomHexInput] = useState<string>(
        isCustomHex ? preferences.colorPreset.toLowerCase() : '#0ea5e9',
    );
    const isCustomSidebarHex = isHexColor(preferences.sidebarTheme);
    const [customSidebarHexInput, setCustomSidebarHexInput] = useState<string>(
        isCustomSidebarHex ? preferences.sidebarTheme.toLowerCase() : '#0f172a',
    );

    useEffect(() => {
        if (isHexColor(preferences.colorPreset)) {
            setCustomHexInput(preferences.colorPreset.toLowerCase());
        }
    }, [preferences.colorPreset]);

    useEffect(() => {
        if (isHexColor(preferences.sidebarTheme)) {
            setCustomSidebarHexInput(preferences.sidebarTheme.toLowerCase());
        }
    }, [preferences.sidebarTheme]);

    const isPage = variant === 'page';

    return (
        <div
            className={cn(
                'flex flex-col gap-5',
                isPage && 'max-w-2xl',
                className,
            )}
        >
            {/* Segmented Tab Switcher — only shown when the user can also customize Brand Theme */}
            {canCustomize && (
                <div
                    role="tablist"
                    aria-label="Theme settings scope"
                    className={cn(
                        'bg-muted/70 border-border grid grid-cols-2 gap-1 rounded-lg border p-1',
                        isPage && 'max-w-sm',
                    )}
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={resolvedTab === 'brand'}
                        onClick={() => handleTabSelect('brand')}
                        className={cn(
                            'relative flex cursor-pointer items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
                            resolvedTab === 'brand'
                                ? 'bg-background text-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Brand Theme</span>
                        {mode === 'global' && (
                            <span className="bg-primary/12 text-primary shrink-0 rounded-full px-1.5 py-0.5 text-[9px] leading-none font-semibold">
                                Global
                            </span>
                        )}
                        {hasUnsavedChanges && (
                            <span
                                aria-hidden="true"
                                className="bg-primary h-1.5 w-1.5 shrink-0 rounded-full"
                            />
                        )}
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={resolvedTab === 'personal'}
                        onClick={() => handleTabSelect('personal')}
                        className={cn(
                            'relative flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
                            resolvedTab === 'personal'
                                ? 'bg-background text-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        <SlidersHorizontal
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                        />
                        <span>Personal</span>
                        {hasPersonalOverrides && (
                            <span
                                aria-hidden="true"
                                className="bg-primary/70 h-1.5 w-1.5 shrink-0 rounded-full"
                            />
                        )}
                    </button>
                </div>
            )}

            {/* ── TAB 1: PERSONAL PREFERENCES (ALWAYS AVAILABLE TO EVERY USER) ── */}
            {resolvedTab === 'personal' && (
                <div className="flex flex-col gap-6">
                    {/* 1. Appearance (System / Light / Dark) */}
                    <section>
                        <SectionHeading
                            title="Appearance"
                            badge="Personal"
                            showReset={preferences.appearance !== 'system'}
                            onReset={() => setAppearance('system')}
                        />
                        <div
                            role="radiogroup"
                            aria-label="Theme appearance"
                            className={cn(
                                'grid grid-cols-3 gap-2.5',
                                isPage && 'max-w-md',
                            )}
                        >
                            {(
                                [
                                    'system',
                                    'light',
                                    'dark',
                                ] as CrudAppearance[]
                            ).map((item) => (
                                <WireframeOption
                                    key={item}
                                    selected={preferences.appearance === item}
                                    label={
                                        item.charAt(0).toUpperCase() +
                                        item.slice(1)
                                    }
                                    onClick={() => setAppearance(item)}
                                >
                                    <ThemeWireframeSvg
                                        mode={item}
                                        clipPrefix={`${instanceId}-${item}`}
                                    />
                                </WireframeOption>
                            ))}
                        </div>
                    </section>

                    {/* 2. Sidebar Style (Inset / Floating / Sidebar) */}
                    <section>
                        <SectionHeading
                            title="Sidebar"
                            badge="Personal"
                            showReset={
                                preferences.sidebarVariant !==
                                serverPreferences.sidebarVariant
                            }
                            onReset={() =>
                                updatePreferences({
                                    sidebarVariant:
                                        serverPreferences.sidebarVariant,
                                })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Sidebar style"
                            className={cn(
                                'grid grid-cols-3 gap-2.5',
                                isPage && 'max-w-md',
                            )}
                        >
                            {(
                                [
                                    { value: 'inset', label: 'Inset' },
                                    { value: 'floating', label: 'Floating' },
                                    { value: 'sidebar', label: 'Sidebar' },
                                ] as Array<{
                                    value: CrudSidebarVariant;
                                    label: string;
                                }>
                            ).map((item) => (
                                <WireframeOption
                                    key={item.value}
                                    selected={
                                        preferences.sidebarVariant ===
                                        item.value
                                    }
                                    label={item.label}
                                    onClick={() =>
                                        updatePreferences({
                                            sidebarVariant: item.value,
                                        })
                                    }
                                >
                                    <SidebarVariantSvg variant={item.value} />
                                </WireframeOption>
                            ))}
                        </div>
                    </section>

                    {/* 3. Layout / Collapse Mode */}
                    <section>
                        <SectionHeading
                            title="Layout"
                            badge="Personal"
                            showReset={
                                preferences.sidebarLayout !==
                                serverPreferences.sidebarLayout
                            }
                            onReset={() =>
                                updatePreferences({
                                    sidebarLayout:
                                        serverPreferences.sidebarLayout,
                                })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Sidebar layout"
                            className={cn(
                                'grid grid-cols-3 gap-2.5',
                                isPage && 'max-w-md',
                            )}
                        >
                            {(
                                [
                                    { value: 'default', label: 'Default' },
                                    { value: 'compact', label: 'Compact' },
                                    { value: 'full', label: 'Full layout' },
                                ] as Array<{
                                    value: CrudSidebarLayout;
                                    label: string;
                                }>
                            ).map((item) => (
                                <WireframeOption
                                    key={item.value}
                                    selected={
                                        preferences.sidebarLayout === item.value
                                    }
                                    label={item.label}
                                    onClick={() =>
                                        updatePreferences({
                                            sidebarLayout: item.value,
                                        })
                                    }
                                >
                                    <LayoutModeSvg layout={item.value} />
                                </WireframeOption>
                            ))}
                        </div>
                    </section>

                    {/* 4. Direction (LTR / RTL) */}
                    <section>
                        <SectionHeading
                            title="Direction"
                            badge="Personal"
                            showReset={
                                preferences.dir !== serverPreferences.dir
                            }
                            onReset={() =>
                                updatePreferences({
                                    dir: serverPreferences.dir,
                                })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Text direction"
                            className={cn(
                                'grid grid-cols-2 gap-2.5',
                                isPage && 'max-w-xs',
                            )}
                        >
                            {(
                                [
                                    { value: 'ltr', label: 'Left to Right' },
                                    { value: 'rtl', label: 'Right to Left' },
                                ] as Array<{
                                    value: CrudDirection;
                                    label: string;
                                }>
                            ).map((item) => (
                                <WireframeOption
                                    key={item.value}
                                    selected={preferences.dir === item.value}
                                    label={item.label}
                                    onClick={() =>
                                        updatePreferences({ dir: item.value })
                                    }
                                >
                                    <DirectionSvg dir={item.value} />
                                </WireframeOption>
                            ))}
                        </div>
                    </section>
                </div>
            )}

            {/* ── TAB 2: BRAND THEME STUDIO (GOVERNED BY mode / canCustomize) ── */}
            {canCustomize && resolvedTab === 'brand' && (
                <div className="flex flex-col gap-6">
                    {/* 1. Quick Style Presets (ui.shadcn.com/create styles) */}
                    <section>
                        <SectionHeading
                            title="Style Presets"
                            badge="Quick Apply"
                        />
                        <div
                            role="radiogroup"
                            aria-label="Style presets"
                            className={cn(
                                'grid grid-cols-2 gap-2',
                                isPage && 'sm:grid-cols-3',
                            )}
                        >
                            {stylePresets.map((preset) => {
                                const selected = isPresetActive(
                                    preset,
                                    preferences,
                                );
                                return (
                                    <button
                                        key={preset.key}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() =>
                                            updatePreferences(preset.values)
                                        }
                                        className={cn(
                                            'flex cursor-pointer items-center gap-2.5 rounded-lg border p-2 text-left transition-colors',
                                            selected
                                                ? 'border-primary bg-primary/5 ring-primary/20 ring-1'
                                                : 'border-border hover:bg-muted/50',
                                        )}
                                    >
                                        <div
                                            aria-hidden="true"
                                            className="border-border flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md border shadow-xs"
                                        >
                                            <span
                                                className="h-full w-1/3"
                                                style={{
                                                    backgroundColor:
                                                        preset.swatch[0],
                                                }}
                                            />
                                            <span
                                                className="h-full w-1/3"
                                                style={{
                                                    backgroundColor:
                                                        preset.swatch[1],
                                                }}
                                            />
                                            <span
                                                className="h-full w-1/3"
                                                style={{
                                                    backgroundColor:
                                                        preset.swatch[2],
                                                }}
                                            />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1 truncate text-xs font-medium">
                                                <Sparkles
                                                    className="text-muted-foreground h-3 w-3 shrink-0"
                                                    aria-hidden="true"
                                                />
                                                <span className="truncate">
                                                    {preset.label}
                                                </span>
                                            </div>
                                            <div className="text-muted-foreground truncate text-[10px]">
                                                {preset.description}
                                            </div>
                                        </div>
                                        {selected && (
                                            <Check
                                                className="text-primary h-3.5 w-3.5 shrink-0"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* 2. Base Color Palette (Light & Dark coordinated — 10 palettes) */}
                    <section>
                        <SectionHeading
                            title="Base Palette"
                            badge={
                                resolvedAppearance === 'dark' ? 'Dark' : 'Light'
                            }
                            showReset={preferences.palette !== defaults.palette}
                            onReset={() =>
                                updatePreferences({ palette: defaults.palette })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Color palette"
                            className={cn(
                                'grid grid-cols-2 gap-2',
                                isPage && 'sm:grid-cols-3',
                            )}
                        >
                            {palettes.map((palette) => {
                                const selected =
                                    preferences.palette === palette.key;
                                const chips =
                                    resolvedAppearance === 'dark'
                                        ? palette.swatches.dark
                                        : palette.swatches.light;
                                return (
                                    <button
                                        key={palette.key}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() =>
                                            updatePreferences({
                                                palette: palette.key,
                                            })
                                        }
                                        className={cn(
                                            'flex cursor-pointer items-center gap-2.5 rounded-lg border p-2 text-left transition-colors',
                                            selected
                                                ? 'border-primary bg-primary/5 ring-primary/20 ring-1'
                                                : 'border-border hover:bg-muted/50',
                                        )}
                                    >
                                        <div
                                            aria-hidden="true"
                                            className="border-border flex h-7 w-7 shrink-0 overflow-hidden rounded-md border shadow-xs"
                                        >
                                            <span
                                                className="h-full w-1/3"
                                                style={{
                                                    backgroundColor: chips[0],
                                                }}
                                            />
                                            <span
                                                className="h-full w-1/3"
                                                style={{
                                                    backgroundColor: chips[1],
                                                }}
                                            />
                                            <span
                                                className="h-full w-1/3"
                                                style={{
                                                    backgroundColor: chips[2],
                                                }}
                                            />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-xs font-medium">
                                                {palette.label}
                                            </div>
                                            <div className="text-muted-foreground truncate text-[10px]">
                                                {palette.description}
                                            </div>
                                        </div>
                                        {selected && (
                                            <Check
                                                className="text-primary h-3.5 w-3.5 shrink-0"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* 3. Accent / Primary Color + Custom Hex Picker */}
                    <section>
                        <SectionHeading
                            title="Accent Color"
                            showReset={
                                preferences.colorPreset !== defaults.colorPreset
                            }
                            onReset={() =>
                                updatePreferences({
                                    colorPreset: defaults.colorPreset,
                                })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Accent color"
                            className={cn(
                                'grid grid-cols-3 gap-2',
                                isPage && 'sm:grid-cols-5',
                            )}
                        >
                            {colorPresets.map((preset) => {
                                const selected =
                                    preferences.colorPreset === preset.key;
                                return (
                                    <button
                                        key={preset.key}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() =>
                                            updatePreferences({
                                                colorPreset: preset.key,
                                            })
                                        }
                                        className={cn(
                                            'flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
                                            selected
                                                ? 'border-primary bg-primary/8 text-foreground'
                                                : 'border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                        )}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="border-foreground/15 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border"
                                            style={{
                                                backgroundColor: preset.swatch,
                                            }}
                                        >
                                            {selected && (
                                                <Check
                                                    className="h-2.5 w-2.5 text-white drop-shadow-xs"
                                                    strokeWidth={3}
                                                />
                                            )}
                                        </span>
                                        <span className="truncate">
                                            {preset.label}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Custom Hex Accent Color Picker */}
                        <div
                            className={cn(
                                'border-border bg-muted/20 mt-2.5 flex items-center gap-2 rounded-lg border p-2',
                                isPage && 'max-w-sm',
                            )}
                        >
                            <label
                                htmlFor={`${instanceId}-custom-accent-picker`}
                                className="border-foreground/15 relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border shadow-xs"
                                style={{
                                    backgroundColor: isHexColor(customHexInput)
                                        ? customHexInput
                                        : '#0ea5e9',
                                }}
                                title="Pick a custom accent color"
                            >
                                <input
                                    id={`${instanceId}-custom-accent-picker`}
                                    name="crud_custom_accent_picker"
                                    type="color"
                                    aria-label="Pick custom accent color"
                                    value={
                                        isHexColor(customHexInput)
                                            ? customHexInput
                                            : '#0ea5e9'
                                    }
                                    onChange={(e) => {
                                        const hex = e.target.value.toLowerCase();
                                        setCustomHexInput(hex);
                                        if (isHexColor(hex)) {
                                            updatePreferences({
                                                colorPreset: hex,
                                            });
                                        }
                                    }}
                                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                />
                            </label>
                            <div className="min-w-0 flex-1">
                                <label
                                    htmlFor={`${instanceId}-custom-accent-hex`}
                                    className="text-muted-foreground block text-[10px] leading-none font-medium"
                                >
                                    Custom Hex
                                </label>
                                <input
                                    id={`${instanceId}-custom-accent-hex`}
                                    name="crud_custom_accent_hex"
                                    type="text"
                                    maxLength={7}
                                    spellCheck={false}
                                    placeholder="#0ea5e9"
                                    value={customHexInput}
                                    onChange={(e) => {
                                        const raw = e.target.value.trim();
                                        const normalized =
                                            raw && !raw.startsWith('#')
                                                ? `#${raw}`
                                                : raw;
                                        setCustomHexInput(normalized);
                                        if (isHexColor(normalized)) {
                                            updatePreferences({
                                                colorPreset:
                                                    normalized.toLowerCase(),
                                            });
                                        }
                                    }}
                                    className="text-foreground placeholder:text-muted-foreground mt-0.5 w-full bg-transparent font-mono text-xs uppercase outline-none"
                                />
                            </div>
                            {isCustomHex && (
                                <span
                                    className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold shadow-xs"
                                    style={{
                                        backgroundColor:
                                            preferences.colorPreset.toLowerCase(),
                                        color: contrastingForegroundForHex(
                                            preferences.colorPreset,
                                        ),
                                    }}
                                >
                                    Active
                                </span>
                            )}
                        </div>
                    </section>

                    {/* 4. Sidebar Color / Theme + Custom Sidebar Hex Picker */}
                    <section>
                        <SectionHeading
                            title="Sidebar Color"
                            showReset={
                                preferences.sidebarTheme !==
                                defaults.sidebarTheme
                            }
                            onReset={() =>
                                updatePreferences({
                                    sidebarTheme: defaults.sidebarTheme,
                                })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Sidebar color theme"
                            className={cn(
                                'grid grid-cols-3 gap-2',
                                isPage && 'sm:grid-cols-5',
                            )}
                        >
                            {sidebarThemes.map((item) => {
                                const selected =
                                    preferences.sidebarTheme === item.key;
                                return (
                                    <button
                                        key={item.key}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() =>
                                            updatePreferences({
                                                sidebarTheme: item.key,
                                            })
                                        }
                                        className={cn(
                                            'flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
                                            selected
                                                ? 'border-primary bg-primary/8 text-foreground'
                                                : 'border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                        )}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="border-foreground/15 flex h-3.5 w-3.5 shrink-0 overflow-hidden rounded-full border"
                                        >
                                            <span
                                                className="h-full w-2/3"
                                                style={{
                                                    backgroundColor:
                                                        item.swatch,
                                                }}
                                            />
                                            <span
                                                className="h-full w-1/3"
                                                style={{
                                                    backgroundColor:
                                                        item.swatchAccent,
                                                }}
                                            />
                                        </span>
                                        <span className="truncate">
                                            {item.label}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Custom Hex Sidebar Color Picker */}
                        <div
                            className={cn(
                                'border-border bg-muted/20 mt-2.5 flex items-center gap-2 rounded-lg border p-2',
                                isPage && 'max-w-sm',
                            )}
                        >
                            <label
                                htmlFor={`${instanceId}-custom-sidebar-picker`}
                                className="border-foreground/15 relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border shadow-xs"
                                style={{
                                    backgroundColor: isHexColor(
                                        customSidebarHexInput,
                                    )
                                        ? customSidebarHexInput
                                        : '#0f172a',
                                }}
                                title="Pick a custom sidebar color"
                            >
                                <input
                                    id={`${instanceId}-custom-sidebar-picker`}
                                    name="crud_custom_sidebar_picker"
                                    type="color"
                                    aria-label="Pick custom sidebar color"
                                    value={
                                        isHexColor(customSidebarHexInput)
                                            ? customSidebarHexInput
                                            : '#0f172a'
                                    }
                                    onChange={(e) => {
                                        const hex = e.target.value.toLowerCase();
                                        setCustomSidebarHexInput(hex);
                                        if (isHexColor(hex)) {
                                            updatePreferences({
                                                sidebarTheme: hex,
                                            });
                                        }
                                    }}
                                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                />
                            </label>
                            <div className="min-w-0 flex-1">
                                <label
                                    htmlFor={`${instanceId}-custom-sidebar-hex`}
                                    className="text-muted-foreground block text-[10px] leading-none font-medium"
                                >
                                    Custom Sidebar Hex
                                </label>
                                <input
                                    id={`${instanceId}-custom-sidebar-hex`}
                                    name="crud_custom_sidebar_hex"
                                    type="text"
                                    maxLength={7}
                                    spellCheck={false}
                                    placeholder="#0f172a"
                                    value={customSidebarHexInput}
                                    onChange={(e) => {
                                        const raw = e.target.value.trim();
                                        const normalized =
                                            raw && !raw.startsWith('#')
                                                ? `#${raw}`
                                                : raw;
                                        setCustomSidebarHexInput(normalized);
                                        if (isHexColor(normalized)) {
                                            updatePreferences({
                                                sidebarTheme:
                                                    normalized.toLowerCase(),
                                            });
                                        }
                                    }}
                                    className="text-foreground placeholder:text-muted-foreground mt-0.5 w-full bg-transparent font-mono text-xs uppercase outline-none"
                                />
                            </div>
                            {isCustomSidebarHex && (
                                <span
                                    className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold shadow-xs"
                                    style={{
                                        backgroundColor:
                                            preferences.sidebarTheme.toLowerCase(),
                                        color: contrastingForegroundForHex(
                                            preferences.sidebarTheme,
                                        ),
                                    }}
                                >
                                    Active
                                </span>
                            )}
                        </div>
                    </section>

                    {/* 5. Border Radius */}
                    <section>
                        <SectionHeading
                            title="Radius"
                            showReset={preferences.radius !== defaults.radius}
                            onReset={() =>
                                updatePreferences({ radius: defaults.radius })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Border radius"
                            className={cn(
                                'grid grid-cols-4 gap-1.5',
                                isPage && 'max-w-lg sm:grid-cols-7',
                            )}
                        >
                            {radiusPresets.map((item) => {
                                const selected =
                                    preferences.radius === item.key;
                                return (
                                    <button
                                        key={item.key}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() =>
                                            updatePreferences({
                                                radius: item.key,
                                            })
                                        }
                                        className={cn(
                                            'flex cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                                            selected
                                                ? 'border-primary bg-primary/10 text-foreground'
                                                : 'border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                        )}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="h-3 w-3 shrink-0 border-t-2 border-l-2 border-current"
                                            style={{
                                                borderTopLeftRadius: `${Math.min(item.previewPx, 8)}px`,
                                            }}
                                        />
                                        <span>{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* 6 & 7. Body Font & Heading Font (searchable grouped pickers across all 33+ fonts) */}
                    <div
                        className={cn(
                            'grid grid-cols-1 gap-5',
                            isPage && 'sm:grid-cols-2',
                        )}
                    >
                        <section>
                            <SectionHeading
                                title="Body Font"
                                badge={`${fonts.length}`}
                                showReset={preferences.font !== defaults.font}
                                onReset={() =>
                                    updatePreferences({ font: defaults.font })
                                }
                            />
                            <FontPicker
                                fonts={fonts}
                                value={preferences.font}
                                onChange={(key) =>
                                    updatePreferences({ font: key })
                                }
                                kind="body"
                                ariaLabel="Body font family"
                            />
                        </section>

                        <section>
                            <SectionHeading
                                title="Heading Font"
                                showReset={
                                    preferences.headingFont !==
                                    defaults.headingFont
                                }
                                onReset={() =>
                                    updatePreferences({
                                        headingFont: defaults.headingFont,
                                    })
                                }
                            />
                            <FontPicker
                                fonts={fonts}
                                value={preferences.headingFont}
                                onChange={(key) =>
                                    updatePreferences({ headingFont: key })
                                }
                                kind="heading"
                                ariaLabel="Heading font family"
                            />
                        </section>
                    </div>

                    {/* 8. Menu Surface (Default / Translucent / Inverted / Inverted Glass) */}
                    <section>
                        <SectionHeading
                            title="Menu Surface"
                            showReset={
                                preferences.menuColor !== defaults.menuColor
                            }
                            onReset={() =>
                                updatePreferences({
                                    menuColor: defaults.menuColor,
                                })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Menu surface"
                            className={cn(
                                'grid grid-cols-2 gap-2',
                                isPage && 'sm:grid-cols-4',
                            )}
                        >
                            {MENU_COLOR_OPTIONS.map((item) => {
                                const selected =
                                    preferences.menuColor === item.value;
                                return (
                                    <button
                                        key={item.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() =>
                                            updatePreferences({
                                                menuColor: item.value,
                                            })
                                        }
                                        className={cn(
                                            'flex cursor-pointer items-center gap-2 rounded-lg border p-2 text-left transition-colors',
                                            selected
                                                ? 'border-primary bg-primary/5 ring-primary/20 ring-1'
                                                : 'border-border hover:bg-muted/50',
                                        )}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'h-5 w-5 shrink-0 rounded-sm border shadow-xs',
                                                item.previewClass,
                                            )}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-xs font-medium">
                                                {item.label}
                                            </div>
                                            <div className="text-muted-foreground truncate text-[10px]">
                                                {item.description}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* 9. Menu Accent (Subtle / Bold) */}
                    <section>
                        <SectionHeading
                            title="Menu Accent"
                            showReset={
                                preferences.menuAccent !== defaults.menuAccent
                            }
                            onReset={() =>
                                updatePreferences({
                                    menuAccent: defaults.menuAccent,
                                })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Menu accent"
                            className={cn(
                                'grid grid-cols-2 gap-2',
                                isPage && 'max-w-sm',
                            )}
                        >
                            {MENU_ACCENT_OPTIONS.map((item) => {
                                const selected =
                                    preferences.menuAccent === item.value;
                                return (
                                    <button
                                        key={item.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() =>
                                            updatePreferences({
                                                menuAccent: item.value,
                                            })
                                        }
                                        className={cn(
                                            'flex cursor-pointer items-center gap-2.5 rounded-lg border p-2 text-left transition-colors',
                                            selected
                                                ? 'border-primary bg-primary/5 ring-primary/20 ring-1'
                                                : 'border-border hover:bg-muted/50',
                                        )}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'h-5 w-5 shrink-0 rounded-sm border',
                                                item.value === 'bold'
                                                    ? 'bg-primary border-primary'
                                                    : 'bg-accent border-border',
                                            )}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-xs font-medium">
                                                {item.label}
                                            </div>
                                            <div className="text-muted-foreground truncate text-[10px]">
                                                {item.description}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* 10. UI Density (Compact / Comfortable / Spacious) */}
                    <section>
                        <SectionHeading
                            title="Density"
                            showReset={preferences.density !== defaults.density}
                            onReset={() =>
                                updatePreferences({ density: defaults.density })
                            }
                        />
                        <div
                            role="radiogroup"
                            aria-label="Interface density"
                            className={cn(
                                'grid grid-cols-3 gap-2',
                                isPage && 'max-w-md',
                            )}
                        >
                            {DENSITY_OPTIONS.map((item) => {
                                const selected =
                                    preferences.density === item.value;
                                return (
                                    <button
                                        key={item.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() =>
                                            updatePreferences({
                                                density: item.value,
                                            })
                                        }
                                        className={cn(
                                            'flex cursor-pointer flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors',
                                            selected
                                                ? 'border-primary bg-primary/5 ring-primary/20 ring-1'
                                                : 'border-border hover:bg-muted/50',
                                        )}
                                    >
                                        <span className="text-xs font-medium">
                                            {item.label}
                                        </span>
                                        <span className="text-muted-foreground text-[10px]">
                                            {item.description}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                </div>
            )}

            {!hideFooter && (
                <div className="border-t pt-4">
                    <ThemeSettingsFooter activeTab={resolvedTab} />
                </div>
            )}
        </div>
    );
}
