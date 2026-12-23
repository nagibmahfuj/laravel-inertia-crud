<?php

namespace NagibMahfuj\Crud\Support;

use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use NagibMahfuj\Crud\Contracts\SettingsStore;

/**
 * Default zero-migration SettingsStore backed by an atomic JSON file under
 * storage/app with Laravel Cache read-through.
 */
class FileSettingsStore implements SettingsStore
{
    public function __construct(protected Filesystem $files)
    {
    }

    /**
     * Absolute path to the persisted settings JSON file.
     */
    public function storageFilePath(): string
    {
        $relative = ltrim((string) config('crud.settings.storage_path', 'crud-settings.json'), '/');

        return storage_path('app/' . $relative);
    }

    protected function cacheKey(): string
    {
        return 'crud.app_settings.' . md5($this->storageFilePath());
    }

    protected function versionCacheKey(): string
    {
        return 'crud.app_settings.version.' . md5($this->storageFilePath());
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function all(): array
    {
        $cached = Cache::rememberForever($this->cacheKey(), function (): array {
            $path = $this->storageFilePath();
            if (!$this->files->exists($path)) {
                return [];
            }

            $decoded = json_decode((string) $this->files->get($path), true);
            if (!is_array($decoded)) {
                return [];
            }

            $sanitized = [];
            foreach ($decoded as $group => $values) {
                if (is_string($group) && is_array($values)) {
                    $sanitized[$group] = $values;
                }
            }

            return $sanitized;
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
        $all         = $this->all();
        $all[$group] = $values;

        $this->writeAll($all);
    }

    public function forgetGroup(string $group): void
    {
        $all = $this->all();
        unset($all[$group]);

        if (empty($all)) {
            $this->forgetAll();

            return;
        }

        $this->writeAll($all);
    }

    public function forgetAll(): void
    {
        $path = $this->storageFilePath();
        if ($this->files->exists($path)) {
            $this->files->delete($path);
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

        $path = $this->storageFilePath();
        $ver  = $this->files->exists($path)
            ? (string) $this->files->lastModified($path)
            : '0';

        Cache::forever($this->versionCacheKey(), $ver);

        return $ver;
    }

    /**
     * @param  array<string, array<string, mixed>>  $all
     */
    protected function writeAll(array $all): void
    {
        $path = $this->storageFilePath();
        $this->files->ensureDirectoryExists(dirname($path));

        $payload = json_encode(
            $all,
            JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
        ) . "\n";

        $tmpPath = $path . '.' . Str::random(8) . '.tmp';
        $this->files->put($tmpPath, $payload, true);
        @rename($tmpPath, $path);
        if (!$this->files->exists($path)) {
            $this->files->put($path, $payload, true);
        }

        Cache::forever($this->cacheKey(), $all);
        $this->bumpVersion();
    }

    protected function bumpVersion(): void
    {
        Cache::forever($this->versionCacheKey(), Str::uuid()->toString());
    }
}
