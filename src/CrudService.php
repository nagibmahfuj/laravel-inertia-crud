<?php

namespace NagibMahfuj\Crud;

use Closure;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use NagibMahfuj\Crud\Rules\ChunkedFileRule;
use NagibMahfuj\Crud\Services\ChunkUploadService;
use NagibMahfuj\Crud\Services\CsvImportService;
use NagibMahfuj\Crud\Services\FileUploadService;
use NagibMahfuj\Crud\Services\OptionsService;

/**
 * Stateless CRUD service.
 *
 * Handles query building (search, filters, SoftDeletes trashed scope, sorting),
 * pagination, validation rule generation, model filling, standard & chunked file
 * uploads, lazy/async relationship options, CSV export/import, show page fields,
 * declarative custom actions, and normalized frontend metadata.
 */
class CrudService
{
    protected ChunkUploadService $chunkUploads;

    protected FileUploadService $fileUploads;

    protected OptionsService $options;

    protected CsvImportService $csvImports;

    public function __construct(
        ?ChunkUploadService $chunkUploads = null,
        ?FileUploadService $fileUploads = null,
        ?OptionsService $options = null,
        ?CsvImportService $csvImports = null,
    ) {
        $this->chunkUploads = $chunkUploads ?? new ChunkUploadService();
        $this->fileUploads  = $fileUploads ?? new FileUploadService();
        $this->options      = $options ?? new OptionsService();
        $this->csvImports   = $csvImports ?? new CsvImportService($this->chunkUploads);
    }

    /**
     * Determine whether a resource config uses SoftDeletes.
     */
    public function usesSoftDeletes(array $config): bool
    {
        if (array_key_exists('soft_deletes', $config)) {
            return (bool) $config['soft_deletes'];
        }

        $modelClass = $config['model'] ?? null;
        if (!$modelClass || !class_exists($modelClass)) {
            return false;
        }

        return in_array(SoftDeletes::class, class_uses_recursive($modelClass), true);
    }

    /**
     * Build a query from the resource config and request parameters.
     * Handles search, SoftDeletes trashed scope, filters, and sorting.
     */
    public function buildIndexQuery(Builder $query, Request $request, array $config): Builder
    {
        $this->applyIndexConstraints($query, $request, $config);

        // ── Sorting ───────────────────────────────────────────
        $requestedSort = $request->filled('sort') ? (string) $request->input('sort') : null;
        $sortKey       = $requestedSort ?? ($config['default_sort'] ?? null);
        $rawDirection  = strtolower((string) $request->input('direction', $config['default_direction'] ?? 'desc'));
        $sortDirection = $rawDirection === 'asc' ? 'asc' : 'desc';

        $sortableColumns = collect($config['columns'] ?? [])
            ->filter(fn ($col) => $col['sortable'] ?? false)
            ->pluck('key')
            ->toArray();

        if ($requestedSort !== null && in_array($requestedSort, $sortableColumns, true)) {
            $query->orderBy($requestedSort, $sortDirection);
        } elseif ($requestedSort === null && !empty($sortKey)) {
            $query->orderBy($sortKey, $sortDirection);
        } else {
            $model          = $query->getModel();
            $fallbackColumn = $model->usesTimestamps() ? $model->getCreatedAtColumn() : $model->getKeyName();
            $query->orderBy($fallbackColumn, $sortDirection);
        }

        return $query;
    }

    /**
     * Apply SoftDeletes trashed scope, search, and configured filters to a query.
     * Optionally excludes one filter key (used when computing live faceted option counts).
     */
    public function applyIndexConstraints(
        Builder $query,
        Request $request,
        array $config,
        ?string $excludeFilterKey = null,
    ): Builder {
        $separator = config('crud.default_separator', '--');

        // ── SoftDeletes Trashed Scope ─────────────────────────
        if ($this->usesSoftDeletes($config) && $request->filled('trashed')) {
            $trashed = (string) $request->input('trashed');
            if ($trashed === 'with' && method_exists($query->getModel(), 'bootSoftDeletes')) {
                $query->withTrashed();
            } elseif ($trashed === 'only' && method_exists($query->getModel(), 'bootSoftDeletes')) {
                $query->onlyTrashed();
            }
        }

        // ── Search ────────────────────────────────────────────
        if ($request->filled('search') && !empty($config['searchable'] ?? [])) {
            $search = (string) $request->input('search');
            $query->where(function (Builder $q) use ($search, $config) {
                foreach ($config['searchable'] as $column) {
                    if (str_contains($column, '.')) {
                        [$relation, $field] = explode('.', $column, 2);
                        $q->orWhereHas($relation, function ($rq) use ($field, $search) {
                            $rq->where($field, 'like', "%{$search}%");
                        });
                    } else {
                        $q->orWhere($column, 'like', "%{$search}%");
                    }
                }
            });
        }

        // ── Filters ───────────────────────────────────────────
        foreach ($config['filters'] ?? [] as $filter) {
            $key = $filter['key'];
            if ($excludeFilterKey !== null && $key === $excludeFilterKey) {
                continue;
            }

            $type     = $filter['type'] ?? 'select';
            $column   = $filter['column'] ?? $key;
            $relation = $filter['relation'] ?? null;

            if ($type === 'boolean' && $request->filled("filter_{$key}")) {
                $value = $request->input("filter_{$key}");
                $bool  = $value === 'true' || $value === '1' || $value === true;
                $this->applyWhere($query, $relation, fn (Builder $q) => $q->where($column, $bool));
            } elseif ($type === 'text' && $request->filled("filter_{$key}")) {
                $value = (string) $request->input("filter_{$key}");
                $this->applyWhere($query, $relation, fn (Builder $q) => $q->where($column, 'like', "%{$value}%"));
            } elseif ($type === 'select' && $request->filled("filter_{$key}")) {
                $value           = $request->input("filter_{$key}");
                $filterSeparator = $filter['separator'] ?? $separator;

                if (is_string($value) && $filterSeparator !== '' && str_contains($value, $filterSeparator)) {
                    $value = array_values(array_filter(explode($filterSeparator, $value), fn ($v) => $v !== ''));
                }

                $this->applyWhere($query, $relation, function (Builder $q) use ($column, $value) {
                    if (is_array($value)) {
                        $q->whereIn($column, $value);
                    } else {
                        $q->where($column, $value);
                    }
                });
            } elseif ($type === 'date_range') {
                $appSettings = $this->appSettings();
                $useTzBounds = $appSettings !== null
                    && $appSettings->isEnabled()
                    && $appSettings->timezone() !== (string) config('app.timezone', 'UTC');

                if ($request->filled("filter_{$key}_from")) {
                    $from = (string) $request->input("filter_{$key}_from");
                    if ($useTzBounds && preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) {
                        [$startUtc] = $appSettings->dateFilterUtcBounds($from);
                        $this->applyWhere($query, $relation, fn (Builder $q) => $q->where($column, '>=', $startUtc));
                    } else {
                        $this->applyWhere($query, $relation, fn (Builder $q) => $q->whereDate($column, '>=', $from));
                    }
                }
                if ($request->filled("filter_{$key}_to")) {
                    $to = (string) $request->input("filter_{$key}_to");
                    if ($useTzBounds && preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) {
                        [, $endUtc] = $appSettings->dateFilterUtcBounds($to);
                        $this->applyWhere($query, $relation, fn (Builder $q) => $q->where($column, '<=', $endUtc));
                    } else {
                        $this->applyWhere($query, $relation, fn (Builder $q) => $q->whereDate($column, '<=', $to));
                    }
                }
            } elseif ($type === 'date' && $request->filled("filter_{$key}")) {
                $date        = (string) $request->input("filter_{$key}");
                $appSettings = $this->appSettings();
                $useTzBounds = $appSettings !== null
                    && $appSettings->isEnabled()
                    && $appSettings->timezone() !== (string) config('app.timezone', 'UTC');

                if ($useTzBounds && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
                    [$startUtc, $endUtc] = $appSettings->dateFilterUtcBounds($date);
                    $this->applyWhere($query, $relation, fn (Builder $q) => $q->whereBetween($column, [$startUtc, $endUtc]));
                } else {
                    $this->applyWhere($query, $relation, fn (Builder $q) => $q->whereDate($column, $date));
                }
            }
        }

        return $query;
    }

