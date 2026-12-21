<?php

namespace NagibMahfuj\Crud\Support\Generator;

use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Str;

/**
 * Generates clean Eloquent Models (supporting Laravel 13 #[Fillable] and classic $fillable),
 * typed Migrations (with SoftDeletes, indexes, defaults, and foreign keys), and converts
 * user-defined columns into CRUD schema descriptors for immediate scaffolding.
 */
class ModelScaffolder
{
    public function __construct(protected Filesystem $files) {}

    /**
     * Normalize a user-provided model name like `billing/invoice` -> `Billing/Invoice`.
     */
    public function normalizeModelRef(string $raw): string
    {
        $segments = array_values(array_filter(
            preg_split('/[\/\\\\]+/', trim($raw)) ?: [],
            fn ($s) => $s !== ''
        ));

        return implode('/', array_map(fn ($s) => Str::studly($s), $segments));
    }

    /**
     * Validate that every path segment is a valid PHP class identifier.
     */
    public function isValidModelRef(string $modelRef): bool
    {
        if ($modelRef === '') {
            return false;
        }

        foreach (explode('/', $modelRef) as $segment) {
            if (!preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $segment)) {
                return false;
            }
        }

        return true;
    }

    public function modelFilePath(string $modelRef): string
    {
        $modelRoot = trim((string) config('crud.generator.model_path', 'app/Models'), '/');

        return base_path("{$modelRoot}/{$modelRef}.php");
    }

    public function inferTableName(string $modelRef): string
    {
        return Str::snake(Str::pluralStudly(class_basename(str_replace('/', '\\', $modelRef))));
    }

    /**
     * Generate the Eloquent Model PHP file.
     *
     * @param  array<int, array<string, mixed>>  $columns
     * @return array{path: string, relative_path: string, fqcn: string, table: string, status: string}
     */
    public function writeModel(
        string $modelRef,
        array $columns,
        bool $softDeletes = false,
        bool $hasFactory = true,
        bool $force = false,
    ): array {
        $modelRef  = $this->normalizeModelRef($modelRef);
        $parts     = explode('/', $modelRef);
        $className = array_pop($parts);
        $subNs     = !empty($parts) ? '\\' . implode('\\', $parts) : '';
        $namespace = 'App\\Models' . $subNs;
        $fqcn      = "{$namespace}\\{$className}";
        $table     = $this->inferTableName($modelRef);
        $path      = $this->modelFilePath($modelRef);
        $relPath   = ltrim(str_replace(base_path(), '', $path), '/');

        if ($this->files->exists($path) && !$force) {
            return [
                'path'          => $path,
                'relative_path' => $relPath,
                'fqcn'          => $fqcn,
                'table'         => $table,
                'status'        => 'EXISTS',
            ];
        }

        $status  = $this->files->exists($path) ? 'OVERWRITTEN' : 'CREATED';
        $content = $this->buildModelSource($namespace, $className, $columns, $softDeletes, $hasFactory);

        $this->files->ensureDirectoryExists(dirname($path));
        $this->files->put($path, $content);

        return [
            'path'          => $path,
            'relative_path' => $relPath,
            'fqcn'          => $fqcn,
            'table'         => $table,
            'status'        => $status,
        ];
    }

    /**
     * Generate a timestamped database migration file for the new model's table.
     *
     * @param  array<int, array<string, mixed>>  $columns
     * @return array{path: string, relative_path: string, table: string, status: string}
     */
    public function writeMigration(
        string $modelRef,
        array $columns,
        bool $softDeletes = false,
        bool $force = false,
    ): array {
        $table         = $this->inferTableName($modelRef);
        $migrationsDir = database_path('migrations');
        $suffix        = "create_{$table}_table";
        $existing      = $this->files->isDirectory($migrationsDir)
            ? $this->files->glob("{$migrationsDir}/*_{$suffix}.php")
            : [];

        if (!empty($existing) && !$force) {
            return [
                'path'          => $existing[0],
                'relative_path' => ltrim(str_replace(base_path(), '', $existing[0]), '/'),
                'table'         => $table,
                'status'        => 'EXISTS',
            ];
        }

        $targetPath = !empty($existing)
            ? $existing[0]
            : $migrationsDir . '/' . date('Y_m_d_His') . "_{$suffix}.php";

        $status  = !empty($existing) ? 'OVERWRITTEN' : 'CREATED';
        $content = $this->buildMigrationSource($table, $columns, $softDeletes);

        $this->files->ensureDirectoryExists($migrationsDir);
        $this->files->put($targetPath, $content);

        return [
            'path'          => $targetPath,
            'relative_path' => ltrim(str_replace(base_path(), '', $targetPath), '/'),
            'table'         => $table,
            'status'        => $status,
        ];
    }

    /**
     * Convert in-wizard column definitions into the schema array shape expected by CrudGenerateCommand.
     *
     * @param  array<int, array<string, mixed>>  $columns
     * @return array<int, array{name: string, type: string, crud_type: string, nullable: bool, default: mixed}>
     */
    public function toCrudColumns(array $columns, bool $softDeletes = false): array
    {
        $result = [
            [
                'name'      => 'id',
                'type'      => 'bigint',
                'crud_type' => 'number',
                'nullable'  => false,
                'default'   => null,
            ],
        ];

        foreach ($columns as $col) {
            $name = (string) $col['name'];
            $type = (string) ($col['type'] ?? 'string');

            $crudType = match ($type) {
                'text'                         => 'textarea',
                'integer', 'bigInteger', 'decimal' => 'number',
                'boolean'                      => 'toggle',
                'date'                         => 'date',
                'datetime'                     => 'datetime',
                'foreignId'                    => 'select',
                'json'                         => 'tags',
                default                        => $name === 'email'
                    ? 'email'
                    : ($name === 'password' ? 'password' : 'text'),
            };

            $result[] = [
                'name'      => $name,
                'type'      => $type,
                'crud_type' => $crudType,
                'nullable'  => (bool) ($col['nullable'] ?? false),
                'default'   => $col['default'] ?? null,
            ];
        }

        if ($softDeletes) {
            $result[] = [
                'name'      => 'deleted_at',
                'type'      => 'timestamp',
                'crud_type' => 'datetime',
                'nullable'  => true,
                'default'   => null,
            ];
        }

        $result[] = [
            'name'      => 'created_at',
            'type'      => 'timestamp',
            'crud_type' => 'datetime',
            'nullable'  => true,
            'default'   => null,
        ];
        $result[] = [
            'name'      => 'updated_at',
            'type'      => 'timestamp',
            'crud_type' => 'datetime',
            'nullable'  => true,
            'default'   => null,
        ];

        return $result;
    }

    // ── Source Builders ──────────────────────────────────────

    /**
     * @param  array<int, array<string, mixed>>  $columns
     */
    protected function buildModelSource(
        string $namespace,
        string $className,
        array $columns,
        bool $softDeletes,
        bool $hasFactory,
    ): string {
        $useLaravel13Fillable = $this->hostUsesFillableAttribute();
        $imports              = ['Illuminate\\Database\\Eloquent\\Model'];
        $traits               = [];
        $fillableNames        = array_map(fn ($c) => (string) $c['name'], $columns);
        $casts                = [];
        $relations            = [];

        if ($useLaravel13Fillable && !empty($fillableNames)) {
            $imports[] = 'Illuminate\\Database\\Eloquent\\Attributes\\Fillable';
        }
        if ($hasFactory) {
            $imports[] = 'Illuminate\\Database\\Eloquent\\Factories\\HasFactory';
            $traits[]  = 'HasFactory';
        }
        if ($softDeletes) {
            $imports[] = 'Illuminate\\Database\\Eloquent\\SoftDeletes';
            $traits[]  = 'SoftDeletes';
        }

        foreach ($columns as $col) {
            $name = (string) $col['name'];
            $type = (string) ($col['type'] ?? 'string');

            if ($type === 'boolean') {
                $casts[$name] = 'boolean';
            } elseif ($type === 'date') {
                $casts[$name] = 'date';
            } elseif ($type === 'datetime') {
                $casts[$name] = 'datetime';
            } elseif ($type === 'json') {
                $casts[$name] = 'array';
            } elseif ($type === 'decimal') {
                $scale        = (int) ($col['scale'] ?? 2);
                $casts[$name] = "decimal:{$scale}";
            } elseif ($type === 'foreignId') {
                $imports[]      = 'Illuminate\\Database\\Eloquent\\Relations\\BelongsTo';
                $relationName   = Str::camel(preg_replace('/_id$/', '', $name) ?: $name);
                $relatedModel   = (string) ($col['foreign_model'] ?? ('\\App\\Models\\' . Str::studly(preg_replace('/_id$/', '', $name) ?: $name)));
                $relatedModel   = '\\' . ltrim($relatedModel, '\\');
                $relations[]    = [
                    'method' => $relationName,
                    'model'  => $relatedModel,
                    'column' => $name,
                ];
            }
        }

        $imports = array_values(array_unique($imports));
        sort($imports);

        $lines   = ['<?php', '', "namespace {$namespace};", ''];
        foreach ($imports as $import) {
            $lines[] = "use {$import};";
        }
        $lines[] = '';

        if ($useLaravel13Fillable && !empty($fillableNames)) {
            $quoted  = implode(', ', array_map(fn ($f) => "'{$f}'", $fillableNames));
            $lines[] = "#[Fillable([{$quoted}])]";
        }

        $lines[] = "class {$className} extends Model";
        $lines[] = '{';

        if (!empty($traits)) {
            $lines[] = '    use ' . implode(', ', $traits) . ';';
        }

        if (!$useLaravel13Fillable && !empty($fillableNames)) {
            if (!empty($traits)) {
                $lines[] = '';
            }
            $lines[] = '    protected $fillable = [';
            foreach ($fillableNames as $f) {
                $lines[] = "        '{$f}',";
            }
            $lines[] = '    ];';
        }

        if (!empty($casts)) {
            $lines[] = '';
            $lines[] = '    protected function casts(): array';
            $lines[] = '    {';
            $lines[] = '        return [';
            foreach ($casts as $colName => $castType) {
                $lines[] = "            '{$colName}' => '{$castType}',";
            }
            $lines[] = '        ];';
            $lines[] = '    }';
        }

        foreach ($relations as $rel) {
            $lines[] = '';
            $lines[] = "    public function {$rel['method']}(): BelongsTo";
            $lines[] = '    {';
            $lines[] = "        return \$this->belongsTo({$rel['model']}::class, '{$rel['column']}');";
            $lines[] = '    }';
        }

        $lines[] = '}';
        $lines[] = '';

        return implode("\n", $lines);
    }

    /**
     * @param  array<int, array<string, mixed>>  $columns
     */
    protected function buildMigrationSource(string $table, array $columns, bool $softDeletes): string
    {
        $colLines = [];

        foreach ($columns as $col) {
            $name     = (string) $col['name'];
            $type     = (string) ($col['type'] ?? 'string');
            $nullable = (bool) ($col['nullable'] ?? false);
            $unique   = (bool) ($col['unique'] ?? false);
            $index    = (bool) ($col['index'] ?? false);
            $default  = $col['default'] ?? null;

            if ($type === 'foreignId') {
                $fkTable = (string) ($col['foreign_table'] ?? Str::plural(preg_replace('/_id$/', '', $name) ?: $name));
                $def     = "\$table->foreignId('{$name}')";
                if ($nullable) {
                    $def .= '->nullable()';
                }
                $def .= "->constrained('{$fkTable}')";
                $def .= $nullable ? '->nullOnDelete()' : '->cascadeOnDelete()';
                if ($unique) {
                    $def .= '->unique()';
                }
                $colLines[] = "            {$def};";
                continue;
            }

            $def = match ($type) {
                'text'       => "\$table->text('{$name}')",
                'integer'    => "\$table->integer('{$name}')",
                'bigInteger' => "\$table->bigInteger('{$name}')",
                'decimal'    => sprintf("\$table->decimal('%s', %d, %d)", $name, (int) ($col['precision'] ?? 10), (int) ($col['scale'] ?? 2)),
                'boolean'    => "\$table->boolean('{$name}')",
                'date'       => "\$table->date('{$name}')",
                'datetime'   => "\$table->dateTime('{$name}')",
                'json'       => "\$table->json('{$name}')",
                default      => "\$table->string('{$name}')",
            };

            if ($nullable) {
                $def .= '->nullable()';
            }
            if ($unique) {
                $def .= '->unique()';
            } elseif ($index) {
                $def .= '->index()';
            }
            if ($default !== null && $default !== '') {
                $def .= '->default(' . $this->formatMigrationDefault($default, $type) . ')';
            }

            $colLines[] = "            {$def};";
        }

        if ($softDeletes) {
            $colLines[] = '            $table->softDeletes();';
        }

        $colLines[] = '            $table->timestamps();';
        $body       = implode("\n", $colLines);

        return <<<PHP
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('{$table}', function (Blueprint \$table) {
            \$table->id();
{$body}
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('{$table}');
    }
};

PHP;
    }

    protected function formatMigrationDefault(mixed $value, string $type): string
    {
        if ($type === 'boolean') {
            $truthy = in_array(strtolower((string) $value), ['1', 'true', 'yes'], true);
            return $truthy ? 'true' : 'false';
        }

        if (in_array($type, ['integer', 'bigInteger', 'decimal'], true) && is_numeric($value)) {
            return (string) $value;
        }

        return "'" . str_replace(["\\", "'"], ["\\\\", "\\'"], (string) $value) . "'";
    }

    protected function hostUsesFillableAttribute(): bool
    {
        $userPath = app_path('Models/User.php');
        if (!$this->files->exists($userPath)) {
            return false;
        }

        return str_contains($this->files->get($userPath), '#[Fillable(');
    }
}
