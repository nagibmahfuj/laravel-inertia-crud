<?php

namespace NagibMahfuj\Crud\Services;

use Closure;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use NagibMahfuj\Crud\CrudController;

/**
 * Policy-enforced global record search service powering `<CrudCommandMenu />` (`GET /crud/search`).
 *
 * Accepts either `CrudController::class` strings or declarative Eloquent model definitions
 * under `config('crud.global_search.resources')`. Returns zero queries when unconfigured.
 */
class GlobalSearchService
{
    /**
     * Execute search across all authorized configured resources.
     *
     * @return array<int, array{key: string, label: string, icon: ?string, items: array<int, array<string, mixed>>}>
     */
    public function search(string $query, ?Authenticatable $user): array
    {
        $term      = trim($query);
        $minLength = max(1, (int) config('crud.global_search.min_query_length', 2));
        $resources = (array) config('crud.global_search.resources', []);

        if ($term === '' || mb_strlen($term) < $minLength || empty($resources)) {
            return [];
        }

        $defaultLimit = max(1, min(25, (int) config('crud.global_search.limit_per_resource', 5)));
        $groups       = [];

        foreach ($resources as $entry) {
            $definition = $this->resolveDefinition($entry);
            if ($definition === null) {
                continue;
            }

            $modelClass = $definition['model'];
            if (!class_exists($modelClass) || !is_subclass_of($modelClass, Model::class)) {
                continue;
            }

            // Strictly enforce authorization before touching the database:
            // - Custom 'permission' Closure or Gate ability when specified
            // - Explicitly disabled only when 'permission' === false on array definitions
            // - Otherwise default to Gate::allows('viewAny', $modelClass)
            if (!$user || !$this->canSearchResource($user, $modelClass, $definition)) {
                continue;
            }

            $columns = array_values(array_filter(
                (array) ($definition['columns'] ?? []),
                fn ($c) => is_string($c) && $c !== ''
            ));
            if (empty($columns)) {
                continue;
            }

            $limit = max(1, min(25, (int) ($definition['limit'] ?? $defaultLimit)));
            $items = $this->queryResource($definition, $columns, $term, $limit, $user);

            if (!empty($items)) {
                $groups[] = [
                    'key'   => $definition['key'],
                    'label' => $definition['label'],
                    'icon'  => $definition['icon'],
                    'items' => $items,
                ];
            }
        }

        return $groups;
    }

