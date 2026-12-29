<?php

namespace NagibMahfuj\Crud;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Base controller for config-driven CRUD operations.
 *
 * Extend this controller and implement resourceConfig() to get full
 * index/create/store/show/edit/update/destroy/bulkDestroy/restore/forceDestroy/
 * export/import/importSample/handleAction functionality out of the box.
 */
abstract class CrudController extends Controller
{
    use AuthorizesRequests;

    protected CrudService $crud;

    public function __construct(CrudService $crud)
    {
        $this->crud = $crud;
    }

    /**
     * Define the resource configuration.
     * Sub-controllers MUST implement this.
     *
     * @return array<string, mixed>
     */
    abstract protected function resourceConfig(): array;

    /**
     * Public accessor used by background jobs (e.g. ProcessCrudImportJob)
     * to resolve fresh resource config without serializing closures.
     *
     * @return array<string, mixed>
     */
    public function getResourceConfigForImport(): array
    {
        return $this->resourceConfig();
    }

    /**
     * Build a base query (optionally with eager-loading).
     * Override in sub-controllers to add scopes, eager loads, etc.
     *
     * @return Builder<Model>
     */
    protected function baseQuery()
    {
        $config = $this->resourceConfig();
        $model  = new $config['model'];

        $query = $model->newQuery();

        if (!empty($config['with'])) {
            $query->with($config['with']);
        }

        if (!empty($config['with_count'])) {
            $query->withCount($config['with_count']);
        }

        return $query;
    }

    /**
     * Optional KPI stat cards rendered above the index table.
     * Override in sub-controllers or define `'stats' => fn ($query) => [...]` in resourceConfig().
     *
     * @param  Builder<Model>  $baseQuery
     * @return array<int, array{title: string, value: string|int|float, change?: int|float, description?: string, icon?: string}>
     */
    protected function stats($baseQuery): array
    {
        $config = $this->resourceConfig();

        if (isset($config['stats'])) {
            if (is_callable($config['stats'])) {
                return (array) call_user_func($config['stats'], clone $baseQuery);
            }

            if (is_array($config['stats'])) {
                return $config['stats'];
            }
        }

        return [];
    }

    /**
     * Return the Inertia page path prefix (e.g., 'Dashboard/Products').
     */
    protected function pagePrefix(): string
    {
        $config = $this->resourceConfig();

        return $config['page_prefix'] ?? 'Dashboard/' . class_basename($config['model']) . 's';
    }

    /**
     * Resolve the route name prefix for redirects.
     *
     * @param  array<string, mixed>  $config
     */
    protected function routePrefix(array $config): string
    {
        return $config['route_prefix'] ?? strtolower(class_basename($config['model'])) . 's';
    }

    /**
     * Hook called before saving a model.
     *
     * @param  Model  $model
     * @param  array<string, mixed>  $data
     */
    protected function beforeSave($model, array $data, string $action): void
    {
        // Override in sub-controllers
    }

    /**
     * Hook called after saving a model.
     *
     * @param  Model  $model
     * @param  array<string, mixed>  $data
     */
    protected function afterSave($model, array $data, string $action): void
    {
        // Override in sub-controllers
    }

    // ── CRUD Methods ──────────────────────────────────────────

