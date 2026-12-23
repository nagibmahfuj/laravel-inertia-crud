<?php

namespace NagibMahfuj\Crud\Contracts;

/**
 * Persistence contract for saving and retrieving the global admin shell theme preset.
 *
 * The package binds FileThemeStore by default (JSON file + Cache, zero DB migrations).
 * Applications with an existing settings table may bind their own implementation
 * via `config('crud.theme.store')`.
 */
interface ThemeStore
{
    /**
     * Retrieve the stored global theme overrides (snake_case keys).
     *
     * @return array<string, string>
     */
    public function get(): array;

    /**
     * Persist validated global theme overrides.
     *
     * @param  array<string, string>  $theme
     */
    public function put(array $theme): void;

    /**
     * Clear stored global theme overrides back to config defaults.
     */
    public function forget(): void;
}