    /**
     * Resolve a CrudController FQCN or explicit array definition into a normalized spec.
     *
     * @return array<string, mixed>|null
     */
    protected function resolveDefinition(mixed $entry): ?array
    {
        if (is_string($entry) && class_exists($entry) && is_subclass_of($entry, CrudController::class)) {
            try {
                /** @var CrudController $controller */
                $controller = app($entry);
                $config     = $controller->getResourceConfigForImport();
            } catch (\Throwable) {
                return null;
            }

            $modelClass = $config['model'] ?? null;
            if (!is_string($modelClass) || $modelClass === '') {
                return null;
            }

            $overrides   = is_array($config['global_search'] ?? null) ? $config['global_search'] : [];
            $routePrefix = (string) ($overrides['route_prefix'] ?? ($config['route_prefix'] ?? Str::plural(Str::snake(class_basename($modelClass)))));
            $columnsList = (array) ($config['columns'] ?? []);
            $searchable  = (array) ($overrides['columns'] ?? ($config['searchable'] ?? []));

            // If controller omitted `searchable`, fall back to text-like display columns
            if (empty($searchable) && !empty($columnsList)) {
                $searchableTypes = ['text', 'truncate', 'copyable', 'email', 'avatar', 'user', 'link'];
                foreach ($columnsList as $col) {
                    if (!is_array($col) || empty($col['key']) || !is_string($col['key'])) {
                        continue;
                    }
                    $type = (string) ($col['type'] ?? 'text');
                    if (in_array($type, $searchableTypes, true) && !str_contains($col['key'], '.')) {
                        $searchable[] = $col['key'];
                    }
                }
            }

            // Fallback title/subtitle detection from searchable & columns
            $firstColumn  = $searchable[0] ?? ($columnsList[0]['key'] ?? 'name');
            $secondColumn = $searchable[1] ?? ($columnsList[1]['key'] ?? null);
            if ($secondColumn === $firstColumn) {
                $secondColumn = null;
            }

            $actions = (array) ($config['actions'] ?? ['create', 'edit', 'delete', 'show']);
            $hasAction = static function (array $actionsCfg, string $name): bool {
                if (array_is_list($actionsCfg)) {
                    return in_array($name, $actionsCfg, true);
                }
                return (bool) ($actionsCfg[$name] ?? true);
            };

            $defaultLabel = $config['resource_name_plural']
                ?? (isset($config['resource_name'])
                    ? Str::plural((string) $config['resource_name'])
                    : Str::plural(class_basename($modelClass)));

            return [
                'key'          => $routePrefix,
                'label'        => (string) ($overrides['label'] ?? $defaultLabel),
                'model'        => $modelClass,
                'columns'      => $searchable,
                'title'        => $overrides['title'] ?? $firstColumn,
                'subtitle'     => array_key_exists('subtitle', $overrides) ? $overrides['subtitle'] : $secondColumn,
                'badge'        => $overrides['badge'] ?? null,
                'icon'         => $overrides['icon'] ?? null,
                'route_prefix' => $routePrefix,
                'url'          => $overrides['url'] ?? null,
                'limit'        => $overrides['limit'] ?? null,
                'with'         => (array) ($overrides['with'] ?? ($config['with'] ?? [])),
                'can_show'     => $hasAction($actions, 'show'),
                'can_edit'     => $hasAction($actions, 'edit'),
            ];
        }

        if (is_array($entry) && !empty($entry['model']) && is_string($entry['model'])) {
            $modelClass  = $entry['model'];
            $routePrefix = (string) ($entry['route_prefix'] ?? Str::plural(Str::snake(class_basename($modelClass))));
            $columns     = (array) ($entry['columns'] ?? ($entry['searchable'] ?? []));

            return [
                'key'          => (string) ($entry['key'] ?? $routePrefix),
                'label'        => (string) ($entry['label'] ?? Str::plural(class_basename($modelClass))),
                'model'        => $modelClass,
                'columns'      => $columns,
                'title'        => $entry['title'] ?? ($columns[0] ?? 'name'),
                'subtitle'     => $entry['subtitle'] ?? null,
                'badge'        => $entry['badge'] ?? null,
                'icon'         => $entry['icon'] ?? null,
                'route_prefix' => $routePrefix,
                'url'          => $entry['url'] ?? null,
                'limit'        => $entry['limit'] ?? null,
                'with'         => (array) ($entry['with'] ?? []),
                'permission'   => array_key_exists('permission', $entry) ? $entry['permission'] : null,
                'can_show'     => (bool) ($entry['can_show'] ?? true),
                'can_edit'     => (bool) ($entry['can_edit'] ?? true),
            ];
        }

        return null;
    }

    /**
     * Authorize whether the user can query a configured global search resource.
     *
     * @param  array<string, mixed>  $definition
     */
    protected function canSearchResource(Authenticatable $user, string $modelClass, array $definition): bool
    {
        if (array_key_exists('permission', $definition) && $definition['permission'] !== null) {
            $perm = $definition['permission'];
            if ($perm === false) {
                return true;
            }
            if ($perm instanceof Closure) {
                return (bool) $perm($user);
            }
            if (is_string($perm)) {
                return class_exists($perm)
                    ? Gate::forUser($user)->allows('viewAny', $perm)
                    : Gate::forUser($user)->allows($perm);
            }
            return false;
        }

        return Gate::forUser($user)->allows('viewAny', $modelClass);
    }

