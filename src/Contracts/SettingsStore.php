<?php

namespace NagibMahfuj\Crud\Contracts;

/**
 * Persistence contract for global App Settings groups.
 *
 * The package binds FileSettingsStore by default (JSON file + Cache, zero DB migrations).
 * Applications running multi-server deployments may switch `config('crud.settings.store')`
 * to `NagibMahfuj\Crud\Support\DatabaseSettingsStore::class` (with the publishable migration)
 * or bind their own custom implementation.
 */
interface SettingsStore
{
    /**
     * Retrieve all stored setting groups (`group => [key => value]`).
     *
     * @return array<string, array<string, mixed>>
     */
    public function all(): array;

    /**
     * Retrieve stored overrides for a single group.
     *
     * @return array<string, mixed>
     */
    public function getGroup(string $group): array;

    /**
     * Persist validated overrides for a single group.
     *
     * @param  array<string, mixed>  $values
     */
    public function putGroup(string $group, array $values): void;

    /**
     * Remove stored overrides for a single group back to defaults.
     */
    public function forgetGroup(string $group): void;

    /**
     * Remove all stored settings across all groups.
     */
    public function forgetAll(): void;

    /**
     * Flush cached values so the next read reloads from underlying storage.
     */
    public function flushCache(): void;

    /**
     * Lightweight revision string bumped on every mutation (used by long-running
     * queue workers to detect updated runtime mail/settings without DB polling).
     */
    public function version(): string;
}