    /**
     * Get paginated results with query string appended and safe per_page bounds.
     */
    public function paginate(Builder $query, Request $request, int $defaultPerPage = 10): LengthAwarePaginator
    {
        $maxPerPage = $this->resolvedMaxPerPage();
        $requested  = $request->input('per_page', $defaultPerPage);
        $perPage    = is_numeric($requested) ? (int) $requested : $defaultPerPage;
        $perPage    = max(1, min($perPage, $maxPerPage));

        return $query->paginate($perPage)->withQueryString();
    }

    /**
     * Resolve effective default per-page following 3-tier precedence:
     * controller `resourceConfig()['per_page']` -> App Settings -> 10.
     */
    public function resolvedDefaultPerPage(array $config): int
    {
        if (array_key_exists('per_page', $config) && $config['per_page'] !== null) {
            return max(1, (int) $config['per_page']);
        }

        $settings = $this->appSettings();
        if ($settings !== null && $settings->isEnabled()) {
            return max(1, (int) $settings->get('crud_defaults.per_page', 15));
        }

        return 10;
    }

    public function resolvedMaxPerPage(): int
    {
        $settings = $this->appSettings();
        if ($settings !== null && $settings->isEnabled()) {
            return max(1, (int) $settings->get('crud_defaults.max_per_page', (int) config('crud.max_per_page', 100)));
        }

        return max(1, (int) config('crud.max_per_page', 100));
    }

    protected function appSettings(): ?\NagibMahfuj\Crud\Services\SettingsService
    {
        return app()->bound(\NagibMahfuj\Crud\Services\SettingsService::class)
            ? app(\NagibMahfuj\Crud\Services\SettingsService::class)
            : null;
    }

    /**
     * Build validation rules from the resource config fields.
     *
     * @param  array         $fields   Resource field definitions
     * @param  Model|null    $model    Existing model (for update rules)
     * @param  string        $action   'create' or 'update'
     * @param  string        $prefix   Key prefix for nested fields
     * @param  Request|null  $request  Current request (for file removal awareness)
     */
    public function buildValidationRules(
        array $fields,
        ?Model $model = null,
        string $action = 'create',
        string $prefix = '',
        ?Request $request = null,
    ): array {
        $rules = [];

        foreach ($fields as $field) {
            $key        = $prefix ? "{$prefix}.{$field['key']}" : $field['key'];
            $type       = $field['type'] ?? 'text';
            $fieldRules = $field['rules'] ?? '';

            if ($action === 'update' && isset($field['rules_update'])) {
                $fieldRules = $field['rules_update'];
            }

            if (is_string($fieldRules)) {
                $fieldRules = array_values(array_filter(explode('|', $fieldRules), fn ($r) => $r !== ''));
            } else {
                $fieldRules = array_values((array) $fieldRules);
            }

            if ($action === 'update' && ($field['optional_on_update'] ?? false)) {
                $fieldRules = array_map(fn ($r) => is_string($r) && $r === 'required' ? 'sometimes' : $r, $fieldRules);
            }

            // Dedicated validation handling for chunked-file fields
            if ($type === 'chunked-file') {
                $isRequired = in_array('required', $fieldRules, true)
                    || (($field['required'] ?? false) && !($action === 'update' && ($field['optional_on_update'] ?? false)));

                $remainingRules = array_values(array_filter(
                    $fieldRules,
                    fn ($r) => !is_string($r) || !in_array($r, ['required', 'nullable', 'sometimes'], true)
                ));

                $pathColumn      = $field['path_column'] ?? $field['key'];
                $hasExistingFile = $action === 'update' && $model !== null && !empty($model->{$pathColumn});

                array_unshift($remainingRules, new ChunkedFileRule(
                    chunkUploads: $this->chunkUploads,
                    label: $field['label'] ?? $field['key'],
                    required: $isRequired,
                    hasExistingFile: $hasExistingFile,
                ));

                $rules[$key] = $remainingRules;
                continue;
            }

            // Standard `file` / `image` field: if edit request explicitly removes an optional file
            // (`{ removed: true }`), skip file/image/mimes rules so removal validates cleanly.
            if (
                in_array($type, ['file', 'image'], true)
                && $request !== null
                && !$request->hasFile($key)
                && $this->fileUploads->isRemovedPayload($request->input($key))
            ) {
                $isRequired = in_array('required', $fieldRules, true);
                if (!$isRequired) {
                    $rules[$key] = ['nullable'];
                    continue;
                }
            }

            // Handle unique rules with model exclusion on update
            if ($model) {
                $fieldRules = array_map(function ($rule) use ($model, $field) {
                    if (is_string($rule) && str_contains($rule, '{id}')) {
                        return str_replace('{id}', (string) $model->getKey(), $rule);
                    }
                    if (is_string($rule) && str_starts_with($rule, 'unique:')) {
                        $parts  = explode(',', substr($rule, 7));
                        $table  = $parts[0] ?? '';
                        $column = $parts[1] ?? $field['key'];
                        if (count($parts) <= 2) {
                            return "unique:{$table},{$column},{$model->getKey()},{$model->getKeyName()}";
                        }
                    }
                    return $rule;
                }, $fieldRules);
            } else {
                $fieldRules = array_map(function ($rule) {
                    if (is_string($rule) && str_contains($rule, ',{id}')) {
                        return str_replace(',{id}', '', $rule);
                    }
                    if (is_string($rule) && str_contains($rule, '{id}')) {
                        return str_replace('{id}', 'NULL', $rule);
                    }
                    return $rule;
                }, $fieldRules);
            }

            $rules[$key] = $fieldRules;

            // Recursively add rules for repeater fields
            if ($type === 'repeater' && !empty($field['fields'])) {
                $subRules = $this->buildValidationRules($field['fields'], $model, $action, "{$key}.*", $request);
                $rules    = array_merge($rules, $subRules);
            }

            // Expand per-item validation rules for `string-list` fields (`item_rules`)
            if ($type === 'string-list' && !empty($field['item_rules'])) {
                $itemRules = is_string($field['item_rules'])
                    ? array_values(array_filter(explode('|', $field['item_rules']), fn ($r) => $r !== ''))
                    : array_values((array) $field['item_rules']);
                $rules["{$key}.*"] = $itemRules;
            }
        }

        return $rules;
    }

    /**
     * Build human-readable validation attribute labels from field definitions
     * so validation errors display field labels (e.g. "Full Name") instead of column keys.
     *
     * @return array<string, string>
     */
    public function buildValidationAttributes(array $fields, string $prefix = ''): array
    {
        $attributes = [];

        foreach ($fields as $field) {
            if (empty($field['key'])) {
                continue;
            }

            $key = $prefix ? "{$prefix}.{$field['key']}" : (string) $field['key'];

            if (!empty($field['label'])) {
                $attributes[$key] = (string) $field['label'];
            }

            if (($field['type'] ?? '') === 'repeater' && !empty($field['fields'])) {
                $attributes = array_merge(
                    $attributes,
                    $this->buildValidationAttributes($field['fields'], "{$key}.*")
                );
            }

            if (($field['type'] ?? '') === 'string-list' && !empty($field['label'])) {
                $attributes["{$key}.*"] = (string) $field['label'];
            }
        }

        return $attributes;
    }