    /**
     * Run the parameterized LIKE search and filter each matching row by record-level policies.
     *
     * @param  array<string, mixed>  $definition
     * @param  string[]  $columns
     * @return array<int, array<string, mixed>>
     */
    protected function queryResource(
        array $definition,
        array $columns,
        string $term,
        int $limit,
        Authenticatable $user,
    ): array {
        /** @var Model $model */
        $model = new $definition['model']();
        $query = $model->newQuery();

        if (!empty($definition['with'])) {
            $query->with($definition['with']);
        }

        $escaped = $this->escapeLike($term);
        $pattern = "%{$escaped}%";
        $driver  = $query->getConnection()->getDriverName();
        $likeOp  = $driver === 'pgsql' ? 'ILIKE' : 'LIKE';

        $query->where(function (Builder $q) use ($columns, $pattern, $likeOp) {
            foreach ($columns as $column) {
                if (str_contains($column, '.')) {
                    [$relation, $field] = explode('.', $column, 2);
                    $q->orWhereHas($relation, function (Builder $rq) use ($field, $pattern, $likeOp) {
                        $wrapped = $rq->getGrammar()->wrap($field);
                        $rq->whereRaw("{$wrapped} {$likeOp} ? ESCAPE '!'", [$pattern]);
                    });
                } else {
                    $wrapped = $q->getGrammar()->wrap($column);
                    $q->orWhereRaw("{$wrapped} {$likeOp} ? ESCAPE '!'", [$pattern]);
                }
            }
        });

        // Fetch slightly extra rows so per-record Gate checks can still return up to $limit items
        $candidates = $query->limit($limit * 2)->get();
        $items      = [];

        foreach ($candidates as $record) {
            if (count($items) >= $limit) {
                break;
            }

            $href = $this->resolveRecordHref($record, $definition, $user);
            if ($href === null) {
                continue;
            }

            $title    = $this->resolveAttributeValue($record, $definition['title'] ?? null) ?? "#{$record->getKey()}";
            $subtitle = $this->resolveAttributeValue($record, $definition['subtitle'] ?? null);
            $badge    = $this->resolveAttributeValue($record, $definition['badge'] ?? null);

            $item = [
                'id'    => (string) $record->getKey(),
                'title' => $title,
                'href'  => $href,
            ];

            if ($subtitle !== null && $subtitle !== '' && $subtitle !== $title) {
                $item['subtitle'] = $subtitle;
            }

            if ($badge !== null && $badge !== '') {
                $item['badge'] = $badge;
            }

            $items[] = $item;
        }

        return $items;
    }

    /**
     * Determine the safest authorized destination URL for a matching record:
     * custom url closure → show → edit → index fallback.
     *
     * @param  array<string, mixed>  $definition
     */
    protected function resolveRecordHref(Model $record, array $definition, Authenticatable $user): ?string
    {
        $hasPolicy = Gate::getPolicyFor($record) !== null;
        $canView   = !$hasPolicy || Gate::forUser($user)->allows('view', $record);
        $canUpdate = !$hasPolicy || Gate::forUser($user)->allows('update', $record);

        if (!$canView && !$canUpdate) {
            return null;
        }

        if (($definition['url'] ?? null) instanceof Closure) {
            $customUrl = ($definition['url'])($record);

            return is_string($customUrl) && $customUrl !== '' ? $customUrl : null;
        }

        $prefix = (string) ($definition['route_prefix'] ?? '');

        if ($prefix !== '') {
            if (($definition['can_show'] ?? true) && $canView && Route::has("{$prefix}.show")) {
                return route("{$prefix}.show", $record->getKey(), false);
            }

            if (($definition['can_edit'] ?? true) && $canUpdate && Route::has("{$prefix}.edit")) {
                return route("{$prefix}.edit", $record->getKey(), false);
            }

            if (Route::has("{$prefix}.index")) {
                return route("{$prefix}.index", [], false);
            }
        }

        $urlPrefix = rtrim((string) config('crud.url_prefix', '/dashboard'), '/');

        return $prefix !== '' ? "{$urlPrefix}/" . ltrim($prefix, '/') : null;
    }

    protected function resolveAttributeValue(Model $record, mixed $spec): ?string
    {
        if ($spec === null || $spec === '') {
            return null;
        }

        if ($spec instanceof Closure) {
            $value = $spec($record);
        } elseif (is_string($spec)) {
            $value = data_get($record, $spec);
        } else {
            return null;
        }

        if ($value === null || $value === '' || is_array($value)) {
            return null;
        }

        if ($value instanceof \BackedEnum) {
            return (string) $value->value;
        }

        if ($value instanceof \UnitEnum) {
            return $value->name;
        }

        return is_scalar($value) || $value instanceof \Stringable ? trim((string) $value) : null;
    }

    /**
     * Escape ANSI LIKE wildcard characters using '!' as the escape character
     * (portable across SQLite, MySQL, MariaDB, and PostgreSQL).
     */
    protected function escapeLike(string $value): string
    {
        return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $value);
    }
}
