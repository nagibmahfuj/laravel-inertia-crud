<?php

namespace NagibMahfuj\Crud\Facades;

use Illuminate\Support\Facades\Facade;
use NagibMahfuj\Crud\Services\SettingsService;

/**
 * @method static bool isEnabled()
 * @method static bool canManage(?\Illuminate\Contracts\Auth\Authenticatable $user)
 * @method static mixed get(string $dotKey, mixed $default = null)
 * @method static array group(string $group)
 * @method static array all()
 * @method static array saveGroup(string $group, array $input, array $uploadedFiles = [], array $removeFlags = [])
 * @method static array resetGroup(string $group)
 * @method static void clearAllCaches()
 * @method static string timezone()
 * @method static ?string formatDate(mixed $value, ?string $format = null)
 * @method static ?string formatDateTime(mixed $value, ?string $format = null)
 * @method static array dateFilterUtcBounds(string $dateYmd)
 * @method static array passwordRules()
 * @method static mixed resolveCrudDefault(string $key, ?array $resourceConfig = null, mixed $fallback = null)
 * @method static string resolveImportFormat(?array $resourceConfig = null)
 * @method static string resolveExportFormat(?array $resourceConfig = null)
 * @method static ?array resolveDeleteConfirm(?array $resourceConfig = null)
 * @method static void applyRuntimeMailConfig()
 * @method static void refreshRuntimeMailIfStale()
 * @method static void applyRuntimeTimezoneIfEnabled()
 * @method static array maskedMailForFrontend()
 * @method static array permissionsMatrix()
 * @method static array systemHealth()
 * @method static string renderHeadHtml()
 * @method static array sharedProps(?\Illuminate\Contracts\Auth\Authenticatable $user = null)
 *
 * @see \NagibMahfuj\Crud\Services\SettingsService
 */
class CrudSettings extends Facade
{
    protected static function getFacadeAccessor(): string
    {
        return SettingsService::class;
    }
}
