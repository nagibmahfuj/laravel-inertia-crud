<?php

namespace NagibMahfuj\Crud\Services;

use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Support\Facades\Gate;
use NagibMahfuj\Crud\Contracts\RoleResolver;
use NagibMahfuj\Crud\Contracts\ThemeStore;

/**
 * Manages Admin Shell theme governance (`global`, `locked`, `user`),
 * token allowlists, authorization, Inertia shared props, and zero-FOUC
 * `@crudTheme` Blade SSR `<head>` output.
 */
class ThemeService
{
    public const MODES = ['global', 'locked', 'user'];

    public const PALETTES = [
        'default',
        'zinc',
        'slate',
        'stone',
        'mauve',
        'mist',
        'ocean',
        'sage',
        'nord',
        'midnight',
    ];

    public const COLOR_PRESETS = [
        'default',
        'sky',
        'indigo',
        'emerald',
        'violet',
        'rose',
        'amber',
        'orange',
        'zinc',
    ];

    public const RADIUS_PRESETS = [
        'default',
        '0',
        '0px',
        '0.3rem',
        '0.5rem',
        '0.625rem',
        '0.75rem',
        '1rem',
    ];

    public const FONT_PRESETS = [
        'default',
        // Sans-serif (all ui.shadcn.com/create sans fonts + Plus Jakarta, Urbanist, Bricolage Grotesque)
        'geist',
        'inter',
        'urbanist',
        'bricolage-grotesque',
        'plus-jakarta',
        'dm-sans',
        'manrope',
        'figtree',
        'outfit',
        'space-grotesk',
        'instrument-sans',
        'public-sans',
        'nunito-sans',
        'noto-sans',
        'roboto',
        'raleway',
        'montserrat',
        'ibm-plex-sans',
        'source-sans-3',
        'oxanium',
        'system',
        // Serif (all ui.shadcn.com/create serif fonts + system serif)
        'playfair-display',
        'instrument-serif',
        'lora',
        'merriweather',
        'noto-serif',
        'roboto-slab',
        'eb-garamond',
        'serif',
        // Monospace (all ui.shadcn.com/create mono fonts + system mono)
        'jetbrains-mono',
        'geist-mono',
        'mono',
    ];

    public const SIDEBAR_VARIANTS = ['inset', 'floating', 'sidebar'];

    public const SIDEBAR_LAYOUTS = ['default', 'compact', 'full'];

    public const SIDEBAR_THEMES = ['default', 'dark', 'light', 'tinted', 'brand'];

    public const MENU_COLORS = ['default', 'translucent', 'inverted', 'inverted-translucent'];

    public const MENU_ACCENTS = ['subtle', 'bold'];

    public const DENSITIES = ['comfortable', 'compact', 'spacious'];

    public const DIRECTIONS = ['ltr', 'rtl'];

