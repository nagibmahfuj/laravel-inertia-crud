<?php

namespace NagibMahfuj\Crud\Support;

use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use NagibMahfuj\Crud\Contracts\ThemeStore;

/**
 * Default zero-migration ThemeStore backed by an atomic JSON file under
 * storage/app with Laravel Cache read-through.
 */
class FileThemeStore implements ThemeStore
{
    public function __construct(protected Filesystem $files)
    {
    }

    /**
     * Absolute path to the persisted theme JSON file.
     */
    public function storageFilePath(): string
    {
        $relative = ltrim((string) config('crud.theme.storage_path', 'crud-theme.json'), '/');

        return storage_path('app/' . $relative);
    }

    public function cacheKey(): string
    {
        return 'crud.global_theme.' . md5($this->storageFilePath());
    }

    /**
     * @return array<string, string>
     */
    public function get(): array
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
            foreach ($decoded as $key => $value) {
                if (is_string($key) && is_string($value)) {
                    $sanitized[$key] = $value;
                }
            }

            return $sanitized;
        });

        return is_array($cached) ? $cached : [];
    }

    /**
     * @param  array<string, string>  $theme
     */
    public function put(array $theme): void
    {
        $path = $this->storageFilePath();
        $this->files->ensureDirectoryExists(dirname($path));

        $payload = json_encode($theme, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . "\n";
        $tmpPath = $path . '.' . Str::random(8) . '.tmp';
        $this->files->put($tmpPath, $payload, true);
        @rename($tmpPath, $path);
        if (!$this->files->exists($path)) {
            $this->files->put($path, $payload, true);
        }

        Cache::forever($this->cacheKey(), $theme);
    }

    public function forget(): void
    {
        $path = $this->storageFilePath();
        if ($this->files->exists($path)) {
            $this->files->delete($path);
        }

        Cache::forget($this->cacheKey());
    }

    /**
     * Flush only the cache entry without removing the persisted JSON file.
     */
    public function flushCache(): void
    {
        Cache::forget($this->cacheKey());
    }
}
