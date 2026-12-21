<?php

namespace NagibMahfuj\Crud\Support\Console;

use Composer\InstalledVersions;
use Illuminate\Console\Command;
use NagibMahfuj\Crud\Contracts\RoleResolver;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Terminal;

/**
 * Renders the branded `LARAVEL INERTIA CRUD` CLI header with a Laravel-to-Inertia-to-React
 * gradient block wordmark, crisp metadata lockup, and a short TTY startup shimmer animation
 * inspired by `laravel new` (automatically skipped in CI, non-TTY pipes, and tests).
 */
class CrudBanner
{
    /**
     * 6-row × 36-column ANSI Shadow wordmark for "CRUD".
     *
     * @var string[]
     */
    private const LOGO_LINES = [
        ' ██████╗ ██████╗  ██╗   ██╗ ██████╗ ',
        '██╔════╝ ██╔══██╗ ██║   ██║ ██╔══██╗',
        '██║      ██████╔╝ ██║   ██║ ██║  ██║',
        '██║      ██╔══██╗ ██║   ██║ ██║  ██║',
        '╚██████╗ ██║  ██║ ╚██████╔╝ ██████╔╝',
        ' ╚═════╝ ╚═╝  ╚═╝  ╚═════╝  ╚═════╝ ',
    ];

    /**
     * 4-stop horizontal brand gradient:
     * Laravel Crimson (#FF2D20) -> Rose (#EC4899) -> Inertia Violet (#8B5CF6) -> React Cyan (#06B6D4)
     *
     * @var array<int, array{int, int, int}>
     */
    private const GRADIENT_STOPS = [
        [255, 45, 32],
        [236, 72, 153],
        [139, 92, 246],
        [6, 182, 212],
    ];

    /**
     * 256-color fallback palette for terminals without 24-bit TrueColor support (e.g. Apple Terminal).
     *
     * @var int[]
     */
    private const FALLBACK_256 = [196, 197, 204, 169, 135, 99, 75, 39, 45];

    /**
     * Ensure nested command calls (e.g., crud:generate invoking crud:install) animate at most once.
     */
    private static bool $hasAnimated = false;

    /**
     * Render the branded banner to an Artisan command output.
     *
     * @param  array<int, array{label: string, value: string}>  $metaRows  Optional extra rows rendered beneath the lockup.
     */
    public static function render(
        Command $command,
        string $mode,
        string $subtitle,
        array $metaRows = [],
        bool $interactive = false,
    ): void {
        $version    = self::resolvePackageVersion();
        $laravelVer = app()->version();
        $phpVer     = PHP_VERSION;
        $resolver   = app()->bound(RoleResolver::class)
            ? class_basename(app(RoleResolver::class))
            : 'EloquentRoleResolver';

        $titleText = $mode !== ''
            ? "LARAVEL INERTIA CRUD — {$mode}"
            : 'LARAVEL INERTIA CRUD';

        $output    = $command->getOutput();
        $decorated = $output->isDecorated() && getenv('NO_COLOR') === false;
        $trueColor = $decorated && self::supportsTrueColor();
        $termWidth = self::terminalWidth();
        $stacked   = $termWidth < 100;

        $rightLines = self::buildRightColumn(
            titleText: $titleText,
            version: $version,
            subtitle: $subtitle,
            phpVer: $phpVer,
            laravelVer: $laravelVer,
            resolver: $resolver,
            decorated: $decorated,
            ruleWidth: $stacked ? max(36, min(54, $termWidth - 4)) : 54,
        );

        $command->newLine();

        if (self::shouldAnimate($interactive, $decorated)) {
            self::$hasAnimated = true;
            self::animateLockup($command, $rightLines, $trueColor, $stacked);
        } else {
            foreach (self::composeStaticLockup($rightLines, $decorated, $trueColor, $stacked) as $line) {
                $output->writeln($line, OutputInterface::OUTPUT_RAW);
            }
        }

        if (!empty($metaRows)) {
            $ruleLen = max(44, min(92, $termWidth - 4));
            $command->line('  <fg=gray>' . str_repeat('─', $ruleLen) . '</>');
            foreach ($metaRows as $row) {
                $label = str_pad($row['label'], 13);
                $command->line("  <fg=cyan>{$label}</> {$row['value']}");
            }
            $command->line('  <fg=gray>' . str_repeat('─', $ruleLen) . '</>');
        }

        $command->newLine();
    }

    public static function resolvePackageVersion(): string
    {
        if (class_exists(InstalledVersions::class)) {
            try {
                if (InstalledVersions::isInstalled('nagibmahfuj/laravel-inertia-crud')) {
                    return InstalledVersions::getPrettyVersion('nagibmahfuj/laravel-inertia-crud') ?? 'v2.x-dev';
                }
            } catch (\Throwable) {
                // Fallback below
            }
        }

        return 'v2.x-dev';
    }