    /**
     * Curated Light & Dark OKLCH surface palettes (kept 1:1 with resources/js/lib/theme.ts).
     *
     * @var array<string, array{light: array<string, string>, dark: array<string, string>}>
     */
    protected const PALETTE_TOKENS = [
        'zinc' => [
            'light' => [
                '--background' => 'oklch(1 0 0)',
                '--foreground' => 'oklch(0.141 0.005 285.823)',
                '--card' => 'oklch(1 0 0)',
                '--card-foreground' => 'oklch(0.141 0.005 285.823)',
                '--popover' => 'oklch(1 0 0)',
                '--popover-foreground' => 'oklch(0.141 0.005 285.823)',
                '--secondary' => 'oklch(0.967 0.001 286.375)',
                '--secondary-foreground' => 'oklch(0.21 0.006 285.885)',
                '--muted' => 'oklch(0.967 0.001 286.375)',
                '--muted-foreground' => 'oklch(0.552 0.016 285.938)',
                '--accent' => 'oklch(0.967 0.001 286.375)',
                '--accent-foreground' => 'oklch(0.21 0.006 285.885)',
                '--border' => 'oklch(0.92 0.004 286.32)',
                '--input' => 'oklch(0.92 0.004 286.32)',
                '--sidebar' => 'oklch(0.985 0 0)',
                '--sidebar-foreground' => 'oklch(0.141 0.005 285.823)',
                '--sidebar-accent' => 'oklch(0.955 0.003 286.32)',
                '--sidebar-accent-foreground' => 'oklch(0.21 0.006 285.885)',
                '--sidebar-border' => 'oklch(0.92 0.004 286.32)',
            ],
            'dark' => [
                '--background' => 'oklch(0.141 0.005 285.823)',
                '--foreground' => 'oklch(0.985 0 0)',
                '--card' => 'oklch(0.178 0.006 285.885)',
                '--card-foreground' => 'oklch(0.985 0 0)',
                '--popover' => 'oklch(0.178 0.006 285.885)',
                '--popover-foreground' => 'oklch(0.985 0 0)',
                '--secondary' => 'oklch(0.245 0.006 286.033)',
                '--secondary-foreground' => 'oklch(0.985 0 0)',
                '--muted' => 'oklch(0.245 0.006 286.033)',
                '--muted-foreground' => 'oklch(0.705 0.015 286.067)',
                '--accent' => 'oklch(0.245 0.006 286.033)',
                '--accent-foreground' => 'oklch(0.985 0 0)',
                '--border' => 'oklch(0.278 0.006 286.033)',
                '--input' => 'oklch(0.278 0.006 286.033)',
                '--sidebar' => 'oklch(0.175 0.006 285.885)',
                '--sidebar-foreground' => 'oklch(0.985 0 0)',
                '--sidebar-accent' => 'oklch(0.245 0.006 286.033)',
                '--sidebar-accent-foreground' => 'oklch(0.985 0 0)',
                '--sidebar-border' => 'oklch(0.278 0.006 286.033)',
            ],
        ],
        'slate' => [
            'light' => [
                '--background' => 'oklch(0.992 0.003 247.858)',
                '--foreground' => 'oklch(0.129 0.042 264.695)',
                '--card' => 'oklch(1 0 0)',
                '--card-foreground' => 'oklch(0.129 0.042 264.695)',
                '--popover' => 'oklch(1 0 0)',
                '--popover-foreground' => 'oklch(0.129 0.042 264.695)',
                '--secondary' => 'oklch(0.962 0.008 247.896)',
                '--secondary-foreground' => 'oklch(0.208 0.042 265.755)',
                '--muted' => 'oklch(0.962 0.008 247.896)',
                '--muted-foreground' => 'oklch(0.554 0.046 257.417)',
                '--accent' => 'oklch(0.952 0.012 247.896)',
                '--accent-foreground' => 'oklch(0.208 0.042 265.755)',
                '--border' => 'oklch(0.912 0.014 255.508)',
                '--input' => 'oklch(0.912 0.014 255.508)',
                '--sidebar' => 'oklch(0.968 0.008 247.896)',
                '--sidebar-foreground' => 'oklch(0.129 0.042 264.695)',
                '--sidebar-accent' => 'oklch(0.928 0.014 255.508)',
                '--sidebar-accent-foreground' => 'oklch(0.208 0.042 265.755)',
                '--sidebar-border' => 'oklch(0.902 0.016 255.508)',
            ],
            'dark' => [
                '--background' => 'oklch(0.129 0.042 264.695)',
                '--foreground' => 'oklch(0.984 0.003 247.858)',
                '--card' => 'oklch(0.172 0.042 264.695)',
                '--card-foreground' => 'oklch(0.984 0.003 247.858)',
                '--popover' => 'oklch(0.172 0.042 264.695)',
                '--popover-foreground' => 'oklch(0.984 0.003 247.858)',
                '--secondary' => 'oklch(0.245 0.04 260.031)',
                '--secondary-foreground' => 'oklch(0.984 0.003 247.858)',
                '--muted' => 'oklch(0.245 0.04 260.031)',
                '--muted-foreground' => 'oklch(0.704 0.04 256.788)',
                '--accent' => 'oklch(0.245 0.04 260.031)',
                '--accent-foreground' => 'oklch(0.984 0.003 247.858)',
                '--border' => 'oklch(0.285 0.04 260.031)',
                '--input' => 'oklch(0.285 0.04 260.031)',
                '--sidebar' => 'oklch(0.168 0.042 264.695)',
                '--sidebar-foreground' => 'oklch(0.984 0.003 247.858)',
                '--sidebar-accent' => 'oklch(0.245 0.04 260.031)',
                '--sidebar-accent-foreground' => 'oklch(0.984 0.003 247.858)',
                '--sidebar-border' => 'oklch(0.285 0.04 260.031)',
            ],
        ],
        'stone' => [
            'light' => [
                '--background' => 'oklch(0.99 0.004 80)',
                '--foreground' => 'oklch(0.147 0.006 49.25)',
                '--card' => 'oklch(0.997 0.002 80)',
                '--card-foreground' => 'oklch(0.147 0.006 49.25)',
                '--popover' => 'oklch(0.997 0.002 80)',
                '--popover-foreground' => 'oklch(0.147 0.006 49.25)',
                '--secondary' => 'oklch(0.958 0.007 75)',
                '--secondary-foreground' => 'oklch(0.216 0.008 56.043)',
                '--muted' => 'oklch(0.958 0.007 75)',
                '--muted-foreground' => 'oklch(0.553 0.013 58.071)',
                '--accent' => 'oklch(0.945 0.009 75)',
                '--accent-foreground' => 'oklch(0.216 0.008 56.043)',
                '--border' => 'oklch(0.908 0.009 72)',
                '--input' => 'oklch(0.908 0.009 72)',
                '--sidebar' => 'oklch(0.965 0.007 78)',
                '--sidebar-foreground' => 'oklch(0.147 0.006 49.25)',
                '--sidebar-accent' => 'oklch(0.93 0.01 75)',
                '--sidebar-accent-foreground' => 'oklch(0.216 0.008 56.043)',
                '--sidebar-border' => 'oklch(0.90 0.01 72)',
            ],
            'dark' => [
                '--background' => 'oklch(0.147 0.006 49.25)',
                '--foreground' => 'oklch(0.985 0.002 75)',
                '--card' => 'oklch(0.185 0.007 52)',
                '--card-foreground' => 'oklch(0.985 0.002 75)',
                '--popover' => 'oklch(0.185 0.007 52)',
                '--popover-foreground' => 'oklch(0.985 0.002 75)',
                '--secondary' => 'oklch(0.25 0.009 55)',
                '--secondary-foreground' => 'oklch(0.985 0.002 75)',
                '--muted' => 'oklch(0.25 0.009 55)',
                '--muted-foreground' => 'oklch(0.709 0.01 56.259)',
                '--accent' => 'oklch(0.25 0.009 55)',
                '--accent-foreground' => 'oklch(0.985 0.002 75)',
                '--border' => 'oklch(0.285 0.01 55)',
                '--input' => 'oklch(0.285 0.01 55)',
                '--sidebar' => 'oklch(0.182 0.007 52)',
                '--sidebar-foreground' => 'oklch(0.985 0.002 75)',
                '--sidebar-accent' => 'oklch(0.25 0.009 55)',
                '--sidebar-accent-foreground' => 'oklch(0.985 0.002 75)',
                '--sidebar-border' => 'oklch(0.285 0.01 55)',
            ],
        ],
        'mauve' => [
            'light' => [
                '--background' => 'oklch(0.99 0.004 320)',
                '--foreground' => 'oklch(0.16 0.016 320)',
                '--card' => 'oklch(1 0 0)',
                '--card-foreground' => 'oklch(0.16 0.016 320)',
                '--popover' => 'oklch(1 0 0)',
                '--popover-foreground' => 'oklch(0.16 0.016 320)',
                '--secondary' => 'oklch(0.958 0.01 320)',
                '--secondary-foreground' => 'oklch(0.22 0.022 320)',
                '--muted' => 'oklch(0.958 0.01 320)',
                '--muted-foreground' => 'oklch(0.52 0.024 320)',
                '--accent' => 'oklch(0.945 0.014 320)',
                '--accent-foreground' => 'oklch(0.22 0.022 320)',
                '--border' => 'oklch(0.905 0.012 320)',
                '--input' => 'oklch(0.905 0.012 320)',
                '--sidebar' => 'oklch(0.965 0.01 320)',
                '--sidebar-foreground' => 'oklch(0.16 0.016 320)',
                '--sidebar-accent' => 'oklch(0.928 0.015 320)',
                '--sidebar-accent-foreground' => 'oklch(0.22 0.022 320)',
                '--sidebar-border' => 'oklch(0.895 0.014 320)',
            ],
            'dark' => [
                '--background' => 'oklch(0.15 0.016 320)',
                '--foreground' => 'oklch(0.98 0.004 320)',
                '--card' => 'oklch(0.188 0.018 320)',
                '--card-foreground' => 'oklch(0.98 0.004 320)',
                '--popover' => 'oklch(0.188 0.018 320)',
                '--popover-foreground' => 'oklch(0.98 0.004 320)',
                '--secondary' => 'oklch(0.25 0.02 320)',
                '--secondary-foreground' => 'oklch(0.98 0.004 320)',
                '--muted' => 'oklch(0.25 0.02 320)',
                '--muted-foreground' => 'oklch(0.715 0.02 320)',
                '--accent' => 'oklch(0.25 0.02 320)',
                '--accent-foreground' => 'oklch(0.98 0.004 320)',
                '--border' => 'oklch(0.29 0.022 320)',
                '--input' => 'oklch(0.29 0.022 320)',
                '--sidebar' => 'oklch(0.182 0.018 320)',
                '--sidebar-foreground' => 'oklch(0.98 0.004 320)',
                '--sidebar-accent' => 'oklch(0.25 0.02 320)',
                '--sidebar-accent-foreground' => 'oklch(0.98 0.004 320)',
                '--sidebar-border' => 'oklch(0.29 0.022 320)',
            ],
        ],
        'mist' => [
            'light' => [
                '--background' => 'oklch(0.992 0.003 215)',
                '--foreground' => 'oklch(0.155 0.015 215)',
                '--card' => 'oklch(1 0 0)',
                '--card-foreground' => 'oklch(0.155 0.015 215)',
                '--popover' => 'oklch(1 0 0)',
                '--popover-foreground' => 'oklch(0.155 0.015 215)',
                '--secondary' => 'oklch(0.96 0.008 215)',
                '--secondary-foreground' => 'oklch(0.215 0.02 215)',
                '--muted' => 'oklch(0.96 0.008 215)',
                '--muted-foreground' => 'oklch(0.525 0.02 215)',
                '--accent' => 'oklch(0.948 0.01 215)',
                '--accent-foreground' => 'oklch(0.215 0.02 215)',
                '--border' => 'oklch(0.908 0.01 215)',
                '--input' => 'oklch(0.908 0.01 215)',
                '--sidebar' => 'oklch(0.968 0.007 215)',
                '--sidebar-foreground' => 'oklch(0.155 0.015 215)',
                '--sidebar-accent' => 'oklch(0.932 0.012 215)',
                '--sidebar-accent-foreground' => 'oklch(0.215 0.02 215)',
                '--sidebar-border' => 'oklch(0.898 0.012 215)',
            ],
            'dark' => [
                '--background' => 'oklch(0.145 0.014 215)',
                '--foreground' => 'oklch(0.98 0.004 215)',
                '--card' => 'oklch(0.182 0.016 215)',
                '--card-foreground' => 'oklch(0.98 0.004 215)',
                '--popover' => 'oklch(0.182 0.016 215)',
                '--popover-foreground' => 'oklch(0.98 0.004 215)',
                '--secondary' => 'oklch(0.246 0.018 215)',
                '--secondary-foreground' => 'oklch(0.98 0.004 215)',
                '--muted' => 'oklch(0.246 0.018 215)',
                '--muted-foreground' => 'oklch(0.71 0.018 215)',
                '--accent' => 'oklch(0.246 0.018 215)',
                '--accent-foreground' => 'oklch(0.98 0.004 215)',
                '--border' => 'oklch(0.285 0.02 215)',
                '--input' => 'oklch(0.285 0.02 215)',
                '--sidebar' => 'oklch(0.176 0.016 215)',
                '--sidebar-foreground' => 'oklch(0.98 0.004 215)',
                '--sidebar-accent' => 'oklch(0.246 0.018 215)',
                '--sidebar-accent-foreground' => 'oklch(0.98 0.004 215)',
                '--sidebar-border' => 'oklch(0.285 0.02 215)',
            ],
        ],
        'ocean' => [
            'light' => [
                '--background' => 'oklch(0.99 0.006 225)',
                '--foreground' => 'oklch(0.16 0.032 232)',
                '--card' => 'oklch(1 0 0)',
                '--card-foreground' => 'oklch(0.16 0.032 232)',
                '--popover' => 'oklch(1 0 0)',
                '--popover-foreground' => 'oklch(0.16 0.032 232)',
                '--secondary' => 'oklch(0.955 0.015 225)',
                '--secondary-foreground' => 'oklch(0.22 0.04 232)',
                '--muted' => 'oklch(0.955 0.015 225)',
                '--muted-foreground' => 'oklch(0.51 0.04 230)',
                '--accent' => 'oklch(0.94 0.02 225)',
                '--accent-foreground' => 'oklch(0.22 0.04 232)',
                '--border' => 'oklch(0.90 0.018 225)',
                '--input' => 'oklch(0.90 0.018 225)',
                '--sidebar' => 'oklch(0.962 0.014 225)',
                '--sidebar-foreground' => 'oklch(0.16 0.032 232)',
                '--sidebar-accent' => 'oklch(0.92 0.022 225)',
                '--sidebar-accent-foreground' => 'oklch(0.22 0.04 232)',
                '--sidebar-border' => 'oklch(0.89 0.02 225)',
            ],
            'dark' => [
                '--background' => 'oklch(0.142 0.03 232)',
                '--foreground' => 'oklch(0.975 0.008 225)',
                '--card' => 'oklch(0.18 0.032 232)',
                '--card-foreground' => 'oklch(0.975 0.008 225)',
                '--popover' => 'oklch(0.18 0.032 232)',
                '--popover-foreground' => 'oklch(0.975 0.008 225)',
                '--secondary' => 'oklch(0.245 0.035 232)',
                '--secondary-foreground' => 'oklch(0.975 0.008 225)',
                '--muted' => 'oklch(0.245 0.035 232)',
                '--muted-foreground' => 'oklch(0.71 0.035 228)',
                '--accent' => 'oklch(0.245 0.035 232)',
                '--accent-foreground' => 'oklch(0.975 0.008 225)',
                '--border' => 'oklch(0.285 0.036 232)',
                '--input' => 'oklch(0.285 0.036 232)',
                '--sidebar' => 'oklch(0.175 0.032 232)',
                '--sidebar-foreground' => 'oklch(0.975 0.008 225)',
                '--sidebar-accent' => 'oklch(0.245 0.035 232)',
                '--sidebar-accent-foreground' => 'oklch(0.975 0.008 225)',
                '--sidebar-border' => 'oklch(0.285 0.036 232)',
            ],
        ],
        'sage' => [
            'light' => [
                '--background' => 'oklch(0.99 0.005 155)',
                '--foreground' => 'oklch(0.16 0.024 162)',
                '--card' => 'oklch(1 0 0)',
                '--card-foreground' => 'oklch(0.16 0.024 162)',
                '--popover' => 'oklch(1 0 0)',
                '--popover-foreground' => 'oklch(0.16 0.024 162)',
                '--secondary' => 'oklch(0.955 0.014 155)',
                '--secondary-foreground' => 'oklch(0.22 0.032 162)',
                '--muted' => 'oklch(0.955 0.014 155)',
                '--muted-foreground' => 'oklch(0.50 0.03 160)',
                '--accent' => 'oklch(0.94 0.018 155)',
                '--accent-foreground' => 'oklch(0.22 0.032 162)',
                '--border' => 'oklch(0.902 0.016 155)',
                '--input' => 'oklch(0.902 0.016 155)',
                '--sidebar' => 'oklch(0.962 0.012 155)',
                '--sidebar-foreground' => 'oklch(0.16 0.024 162)',
                '--sidebar-accent' => 'oklch(0.922 0.02 155)',
                '--sidebar-accent-foreground' => 'oklch(0.22 0.032 162)',
                '--sidebar-border' => 'oklch(0.892 0.018 155)',
            ],
            'dark' => [
                '--background' => 'oklch(0.146 0.02 162)',
                '--foreground' => 'oklch(0.978 0.006 155)',
                '--card' => 'oklch(0.184 0.022 162)',
                '--card-foreground' => 'oklch(0.978 0.006 155)',
                '--popover' => 'oklch(0.184 0.022 162)',
                '--popover-foreground' => 'oklch(0.978 0.006 155)',
                '--secondary' => 'oklch(0.246 0.024 162)',
                '--secondary-foreground' => 'oklch(0.978 0.006 155)',
                '--muted' => 'oklch(0.246 0.024 162)',
                '--muted-foreground' => 'oklch(0.71 0.026 158)',
                '--accent' => 'oklch(0.246 0.024 162)',
                '--accent-foreground' => 'oklch(0.978 0.006 155)',
                '--border' => 'oklch(0.286 0.026 162)',
                '--input' => 'oklch(0.286 0.026 162)',
                '--sidebar' => 'oklch(0.178 0.022 162)',
                '--sidebar-foreground' => 'oklch(0.978 0.006 155)',
                '--sidebar-accent' => 'oklch(0.246 0.024 162)',
                '--sidebar-accent-foreground' => 'oklch(0.978 0.006 155)',
                '--sidebar-border' => 'oklch(0.286 0.026 162)',
            ],
        ],
        'nord' => [
            'light' => [
                '--background' => 'oklch(0.98 0.008 248)',
                '--foreground' => 'oklch(0.24 0.022 256)',
                '--card' => 'oklch(0.995 0.004 248)',
                '--card-foreground' => 'oklch(0.24 0.022 256)',
                '--popover' => 'oklch(0.995 0.004 248)',
                '--popover-foreground' => 'oklch(0.24 0.022 256)',
                '--secondary' => 'oklch(0.945 0.012 248)',
                '--secondary-foreground' => 'oklch(0.27 0.025 256)',
                '--muted' => 'oklch(0.945 0.012 248)',
                '--muted-foreground' => 'oklch(0.50 0.028 254)',
                '--accent' => 'oklch(0.928 0.016 248)',
                '--accent-foreground' => 'oklch(0.27 0.025 256)',
                '--border' => 'oklch(0.89 0.016 248)',
                '--input' => 'oklch(0.89 0.016 248)',
                '--sidebar' => 'oklch(0.955 0.012 248)',
                '--sidebar-foreground' => 'oklch(0.24 0.022 256)',
                '--sidebar-accent' => 'oklch(0.915 0.018 248)',
                '--sidebar-accent-foreground' => 'oklch(0.27 0.025 256)',
                '--sidebar-border' => 'oklch(0.88 0.018 248)',
            ],
            'dark' => [
                '--background' => 'oklch(0.22 0.022 256)',
                '--foreground' => 'oklch(0.95 0.01 248)',
                '--card' => 'oklch(0.258 0.024 256)',
                '--card-foreground' => 'oklch(0.95 0.01 248)',
                '--popover' => 'oklch(0.258 0.024 256)',
                '--popover-foreground' => 'oklch(0.95 0.01 248)',
                '--secondary' => 'oklch(0.31 0.026 256)',
                '--secondary-foreground' => 'oklch(0.95 0.01 248)',
                '--muted' => 'oklch(0.31 0.026 256)',
                '--muted-foreground' => 'oklch(0.76 0.022 252)',
                '--accent' => 'oklch(0.31 0.026 256)',
                '--accent-foreground' => 'oklch(0.95 0.01 248)',
                '--border' => 'oklch(0.35 0.028 256)',
                '--input' => 'oklch(0.35 0.028 256)',
                '--sidebar' => 'oklch(0.248 0.024 256)',
                '--sidebar-foreground' => 'oklch(0.95 0.01 248)',
                '--sidebar-accent' => 'oklch(0.31 0.026 256)',
                '--sidebar-accent-foreground' => 'oklch(0.95 0.01 248)',
                '--sidebar-border' => 'oklch(0.35 0.028 256)',
            ],
        ],
        'midnight' => [
            'light' => [
                '--background' => 'oklch(0.992 0.005 275)',
                '--foreground' => 'oklch(0.15 0.032 275)',
                '--card' => 'oklch(1 0 0)',
                '--card-foreground' => 'oklch(0.15 0.032 275)',
                '--popover' => 'oklch(1 0 0)',
                '--popover-foreground' => 'oklch(0.15 0.032 275)',
                '--secondary' => 'oklch(0.955 0.014 275)',
                '--secondary-foreground' => 'oklch(0.22 0.04 275)',
                '--muted' => 'oklch(0.955 0.014 275)',
                '--muted-foreground' => 'oklch(0.51 0.038 275)',
                '--accent' => 'oklch(0.942 0.018 275)',
                '--accent-foreground' => 'oklch(0.22 0.04 275)',
                '--border' => 'oklch(0.902 0.016 275)',
                '--input' => 'oklch(0.902 0.016 275)',
                '--sidebar' => 'oklch(0.964 0.012 275)',
                '--sidebar-foreground' => 'oklch(0.15 0.032 275)',
                '--sidebar-accent' => 'oklch(0.925 0.02 275)',
                '--sidebar-accent-foreground' => 'oklch(0.22 0.04 275)',
                '--sidebar-border' => 'oklch(0.892 0.018 275)',
            ],
            'dark' => [
                '--background' => 'oklch(0.105 0.022 275)',
                '--foreground' => 'oklch(0.978 0.006 275)',
                '--card' => 'oklch(0.148 0.026 275)',
                '--card-foreground' => 'oklch(0.978 0.006 275)',
                '--popover' => 'oklch(0.148 0.026 275)',
                '--popover-foreground' => 'oklch(0.978 0.006 275)',
                '--secondary' => 'oklch(0.215 0.03 275)',
                '--secondary-foreground' => 'oklch(0.978 0.006 275)',
                '--muted' => 'oklch(0.215 0.03 275)',
                '--muted-foreground' => 'oklch(0.71 0.032 275)',
                '--accent' => 'oklch(0.215 0.03 275)',
                '--accent-foreground' => 'oklch(0.978 0.006 275)',
                '--border' => 'oklch(0.255 0.032 275)',
                '--input' => 'oklch(0.255 0.032 275)',
                '--sidebar' => 'oklch(0.142 0.026 275)',
                '--sidebar-foreground' => 'oklch(0.978 0.006 275)',
                '--sidebar-accent' => 'oklch(0.215 0.03 275)',
                '--sidebar-accent-foreground' => 'oklch(0.978 0.006 275)',
                '--sidebar-border' => 'oklch(0.255 0.032 275)',
            ],
        ],
    ];

