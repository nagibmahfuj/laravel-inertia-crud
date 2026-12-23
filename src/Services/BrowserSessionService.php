<?php

namespace NagibMahfuj\Crud\Services;

use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

/**
 * Zero-dependency Active Browser Sessions service for `/dashboard/account/sessions`.
 *
 * Reads Laravel's native `sessions` table when `SESSION_DRIVER=database` and degrades
 * gracefully to current-device-only mode for non-database drivers (`file`, `cookie`, `redis`).
 */
class BrowserSessionService
{
    public function __construct(protected ?SettingsService $settings = null)
    {
    }

    public function driver(): string
    {
        return (string) config('session.driver', 'file');
    }

    public function table(): string
    {
        return (string) config('session.table', 'sessions');
    }

    public function connection(): ?string
    {
        $conn = config('session.connection');

        return is_string($conn) && $conn !== '' ? $conn : null;
    }

    public function supportsMultiSession(): bool
    {
        if ($this->driver() !== 'database') {
            return false;
        }

        try {
            return Schema::connection($this->connection())->hasTable($this->table());
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Whether the authenticated user has a local password (false for passwordless/OAuth accounts).
     */
    public function userHasPassword(Authenticatable $user): bool
    {
        $password = $user->getAuthPassword();

        return is_string($password) && $password !== '';
    }

    /**
     * Verify a submitted password against the authenticated user.
     */
    public function verifyPassword(Authenticatable $user, string $password): bool
    {
        if (!$this->userHasPassword($user)) {
            return true;
        }

        return Hash::check($password, (string) $user->getAuthPassword());
    }

    /**
     * List active browser sessions for the authenticated user.
     *
     * @return array<int, array<string, mixed>>
     */
    public function listForUser(Authenticatable $user, Request $request): array
    {
        $currentId = $request->session()->getId();
        $tz        = $this->settings ? $this->settings->timezone() : (string) config('app.timezone', 'UTC');

        if (!$this->supportsMultiSession()) {
            $parsed = $this->parseUserAgent($request->userAgent());

            return [[
                'id'                => $currentId ?: 'current',
                'ip_address'        => $request->ip() ?? '127.0.0.1',
                'platform'          => $parsed['platform'],
                'browser'           => $parsed['browser'],
                'device_type'       => $parsed['device_type'],
                'label'             => "{$parsed['platform']} - {$parsed['browser']}",
                'is_current_device' => true,
                'last_active_at'    => now()->timezone($tz)->toIso8601String(),
                'last_active_human' => 'Active now',
            ]];
        }

        $rows = DB::connection($this->connection())
            ->table($this->table())
            ->where('user_id', $user->getAuthIdentifier())
            ->orderByDesc('last_activity')
            ->get();

        $sessions = [];
        foreach ($rows as $row) {
            $parsed    = $this->parseUserAgent(is_string($row->user_agent ?? null) ? $row->user_agent : null);
            $isCurrent = ((string) $row->id) === $currentId;
            $lastAct   = Carbon::createFromTimestamp((int) ($row->last_activity ?? time()))->timezone($tz);

            $sessions[] = [
                'id'                => (string) $row->id,
                'ip_address'        => (string) ($row->ip_address ?? ''),
                'platform'          => $parsed['platform'],
                'browser'           => $parsed['browser'],
                'device_type'       => $parsed['device_type'],
                'label'             => "{$parsed['platform']} - {$parsed['browser']}",
                'is_current_device' => $isCurrent,
                'last_active_at'    => $lastAct->toIso8601String(),
                'last_active_human' => $isCurrent ? 'This device' : $lastAct->diffForHumans(),
            ];
        }

        // Always keep current device pinned first if present
        usort($sessions, static fn (array $a, array $b): int => (int) $b['is_current_device'] <=> (int) $a['is_current_device']);

        // Ensure current session always renders even before first flush
        if (empty($sessions)) {
            $parsed = $this->parseUserAgent($request->userAgent());
            $sessions[] = [
                'id'                => $currentId ?: 'current',
                'ip_address'        => $request->ip() ?? '127.0.0.1',
                'platform'          => $parsed['platform'],
                'browser'           => $parsed['browser'],
                'device_type'       => $parsed['device_type'],
                'label'             => "{$parsed['platform']} - {$parsed['browser']}",
                'is_current_device' => true,
                'last_active_at'    => now()->timezone($tz)->toIso8601String(),
                'last_active_human' => 'This device',
            ];
        }

        return $sessions;
    }

    /**
     * Revoke a single other browser session belonging to the user.
     */
    public function revokeSession(Authenticatable $user, string $sessionId, string $currentSessionId): bool
    {
        if (!$this->supportsMultiSession() || $sessionId === '' || $sessionId === $currentSessionId) {
            return false;
        }

        $deleted = DB::connection($this->connection())
            ->table($this->table())
            ->where('user_id', $user->getAuthIdentifier())
            ->where('id', $sessionId)
            ->delete();

        return $deleted > 0;
    }

    /**
     * Log out all other browser sessions for the authenticated user.
     */
    public function logoutOtherSessions(
        Authenticatable $user,
        string $currentSessionId,
        ?string $password = null
    ): int {
        // Invalidate remember tokens & other sessions via Laravel's SessionGuard when password is available
        if ($password !== null && $password !== '' && $this->userHasPassword($user)) {
            $guard = Auth::guard();
            if (method_exists($guard, 'logoutOtherDevices')) {
                $guard->logoutOtherDevices($password);
            }
        }

        if (!$this->supportsMultiSession()) {
            return 0;
        }

        return (int) DB::connection($this->connection())
            ->table($this->table())
            ->where('user_id', $user->getAuthIdentifier())
            ->where('id', '!=', $currentSessionId)
            ->delete();
    }

    /**
     * Lightweight, zero-dependency User-Agent parser for OS, Browser, and Device Type.
     *
     * @return array{platform: string, browser: string, device_type: 'desktop'|'mobile'|'tablet'}
     */
    public function parseUserAgent(?string $userAgent): array
    {
        $ua = (string) ($userAgent ?? '');

        if ($ua === '') {
            return [
                'platform'    => 'Unknown OS',
                'browser'     => 'Unknown Browser',
                'device_type' => 'desktop',
            ];
        }

        // Device type detection
        $deviceType = 'desktop';
        if (preg_match('/iPad|Tablet|PlayBook|Silk|Kindle|(Android(?!.*Mobile))/i', $ua)) {
            $deviceType = 'tablet';
        } elseif (preg_match('/Mobile|iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry|Opera Mini|IEMobile/i', $ua)) {
            $deviceType = 'mobile';
        }

        // Platform / OS detection (order matters: iOS contains "like Mac OS X", Android contains "Linux")
        $platform = match (true) {
            (bool) preg_match('/iPhone|iPad|iPod/i', $ua)       => 'iOS',
            (bool) preg_match('/Android/i', $ua)               => 'Android',
            (bool) preg_match('/Windows NT/i', $ua)            => 'Windows',
            (bool) preg_match('/CrOS/i', $ua)                  => 'ChromeOS',
            (bool) preg_match('/Macintosh|Mac OS X/i', $ua)    => 'macOS',
            (bool) preg_match('/Ubuntu/i', $ua)                => 'Ubuntu',
            (bool) preg_match('/Linux/i', $ua)                 => 'Linux',
            default                                            => 'Unknown OS',
        };

        // Browser detection (order matters: Edge/Opera/Brave include Chrome & Safari tokens)
        $browser = match (true) {
            (bool) preg_match('/EdgA?|Edge\//i', $ua)          => 'Edge',
            (bool) preg_match('/OPR\/|Opera/i', $ua)           => 'Opera',
            (bool) preg_match('/Brave/i', $ua)                 => 'Brave',
            (bool) preg_match('/Vivaldi/i', $ua)               => 'Vivaldi',
            (bool) preg_match('/SamsungBrowser/i', $ua)        => 'Samsung Internet',
            (bool) preg_match('/Firefox|FxiOS/i', $ua)         => 'Firefox',
            (bool) preg_match('/Chrome|CriOS/i', $ua)          => 'Chrome',
            (bool) preg_match('/Safari/i', $ua)                => 'Safari',
            default                                            => 'Unknown Browser',
        };

        return [
            'platform'    => $platform,
            'browser'     => $browser,
            'device_type' => $deviceType,
        ];
    }
}