    /**
     * Build the 6 aligned lines displayed alongside the CRUD block wordmark.
     *
     * @return string[]
     */
    private static function buildRightColumn(
        string $titleText,
        string $version,
        string $subtitle,
        string $phpVer,
        string $laravelVer,
        string $resolver,
        bool $decorated,
        int $ruleWidth = 54,
    ): array {
        if (!$decorated) {
            return [
                "{$titleText}  {$version}",
                'nagibmahfuj/laravel-inertia-crud',
                $subtitle,
                str_repeat('─', $ruleWidth),
                "PHP {$phpVer}  •  Laravel {$laravelVer}  •  {$resolver}",
                'https://nagibmahfuj.github.io/laravel-inertia-crud/',
            ];
        }

        $badge = "\033[1;38;5;231;48;5;62m {$titleText} \033[0m";
        $ver   = "\033[1;36m{$version}\033[0m";

        return [
            "{$badge}  {$ver}",
            "\033[1;37mnagibmahfuj/laravel-inertia-crud\033[0m",
            "\033[38;5;249m{$subtitle}\033[0m",
            "\033[38;5;239m" . str_repeat('─', $ruleWidth) . "\033[0m",
            "\033[38;5;245mPHP \033[1;37m{$phpVer}\033[0m\033[38;5;240m  •  \033[38;5;245mLaravel \033[1;37m{$laravelVer}\033[0m\033[38;5;240m  •  \033[38;5;117m{$resolver}\033[0m",
            "\033[38;5;243mhttps://nagibmahfuj.github.io/laravel-inertia-crud/\033[0m",
        ];
    }

    /**
     * @param  string[]  $rightLines
     * @return string[]
     */
    private static function composeStaticLockup(array $rightLines, bool $decorated, bool $trueColor, bool $stacked = false): array
    {
        $lines = [];

        if ($stacked) {
            foreach (self::LOGO_LINES as $rowIdx => $logoRow) {
                $renderedLogo = $decorated
                    ? self::colorizeLogoLine($logoRow, $rowIdx, $trueColor, null, 36)
                    : $logoRow;
                $lines[] = "  {$renderedLogo}";
            }
            $lines[] = '';
            foreach ($rightLines as $infoLine) {
                $lines[] = "  {$infoLine}";
            }
            return $lines;
        }

        $sep = $decorated ? "\033[38;5;239m│\033[0m" : '│';

        foreach (self::LOGO_LINES as $rowIdx => $logoRow) {
            $renderedLogo = $decorated
                ? self::colorizeLogoLine($logoRow, $rowIdx, $trueColor, null, 36)
                : $logoRow;
            $right = $rightLines[$rowIdx] ?? '';
            $lines[] = "  {$renderedLogo}   {$sep}  {$right}";
        }

        return $lines;
    }

    /**
     * Play a smooth ~520ms sweep-in & sheen pass directly on the TTY,
     * leaving the final sharp lockup on screen and guaranteeing cursor restore.
     *
     * @param  string[]  $rightLines
     */
    private static function animateLockup(Command $command, array $rightLines, bool $trueColor, bool $stacked = false): void
    {
        $out       = $command->getOutput();
        $lineCount = count(self::LOGO_LINES);
        $logoWidth = 36;
        $sep       = "\033[38;5;239m│\033[0m";

        // Hide cursor during animation and always restore it cleanly
        $out->write("\033[?25l", false, OutputInterface::OUTPUT_RAW);

        try {
            // Frame schedule:
            //   1) Left-to-right wipe reveal (10 frames)
            //   2) Diagonal highlight glint sweep across completed wordmark (9 frames)
            //   3) Final crisp resting frame
            $frames = [];

            for ($step = 1; $step <= 10; $step++) {
                $revealCols = (int) ceil(($logoWidth / 10) * $step);
                $frames[]   = ['reveal' => $revealCols, 'glint' => $revealCols - 1, 'right_rows' => (int) ceil(($lineCount / 10) * $step)];
            }

            for ($glint = 0; $glint <= $logoWidth + 8; $glint += 5) {
                $frames[] = ['reveal' => $logoWidth, 'glint' => $glint, 'right_rows' => $lineCount];
            }

            $frames[] = ['reveal' => $logoWidth, 'glint' => null, 'right_rows' => $lineCount];

            $first = true;
            foreach ($frames as $frame) {
                if (!$first) {
                    $out->write("\033[{$lineCount}A\r", false, OutputInterface::OUTPUT_RAW);
                }
                $first = false;

                $buffer = '';
                foreach (self::LOGO_LINES as $rowIdx => $logoRow) {
                    $renderedLogo = self::colorizeLogoLine(
                        $logoRow,
                        $rowIdx,
                        $trueColor,
                        $frame['glint'],
                        $frame['reveal'],
                    );

                    if ($stacked) {
                        $buffer .= "\033[2K  {$renderedLogo}\n";
                    } else {
                        $showRight = $rowIdx < $frame['right_rows'];
                        $right     = $showRight ? ($rightLines[$rowIdx] ?? '') : '';
                        $divider   = $showRight ? $sep : ' ';
                        $buffer   .= "\033[2K  {$renderedLogo}   {$divider}  {$right}\n";
                    }
                }

                $out->write($buffer, false, OutputInterface::OUTPUT_RAW);

                if ($frame['glint'] !== null) {
                    usleep(26000); // ~26ms per frame (~490ms total)
                }
            }

            if ($stacked) {
                $out->write("\n", false, OutputInterface::OUTPUT_RAW);
                foreach ($rightLines as $infoLine) {
                    $out->writeln("  {$infoLine}", OutputInterface::OUTPUT_RAW);
                }
            }
        } finally {
            $out->write("\033[?25h", false, OutputInterface::OUTPUT_RAW);
        }
    }