    /**
     * @return InertiaResponse
     */
    public function index(Request $request)
    {
        $config = $this->resourceConfig();

        $this->authorize('viewAny', $config['model']);

        $baseQuery = $this->baseQuery();
        $stats     = $this->stats($baseQuery);
        $query     = $this->crud->buildIndexQuery(clone $baseQuery, $request, $config);
        $data      = $this->crud->paginate($query, $request, $this->crud->resolvedDefaultPerPage($config));

        // Apply display_format and attach per-row metadata (_can, _actions, _record_title)
        // on a serialized row array so custom formatted strings never collide with Eloquent attribute casts.
        $columns = $config['columns'] ?? [];
        $user    = $request->user();
        $data->getCollection()->transform(function ($record) use ($columns, $config, $user) {
            // Compute row permissions, action visibility & display_format against the untouched Eloquent model
            $rowMeta = $this->crud->evaluateRowMetadata($config, $record, $user);

            $formattedValues = [];
            foreach ($columns as $column) {
                if (isset($column['display_format']) && is_callable($column['display_format'])) {
                    $formattedValues[$column['key']] = call_user_func($column['display_format'], $record);
                }
            }

            $row = $record instanceof Model ? $record->toArray() : (array) $record;

            foreach ($formattedValues as $key => $formattedVal) {
                $row[$key] = $formattedVal;
            }

            foreach ($rowMeta as $metaKey => $metaVal) {
                $row[$metaKey] = $metaVal;
            }

            return $row;
        });

        return Inertia::render($this->pagePrefix() . '/Index', [
            'data'    => $data,
            'meta'    => $this->crud->buildMeta($config, 'index', null, $request, $baseQuery),
            'stats'   => $stats,
            'filters' => (object) $request->only([
                'search', 'sort', 'direction', 'per_page', 'trashed',
                ...collect($config['filters'] ?? [])->map(fn ($f) => "filter_{$f['key']}")->toArray(),
                ...collect($config['filters'] ?? [])->where('type', 'date_range')->flatMap(fn ($f) => ["filter_{$f['key']}_from", "filter_{$f['key']}_to"])->toArray(),
            ]),
        ]);
    }

    /**
     * @return InertiaResponse|JsonResponse
     */
    public function create()
    {
        $config = $this->resourceConfig();

        $this->authorize('create', $config['model']);

        $fields  = $this->crud->prepareFieldsForFrontend($config['fields'] ?? [], 'create');
        $payload = [
            'meta'   => $this->crud->buildMeta($config, 'create'),
            'fields' => $fields,
            'mode'   => 'create',
        ];

        // Support embedded modal/drawer form loading
        if (request()->header('X-Crud-Form') === '1') {
            return response()->json($payload);
        }

        return Inertia::render($this->pagePrefix() . '/Form', $payload);
    }

    /**
     * @return RedirectResponse
     */
    public function store(Request $request)
    {
        $config = $this->resourceConfig();

        $this->authorize('create', $config['model']);

        $fields     = $config['fields'] ?? [];
        $rules      = $this->crud->buildValidationRules($fields, null, 'create', '', $request);
        $attributes = $this->crud->buildValidationAttributes($fields);
        $data       = $request->validate($rules, [], $attributes);

        $model = new $config['model'];
        $this->crud->fillModel($model, $data, $fields);
        $this->crud->processUploadedFiles($model, $request, $data, $fields);

        if (in_array('created_by', $model->getFillable(), true)) {
            $model->created_by = Auth::id();
        }
        if (in_array('updated_by', $model->getFillable(), true)) {
            $model->updated_by = Auth::id();
        }

        $this->beforeSave($model, $data, 'create');

        $model->save();

        $this->afterSave($model, $data, 'create');

        $allowBack = $request->header('X-Crud-Embedded') === '1';

        return $this->redirectAfterMutation($request, $config, $allowBack)
            ->with('success', ($config['resource_name'] ?? 'Record') . ' created successfully.');
    }

    /**
     * @return InertiaResponse
     */
    public function show(int|string $id)
    {
        $config = $this->resourceConfig();
        $query  = $this->baseQuery();

        if ($this->crud->usesSoftDeletes($config) && method_exists($query->getModel(), 'bootSoftDeletes')) {
            $query->withTrashed();
        }

        $model = $query->findOrFail($id);

        $this->authorize('view', $model);

        $rowMeta = $this->crud->evaluateRowMetadata($config, $model, Auth::user());
        foreach ($rowMeta as $metaKey => $metaVal) {
            $model->setAttribute($metaKey, $metaVal);
        }

        return Inertia::render($this->pagePrefix() . '/Show', [
            'meta'       => $this->crud->buildMeta($config, 'show', $model),
            'record'     => $model,
            'showFields' => $this->crud->prepareShowFields($config, $model),
        ]);
    }