    /**
     * Independent WCAG-AA primary accent color pairs (light & dark).
     *
     * @var array<string, array{light: array{primary: string, foreground: string}, dark: array{primary: string, foreground: string}}>
     */
    protected const ACCENT_TOKENS = [
        'sky' => [
            'light' => ['primary' => 'oklch(0.54 0.155 242)', 'foreground' => 'oklch(0.985 0 0)'],
            'dark'  => ['primary' => 'oklch(0.68 0.16 237)',  'foreground' => 'oklch(0.14 0.02 242)'],
        ],
        'indigo' => [
            'light' => ['primary' => 'oklch(0.51 0.21 264)',  'foreground' => 'oklch(0.985 0 0)'],
            'dark'  => ['primary' => 'oklch(0.62 0.20 264)',  'foreground' => 'oklch(0.985 0 0)'],
        ],
        'emerald' => [
            'light' => ['primary' => 'oklch(0.52 0.14 162)',  'foreground' => 'oklch(0.985 0 0)'],
            'dark'  => ['primary' => 'oklch(0.69 0.16 162)',  'foreground' => 'oklch(0.14 0.03 162)'],
        ],
        'violet' => [
            'light' => ['primary' => 'oklch(0.52 0.22 293)',  'foreground' => 'oklch(0.985 0 0)'],
            'dark'  => ['primary' => 'oklch(0.65 0.21 293)',  'foreground' => 'oklch(0.985 0 0)'],
        ],
        'rose' => [
            'light' => ['primary' => 'oklch(0.55 0.22 15)',   'foreground' => 'oklch(0.985 0 0)'],
            'dark'  => ['primary' => 'oklch(0.65 0.21 16)',   'foreground' => 'oklch(0.985 0 0)'],
        ],
        'amber' => [
            'light' => ['primary' => 'oklch(0.66 0.17 65)',   'foreground' => 'oklch(0.145 0 0)'],
            'dark'  => ['primary' => 'oklch(0.76 0.17 70)',   'foreground' => 'oklch(0.145 0 0)'],
        ],
        'orange' => [
            'light' => ['primary' => 'oklch(0.58 0.20 38)',   'foreground' => 'oklch(0.985 0 0)'],
            'dark'  => ['primary' => 'oklch(0.70 0.19 42)',   'foreground' => 'oklch(0.145 0 0)'],
        ],
        'zinc' => [
            'light' => ['primary' => 'oklch(0.21 0.006 286)', 'foreground' => 'oklch(0.985 0 0)'],
            'dark'  => ['primary' => 'oklch(0.92 0.004 286)', 'foreground' => 'oklch(0.145 0 0)'],
        ],
    ];