    /**
     * Fill model attributes from validated data based on field config.
     */
    public function fillModel(Model $model, array $data, array $fields): Model
    {
        foreach ($fields as $field) {
            $key  = $field['key'];
            $type = $field['type'] ?? 'text';

            if (
                !array_key_exists($key, $data)
                || $type === 'repeater'
                || ($field['ignore_on_save'] ?? false)
            ) {
                continue;
            }

            // Auto-handled file/image/chunked-file fields are persisted via processUploadedFiles()
            if ($type === 'chunked-file' && ($field['auto_handle'] ?? true) !== false) {
                continue;
            }
            if ($this->fileUploads->shouldAutoHandle($field)) {
                continue;
            }

            if ($type === 'password' && empty($data[$key])) {
                continue;
            }

            if (in_array($type, ['toggle', 'checkbox'], true)) {
                $model->{$key} = filter_var($data[$key], FILTER_VALIDATE_BOOLEAN);
                continue;
            }

            $model->{$key} = $data[$key];
        }

        return $model;
    }

    /**
     * Persist all auto-handled `file`, `image`, and `chunked-file` fields onto disk.
     */
    public function processUploadedFiles(Model $model, Request $request, array $data, array $fields): void
    {
        foreach ($fields as $field) {
            $type = $field['type'] ?? '';

            if ($type === 'chunked-file') {
                $this->chunkUploads->processField($field, $model, $request, $data);
            } elseif (in_array($type, ['file', 'image'], true)) {
                $this->fileUploads->processField($field, $model, $request, $data);
            }
        }
    }

    /**
     * Persist all auto-handled `chunked-file` fields (kept for backward compatibility).
     */
    public function processChunkedFiles(Model $model, Request $request, array $data, array $fields): void
    {
        foreach ($fields as $field) {
            if (($field['type'] ?? '') !== 'chunked-file') {
                continue;
            }

            $this->chunkUploads->processField($field, $model, $request, $data);
        }
    }

    /**
     * Clean up stored `file`, `image`, and `chunked-file` assets for a model being deleted.
     */
    public function deleteUploadedFiles(Model $model, array $fields, bool $force = false): void
    {
        $this->chunkUploads->deleteModelFiles($model, $fields, $force);
        $this->fileUploads->deleteModelFiles($model, $fields, $force);
    }

    /**
     * Clean up stored `chunked-file` files (kept for backward compatibility).
     */
    public function deleteChunkedFiles(Model $model, array $fields, bool $force = false): void
    {
        $this->chunkUploads->deleteModelFiles($model, $fields, $force);
    }

    /**
     * Prepare form fields for Inertia frontend rendering:
     * - Filters hidden / hide_on_create / hide_on_edit
     * - Strips non-serializable Closures & backend-only keys
     * - Resolves lazy Closure `options` and declarative `relationship` options (or signed async tokens)
     * - Enriches `file`, `image`, and `chunked-file` fields with `existing_file` & upload metadata
     */
    public function prepareFieldsForFrontend(array $fields, string $mode = 'create', ?Model $record = null): array
    {
        $prepared = [];

        foreach ($fields as $field) {
            if (($field['hidden'] ?? false) === true) {
                continue;
            }
            if ($mode === 'create' && ($field['hide_on_create'] ?? false) === true) {
                continue;
            }
            if ($mode === 'edit' && ($field['hide_on_edit'] ?? false) === true) {
                continue;
            }

            $sanitized = $this->sanitizeFieldForFrontend($field, $mode, $record);

            if (($sanitized['type'] ?? '') === 'repeater' && !empty($field['fields'])) {
                $sanitized['fields'] = $this->prepareFieldsForFrontend($field['fields'], $mode, null);
            }

            $prepared[] = $sanitized;
        }

        return $prepared;
    }

    /**
     * Prepare show-page detail fields from `show_fields` (or fallback to `columns` / `fields`).
     */
    public function prepareShowFields(array $config, Model $record): array
    {
        $source = !empty($config['show_fields'])
            ? $config['show_fields']
            : (!empty($config['columns']) ? $config['columns'] : ($config['fields'] ?? []));

        $prepared = [];

        foreach ($source as $item) {
            if (($item['hide_on_show'] ?? false) === true || ($item['hidden'] ?? false) === true) {
                continue;
            }
            if (($item['type'] ?? '') === 'password' || ($item['type'] ?? '') === 'serial') {
                continue;
            }

            $key   = $item['key'];
            $value = isset($item['display_format']) && is_callable($item['display_format'])
                ? call_user_func($item['display_format'], $record)
                : data_get($record, $key);

            $entry = [
                'key'                  => $key,
                'label'                => $item['label'] ?? Str::title(str_replace(['_', '.'], ' ', $key)),
                'type'                 => $item['type'] ?? 'text',
                'value'                => $value,
                'section'              => $item['section'] ?? null,
                'col_span'             => $item['col_span'] ?? 1,
                'hide_label'           => (bool) ($item['hide_label'] ?? false),
                'currency'             => $item['currency'] ?? null,
                'locale'               => $item['locale'] ?? null,
                'true_label'           => $item['true_label'] ?? null,
                'false_label'          => $item['false_label'] ?? null,
                'max_length'           => $item['max_length'] ?? null,
                'avatar_key'           => $item['avatar_key'] ?? ($item['image_key'] ?? null),
                'subtitle_key'         => $item['subtitle_key'] ?? null,
                'prefix_badge_key'     => $item['prefix_badge_key'] ?? null,
                'prefix_badge_variant' => $item['prefix_badge_variant'] ?? null,
            ];

            if (!empty($entry['avatar_key'])) {
                $entry['avatar_value'] = data_get($record, $entry['avatar_key']);
            }
            if (!empty($entry['subtitle_key'])) {
                $entry['subtitle_value'] = data_get($record, $entry['subtitle_key']);
            }
            if (!empty($entry['prefix_badge_key'])) {
                $entry['prefix_badge_value'] = data_get($record, $entry['prefix_badge_key']);
            }

            // Media / Gallery / File List options
            if (array_key_exists('grid_columns', $item) || array_key_exists('columns', $item)) {
                $cols                  = (int) ($item['grid_columns'] ?? $item['columns'] ?? 4);
                $entry['grid_columns'] = max(1, min(6, $cols));
            }
            if (array_key_exists('previewable', $item)) {
                $entry['previewable'] = (bool) $item['previewable'];
            }
            if (array_key_exists('downloadable', $item)) {
                $entry['downloadable'] = (bool) $item['downloadable'];
            }

            // HTML Preview options (evaluate Closures server-side so no Closures leak to Inertia)
            if (($entry['type'] ?? '') === 'html-preview') {
                $entry = array_merge($entry, $this->resolveHtmlPreviewOptions($item, $record, includeSubjectValue: true));
            }

            $prepared[] = $entry;
        }

        return $prepared;
    }