    /**
     * @return InertiaResponse|JsonResponse
     */
    public function edit(int|string $id)
    {
        $config = $this->resourceConfig();
        $model  = $this->baseQuery()->findOrFail($id);

        $this->authorize('update', $model);

        $fields  = $this->crud->prepareFieldsForFrontend($config['fields'] ?? [], 'edit', $model);
        $payload = [
            'meta'   => $this->crud->buildMeta($config, 'edit', $model),
            'fields' => $fields,
            'record' => $model,
            'mode'   => 'edit',
        ];

        // Support embedded modal/drawer form loading
        if (request()->header('X-Crud-Form') === '1') {
            return response()->json($payload);
        }

        return Inertia::render($this->pagePrefix() . '/Form', $payload);
    }

    /**
     * @return RedirectResponse
     */
    public function update(Request $request, int|string $id)
    {
        $config = $this->resourceConfig();
        $model  = (new $config['model'])->findOrFail($id);

        $this->authorize('update', $model);

        $fields = $config['fields'] ?? [];
        $rules  = $this->crud->buildValidationRules($fields, $model, 'update', '', $request);

        if ($request->isMethod('patch')) {
            $rules = collect($rules)->map(function ($fieldRules) {
                return array_map(
                    fn ($r) => is_string($r) && str_starts_with($r, 'required') ? 'sometimes' : $r,
                    $fieldRules
                );
            })->toArray();
        }

        $attributes = $this->crud->buildValidationAttributes($fields);
        $data       = $request->validate($rules, [], $attributes);

        $this->crud->fillModel($model, $data, $fields);
        $this->crud->processUploadedFiles($model, $request, $data, $fields);

        if (in_array('updated_by', $model->getFillable(), true)) {
            $model->updated_by = Auth::id();
        }

        $this->beforeSave($model, $data, 'update');

        $model->save();

        $this->afterSave($model, $data, 'update');

        $allowBack = $request->isMethod('patch') || $request->header('X-Crud-Embedded') === '1';

        return $this->redirectAfterMutation($request, $config, $allowBack)
            ->with('success', ($config['resource_name'] ?? 'Record') . ' updated successfully.');
    }

    /**
     * @return RedirectResponse
     */
    public function destroy(int|string $id)
    {
        $config = $this->resourceConfig();
        $model  = (new $config['model'])->findOrFail($id);

        $this->authorize('delete', $model);

        $this->crud->deleteUploadedFiles($model, $config['fields'] ?? [], false);
        $model->delete();

        return $this->redirectAfterMutation(request(), $config, true)
            ->with('success', ($config['resource_name'] ?? 'Record') . ' deleted successfully.');
    }

    /**
     * @return RedirectResponse
     */
    public function bulkDestroy(Request $request)
    {
        $config = $this->resourceConfig();

        $validated = $request->validate([
            'ids'   => ['required', 'array', 'min:1'],
            'ids.*' => ['required'],
        ]);

        $modelClass = $config['model'];
        $records    = (new $modelClass)->newQuery()->whereKey($validated['ids'])->get();

        foreach ($records as $record) {
            $this->authorize('delete', $record);
        }

        $fields = $config['fields'] ?? [];
        foreach ($records as $record) {
            $this->crud->deleteUploadedFiles($record, $fields, false);
            $record->delete();
        }

        $count = $records->count();
        $label = $config['resource_name'] ?? 'Record';

        return $this->redirectAfterMutation($request, $config, true)
            ->with('success', "{$count} {$label}(s) deleted successfully.");
    }

    // ── SoftDeletes Trash Management ──────────────────────────

    /**
     * @return RedirectResponse
     */
    public function restore(int|string $id)
    {
        $config = $this->resourceConfig();
        if (!$this->crud->usesSoftDeletes($config)) {
            abort(404);
        }

        $modelClass = $config['model'];
        $model      = $modelClass::withTrashed()->findOrFail($id);

        $this->authorize('restore', $model);

        $model->restore();

        return $this->redirectAfterMutation(request(), $config, true)
            ->with('success', ($config['resource_name'] ?? 'Record') . ' restored successfully.');
    }