    /**
     * Font stack definitions and optional privacy-friendly Bunny Fonts stylesheets.
     *
     * @var array<string, array{stack: string, url: ?string}>
     */
    protected const FONT_TOKENS = [
        // Sans-serif
        'geist' => [
            'stack' => "'Geist', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=geist:400,500,600,700&display=swap',
        ],
        'inter' => [
            'stack' => "'Inter', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=inter:400,500,600,700&display=swap',
        ],
        'urbanist' => [
            'stack' => "'Urbanist', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=urbanist:400,500,600,700&display=swap',
        ],
        'bricolage-grotesque' => [
            'stack' => "'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=bricolage-grotesque:400,500,600,700&display=swap',
        ],
        'plus-jakarta' => [
            'stack' => "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=plus-jakarta-sans:400,500,600,700&display=swap',
        ],
        'dm-sans' => [
            'stack' => "'DM Sans', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=dm-sans:400,500,600,700&display=swap',
        ],
        'manrope' => [
            'stack' => "'Manrope', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=manrope:400,500,600,700&display=swap',
        ],
        'figtree' => [
            'stack' => "'Figtree', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=figtree:400,500,600,700&display=swap',
        ],
        'outfit' => [
            'stack' => "'Outfit', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=outfit:400,500,600,700&display=swap',
        ],
        'space-grotesk' => [
            'stack' => "'Space Grotesk', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=space-grotesk:400,500,600,700&display=swap',
        ],
        'instrument-sans' => [
            'stack' => "'Instrument Sans', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=instrument-sans:400,500,600,700&display=swap',
        ],
        'public-sans' => [
            'stack' => "'Public Sans', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=public-sans:400,500,600,700&display=swap',
        ],
        'nunito-sans' => [
            'stack' => "'Nunito Sans', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=nunito-sans:400,500,600,700&display=swap',
        ],
        'noto-sans' => [
            'stack' => "'Noto Sans', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=noto-sans:400,500,600,700&display=swap',
        ],
        'roboto' => [
            'stack' => "'Roboto', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=roboto:400,500,700&display=swap',
        ],
        'raleway' => [
            'stack' => "'Raleway', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=raleway:400,500,600,700&display=swap',
        ],
        'montserrat' => [
            'stack' => "'Montserrat', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=montserrat:400,500,600,700&display=swap',
        ],
        'ibm-plex-sans' => [
            'stack' => "'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=ibm-plex-sans:400,500,600,700&display=swap',
        ],
        'source-sans-3' => [
            'stack' => "'Source Sans 3', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=source-sans-3:400,500,600,700&display=swap',
        ],
        'oxanium' => [
            'stack' => "'Oxanium', ui-sans-serif, system-ui, sans-serif",
            'url'   => 'https://fonts.bunny.net/css?family=oxanium:400,500,600,700&display=swap',
        ],
        'system' => [
            'stack' => 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            'url'   => null,
        ],
        // Serif
        'playfair-display' => [
            'stack' => "'Playfair Display', ui-serif, Georgia, serif",
            'url'   => 'https://fonts.bunny.net/css?family=playfair-display:400,500,600,700&display=swap',
        ],
        'instrument-serif' => [
            'stack' => "'Instrument Serif', ui-serif, Georgia, serif",
            'url'   => 'https://fonts.bunny.net/css?family=instrument-serif:400&display=swap',
        ],
        'lora' => [
            'stack' => "'Lora', ui-serif, Georgia, serif",
            'url'   => 'https://fonts.bunny.net/css?family=lora:400,500,600,700&display=swap',
        ],
        'merriweather' => [
            'stack' => "'Merriweather', ui-serif, Georgia, serif",
            'url'   => 'https://fonts.bunny.net/css?family=merriweather:400,700&display=swap',
        ],
        'noto-serif' => [
            'stack' => "'Noto Serif', ui-serif, Georgia, serif",
            'url'   => 'https://fonts.bunny.net/css?family=noto-serif:400,500,600,700&display=swap',
        ],
        'roboto-slab' => [
            'stack' => "'Roboto Slab', ui-serif, Georgia, serif",
            'url'   => 'https://fonts.bunny.net/css?family=roboto-slab:400,500,600,700&display=swap',
        ],
        'eb-garamond' => [
            'stack' => "'EB Garamond', ui-serif, Georgia, serif",
            'url'   => 'https://fonts.bunny.net/css?family=eb-garamond:400,500,600,700&display=swap',
        ],
        'serif' => [
            'stack' => 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
            'url'   => null,
        ],
        // Monospace
        'jetbrains-mono' => [
            'stack' => "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
            'url'   => 'https://fonts.bunny.net/css?family=jetbrains-mono:400,500,600,700&display=swap',
        ],
        'geist-mono' => [
            'stack' => "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
            'url'   => 'https://fonts.bunny.net/css?family=geist-mono:400,500,600,700&display=swap',
        ],
        'mono' => [
            'stack' => 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            'url'   => null,
        ],
    ];

