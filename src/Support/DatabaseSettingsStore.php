<?php

namespace NagibMahfuj\Crud\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use NagibMahfuj\Crud\Contracts\SettingsStore;

/**
 * Optional database-backed SettingsStore for multi-server / horizontally scaled
 * deployments. Enable by publishing `--tag=crud-settings-migration`, migrating,
 * and setting `'store' => DatabaseSettingsStore::class` in `config/crud.php`.
 */
class DatabaseSettingsStore implements SettingsStore
{
    public function table(): string
    {
        return (string) config('crud.settings.database.table', 'crud_settings');
    }

    public function connection(): ?string
    {
        $conn = config('crud.settings.database.connection');

        return is_string($conn) && $conn !== '' ? $conn : null;
    }

    protected function cacheKey(): string
    {
        return 'crud.app_settings.db.' . md5(($this->connection() ?? 'default') . ':' . $this->table());
    }

    protected function versionCacheKey(): string
    {
        return 'crud.app_settings.db.version.' . md5(($this->connection() ?? 'default') . ':' . $this->table());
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
     * @return array<string, array<string, mixed>>
     */
    public function all(): array
    {
        $cached = Cache::rememberForever($this->cacheKey(), function (): array {
            if (!$this->hasTable()) {
                return [];
            }

            $rows = DB::connection($this->connection())
                ->table($this->table())
                ->select(['group', 'key', 'value'])
                ->get();

            $grouped = [];
            foreach ($rows as $row) {
                $group = (string) $row->group;
                $key   = (string) $row->key;
                $raw   = $row->value;

                $decoded = is_string($raw) ? json_decode($raw, true) : $raw;
                if (is_string($raw) && json_last_error() !== JSON_ERROR_NONE) {
                    $decoded = $raw;
                }

                $grouped[$group][$key] = $decoded;
            }

            return $grouped;
        });

        return is_array($cached) ? $cached : [];
    }

    /**
     * @return array<string, mixed>
     */
    public function getGroup(string $group): array
    {
        $all = $this->all();

        return is_array($all[$group] ?? null) ? $all[$group] : [];
    }

    /**
     * @param  array<string, mixed>  $values
     */
    public function putGroup(string $group, array $values): void
    {
        if (!$this->hasTable()) {
            throw new \RuntimeException(
                "Table [{$this->table()}] does not exist. Run: php artisan vendor:publish --tag=crud-settings-migration && php artisan migrate"
            );
        }

        $now  = now();
        $conn = DB::connection($this->connection());

        $conn->transaction(function () use ($conn, $group, $values, $now): void {
            $keys = array_keys($values);

            // Remove keys no longer present in this group
            $deleteQuery = $conn->table($this->table())->where('group', $group);
            if (!empty($keys)) {
                $deleteQuery->whereNotIn('key', $keys);
            }
            $deleteQuery->delete();

            foreach ($values as $key => $value) {
                $conn->table($this->table())->updateOrInsert(
                    ['group' => $group, 'key' => (string) $key],
                    [
                        'value'      => json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                        'updated_at' => $now,
                        'created_at' => $now,
                    ]
                );
            }
        });

        $all         = $this->all();
        $all[$group] = $values;
        Cache::forever($this->cacheKey(), $all);
        $this->bumpVersion();
    }

    public function forgetGroup(string $group): void
    {
        if ($this->hasTable()) {
            DB::connection($this->connection())
                ->table($this->table())
                ->where('group', $group)
                ->delete();
        }

        Cache::forget($this->cacheKey());
        $this->bumpVersion();
    }

    public function forgetAll(): void
    {
        if ($this->hasTable()) {
            DB::connection($this->connection())
                ->table($this->table())
                ->delete();
        }

        Cache::forget($this->cacheKey());
        $this->bumpVersion();
    }

    public function flushCache(): void
    {
        Cache::forget($this->cacheKey());
        $this->bumpVersion();
    }

    public function version(): string
    {
        $ver = Cache::get($this->versionCacheKey());
        if (is_string($ver) && $ver !== '') {
            return $ver;
        }

        $ver = '1';
        Cache::forever($this->versionCacheKey(), $ver);

        return $ver;
    }

    protected function bumpVersion(): void
    {
        Cache::forever($this->versionCacheKey(), Str::uuid()->toString());
    }
}