    /**
     * @return RedirectResponse
     */
    public function forceDestroy(int|string $id)
    {
        $config = $this->resourceConfig();
        if (!$this->crud->usesSoftDeletes($config)) {
            abort(404);
        }

        $modelClass = $config['model'];
        $model      = $modelClass::withTrashed()->findOrFail($id);

        $this->authorize('forceDelete', $model);

        $this->crud->deleteUploadedFiles($model, $config['fields'] ?? [], true);
        $model->forceDelete();

        return $this->redirectAfterMutation(request(), $config, true)
            ->with('success', ($config['resource_name'] ?? 'Record') . ' permanently deleted.');
    }

    /**
     * @return RedirectResponse
     */
    public function bulkRestore(Request $request)
    {
        $config = $this->resourceConfig();
        if (!$this->crud->usesSoftDeletes($config)) {
            abort(404);
        }

        $validated = $request->validate([
            'ids'   => ['required', 'array', 'min:1'],
            'ids.*' => ['required'],
        ]);

        $modelClass = $config['model'];
        $records    = $modelClass::withTrashed()->whereKey($validated['ids'])->get();

        foreach ($records as $record) {
            $this->authorize('restore', $record);
        }

        foreach ($records as $record) {
            $record->restore();
        }

        $count = $records->count();
        $label = $config['resource_name'] ?? 'Record';

        return $this->redirectAfterMutation($request, $config, true)
            ->with('success', "{$count} {$label}(s) restored successfully.");
    }

    /**
     * @return RedirectResponse
     */
    public function bulkForceDestroy(Request $request)
    {
        $config = $this->resourceConfig();
        if (!$this->crud->usesSoftDeletes($config)) {
            abort(404);
        }

        $validated = $request->validate([
            'ids'   => ['required', 'array', 'min:1'],
            'ids.*' => ['required'],
        ]);

        $modelClass = $config['model'];
        $records    = $modelClass::withTrashed()->whereKey($validated['ids'])->get();

        foreach ($records as $record) {
            $this->authorize('forceDelete', $record);
        }

        $fields = $config['fields'] ?? [];
        foreach ($records as $record) {
            $this->crud->deleteUploadedFiles($record, $fields, true);
            $record->forceDelete();
        }

        $count = $records->count();
        $label = $config['resource_name'] ?? 'Record';

        return $this->redirectAfterMutation($request, $config, true)
            ->with('success', "{$count} {$label}(s) permanently deleted.");
    }

    /**
     * Hook called after replicating a model in duplicate(), before saving.
     * Override in sub-controllers to customize cloned attributes (e.g., reset status or unique codes).
     *
     * @param  Model  $replica
     * @param  Model  $original
     */
    protected function prepareDuplicate($replica, $original): void
    {
        $attrs = $replica->getAttributes();

        if (isset($attrs['title']) && is_string($attrs['title']) && $attrs['title'] !== '') {
            $replica->setAttribute('title', $attrs['title'] . ' (Copy)');
        } elseif (isset($attrs['name']) && is_string($attrs['name']) && $attrs['name'] !== '') {
            $replica->setAttribute('name', $attrs['name'] . ' (Copy)');
        }

        if (isset($attrs['slug']) && is_string($attrs['slug']) && $attrs['slug'] !== '') {
            $baseSlug   = preg_replace('/-copy(-\d+)?$/', '', $attrs['slug']) ?: $attrs['slug'];
            $candidate  = "{$baseSlug}-copy";
            $counter    = 2;
            $modelClass = $original::class;

            $exists = function (string $slug) use ($modelClass): bool {
                $q = method_exists($modelClass, 'withTrashed')
                    ? $modelClass::withTrashed()
                    : $modelClass::query();

                return $q->where('slug', $slug)->exists();
            };

            while ($exists($candidate)) {
                $candidate = "{$baseSlug}-copy-{$counter}";
                $counter++;
            }

            $replica->setAttribute('slug', $candidate);
        }

        if (in_array('created_by', $replica->getFillable(), true)) {
            $replica->created_by = Auth::id();
        }
        if (in_array('updated_by', $replica->getFillable(), true)) {
            $replica->updated_by = Auth::id();
        }
    }