    public function __construct(
        protected ThemeStore $store,
        protected RoleResolver $roles,
    ) {
    }

    /**
     * Active governance mode: 'global' | 'locked' | 'user'.
     */
    public function mode(): string
    {
        $raw = strtolower((string) config('crud.theme.mode', 'global'));

        return in_array($raw, self::MODES, true) ? $raw : 'global';
    }

    /**
     * Whether the given user is allowed to customize & save the global theme.
     */
    public function canManage(?Authenticatable $user): bool
    {
        if (!config('crud.theme.enabled', true)) {
            return false;
        }

        $mode = $this->mode();
        if ($mode === 'locked') {
            return false;
        }

        if ($mode === 'user') {
            return true;
        }

        if (!$user) {
            return false;
        }

        $ability = config('crud.theme.manage_ability');
        if (is_string($ability) && $ability !== '') {
            return Gate::forUser($user)->allows($ability);
        }

        $allowedRoles = (array) config('crud.theme.manage_roles', ['super_admin']);
        if (empty($allowedRoles)) {
            return false;
        }

        return $this->roles->hasRole($user, $allowedRoles);
    }

    /**
     * Sanitized default theme preferences from config/crud.php (snake_case).
     *
     * @return array<string, string>
     */
    public function defaults(): array
    {
        $raw = (array) config('crud.theme.defaults', []);

        return $this->sanitize([
            'palette'         => $raw['palette'] ?? 'default',
            'color_preset'    => $raw['color_preset'] ?? ($raw['colorPreset'] ?? 'default'),
            'radius'          => $raw['radius'] ?? 'default',
            'font'            => $raw['font'] ?? 'default',
            'heading_font'    => $raw['heading_font'] ?? ($raw['headingFont'] ?? 'default'),
            'sidebar_variant' => $raw['sidebar_variant'] ?? ($raw['sidebarVariant'] ?? 'inset'),
            'sidebar_layout'  => $raw['sidebar_layout'] ?? ($raw['sidebarLayout'] ?? 'default'),
            'sidebar_theme'   => $raw['sidebar_theme'] ?? ($raw['sidebarTheme'] ?? 'default'),
            'menu_color'      => $raw['menu_color'] ?? ($raw['menuColor'] ?? 'default'),
            'menu_accent'     => $raw['menu_accent'] ?? ($raw['menuAccent'] ?? 'subtle'),
            'density'         => $raw['density'] ?? 'comfortable',
            'dir'             => $raw['dir'] ?? 'ltr',
        ]);
    }

    /**
     * Effective server-side theme preferences (defaults merged with stored global preset).
     *
     * @return array<string, string>
     */
    public function resolved(): array
    {
        $defaults = $this->defaults();

        if ($this->mode() !== 'global') {
            return $defaults;
        }

        $stored = $this->store->get();
        if (empty($stored)) {
            return $defaults;
        }

        return $this->sanitize(array_merge($defaults, $stored));
    }

    /**
     * Persist validated global theme overrides.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, string>
     */
    public function save(array $input): array
    {
        $normalized = $this->normalizeInputKeys($input);
        $merged     = $this->sanitize(array_merge($this->resolved(), $normalized));

        $this->store->put($merged);

        return $merged;
    }

    /**
     * Clear stored global theme overrides back to config defaults.
     *
     * @return array<string, string>
     */
    public function reset(): array
    {
        $this->store->forget();

        return $this->defaults();
    }

    /**
     * Validate a hex accent color (`#RRGGBB`).
     */
    public static function isHexColor(string $value): bool
    {
        return (bool) preg_match('/^#[0-9a-fA-F]{6}$/', $value);
    }

    /**
     * Check whether a color preset value is either a built-in preset key or a valid `#RRGGBB` hex color.
     */
    public static function isValidColorPreset(string $value): bool
    {
        return in_array($value, self::COLOR_PRESETS, true) || self::isHexColor($value);
    }

    /**
     * Check whether a sidebar theme value is a built-in preset key or a valid `#RRGGBB` hex color.
     */
    public static function isValidSidebarTheme(string $value): bool
    {
        return in_array($value, self::SIDEBAR_THEMES, true) || self::isHexColor($value);
    }

    /**
     * Build CSS custom properties for a given sidebar theme preset or `#RRGGBB` hex color.
     *
     * @return array<string, string>
     */
    protected static function sidebarThemeCssVars(string $sidebarTheme, bool $isDark): array
    {
        if ($sidebarTheme === 'default') {
            return [];
        }

        if ($sidebarTheme === 'dark') {
            return [
                '--sidebar'                    => 'oklch(0.165 0.014 260)',
                '--sidebar-foreground'         => 'oklch(0.96 0.004 260)',
                '--sidebar-primary'            => 'var(--primary)',
                '--sidebar-primary-foreground' => 'var(--primary-foreground)',
                '--sidebar-accent'             => 'oklch(0.245 0.018 260)',
                '--sidebar-accent-foreground'  => 'oklch(0.985 0 0)',
                '--sidebar-border'             => 'oklch(0.265 0.018 260)',
                '--sidebar-ring'               => 'var(--ring)',
            ];
        }

        if ($sidebarTheme === 'light') {
            return [
                '--sidebar'                    => 'oklch(0.99 0 0)',
                '--sidebar-foreground'         => 'oklch(0.16 0.008 260)',
                '--sidebar-primary'            => 'var(--primary)',
                '--sidebar-primary-foreground' => 'var(--primary-foreground)',
                '--sidebar-accent'             => 'oklch(0.945 0.005 260)',
                '--sidebar-accent-foreground'  => 'oklch(0.16 0.008 260)',
                '--sidebar-border'             => 'oklch(0.905 0.006 260)',
                '--sidebar-ring'               => 'var(--ring)',
            ];
        }

        if ($sidebarTheme === 'tinted') {
            $bgMix     = $isDark ? '14%' : '7%';
            $accentMix = $isDark ? '24%' : '14%';
            $borderMix = $isDark ? '28%' : '18%';

            return [
                '--sidebar'                    => "color-mix(in oklch, var(--primary) {$bgMix}, var(--background))",
                '--sidebar-foreground'         => 'var(--foreground)',
                '--sidebar-primary'            => 'var(--primary)',
                '--sidebar-primary-foreground' => 'var(--primary-foreground)',
                '--sidebar-accent'             => "color-mix(in oklch, var(--primary) {$accentMix}, var(--background))",
                '--sidebar-accent-foreground'  => 'var(--foreground)',
                '--sidebar-border'             => "color-mix(in oklch, var(--primary) {$borderMix}, var(--border))",
                '--sidebar-ring'               => 'var(--ring)',
            ];
        }

        if ($sidebarTheme === 'brand') {
            return [
                '--sidebar'                    => 'var(--primary)',
                '--sidebar-foreground'         => 'var(--primary-foreground)',
                '--sidebar-primary'            => 'var(--primary-foreground)',
                '--sidebar-primary-foreground' => 'var(--primary)',
                '--sidebar-accent'             => 'color-mix(in oklch, var(--primary-foreground) 16%, transparent)',
                '--sidebar-accent-foreground'  => 'var(--primary-foreground)',
                '--sidebar-border'             => 'color-mix(in oklch, var(--primary-foreground) 18%, transparent)',
                '--sidebar-ring'               => 'var(--primary-foreground)',
            ];
        }

        if (self::isHexColor($sidebarTheme)) {
            $hex = strtolower($sidebarTheme);
            $fg  = self::contrastingForegroundForHex($hex);

            return [
                '--sidebar'                    => $hex,
                '--sidebar-foreground'         => $fg,
                '--sidebar-primary'            => $fg,
                '--sidebar-primary-foreground' => $hex,
                '--sidebar-accent'             => "color-mix(in oklch, {$fg} 15%, {$hex})",
                '--sidebar-accent-foreground'  => $fg,
                '--sidebar-border'             => "color-mix(in oklch, {$fg} 18%, {$hex})",
                '--sidebar-ring'               => $fg,
            ];
        }

        return [];
    }

