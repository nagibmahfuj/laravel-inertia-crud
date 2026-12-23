<?php

namespace NagibMahfuj\Crud\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use NagibMahfuj\Crud\Contracts\ThemeStore;

/**
 * Database-backed ThemeStore with Laravel Cache read-through for multi-server
 * and horizontally scaled deployments.
 *
 * Reuses the `crud_settings` table under `group = 'theme'` (zero extra tables
 * when used alongside DatabaseSettingsStore). Enable via:
 *   `CRUD_THEME_STORE=database` or `'theme' => ['driver' => 'database']`
 *   (or `'store' => DatabaseThemeStore::class`) in `config/crud.php`.
 */
class DatabaseThemeStore implements ThemeStore
{
    public function table(): string
    {
        $table = config('crud.theme.database.table');
        if (is_string($table) && $table !== '') {
            return $table;
        }

        return (string) config('crud.settings.database.table', 'crud_settings');
    }

    public function connection(): ?string
    {
        $conn = config('crud.theme.database.connection');
        if (is_string($conn) && $conn !== '') {
            return $conn;
        }

        $fallback = config('crud.settings.database.connection');

        return is_string($fallback) && $fallback !== '' ? $fallback : null;
    }

    public function group(): string
    {
        $group = config('crud.theme.database.group', 'theme');

        return is_string($group) && $group !== '' ? $group : 'theme';
    }

    public function cacheKey(): string
    {
        return 'crud.global_theme.db.' . md5(
            ($this->connection() ?? 'default') . ':' . $this->table() . ':' . $this->group()
        );
    }

    protected function hasTable(): bool
    {
        try {
            return Schema::connection($this->connection())->hasTable($this->table());
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Retrieve cached global theme overrides from the database.
     *
     * @return array<string, string>
     */
    public function get(): array
    {
        $cached = Cache::rememberForever($this->cacheKey(), function (): array {
            if (!$this->hasTable()) {
                return [];
            }

            $rows = DB::connection($this->connection())
                ->table($this->table())
                ->where('group', $this->group())
                ->select(['key', 'value'])
                ->get();

            $sanitized = [];
            foreach ($rows as $row) {
                $key = (string) $row->key;
                $raw = $row->value;

                $decoded = is_string($raw) ? json_decode($raw, true) : $raw;
                if (is_string($raw) && json_last_error() !== JSON_ERROR_NONE) {
                    $decoded = $raw;
                }

                if ($key !== '' && is_string($decoded)) {
                    $sanitized[$key] = $decoded;
                }
            }

            return $sanitized;
        });

        return is_array($cached) ? $cached : [];
    }

    /**
     * Persist validated global theme overrides to the database and warm the cache.
     *
     * @param  array<string, string>  $theme
     */
    public function put(array $theme): void
    {
        if (!$this->hasTable()) {
            throw new \RuntimeException(
                "Table [{$this->table()}] does not exist. Run: php artisan vendor:publish --tag=crud-settings-migration && php artisan migrate"
            );
        }

        $now   = now();
        $group = $this->group();
        $conn  = DB::connection($this->connection());

        $conn->transaction(function () use ($conn, $group, $theme, $now): void {
            $keys = array_keys($theme);

            $deleteQuery = $conn->table($this->table())->where('group', $group);
            if (!empty($keys)) {
                $deleteQuery->whereNotIn('key', $keys);
            }
            $deleteQuery->delete();

            foreach ($theme as $key => $value) {
                $conn->table($this->table())->updateOrInsert(
                    ['group' => $group, 'key' => (string) $key],
                    [
                        'value'      => json_encode((string) $value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                        'updated_at' => $now,
                        'created_at' => $now,
                    ]
                );
            }
        });

        Cache::forever($this->cacheKey(), $theme);
    }

    /**
     * Clear stored global theme overrides from the database and cache.
     */
    public function forget(): void
    {
        if ($this->hasTable()) {
            DB::connection($this->connection())
                ->table($this->table())
                ->where('group', $this->group())
                ->delete();
        }

        Cache::forget($this->cacheKey());
    }

    /**
     * Flush only the in-memory/Laravel cache entry without deleting DB rows.
     */
    public function flushCache(): void
    {
        Cache::forget($this->cacheKey());
    }
}