    /**
     * Duplicate an existing record when `'duplicate'` is enabled in `resourceConfig()['actions']`.
     *
     * @return RedirectResponse
     */
    public function duplicate(int|string $id)
    {
        $config = $this->resourceConfig();

        if (!in_array('duplicate', $config['actions'] ?? [], true)) {
            abort(403, 'Duplicate is not enabled for this resource.');
        }

        $original = (new $config['model'])->findOrFail($id);

        $this->authorize('view', $original);
        $this->authorize('create', $config['model']);

        // Exclude user-configured attributes and uploaded file columns so clones don't share deletable files
        $fileColumns = [];
        foreach ($config['fields'] ?? [] as $field) {
            if (in_array($field['type'] ?? '', ['file', 'image', 'chunked-file'], true)) {
                if (!empty($field['path_column'])) {
                    $fileColumns[] = (string) $field['path_column'];
                } elseif (!empty($field['key'])) {
                    $fileColumns[] = (string) $field['key'];
                }
                if (!empty($field['name_column'])) {
                    $fileColumns[] = (string) $field['name_column'];
                }
                if (!empty($field['size_column'])) {
                    $fileColumns[] = (string) $field['size_column'];
                }
            }
        }

        $except  = array_values(array_unique(array_merge((array) ($config['duplicate_except'] ?? []), $fileColumns)));
        $replica = $original->replicate($except);

        $this->prepareDuplicate($replica, $original);

        $replica->save();

        return $this->redirectAfterMutation(request(), $config, true)
            ->with('success', ($config['resource_name'] ?? 'Record') . ' duplicated successfully.');
    }

    // ── Declarative Custom Actions ────────────────────────────

    /**
     * @return mixed
     */
    public function handleAction(Request $request, string $action)
    {
        $config    = $this->resourceConfig();
        $actionDef = collect($config['custom_actions'] ?? [])->firstWhere('key', $action);

        if (!$actionDef || !isset($actionDef['handler']) || !is_callable($actionDef['handler'])) {
            abort(404, "Action '{$action}' is not defined.");
        }

        $scope      = (string) ($actionDef['scope'] ?? 'row');
        $modelClass = $config['model'];
        $permission = $actionDef['permission'] ?? null;

        if ($scope === 'header') {
            if ($permission) {
                $ability = (string) $permission;
                if (in_array($ability, ['viewAny', 'create', 'export', 'import'], true)) {
                    $this->authorize($ability, $modelClass);
                } else {
                    $this->authorize($ability, new $modelClass());
                }
            }
            $target = null;
        } elseif ($scope === 'bulk') {
            $validated = $request->validate([
                'ids'   => ['required', 'array', 'min:1'],
                'ids.*' => ['required'],
            ]);
            $records = (new $modelClass)->newQuery()->whereKey($validated['ids'])->get();

            if ($permission) {
                foreach ($records as $record) {
                    $this->authorize((string) $permission, $record);
                }
            }
            $target = $records;
        } else {
            $validated = $request->validate([
                'id' => ['required'],
            ]);
            $record = (new $modelClass)->newQuery()->findOrFail($validated['id']);

            if ($permission) {
                $this->authorize((string) $permission, $record);
            }
            $target = $record;
        }

        // Validate option dropdown value when action defines `options`
        if (!empty($actionDef['options'])) {
            $options = $this->crud->normalizeActionOptions($actionDef['options']);
            if (!empty($options)) {
                $allowedValues = array_column($options, 'value');
                $request->validate([
                    'value' => ['required', 'string', Rule::in($allowedValues)],
                ]);
            }
        }

        // Validate action modal form fields when action defines `fields`
        $validatedFields = [];
        if (!empty($actionDef['fields']) && is_array($actionDef['fields'])) {
            $actionFields    = $actionDef['fields'];
            $rules           = $this->crud->buildValidationRules($actionFields, $scope === 'row' ? $target : null, 'create', '', $request);
            $attributes      = $this->crud->buildValidationAttributes($actionFields);
            $validatedFields = $request->validate($rules, [], $attributes);
        }

        $response = call_user_func($actionDef['handler'], $target, $request, $validatedFields);

        if ($response !== null) {
            return $response;
        }

        return back()->with('success', ($actionDef['label'] ?? 'Action') . ' completed successfully.');
    }