    /**
     * Compute a WCAG-AA contrasting foreground token for any `#RRGGBB` background color.
     */
    public static function contrastingForegroundForHex(string $hex): string
    {
        $hex = ltrim($hex, '#');
        $r   = hexdec(substr($hex, 0, 2)) / 255;
        $g   = hexdec(substr($hex, 2, 2)) / 255;
        $b   = hexdec(substr($hex, 4, 2)) / 255;

        $linear = static fn (float $c): float => $c <= 0.03928
            ? $c / 12.92
            : (($c + 0.055) / 1.055) ** 2.4;

        $luminance = 0.2126 * $linear($r) + 0.7152 * $linear($g) + 0.0722 * $linear($b);

        return $luminance > 0.36 ? 'oklch(0.145 0 0)' : 'oklch(0.985 0 0)';
    }

    /**
     * Normalized custom fonts declared under `config('crud.theme.custom_fonts')`.
     *
     * @return array<string, array{key: string, label: string, description: string, stack: string, url: ?string}>
     */
    public function customFonts(): array
    {
        $raw = (array) config('crud.theme.custom_fonts', []);
        $out = [];

        foreach ($raw as $key => $def) {
            if (!is_string($key) || !preg_match('/^[a-z0-9_-]{1,64}$/i', $key) || !is_array($def)) {
                continue;
            }

            $stack = isset($def['stack']) && is_string($def['stack']) ? trim($def['stack']) : '';
            if ($stack === '' || str_contains($stack, ';') || str_contains($stack, '}') || str_contains($stack, '<')) {
                continue;
            }

            $url = isset($def['url']) && is_string($def['url']) && filter_var($def['url'], FILTER_VALIDATE_URL)
                ? $def['url']
                : null;
            if ($url !== null && !preg_match('/^https?:\/\//i', $url)) {
                $url = null;
            }

            $normalizedKey = strtolower($key);
            $out[$normalizedKey] = [
                'key'         => $normalizedKey,
                'label'       => isset($def['label']) && is_string($def['label']) && trim($def['label']) !== ''
                    ? trim($def['label'])
                    : ucwords(str_replace(['-', '_'], ' ', $normalizedKey)),
                'description' => isset($def['description']) && is_string($def['description'])
                    ? trim($def['description'])
                    : 'Custom font',
                'stack'       => $stack,
                'url'         => $url,
            ];
        }

        return $out;
    }

    /**
     * All allowed font keys (built-in + configured custom_fonts).
     *
     * @return string[]
     */
    public function allowedFonts(): array
    {
        return array_values(array_unique(array_merge(
            self::FONT_PRESETS,
            array_keys($this->customFonts()),
        )));
    }

    /**
     * Normalized payload shared to Inertia via HandleInertiaRequests (`crudTheme`).
     *
     * @return array<string, mixed>
     */
    public function sharedProps(?Authenticatable $user): array
    {
        $mode        = $this->mode();
        $defaults    = $this->defaults();
        $resolved    = $this->resolved();
        $route       = '/' . ltrim((string) config('crud.theme.route', '/crud/theme'), '/');
        $customFonts = array_values(array_map(
            static fn (array $f): array => [
                'key'           => $f['key'],
                'label'         => $f['label'],
                'description'   => $f['description'],
                'stack'         => $f['stack'],
                'stylesheetUrl' => $f['url'],
            ],
            $this->customFonts(),
        ));

        return [
            'mode'         => $mode,
            'canCustomize' => $this->canManage($user),
            'endpoint'     => config('crud.theme.enabled', true) ? $route : null,
            'preferences'  => $this->toFrontendShape($resolved),
            'defaults'     => $this->toFrontendShape($defaults),
            'customFonts'  => $customFonts,
        ];
    }