    /**
     * Prepare filters for frontend rendering (lazily resolves Closure options, relationship tokens,
     * option icons, and opt-in live faceted counts).
     */
    public function prepareFiltersForFrontend(
        array $filters,
        ?Request $request = null,
        ?Builder $baseQuery = null,
        array $config = [],
    ): array {
        $prepared = [];

        foreach ($filters as $filter) {
            $clean = [];
            foreach ($filter as $k => $v) {
                if ($v instanceof Closure || in_array($k, ['relationship', 'count_query'], true)) {
                    continue;
                }
                $clean[$k] = $v;
            }

            if (($filter['type'] ?? 'select') === 'select') {
                $selectedVal = $request ? $request->input("filter_{$filter['key']}") : null;
                if (is_string($selectedVal) && $selectedVal !== '') {
                    $sep = $filter['separator'] ?? config('crud.default_separator', '--');
                    if ($sep !== '' && str_contains($selectedVal, $sep)) {
                        $selectedVal = explode($sep, $selectedVal);
                    }
                }
                $resolved = $this->options->prepareForFrontend($filter, $selectedVal);
                $clean    = array_merge($clean, $resolved);

                // Opt-in live faceted option counts (`'counts' => true`)
                if (!empty($filter['counts']) && $baseQuery !== null && !empty($clean['options']) && is_array($clean['options'])) {
                    $counts = $this->computeFilterCounts($baseQuery, $request, $config, $filter);
                    if ($counts !== null) {
                        $clean['options'] = array_map(function (array $opt) use ($counts) {
                            $val          = (string) ($opt['value'] ?? '');
                            $opt['count'] = (int) ($counts[$val] ?? 0);
                            return $opt;
                        }, $clean['options']);
                    }
                }
            }

            $prepared[] = $clean;
        }

        return $prepared;
    }

    /**
     * Compute live facet counts for a select filter against a cloned base query
     * constrained by SoftDeletes, search, and all sibling filters (excluding this filter).
     *
     * @return array<string, int>|null
     */
    protected function computeFilterCounts(
        Builder $baseQuery,
        ?Request $request,
        array $config,
        array $filter,
    ): ?array {
        $countQuery = clone $baseQuery;

        if ($request !== null && !empty($config)) {
            $this->applyIndexConstraints($countQuery, $request, $config, excludeFilterKey: (string) $filter['key']);
        }

        $countQuery->setEagerLoads([])->reorder();

        // Allow custom count aggregation (e.g. for BelongsToMany or computed relations)
        if (isset($filter['count_query']) && is_callable($filter['count_query'])) {
            $raw = call_user_func($filter['count_query'], $countQuery);
            if (!is_array($raw)) {
                return null;
            }

            $normalized = [];
            foreach ($raw as $k => $v) {
                $normalized[(string) $k] = (int) $v;
            }

            return $normalized;
        }

        // Standard column GROUP BY cannot query a separate whereHas relation without a custom count_query
        if (!empty($filter['relation'])) {
            return null;
        }

        $column          = (string) ($filter['column'] ?? $filter['key']);
        $table           = $countQuery->getModel()->getTable();
        $qualifiedColumn = str_contains($column, '.') ? $column : "{$table}.{$column}";
        $wrapped         = $countQuery->getQuery()->getGrammar()->wrap($qualifiedColumn);

        $rows = $countQuery
            ->selectRaw("{$wrapped} as _facet_val, COUNT(*) as _facet_cnt")
            ->groupBy($qualifiedColumn)
            ->toBase()
            ->get();

        $counts = [];
        foreach ($rows as $row) {
            if ($row->_facet_val !== null) {
                $counts[(string) $row->_facet_val] = (int) $row->_facet_cnt;
            }
        }

        return $counts;
    }