    // ── Export & Import ───────────────────────────────────────

    /**
     * @return StreamedResponse
     */
    public function export(Request $request)
    {
        $config = $this->resourceConfig();

        if (!in_array('export', $config['actions'] ?? [], true)) {
            abort(403, 'Export is not enabled for this resource.');
        }

        $this->authorize('export', $config['model']);

        $query = $this->baseQuery();
        $query = $this->crud->buildIndexQuery($query, $request, $config);

        // Optional selected-row export (`?ids=1,2,3` or `?ids[]=1&ids[]=2`)
        $rawIds = $request->input('ids');
        if ($rawIds !== null && $rawIds !== '' && $rawIds !== []) {
            $ids = is_array($rawIds)
                ? array_values(array_filter(array_map('trim', array_map('strval', $rawIds)), fn ($v) => $v !== ''))
                : array_values(array_filter(array_map('trim', explode(',', (string) $rawIds)), fn ($v) => $v !== ''));

            if (!empty($ids)) {
                $query->whereKey($ids);
            }
        }

        $filename = ($config['route_prefix'] ?? 'export') . '-' . date('Y-m-d') . '.csv';

        return $this->crud->exportCsv($query, $config['columns'] ?? [], $filename);
    }

    /**
     * @return RedirectResponse|JsonResponse
     */
    public function import(Request $request)
    {
        $config = $this->resourceConfig();

        if (!in_array('import', $config['actions'] ?? [], true)) {
            abort(403, 'Import is not enabled for this resource.');
        }

        $this->authorize('import', $config['model']);

        $result = $this->crud->csvImports()->initiate($request, $config, static::class);

        if ($request->wantsJson() && !$request->header('X-Inertia')) {
            return response()->json($result, $result['queued'] ? 202 : 200);
        }

        $status  = $result['status'];
        $message = $result['queued']
            ? 'Import queued for background processing.'
            : "Imported {$status['successful_rows']} record(s) successfully" . ($status['failed_rows'] > 0 ? " ({$status['failed_rows']} failed)." : '.');

        return back()
            ->with('success', $message)
            ->with('data', [
                'import_id'     => $result['import_id'],
                'import_queued' => $result['queued'],
                'import_status' => $status,
            ]);
    }

    /**
     * @return StreamedResponse
     */
    public function importSample()
    {
        $config = $this->resourceConfig();

        if (!in_array('import', $config['actions'] ?? [], true)) {
            abort(403, 'Import is not enabled for this resource.');
        }

        $this->authorize('import', $config['model']);

        return $this->crud->csvImports()->streamSampleCsv($config);
    }

    /**
     * Redirect back to the index page preserving active query string (search, filters,
     * trashed scope, sort, page) when the mutation originated on the resource index URL.
     * Falls back to `route("{$routePrefix}.index")` for full-page forms or show-page deletes.
     *
     * @param  array<string, mixed>  $config
     * @return RedirectResponse
     */
    protected function redirectAfterMutation(Request $request, array $config, bool $allowBack = true)
    {
        $routePrefix = $this->routePrefix($config);

        if ($allowBack) {
            $referer = (string) $request->headers->get('referer', '');
            if ($referer !== '') {
                $refererHost = parse_url($referer, PHP_URL_HOST);
                $requestHost = $request->getHost();

                if ($refererHost === null || strcasecmp((string) $refererHost, $requestHost) === 0) {
                    $refererPath = rtrim((string) parse_url($referer, PHP_URL_PATH), '/') ?: '/';
                    $indexUrl    = $this->crud->resolveIndexPath($config);
                    $indexPath   = rtrim((string) parse_url($indexUrl, PHP_URL_PATH), '/') ?: '/';

                    if ($refererPath === $indexPath) {
                        return redirect()->to($referer);
                    }
                }
            }
        }

        return redirect()->route("{$routePrefix}.index");
    }
}