    /**
     * Render zero-FOUC `<head>` HTML for the `@crudTheme` Blade directive.
     * Emits nothing when all tokens are at their defaults (`default` / `ltr`).
     */
    public function renderHeadHtml(): string
    {
        if (!config('crud.theme.enabled', true)) {
            return '';
        }

        $theme = $this->resolved();

        $rootRules = [];
        $darkRules = [];
        $htmlLightBg = null;
        $htmlDarkBg  = null;
        $fontLink    = '';

        // 1. Full Light + Dark Color Palette
        $paletteKey = $theme['palette'];
        if ($paletteKey !== 'default' && isset(self::PALETTE_TOKENS[$paletteKey])) {
            foreach (self::PALETTE_TOKENS[$paletteKey]['light'] as $var => $val) {
                $rootRules[$var] = $val;
            }
            foreach (self::PALETTE_TOKENS[$paletteKey]['dark'] as $var => $val) {
                $darkRules[$var] = $val;
            }
            $htmlLightBg = self::PALETTE_TOKENS[$paletteKey]['light']['--background'] ?? null;
            $htmlDarkBg  = self::PALETTE_TOKENS[$paletteKey]['dark']['--background'] ?? null;
        }

        // 2. Accent / Primary Color Preset (named preset OR custom #RRGGBB hex)
        $accentKey = $theme['color_preset'];
        if ($accentKey !== 'default' && isset(self::ACCENT_TOKENS[$accentKey])) {
            $lightAccent = self::ACCENT_TOKENS[$accentKey]['light'];
            $darkAccent  = self::ACCENT_TOKENS[$accentKey]['dark'];

            $rootRules['--primary']                    = $lightAccent['primary'];
            $rootRules['--primary-foreground']         = $lightAccent['foreground'];
            $rootRules['--ring']                       = $lightAccent['primary'];
            $rootRules['--sidebar-primary']            = $lightAccent['primary'];
            $rootRules['--sidebar-primary-foreground'] = $lightAccent['foreground'];
            $rootRules['--sidebar-ring']               = $lightAccent['primary'];

            $darkRules['--primary']                    = $darkAccent['primary'];
            $darkRules['--primary-foreground']         = $darkAccent['foreground'];
            $darkRules['--ring']                       = $darkAccent['primary'];
            $darkRules['--sidebar-primary']            = $darkAccent['primary'];
            $darkRules['--sidebar-primary-foreground'] = $darkAccent['foreground'];
            $darkRules['--sidebar-ring']               = $darkAccent['primary'];
        } elseif ($accentKey !== 'default' && self::isHexColor($accentKey)) {
            $fg = self::contrastingForegroundForHex($accentKey);

            $rootRules['--primary']                    = $accentKey;
            $rootRules['--primary-foreground']         = $fg;
            $rootRules['--ring']                       = $accentKey;
            $rootRules['--sidebar-primary']            = $accentKey;
            $rootRules['--sidebar-primary-foreground'] = $fg;
            $rootRules['--sidebar-ring']               = $accentKey;

            $darkRules['--primary']                    = $accentKey;
            $darkRules['--primary-foreground']         = $fg;
            $darkRules['--ring']                       = $accentKey;
            $darkRules['--sidebar-primary']            = $accentKey;
            $darkRules['--sidebar-primary-foreground'] = $fg;
            $darkRules['--sidebar-ring']               = $accentKey;
        }

        // 3. Border Radius (explicit unit '0px' so calc(var(--radius) - 2px) stays valid + full Tailwind v4 --radius-xs..3xl scale)
        $radius = $theme['radius'];
        if ($radius !== 'default' && in_array($radius, self::RADIUS_PRESETS, true)) {
            $isZero  = $radius === '0' || $radius === '0px';
            $cssVal  = $isZero ? '0px' : $radius;

            $rootRules['--radius']     = $cssVal;
            $rootRules['--radius-xs']  = $isZero ? '0px' : "max(0px, calc({$cssVal} * 0.35))";
            $rootRules['--radius-sm']  = $isZero ? '0px' : "max(0px, calc({$cssVal} - 4px))";
            $rootRules['--radius-md']  = $isZero ? '0px' : "max(0px, calc({$cssVal} - 2px))";
            $rootRules['--radius-lg']  = $cssVal;
            $rootRules['--radius-xl']  = $isZero ? '0px' : "calc({$cssVal} + 4px)";
            $rootRules['--radius-2xl'] = $isZero ? '0px' : "calc({$cssVal} + 8px)";
            $rootRules['--radius-3xl'] = $isZero ? '0px' : "calc({$cssVal} + 12px)";
        }

        // 4. Font Families (Body + optional Heading font)
        $fontKey     = $theme['font'];
        $headingKey  = $theme['heading_font'];
        $customFonts = $this->customFonts();
        $fontDef     = $fontKey !== 'default'
            ? (self::FONT_TOKENS[$fontKey] ?? ($customFonts[$fontKey] ?? null))
            : null;
        $headingDef  = $headingKey !== 'default'
            ? (self::FONT_TOKENS[$headingKey] ?? ($customFonts[$headingKey] ?? null))
            : null;

        $fontLinks = [];
        if ($fontDef !== null) {
            $rootRules['--font-sans'] = $fontDef['stack'];

            if (!empty($fontDef['url'])) {
                $safeUrl           = htmlspecialchars($fontDef['url'], ENT_QUOTES, 'UTF-8');
                $safeKey           = htmlspecialchars($fontKey, ENT_QUOTES, 'UTF-8');
                $fontLinks[$fontKey] = "<link rel=\"stylesheet\" data-crud-font=\"{$safeKey}\" href=\"{$safeUrl}\">";
            }
        }
        if ($headingDef !== null) {
            $rootRules['--font-heading'] = $headingDef['stack'];

            if (!empty($headingDef['url']) && !isset($fontLinks[$headingKey])) {
                $safeUrl              = htmlspecialchars($headingDef['url'], ENT_QUOTES, 'UTF-8');
                $safeKey              = htmlspecialchars($headingKey, ENT_QUOTES, 'UTF-8');
                $fontLinks[$headingKey] = "<link rel=\"stylesheet\" data-crud-font=\"{$safeKey}\" href=\"{$safeUrl}\">";
            }
        }
        $fontLink = implode("\n", $fontLinks);

        // 5. Sidebar Color / Theme (independent override on top of Light/Dark palette)
        $sidebarThemeKey = $theme['sidebar_theme'];
        if ($sidebarThemeKey !== 'default') {
            foreach (self::sidebarThemeCssVars($sidebarThemeKey, false) as $var => $val) {
                $rootRules[$var] = $val;
            }
            foreach (self::sidebarThemeCssVars($sidebarThemeKey, true) as $var => $val) {
                $darkRules[$var] = $val;
            }
        }

        // 6. Menu Surface (`menu_color`)
        $menuColor = $theme['menu_color'];

        $chunks = [];
        if ($fontLink !== '') {
            $chunks[] = trim($fontLink);
        }

        $cssLines = [];
        if (!empty($rootRules)) {
            $decls = [];
            foreach ($rootRules as $k => $v) {
                $decls[] = "{$k}: {$v};";
            }
            $cssLines[] = ':root { ' . implode(' ', $decls) . ' }';
        }
        if ($htmlLightBg !== null) {
            $cssLines[] = "html { background-color: {$htmlLightBg}; }";
        }
        if (!empty($darkRules)) {
            $decls = [];
            foreach ($darkRules as $k => $v) {
                $decls[] = "{$k}: {$v};";
            }
            $cssLines[] = '.dark { ' . implode(' ', $decls) . ' }';
        }
        if ($htmlDarkBg !== null) {
            $cssLines[] = "html.dark { background-color: {$htmlDarkBg}; }";
        }
        if ($fontDef !== null) {
            $cssLines[] = 'body { font-family: var(--font-sans); }';
        }
        if ($headingDef !== null) {
            $cssLines[] = 'h1, h2, h3, h4 { font-family: var(--font-heading); }';
        }
        if ($sidebarThemeKey !== 'default') {
            $cssLines[] = '[data-slot="sidebar"][data-mobile="true"],[data-slot="sidebar"][data-variant="sidebar"]>div { border-color: var(--sidebar-border); }';
        }
        if ($menuColor === 'inverted' || $menuColor === 'inverted-translucent') {
            $menuSelLight = ':root [data-slot="dropdown-menu-content"],:root [data-slot="dropdown-menu-sub-content"],:root [data-slot="popover-content"],:root [data-slot="select-content"]';
            $menuSelDark  = '.dark [data-slot="dropdown-menu-content"],.dark [data-slot="dropdown-menu-sub-content"],.dark [data-slot="popover-content"],.dark [data-slot="select-content"]';
            $cssLines[]   = "{$menuSelLight} { --popover: oklch(0.175 0.014 260); --color-popover: oklch(0.175 0.014 260); --popover-foreground: oklch(0.965 0.004 260); --color-popover-foreground: oklch(0.965 0.004 260); --foreground: oklch(0.965 0.004 260); --color-foreground: oklch(0.965 0.004 260); --accent: oklch(0.26 0.018 260); --color-accent: oklch(0.26 0.018 260); --accent-foreground: oklch(0.985 0 0); --color-accent-foreground: oklch(0.985 0 0); --muted: oklch(0.24 0.016 260); --color-muted: oklch(0.24 0.016 260); --muted-foreground: oklch(0.74 0.014 260); --color-muted-foreground: oklch(0.74 0.014 260); --border: oklch(0.29 0.018 260); --color-border: oklch(0.29 0.018 260); --destructive: oklch(0.704 0.191 22.216); --color-destructive: oklch(0.704 0.191 22.216); background-color: var(--popover); color: var(--popover-foreground); border-color: var(--border); }";
            $cssLines[]   = "{$menuSelDark} { --popover: oklch(0.985 0.002 260); --color-popover: oklch(0.985 0.002 260); --popover-foreground: oklch(0.16 0.014 260); --color-popover-foreground: oklch(0.16 0.014 260); --foreground: oklch(0.16 0.014 260); --color-foreground: oklch(0.16 0.014 260); --accent: oklch(0.93 0.006 260); --color-accent: oklch(0.93 0.006 260); --accent-foreground: oklch(0.16 0.014 260); --color-accent-foreground: oklch(0.16 0.014 260); --muted: oklch(0.94 0.005 260); --color-muted: oklch(0.94 0.005 260); --muted-foreground: oklch(0.45 0.014 260); --color-muted-foreground: oklch(0.45 0.014 260); --border: oklch(0.88 0.008 260); --color-border: oklch(0.88 0.008 260); --destructive: oklch(0.577 0.245 27.325); --color-destructive: oklch(0.577 0.245 27.325); background-color: var(--popover); color: var(--popover-foreground); border-color: var(--border); }";
        }
        if ($menuColor === 'translucent' || $menuColor === 'inverted-translucent') {
            $cssLines[] = ':root [data-slot="dropdown-menu-content"],:root [data-slot="dropdown-menu-sub-content"],:root [data-slot="popover-content"],:root [data-slot="select-content"],.dark [data-slot="dropdown-menu-content"],.dark [data-slot="dropdown-menu-sub-content"],.dark [data-slot="popover-content"],.dark [data-slot="select-content"] { background-color: color-mix(in oklch, var(--popover) 82%, transparent); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }';
        }
        if ($theme['menu_accent'] === 'bold') {
            $boldMenuTargets = [
                '[data-slot="dropdown-menu-item"]:not([data-variant="destructive"]):focus',
                '[data-slot="dropdown-menu-item"]:not([data-variant="destructive"])[data-highlighted]',
                '[data-slot="dropdown-menu-sub-trigger"]:focus',
                '[data-slot="dropdown-menu-sub-trigger"][data-highlighted]',
                '[data-slot="dropdown-menu-sub-trigger"][data-state="open"]',
                '[data-slot="dropdown-menu-checkbox-item"]:focus',
                '[data-slot="dropdown-menu-checkbox-item"][data-highlighted]',
                '[data-slot="dropdown-menu-radio-item"]:focus',
                '[data-slot="dropdown-menu-radio-item"][data-highlighted]',
                '[data-slot="select-item"]:focus',
                '[data-slot="select-item"][data-highlighted]',
                '[data-slot="command-item"][data-selected="true"]',
            ];
            $boldMenuSvgTargets = implode(',', array_map(static fn (string $sel): string => "{$sel} svg", $boldMenuTargets));
            $cssLines[] = implode(',', $boldMenuTargets) . ' { background-color: var(--primary); color: var(--primary-foreground); } ' . $boldMenuSvgTargets . ' { color: var(--primary-foreground); }';

            $useSidebarPrimary = $sidebarThemeKey === 'brand' || self::isHexColor($sidebarThemeKey);
            $activeBg = $useSidebarPrimary ? 'var(--sidebar-primary)' : 'var(--primary)';
            $activeFg = $useSidebarPrimary ? 'var(--sidebar-primary-foreground)' : 'var(--primary-foreground)';

            $cssLines[] = "[data-slot=\"sidebar-menu-button\"][data-active=\"true\"],[data-slot=\"sidebar-menu-sub-button\"][data-active=\"true\"],[data-slot=\"sidebar-menu-button\"][data-active=\"true\"]:hover,[data-slot=\"sidebar-menu-sub-button\"][data-active=\"true\"]:hover { background-color: {$activeBg}; color: {$activeFg}; } [data-slot=\"sidebar-menu-button\"][data-active=\"true\"] svg,[data-slot=\"sidebar-menu-sub-button\"][data-active=\"true\"] svg,[data-slot=\"sidebar-menu-button\"][data-active=\"true\"]:hover svg,[data-slot=\"sidebar-menu-sub-button\"][data-active=\"true\"]:hover svg { color: {$activeFg}; } [data-slot=\"sidebar-menu-button\"][data-active=\"true\"] [data-slot=\"badge\"],[data-slot=\"sidebar-menu-sub-button\"][data-active=\"true\"] [data-slot=\"badge\"] { background-color: color-mix(in oklch, {$activeFg} 20%, transparent); color: {$activeFg}; border-color: transparent; }";
        }
        if ($theme['density'] === 'compact') {
            $cssLines[] = 'html { font-size: 14.5px; } [data-slot="table-cell"],[data-slot="table-head"] { padding-top: 0.45rem; padding-bottom: 0.45rem; }';
        } elseif ($theme['density'] === 'spacious') {
            $cssLines[] = 'html { font-size: 16.5px; } [data-slot="table-cell"],[data-slot="table-head"] { padding-top: 0.85rem; padding-bottom: 0.85rem; }';
        }

        if (!empty($cssLines)) {
            $chunks[] = '<style id="crud-theme-ssr">' . implode(' ', $cssLines) . '</style>';
        }

        $personalDir = isset($_COOKIE['crud_dir']) && in_array($_COOKIE['crud_dir'], self::DIRECTIONS, true)
            ? $_COOKIE['crud_dir']
            : null;
        $effectiveDir = $personalDir ?? $theme['dir'];

        if ($effectiveDir === 'rtl') {
            $chunks[] = '<script>document.documentElement.dir="rtl";</script>';
        }

        if (app()->bound(SettingsService::class)) {
            $settingsHead = app(SettingsService::class)->renderHeadHtml();
            if ($settingsHead !== '') {
                $chunks[] = $settingsHead;
            }
        }

        return implode("\n", $chunks);
    }

