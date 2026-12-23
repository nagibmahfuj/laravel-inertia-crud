<?php

namespace NagibMahfuj\Crud\Support;

use Closure;
use Illuminate\Support\Facades\Gate;

class NavBuilder
{
    /**
     * Filter navigation groups and items based on policy permissions.
     *
     * Supported item keys:
     *  - title: string
     *  - href?: string
     *  - icon?: string
     *  - permission?: class-string|string (stripped before frontend)
     *  - create_href?: string (auto-gated via create_permission or Model 'create' policy)
     *  - create_permission?: class-string|string (stripped before frontend)
     *  - badge?: int|string|Closure|null (Closure lazily evaluated ONLY when authorized)
     *  - badge_variant?: 'default'|'secondary'|'destructive'|'outline'
     *  - keywords?: string[]
     *  - shortcut?: string
     *  - disabled?: bool
     *  - external?: bool
     *  - items?: array (nested child nav items)
     */
    public static function filter(array $groups, $user): array
    {
        return collect($groups)
            ->map(function ($group) use ($user) {
                $group['items'] = self::filterItems($group['items'] ?? [], $user);
                return self::stripClosures($group);
            })
            ->filter(fn ($group) => count($group['items'] ?? []) > 0)
            ->values()
            ->toArray();
    }

    /**
     * Filter a flat list of header Quick Action links (topNav) based on permissions,
     * lazily resolving any badge closures and stripping internal keys/closures.
     */
    public static function topNav(array $items, $user): array
    {
        return self::filterItems($items, $user);
    }

    /**
     * Filter App Settings Hub navigation groups (defaults to built-in + custom host groups).
     */
    public static function settingsNav($user, ?array $customGroups = null): array
    {
        if ($customGroups !== null) {
            return self::filter($customGroups, $user);
        }

        if (app()->bound(\NagibMahfuj\Crud\Services\SettingsService::class)) {
            return app(\NagibMahfuj\Crud\Services\SettingsService::class)->settingsNav($user);
        }

        return [];
    }

    /**
     * Recursively filter items and sub-items.
     */
    protected static function filterItems(array $items, $user): array
    {
        return collect($items)
            ->filter(fn ($item) => is_array($item) && self::canAccess($user, $item))
            ->map(function (array $item) use ($user) {
                if (isset($item['items']) && is_array($item['items'])) {
                    $item['items'] = self::filterItems($item['items'], $user);

                    // If all children are filtered out, discard the parent if it has no direct href
                    if (count($item['items']) === 0 && !isset($item['href'])) {
                        return null;
                    }
                }

                // Lazily evaluate badge ONLY for authorized items
                if (array_key_exists('badge', $item)) {
                    $badge = $item['badge'];
                    if ($badge instanceof Closure) {
                        $badge = $badge($user);
                    }

                    if ($badge === null || $badge === '' || $badge === false) {
                        unset($item['badge']);
                    } else {
                        $item['badge'] = is_scalar($badge) ? $badge : (string) $badge;
                    }
                }

                // Gate optional `create_href` for Cmd+K Quick Create
                if (isset($item['create_href'])) {
                    if (!self::canCreate($user, $item)) {
                        unset($item['create_href']);
                    }
                }

                // Never expose internal PHP policy/model FQCNs or Closures to Inertia frontend props
                unset($item['permission'], $item['create_permission']);

                return self::stripClosures($item);
            })
            ->filter()
            ->values()
            ->toArray();
    }

    /**
     * Check permissions for a single nav item.
     */
    protected static function canAccess($user, array $item): bool
    {
        if (!isset($item['permission'])) {
            return true;
        }

        return self::checkPermission($user, $item['permission'], 'viewAny');
    }

    /**
     * Check whether the user is allowed to see a nav item's Quick Create shortcut.
     */
    protected static function canCreate($user, array $item): bool
    {
        if (isset($item['create_permission'])) {
            return self::checkPermission($user, $item['create_permission'], 'create');
        }

        if (isset($item['permission']) && is_string($item['permission']) && class_exists($item['permission'])) {
            return self::checkPermission($user, $item['permission'], 'create');
        }

        return true;
    }

    /**
     * Evaluate a model class or string ability against Laravel's Gate.
     */
    protected static function checkPermission($user, mixed $permission, string $modelAbility): bool
    {
        if (!$user) {
            return false;
        }

        if ($permission instanceof Closure) {
            return (bool) $permission($user);
        }

        if (is_string($permission) && class_exists($permission)) {
            return Gate::forUser($user)->allows($modelAbility, $permission);
        }

        if (is_string($permission)) {
            return Gate::forUser($user)->allows($permission);
        }

        return false;
    }

    /**
     * Recursively strip any remaining Closure values before Inertia serialization.
     */
    protected static function stripClosures(array $data): array
    {
        $clean = [];
        foreach ($data as $key => $value) {
            if ($value instanceof Closure) {
                continue;
            }
            $clean[$key] = is_array($value) ? self::stripClosures($value) : $value;
        }

        return $clean;
    }
}