    /**
     * Export data as CSV using column definitions from config.
     *
     * @param  Builder  $query
     * @param  array    $columns   Column definitions from config
     * @param  string   $filename  Export filename
     * @return \Symfony\Component\HttpFoundation\StreamedResponse
     */
    public function exportCsv(Builder $query, array $columns, string $filename)
    {
        $headers = collect($columns)->pluck('label')->toArray();

        return response()->stream(
            function () use ($query, $headers, $columns) {
                $handle = fopen('php://output', 'w');
                fputs($handle, "\xEF\xBB\xBF");
                fputcsv($handle, $headers);

                $query->chunk(1000, function ($records) use ($handle, $columns) {
                    foreach ($records as $record) {
                        $row = [];
                        foreach ($columns as $column) {
                            if (isset($column['export_format']) && is_callable($column['export_format'])) {
                                $row[] = call_user_func($column['export_format'], $record);
                            } else {
                                $val = data_get($record, $column['key'], '');
                                if (is_array($val) || is_object($val)) {
                                    $val = json_encode($val);
                                }
                                $row[] = $val;
                            }
                        }
                        fputcsv($handle, $row);
                    }
                });

                fclose($handle);
            },
            200,
            [
                'Content-Type'        => 'text/csv; charset=UTF-8',
                'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            ]
        );
    }

    /**
     * Build the normalized metadata array passed to Inertia pages (`Index`, `Form`, `Show`, `AppLayout`).
     *
     * @param  array         $config   Resource configuration from controller
     * @param  string        $context  One of 'index', 'create', 'edit', 'show'
     * @param  Model|null    $record   Current record (for 'edit' / 'show')
     * @param  Request|null  $request  Current request (for hydrating selected async filter options)
     */
    public function buildMeta(
        array $config,
        string $context = 'index',
        ?Model $record = null,
        ?Request $request = null,
        ?Builder $baseQuery = null,
    ): array {
        // Strip any closures from columns and normalize sticky flags before sending to frontend
        $columns = array_map(function ($col) {
            unset($col['export_format'], $col['display_format']);

            if (array_key_exists('sticky', $col)) {
                $col['sticky'] = $this->normalizeStickyValue($col['sticky']);
            }

            return $col;
        }, $config['columns'] ?? []);

        $actions             = array_values(array_unique($config['actions'] ?? []));
        $softDeletes         = $this->usesSoftDeletes($config);
        $softDeleteAbilities = [
            'restore'      => $softDeletes,
            'force_delete' => $softDeletes,
        ];

        // Filter actions based on policy permissions
        if (isset($config['model'])) {
            $user       = Auth::user();
            $modelClass = $config['model'];

            if ($user) {
                $actions = array_values(array_filter($actions, function ($action) use ($user, $modelClass, $record) {
                    if ($action === 'duplicate') {
                        return $user->can('create', $modelClass)
                            && ($record !== null ? $user->can('view', $record) : $user->can('viewAny', $modelClass));
                    }

                    $ability = match ($action) {
                        'create' => 'create',
                        'edit'   => 'update',
                        'delete' => 'delete',
                        'show'   => 'view',
                        default  => $action,
                    };

                    if (in_array($ability, ['viewAny', 'create', 'export', 'import'], true)) {
                        return $user->can($ability, $modelClass);
                    }

                    return $user->can($ability, $record ?? new $modelClass());
                }));

                if ($softDeletes) {
                    $targetModel         = $record ?? new $modelClass();
                    $softDeleteAbilities = [
                        'restore'      => $user->can('restore', $targetModel),
                        'force_delete' => $user->can('forceDelete', $targetModel),
                    ];
                }
            }
        }

        // Resolve names & titles
        $modelBaseName  = isset($config['model']) ? class_basename($config['model']) : 'Record';
        $resourceName   = $config['resource_name'] ?? Str::title(Str::snake($modelBaseName, ' '));
        $resourcePlural = $config['resource_plural'] ?? Str::plural($resourceName);
        $routePrefix    = $config['route_prefix'] ?? Str::kebab(Str::plural($modelBaseName));
        $recordTitle    = $record ? $this->resolveRecordTitle($config, $record) : null;

        $indexTitle = $config['title'] ?? $resourcePlural;
        $title      = match ($context) {
            'create' => $config['create_title'] ?? "Create {$resourceName}",
            'edit'   => $config['edit_title'] ?? "Edit {$resourceName}",
            'show'   => $config['show_title'] ?? "{$resourceName} Details",
            default  => $indexTitle,
        };

        // Resolve URLs
        $baseRoute = $this->resolveBaseRoute($config, $routePrefix);
        $canCreate = in_array('create', $actions, true);
        $canDelete = in_array('delete', $actions, true);
        $canExport = in_array('export', $actions, true);
        $canImport = in_array('import', $actions, true);

        $exportRoute      = $canExport ? $this->resolveActionRoute($config, 'export_route', "{$routePrefix}.export", "{$baseRoute}/export") : null;
        $importRoute      = $canImport ? $this->resolveActionRoute($config, 'import_route', "{$routePrefix}.import", "{$baseRoute}/import") : null;
        $importSampleUrl  = $canImport ? $this->resolveImportFormatUrl($config, $routePrefix, $baseRoute) : null;
        $bulkDestroy      = $canDelete ? $this->resolveActionRoute($config, 'bulk_destroy_route', "{$routePrefix}.bulk-destroy", "{$baseRoute}/bulk-destroy") : null;
        $bulkRestore      = ($softDeletes && $softDeleteAbilities['restore']) ? $this->resolveActionRoute($config, 'bulk_restore_route', "{$routePrefix}.bulk-restore", "{$baseRoute}/bulk-restore") : null;
        $bulkForceDestroy = ($softDeletes && $softDeleteAbilities['force_delete']) ? $this->resolveActionRoute($config, 'bulk_force_destroy_route', "{$routePrefix}.bulk-force-destroy", "{$baseRoute}/bulk-force-destroy") : null;
        $createRoute      = $canCreate ? $this->resolveActionRoute($config, 'create_route', "{$routePrefix}.create", "{$baseRoute}/create") : null;

        $updateRoute = null;
        if ($record !== null && $record->getKey() !== null) {
            $updateRoute = Route::has("{$routePrefix}.update")
                ? route("{$routePrefix}.update", $record->getKey(), false)
                : "{$baseRoute}/{$record->getKey()}";
        }

        // Only evaluate lazy filter options (& optional live facet counts) on index renders
        $filters = $context === 'index'
            ? $this->prepareFiltersForFrontend($config['filters'] ?? [], $request, $baseQuery, $config)
            : [];

        $customActions = $this->prepareCustomActions($config, $baseRoute, $record);
        $breadcrumbs   = $this->resolveBreadcrumbs($config, $indexTitle, $baseRoute, $context, $recordTitle);
        $importCfg     = $config['import'] ?? [];

        $appSettings = $this->appSettings();

        $defaultDirection  = strtolower((string) ($config['default_direction'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';
        $bulkRaw           = $appSettings
            ? $appSettings->resolveCrudDefault('bulk_actions_style', $config, config('crud.bulk_actions_style', 'inline'))
            : ($config['bulk_actions_style'] ?? config('crud.bulk_actions_style', 'inline'));
        $rowRaw            = $appSettings
            ? $appSettings->resolveCrudDefault('row_actions_style', $config, config('crud.row_actions_style', 'inline'))
            : ($config['row_actions_style'] ?? config('crud.row_actions_style', 'inline'));
        $toggleRaw         = $appSettings
            ? $appSettings->resolveCrudDefault('toggle_style', $config, config('crud.toggle_style', 'checkbox'))
            : ($config['toggle_style'] ?? config('crud.toggle_style', 'checkbox'));

        $bulkActionsStyle  = $bulkRaw === 'floating' ? 'floating' : 'inline';
        $rowActionsStyle   = $rowRaw === 'dropdown' ? 'dropdown' : 'inline';
        $columnHeaderMenu   = (bool) ($appSettings
            ? $appSettings->resolveCrudDefault('column_header_menu', $config, config('crud.column_header_menu', true))
            : ($config['column_header_menu'] ?? config('crud.column_header_menu', true)));
        $stickyFirstColumn  = (bool) ($appSettings
            ? $appSettings->resolveCrudDefault('sticky_first_column', $config, config('crud.sticky_first_column', false))
            : ($config['sticky_first_column'] ?? config('crud.sticky_first_column', false)));
        $stickyActions      = (bool) ($appSettings
            ? $appSettings->resolveCrudDefault('sticky_actions', $config, config('crud.sticky_actions', false))
            : ($config['sticky_actions'] ?? config('crud.sticky_actions', false)));
        $showActionsMaxVisible = $appSettings
            ? $appSettings->resolveShowActionsMaxVisible($config)
            : $this->normalizeShowActionsMaxVisible(
                array_key_exists('show_actions_max_visible', $config)
                    ? $config['show_actions_max_visible']
                    : config('crud.show_actions_max_visible', 2)
            );
        $paginationRaw      = $appSettings
            ? $appSettings->resolveCrudDefault('pagination_position', $config, config('crud.pagination_position', 'inline'))
            : ($config['pagination_position'] ?? config('crud.pagination_position', 'inline'));
        $paginationPosition = $paginationRaw === 'sticky' ? 'sticky' : 'inline';
        $toggleStyle        = $toggleRaw === 'switch' ? 'switch' : 'checkbox';
        $dateFieldPicker   = (bool) ($appSettings
            ? $appSettings->resolveCrudDefault('date_field_picker', $config, config('crud.date_field_picker', true))
            : ($config['date_field_picker'] ?? config('crud.date_field_picker', true)));
        $deleteConfirmRaw  = $appSettings
            ? $appSettings->resolveDeleteConfirm($config)
            : ($config['delete_confirm'] ?? null);
        $deleteConfirm     = $this->normalizeConfirmConfig($deleteConfirmRaw);
        $exportFormat      = $appSettings
            ? $appSettings->resolveExportFormat($config)
            : (string) ($config['export_format'] ?? config('crud.default_export_format', 'csv'));
        $importFormat      = $appSettings
            ? $appSettings->resolveImportFormat($config)
            : (string) ($importCfg['format'] ?? config('crud.default_import_format', 'csv'));
        $bulkForceConfirm  = array_key_exists('bulk_force_delete_confirm', $config)
            ? ($config['bulk_force_delete_confirm'] === false
                ? false
                : $this->normalizeConfirmConfig($config['bulk_force_delete_confirm']))
            : [
                'confirm_text' => 'DELETE',
                'warning'      => 'Permanently deleted records and uploaded files cannot be recovered.',
            ];

        return [
            'resource_name'             => $resourceName,
            'resource_plural'           => $resourcePlural,
            'title'                     => $title,
            'record_title'              => $recordTitle,
            'description'               => $config['description'] ?? null,
            'show_description'          => $config['show_description'] ?? null,
            'route_prefix'              => $routePrefix,
            'base_route'                => $baseRoute,
            'form_mode'                 => (string) ($config['form_mode'] ?? 'page'),
            'form_columns'              => (int) ($config['form_columns'] ?? 1),
            'form_sections'             => $config['form_sections'] ?? [],
            'soft_deletes'              => $softDeletes,
            'soft_delete_abilities'     => $softDeleteAbilities,
            'searchable'                => !empty($config['searchable'] ?? []),
            'default_sort'              => $config['default_sort'] ?? null,
            'default_direction'         => $defaultDirection,
            'max_per_page'              => $this->resolvedMaxPerPage(),
            'bulk_actions_style'        => $bulkActionsStyle,
            'row_actions_style'         => $rowActionsStyle,
            'column_header_menu'        => $columnHeaderMenu,
            'sticky_first_column'       => $stickyFirstColumn,
            'sticky_actions'            => $stickyActions,
            'show_actions_max_visible'  => $showActionsMaxVisible,
            'pagination_position'       => $paginationPosition,
            'toggle_style'              => $toggleStyle,
            'date_field_picker'         => $dateFieldPicker,
            'export_format'             => $exportFormat,
            'import_format'             => $importFormat,
            'delete_confirm'            => $deleteConfirm,
            'bulk_force_delete_confirm' => $bulkForceConfirm,
            'routes'                => [
                'index'              => $baseRoute,
                'create'             => $createRoute,
                'store'              => $baseRoute,
                'update'             => $updateRoute,
                'export'             => $exportRoute,
                'import'             => $importRoute,
                'import_sample'      => $importSampleUrl,
                'bulk_destroy'       => $bulkDestroy,
                'bulk_restore'       => $bulkRestore,
                'bulk_force_destroy' => $bulkForceDestroy,
                'action_base'        => "{$baseRoute}/action",
                'chunk_upload'       => config('crud.chunk_upload.enabled', true) ? $this->chunkUploads->endpoint() : null,
            ],
            'breadcrumbs'           => $breadcrumbs,
            'columns'               => $columns,
            'filters'               => $filters,
            'actions'               => $actions,
            'custom_actions'        => $customActions,
            'row_selection'         => (bool) ($config['row_selection'] ?? false),
            'per_page'              => $this->resolvedDefaultPerPage($config),
            'default_separator'     => (string) config('crud.default_separator', '--'),
            'import_route'          => $importRoute,
            'import_format_url'     => $config['import_format_url'] ?? $importSampleUrl,
            'import_accept'         => $config['import_accept'] ?? ($importCfg['accept'] ?? ($importFormat === 'xlsx' ? '.xlsx,.xls,.csv,.txt' : '.csv,.txt')),
            'import_max_size_mb'    => (int) ($config['import_max_size_mb'] ?? ($importCfg['max_size_mb'] ?? 100)),
            'import_chunked'        => (bool) ($importCfg['chunked_upload'] ?? false),
            'import_mode'           => (string) ($importCfg['mode'] ?? ($appSettings ? $appSettings->uploadSetting('import_mode', config('crud.import.mode', 'auto')) : config('crud.import.mode', 'auto'))),
        ];
    }

    public function csvImports(): CsvImportService
    {
        return $this->csvImports;
    }

    /**
     * Resolve a concise display label for a model instance (used in Show headings,
     * breadcrumbs, and delete confirmation prompts).
     */
    public function resolveRecordTitle(array $config, Model $record): ?string
    {
        $attr = $config['title_attribute'] ?? null;

        if ($attr instanceof Closure) {
            $resolved = call_user_func($attr, $record);

            return $resolved !== null && trim((string) $resolved) !== '' ? trim((string) $resolved) : null;
        }

        if (is_string($attr) && $attr !== '') {
            $resolved = data_get($record, $attr);

            return $resolved !== null && trim((string) $resolved) !== '' ? trim((string) $resolved) : null;
        }

        foreach (['name', 'title', 'label', 'email', 'slug'] as $candidate) {
            $value = $record->getAttribute($candidate);
            if (is_scalar($value) && trim((string) $value) !== '') {
                return trim((string) $value);
            }
        }

        return null;
    }

    /**
     * Compute per-record policy permissions (`_can`), per-row custom action visibility (`_actions`),
     * and display label (`_record_title`) for paginated index records or show records.
     *
     * @return array{_can?: array<string, bool>, _actions?: array<string, bool>, _record_title?: string|null}
     */
    public function evaluateRowMetadata(array $config, Model $record, ?Authenticatable $user = null): array
    {
        $meta        = [];
        $user        = $user ?? Auth::user();
        $softDeletes = $this->usesSoftDeletes($config);

        if (($config['row_permissions'] ?? true) !== false && $user) {
            $can = [
                'view'   => $user->can('view', $record),
                'update' => $user->can('update', $record),
                'delete' => $user->can('delete', $record),
            ];

            if ($softDeletes) {
                $can['restore']      = $user->can('restore', $record);
                $can['force_delete'] = $user->can('forceDelete', $record);
            }

            if (in_array('duplicate', $config['actions'] ?? [], true)) {
                $can['duplicate'] = $user->can('view', $record) && $user->can('create', $record::class);
            }

            $meta['_can'] = $can;
        }

        $rowActions = array_filter(
            $config['custom_actions'] ?? [],
            fn ($a) => !in_array($a['scope'] ?? 'row', ['bulk', 'header'], true) && !empty($a['key'])
        );

        if (!empty($rowActions)) {
            $actionVisibility = [];
            foreach ($rowActions as $action) {
                $key     = (string) $action['key'];
                $allowed = true;

                if ($user && !empty($action['permission'])) {
                    $ability = (string) $action['permission'];
                    $allowed = in_array($ability, ['viewAny', 'create', 'export', 'import'], true)
                        ? $user->can($ability, $record::class)
                        : $user->can($ability, $record);
                }

                if ($allowed && isset($action['visible'])) {
                    $allowed = is_callable($action['visible'])
                        ? (bool) call_user_func($action['visible'], $record)
                        : (bool) $action['visible'];
                }

                $actionVisibility[$key] = $allowed;
            }
            $meta['_actions'] = $actionVisibility;
        }

        $title = $this->resolveRecordTitle($config, $record);
        if ($title !== null) {
            $meta['_record_title'] = $title;
        }

        return $meta;
    }

    // ── Internal Helpers ─────────────────────────────────────

    protected function applyWhere(Builder $query, ?string $relation, Closure $callback): void
    {
        if ($relation) {
            $query->whereHas($relation, $callback);
        } else {
            $callback($query);
        }
    }

    protected function sanitizeFieldForFrontend(array $field, string $mode, ?Model $record): array
    {
        $sanitized = [];

        foreach ($field as $k => $v) {
            if ($v instanceof Closure) {
                continue;
            }
            if (in_array($k, [
                'rules', 'rules_update', 'item_rules', 'ignore_on_save', 'disk', 'directory',
                'filename', 'visibility', 'delete_old', 'preserve_filename',
                'auto_handle', 'relationship', 'help_on_create', 'help_on_edit',
            ], true)) {
                continue;
            }
            $sanitized[$k] = $v;
        }

        // Resolve mode-specific help text (`help_on_create` / `help_on_edit`)
        if ($mode === 'create' && array_key_exists('help_on_create', $field)) {
            $sanitized['help'] = $field['help_on_create'];
        } elseif ($mode === 'edit' && array_key_exists('help_on_edit', $field)) {
            $sanitized['help'] = $field['help_on_edit'];
        }

        // Derive `required` indicator accurately across create vs edit (`optional_on_update`)
        $effectiveRules = ($mode === 'edit' && isset($field['rules_update']))
            ? $field['rules_update']
            : ($field['rules'] ?? '');
        $ruleList = is_string($effectiveRules)
            ? array_values(array_filter(explode('|', $effectiveRules), fn ($r) => $r !== ''))
            : array_values((array) $effectiveRules);
        $hasRequiredRule = in_array('required', $ruleList, true);

        if ($mode === 'edit' && ($field['optional_on_update'] ?? false)) {
            $sanitized['required'] = false;
        } elseif (!array_key_exists('required', $sanitized) && $hasRequiredRule) {
            $sanitized['required'] = true;
        }

        $type = $field['type'] ?? 'text';

        $appSettings = $this->appSettings();

        // Apply global default Calendar DatePicker preference for `date` fields
        if ($type === 'date' && !array_key_exists('picker', $sanitized)) {
            $sanitized['picker'] = (bool) ($appSettings
                ? $appSettings->resolveCrudDefault('date_field_picker', null, config('crud.date_field_picker', true))
                : config('crud.date_field_picker', true));
        }

        // Lazy options or declarative relationship options for select / radio fields
        if (in_array($type, ['select', 'radio'], true)) {
            $selectedVal = ($mode === 'edit' && $record !== null) ? ($record->{$field['key']} ?? null) : ($field['default'] ?? null);
            $resolved    = $this->options->prepareForFrontend($field, $selectedVal);
            $sanitized   = array_merge($sanitized, $resolved);
        }

        // Standard `file` and `image` fields
        if (in_array($type, ['file', 'image'], true)) {
            if ($type === 'image' && empty($sanitized['accept'])) {
                $sanitized['accept'] = 'image/*';
            }
            if ($mode === 'edit' && $record !== null) {
                $sanitized['existing_file'] = $this->fileUploads->buildExistingFile($field, $record);
            }
        }

        // Chunked file upload fields
        if ($type === 'chunked-file') {
            $sanitized['endpoint']      = $this->chunkUploads->endpoint($field['endpoint'] ?? null);
            $sanitized['chunk_size_mb'] = (int) ($field['chunk_size_mb'] ?? ($appSettings ? $appSettings->uploadSetting('chunk_size_mb', config('crud.chunk_upload.chunk_size_mb', 5)) : config('crud.chunk_upload.chunk_size_mb', 5)));
            $sanitized['max_size_mb']   = (int) ($field['max_size_mb'] ?? ($appSettings ? $appSettings->uploadSetting('max_file_size_mb', config('crud.chunk_upload.max_file_size_mb', 512)) : config('crud.chunk_upload.max_file_size_mb', 512)));
            $sanitized['max_retries']   = (int) ($field['max_retries'] ?? config('crud.chunk_upload.max_retries', 3));
            $sanitized['upload_config'] = $this->chunkUploads->signFieldConfig($field);

            if ($mode === 'edit' && $record !== null) {
                $sanitized['existing_file'] = $this->chunkUploads->buildExistingFile($field, $record);
            }
        }

        // HTML Preview editor fields (evaluate Closure options safely before Inertia)
        if ($type === 'html-preview') {
            $sanitized = array_merge(
                $sanitized,
                $this->resolveHtmlPreviewOptions($field, $record, includeSubjectValue: false)
            );
        }

        return $sanitized;
    }

    protected function prepareCustomActions(array $config, string $baseRoute, ?Model $record = null): array
    {
        $actions = $config['custom_actions'] ?? [];
        if (empty($actions)) {
            return [];
        }

        $user       = Auth::user();
        $modelClass = $config['model'] ?? null;
        $prepared   = [];

        foreach ($actions as $action) {
            if (empty($action['key']) || empty($action['label'])) {
                continue;
            }

            $scope = (string) ($action['scope'] ?? 'row');
            if (!in_array($scope, ['row', 'bulk', 'header'], true)) {
                $scope = 'row';
            }

            if ($user && $modelClass && !empty($action['permission'])) {
                $ability = (string) $action['permission'];
                $allowed = in_array($ability, ['viewAny', 'create', 'export', 'import'], true)
                    ? $user->can($ability, $modelClass)
                    : $user->can($ability, $record ?? new $modelClass());

                if (!$allowed) {
                    continue;
                }
            }

            if ($scope === 'header' && isset($action['visible'])) {
                $isVisible = is_callable($action['visible'])
                    ? (bool) call_user_func($action['visible'])
                    : (bool) $action['visible'];

                if (!$isVisible) {
                    continue;
                }
            } elseif ($record !== null && $scope === 'row' && isset($action['visible'])) {
                $isVisible = is_callable($action['visible'])
                    ? (bool) call_user_func($action['visible'], $record)
                    : (bool) $action['visible'];

                if (!$isVisible) {
                    continue;
                }
            }

            $defaultVariant = $scope === 'header' || $scope === 'bulk' ? 'outline' : 'ghost';
            $item           = [
                'key'     => (string) $action['key'],
                'label'   => (string) $action['label'],
                'scope'   => $scope,
                'icon'    => $action['icon'] ?? null,
                'variant' => $action['variant'] ?? $defaultVariant,
                'method'  => strtolower((string) ($action['method'] ?? 'post')),
                'url'     => $action['url'] ?? "{$baseRoute}/action/{$action['key']}",
                'confirm' => $this->normalizeConfirmConfig($action['confirm'] ?? null),
            ];

            if (!empty($action['options'])) {
                $normalizedOptions = $this->normalizeActionOptions($action['options']);
                if (!empty($normalizedOptions)) {
                    $item['options'] = $normalizedOptions;
                }
            }

            if (!empty($action['value_key'])) {
                $item['value_key'] = (string) $action['value_key'];
            }

            if (!empty($action['show_pinned'])) {
                $item['show_pinned'] = true;
            }

            if (!empty($action['show_in_more'])) {
                $item['show_in_more'] = true;
            }

            if (!empty($action['fields']) && is_array($action['fields'])) {
                $item['fields'] = $this->prepareFieldsForFrontend($action['fields'], 'create');
                if (!empty($action['modal_title'])) {
                    $item['modal_title'] = (string) $action['modal_title'];
                }
                if (!empty($action['modal_description'])) {
                    $item['modal_description'] = (string) $action['modal_description'];
                }
                if (!empty($action['submit_label'])) {
                    $item['submit_label'] = (string) $action['submit_label'];
                }
                if (!empty($action['modal_columns'])) {
                    $item['modal_columns'] = (int) $action['modal_columns'] === 2 ? 2 : 1;
                }
            }

            $prepared[] = $item;
        }

        return $prepared;
    }

    /**
     * Normalize action dropdown options (accepts Closure, associative map, or list of option arrays).
     *
     * @return array<int, array{label: string, value: string, icon?: string}>
     */
    public function normalizeActionOptions(mixed $rawOptions): array
    {
        if ($rawOptions instanceof Closure) {
            $rawOptions = call_user_func($rawOptions);
        }

        if (!is_array($rawOptions) || empty($rawOptions)) {
            return [];
        }

        $normalized = [];
        foreach ($rawOptions as $k => $v) {
            if (is_array($v) && array_key_exists('value', $v)) {
                $opt = [
                    'label' => (string) ($v['label'] ?? $v['value']),
                    'value' => (string) $v['value'],
                ];
                if (!empty($v['icon']) && is_string($v['icon'])) {
                    $opt['icon'] = $v['icon'];
                }
                $normalized[] = $opt;
            } elseif (is_scalar($v)) {
                $normalized[] = [
                    'label' => (string) $v,
                    'value' => (string) $k,
                ];
            }
        }

        return $normalized;
    }

    /**
     * Normalize destructive/action confirmation configs supporting snake_case and camelCase keys.
     *
     * @return array<string, mixed>|null
     */
    protected function normalizeConfirmConfig(mixed $confirm): ?array
    {
        if (!is_array($confirm) || empty($confirm)) {
            return null;
        }

        $normalized = [];

        if (!empty($confirm['title'])) {
            $normalized['title'] = (string) $confirm['title'];
        }
        if (!empty($confirm['description'])) {
            $normalized['description'] = (string) $confirm['description'];
        }

        $confirmLabel = $confirm['confirm_label'] ?? $confirm['confirmLabel'] ?? null;
        if (!empty($confirmLabel)) {
            $normalized['confirmLabel'] = (string) $confirmLabel;
        }

        $confirmText = $confirm['confirm_text'] ?? $confirm['confirmText'] ?? null;
        if ($confirmText !== null && $confirmText !== '') {
            $normalized['confirm_text'] = (string) $confirmText;
        }

        $confirmField = $confirm['confirm_field'] ?? $confirm['confirmField'] ?? $confirm['field'] ?? null;
        if ($confirmField !== null && $confirmField !== '') {
            $normalized['confirm_field'] = (string) $confirmField;
        }

        $confirmPlaceholder = $confirm['confirm_placeholder'] ?? $confirm['confirmPlaceholder'] ?? null;
        if ($confirmPlaceholder !== null && $confirmPlaceholder !== '') {
            $normalized['confirm_placeholder'] = (string) $confirmPlaceholder;
        }

        if (!empty($confirm['warning'])) {
            $normalized['warning'] = (string) $confirm['warning'];
        }

        return !empty($normalized) ? $normalized : null;
    }

    protected function normalizeStickyValue(mixed $sticky): string|false
    {
        if ($sticky === true || $sticky === 'left') {
            return 'left';
        }

        if ($sticky === 'right') {
            return 'right';
        }

        return false;
    }

    protected function normalizeShowActionsMaxVisible(mixed $value): ?int
    {
        if ($value === null || $value === false || $value === '' || $value === 'all') {
            return null;
        }

        if (is_numeric($value)) {
            return max(0, min(10, (int) $value));
        }

        return 2;
    }

    /**
     * Resolve `html-preview` field/show options while safely evaluating Closures server-side.
     *
     * @param  array<string, mixed>  $def
     * @return array<string, mixed>
     */
    protected function resolveHtmlPreviewOptions(
        array $def,
        ?Model $record = null,
        bool $includeSubjectValue = false,
    ): array {
        $eval = static fn (mixed $v): mixed => $v instanceof Closure ? $v($record) : $v;
        $out  = [];

        if (isset($def['subject_field']) && is_string($def['subject_field']) && $def['subject_field'] !== '') {
            $out['subject_field'] = $def['subject_field'];
            if ($includeSubjectValue && $record !== null) {
                $subjectVal = data_get($record, $def['subject_field']);
                $out['subject_value'] = $subjectVal !== null ? (string) $subjectVal : null;
            }
        }

        if (isset($def['placeholders_field']) && is_string($def['placeholders_field']) && $def['placeholders_field'] !== '') {
            $out['placeholders_field'] = $def['placeholders_field'];
        }

        if (array_key_exists('placeholders', $def)) {
            $rawPlaceholders = $eval($def['placeholders']);
            if (is_string($rawPlaceholders)) {
                $rawPlaceholders = array_values(array_filter(
                    array_map(static fn (string $s): string => ltrim(trim($s), ':'), explode(',', $rawPlaceholders)),
                    static fn (string $s): bool => $s !== ''
                ));
            }
            if (is_array($rawPlaceholders)) {
                $out['placeholders'] = array_values(array_map('strval', $rawPlaceholders));
            }
        }

        if (isset($def['placeholder_prefix']) && is_string($def['placeholder_prefix'])) {
            $out['placeholder_prefix'] = $def['placeholder_prefix'];
        }

        if (array_key_exists('sample_data', $def)) {
            $rawSample = $eval($def['sample_data']);
            if (is_array($rawSample)) {
                $normalized = [];
                foreach ($rawSample as $k => $v) {
                    $normalized[(string) $k] = is_scalar($v) ? (string) $v : '';
                }
                $out['sample_data'] = $normalized;
            }
        }

        if (array_key_exists('wrapper_html', $def)) {
            $rawWrapper = $eval($def['wrapper_html']);
            if (is_string($rawWrapper)) {
                $out['wrapper_html'] = $rawWrapper;
            }
        }

        if (array_key_exists('preview_headers', $def)) {
            $rawHeaders = $eval($def['preview_headers']);
            if (is_array($rawHeaders)) {
                $headers = [];
                foreach ($rawHeaders as $h) {
                    if (is_array($h) && isset($h['label'], $h['value'])) {
                        $headers[] = [
                            'label' => (string) $h['label'],
                            'value' => (string) $h['value'],
                        ];
                    }
                }
                $out['preview_headers'] = $headers;
            }
        }

        if (isset($def['preview_height']) && is_numeric($def['preview_height'])) {
            $out['preview_height'] = max(180, min(1600, (int) $def['preview_height']));
        }

        if (isset($def['default_view']) && in_array($def['default_view'], ['write', 'preview', 'split'], true)) {
            $out['default_view'] = $def['default_view'];
        }

        if (array_key_exists('show_source', $def)) {
            $out['show_source'] = (bool) $def['show_source'];
        }

        if (array_key_exists('sandbox', $def) && is_string($def['sandbox'])) {
            $out['sandbox'] = $def['sandbox'];
        }

        return $out;
    }

    protected function resolveImportFormatUrl(array $config, string $routePrefix, string $baseRoute): ?string
    {
        if (!empty($config['import_format_url'])) {
            return (string) $config['import_format_url'];
        }

        if (!empty($config['import']['columns']) || !empty($config['fields'])) {
            if (Route::has("{$routePrefix}.import-sample")) {
                return route("{$routePrefix}.import-sample", [], false);
            }

            return "{$baseRoute}/import-sample";
        }

        return null;
    }

    /**
     * Resolve the base index URL path for a resource config without evaluating
     * lazy filters, stats, or policy action lists.
     */
    public function resolveIndexPath(array $config): string
    {
        $modelBaseName = isset($config['model']) ? class_basename($config['model']) : 'Record';
        $routePrefix   = $config['route_prefix'] ?? Str::kebab(Str::plural($modelBaseName));

        return $this->resolveBaseRoute($config, $routePrefix);
    }

    protected function resolveBaseRoute(array $config, string $routePrefix): string
    {
        if (!empty($config['base_route'])) {
            return rtrim((string) $config['base_route'], '/');
        }

        if (Route::has("{$routePrefix}.index")) {
            return rtrim(route("{$routePrefix}.index", [], false), '/') ?: '/';
        }

        $urlPrefix = rtrim((string) ($config['url_prefix'] ?? config('crud.url_prefix', '/dashboard')), '/');

        return ($urlPrefix !== '' ? $urlPrefix : '') . '/' . ltrim($routePrefix, '/');
    }

    protected function resolveActionRoute(array $config, string $configKey, string $routeName, string $fallback): string
    {
        if (!empty($config[$configKey])) {
            return (string) $config[$configKey];
        }

        if (Route::has($routeName)) {
            return route($routeName, [], false);
        }

        return $fallback;
    }

    protected function resolveBreadcrumbs(
        array $config,
        string $indexTitle,
        string $baseRoute,
        string $context,
        ?string $recordTitle = null,
    ): array {
        if (isset($config['breadcrumbs']) && is_array($config['breadcrumbs'])) {
            $crumbs = $config['breadcrumbs'];
        } else {
            $crumbs = [];
            $root   = config('crud.breadcrumbs.root');

            if (is_array($root) && !empty($root['title'])) {
                $crumbs[] = [
                    'title' => (string) $root['title'],
                    'href'  => (string) ($root['href'] ?? '/'),
                ];
            }

            $crumbs[] = [
                'title' => $indexTitle,
                'href'  => $baseRoute,
            ];
        }

        if ($context === 'create') {
            $crumbs[] = ['title' => 'Create', 'href' => ''];
        } elseif ($context === 'edit') {
            $crumbs[] = ['title' => 'Edit', 'href' => ''];
        } elseif ($context === 'show') {
            $crumbs[] = ['title' => $recordTitle ?? 'Details', 'href' => ''];
        }

        return $crumbs;
    }
}