    /**
     * Accept both camelCase (frontend) and snake_case (backend/config) keys.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public function normalizeInputKeys(array $input): array
    {
        $map = [
            'palette'        => 'palette',
            'color_preset'   => 'color_preset',
            'colorPreset'    => 'color_preset',
            'radius'         => 'radius',
            'font'            => 'font',
            'heading_font'    => 'heading_font',
            'headingFont'     => 'heading_font',
            'sidebar_variant' => 'sidebar_variant',
            'sidebarVariant'  => 'sidebar_variant',
            'sidebar_layout'  => 'sidebar_layout',
            'sidebarLayout'   => 'sidebar_layout',
            'sidebar_theme'   => 'sidebar_theme',
            'sidebarTheme'    => 'sidebar_theme',
            'menu_color'      => 'menu_color',
            'menuColor'       => 'menu_color',
            'menu_accent'     => 'menu_accent',
            'menuAccent'      => 'menu_accent',
            'density'         => 'density',
            'dir'             => 'dir',
        ];

        $normalized = [];
        foreach ($input as $key => $value) {
            if (isset($map[$key])) {
                $target = $map[$key];
                if (($target === 'font' || $target === 'heading_font') && is_scalar($value)) {
                    $clean = strtolower(trim((string) $value));
                    $value = $clean === 'playfair' ? 'playfair-display' : $clean;
                }
                $normalized[$target] = $value;
            }
        }

        return $normalized;
    }

    /**
     * Clamp every preference value strictly to its allowlist.
     *
     * @param  array<string, mixed>  $values
     * @return array<string, string>
     */
    protected function sanitize(array $values): array
    {
        $pick = static function (mixed $val, array $allowed, string $fallback): string {
            $str = is_scalar($val) ? trim((string) $val) : '';

            return in_array($str, $allowed, true) ? $str : $fallback;
        };

        $rawColor = is_scalar($values['color_preset'] ?? null)
            ? strtolower(trim((string) $values['color_preset']))
            : '';
        $colorPreset = self::isValidColorPreset($rawColor) ? $rawColor : 'default';

        $rawRadius = $pick($values['radius'] ?? null, self::RADIUS_PRESETS, 'default');
        if ($rawRadius === '0px') {
            $rawRadius = '0';
        }

        $rawSidebarTheme = is_scalar($values['sidebar_theme'] ?? null)
            ? strtolower(trim((string) $values['sidebar_theme']))
            : '';
        $sidebarTheme = self::isValidSidebarTheme($rawSidebarTheme) ? $rawSidebarTheme : 'default';

        $allowedFonts = $this->allowedFonts();
        $normalizeFont = static function (mixed $val): ?string {
            if (!is_scalar($val)) {
                return null;
            }
            $clean = strtolower(trim((string) $val));

            return $clean === 'playfair' ? 'playfair-display' : $clean;
        };

        return [
            'palette'         => $pick($values['palette'] ?? null, self::PALETTES, 'default'),
            'color_preset'    => $colorPreset,
            'radius'          => $rawRadius,
            'font'            => $pick($normalizeFont($values['font'] ?? null), $allowedFonts, 'default'),
            'heading_font'    => $pick($normalizeFont($values['heading_font'] ?? null), $allowedFonts, 'default'),
            'sidebar_variant' => $pick($values['sidebar_variant'] ?? null, self::SIDEBAR_VARIANTS, 'inset'),
            'sidebar_layout'  => $pick($values['sidebar_layout'] ?? null, self::SIDEBAR_LAYOUTS, 'default'),
            'sidebar_theme'   => $sidebarTheme,
            'menu_color'      => $pick($values['menu_color'] ?? null, self::MENU_COLORS, 'default'),
            'menu_accent'     => $pick($values['menu_accent'] ?? null, self::MENU_ACCENTS, 'subtle'),
            'density'         => $pick($values['density'] ?? null, self::DENSITIES, 'comfortable'),
            'dir'             => $pick($values['dir'] ?? null, self::DIRECTIONS, 'ltr'),
        ];
    }

    /**
     * Convert snake_case internal map to camelCase frontend shape.
     *
     * @param  array<string, string>  $values
     * @return array<string, string>
     */
    public function toFrontendShape(array $values): array
    {
        return [
            'palette'        => $values['palette'] ?? 'default',
            'colorPreset'    => $values['color_preset'] ?? 'default',
            'radius'         => $values['radius'] ?? 'default',
            'font'           => $values['font'] ?? 'default',
            'headingFont'    => $values['heading_font'] ?? 'default',
            'sidebarVariant' => $values['sidebar_variant'] ?? 'inset',
            'sidebarLayout'  => $values['sidebar_layout'] ?? 'default',
            'sidebarTheme'   => $values['sidebar_theme'] ?? 'default',
            'menuColor'      => $values['menu_color'] ?? 'default',
            'menuAccent'     => $values['menu_accent'] ?? 'subtle',
            'density'        => $values['density'] ?? 'comfortable',
            'dir'            => $values['dir'] ?? 'ltr',
        ];
    }
}