    /**
     * Render one row of the logo with a smooth Laravel->Inertia->React horizontal gradient,
     * softer shadow glyphs (╔╗═║╚╝), and optional animated sheen glint + reveal clip.
     */
    private static function colorizeLogoLine(
        string $row,
        int $rowIdx,
        bool $trueColor,
        ?int $glintCol,
        int $revealCols,
    ): string {
        $chars  = preg_split('//u', $row, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $width  = max(1, count($chars) - 1);
        $result = '';

        foreach ($chars as $colIdx => $ch) {
            if ($colIdx >= $revealCols || $ch === ' ') {
                $result .= ' ';
                continue;
            }

            $isShadow = $ch !== '█';
            $t        = $colIdx / $width;

            // Diagonal sheen distance so the highlight sweeps smoothly at a slight slant
            $glintBoost = 0.0;
            if ($glintCol !== null) {
                $dist = abs(($colIdx - ($rowIdx * 1.4)) - $glintCol);
                if ($dist < 3.2) {
                    $glintBoost = (3.2 - $dist) / 3.2;
                }
            }

            if ($trueColor) {
                [$r, $g, $b] = self::interpolateGradient($t);

                if ($isShadow) {
                    $r = (int) round($r * 0.55);
                    $g = (int) round($g * 0.55);
                    $b = (int) round($b * 0.55);
                }

                if ($glintBoost > 0.0) {
                    $r = (int) round($r + (255 - $r) * $glintBoost * 0.85);
                    $g = (int) round($g + (255 - $g) * $glintBoost * 0.85);
                    $b = (int) round($b + (255 - $b) * $glintBoost * 0.85);
                }

                $result .= "\033[38;2;{$r};{$g};{$b}m{$ch}";
            } else {
                $paletteIdx = (int) round($t * (count(self::FALLBACK_256) - 1));
                $colorCode  = $glintBoost > 0.45
                    ? 231 // Bright white highlight glint
                    : self::FALLBACK_256[$paletteIdx];
                $dimPrefix  = $isShadow && $glintBoost <= 0.45 ? '2;' : '';
                $result    .= "\033[{$dimPrefix}38;5;{$colorCode}m{$ch}";
            }
        }

        return $result . "\033[0m";
    }

    /**
     * Piecewise linear RGB interpolation across GRADIENT_STOPS.
     *
     * @return array{int, int, int}
     */
    private static function interpolateGradient(float $t): array
    {
        $stops  = self::GRADIENT_STOPS;
        $count  = count($stops) - 1;
        $scaled = max(0.0, min(1.0, $t)) * $count;
        $idx    = min($count - 1, (int) floor($scaled));
        $frac   = $scaled - $idx;

        [$r1, $g1, $b1] = $stops[$idx];
        [$r2, $g2, $b2] = $stops[$idx + 1];

        return [
            (int) round($r1 + ($r2 - $r1) * $frac),
            (int) round($g1 + ($g2 - $g1) * $frac),
            (int) round($b1 + ($b2 - $b1) * $frac),
        ];
    }

    private static function shouldAnimate(bool $interactive, bool $decorated): bool
    {
        if (self::$hasAnimated || !$decorated || !$interactive) {
            return false;
        }

        if (app()->runningUnitTests() || getenv('CI') !== false || getenv('CRUD_NO_ANIMATION') !== false) {
            return false;
        }

        return defined('STDOUT') && function_exists('stream_isatty') && @stream_isatty(STDOUT);
    }

    private static function terminalWidth(): int
    {
        try {
            return max(40, (new Terminal())->getWidth());
        } catch (\Throwable) {
            return 100;
        }
    }

    private static function supportsTrueColor(): bool
    {
        $colorTerm = strtolower((string) getenv('COLORTERM'));
        if (str_contains($colorTerm, 'truecolor') || str_contains($colorTerm, '24bit')) {
            return true;
        }

        if (getenv('WT_SESSION') !== false) {
            return true;
        }

        $termProgram = (string) getenv('TERM_PROGRAM');
        return in_array($termProgram, [
            'iTerm.app',
            'vscode',
            'WezTerm',
            'ghostty',
            'WarpTerminal',
            'Hyper',
            'Tabby',
            'rio',
        ], true);
    }
}
