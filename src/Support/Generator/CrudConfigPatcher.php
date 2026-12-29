<?php

namespace NagibMahfuj\Crud\Support\Generator;

use Symfony\Component\Process\Process;

/**
 * Tokenizer-backed inspector & safe in-place patcher for `CrudController::resourceConfig()`.
 *
 * Uses PHP's native `token_get_all()` so it never executes user closures or queries and
 * preserves custom controller methods, hooks, comments, and formatting during in-place updates.
 */
class CrudConfigPatcher
{
    /**
     * Extract literal/static top-level settings and schema summaries from a CrudController PHP file.
     *
     * @return array<string, mixed>
     */
    public function extractConfig(string $source): array
    {
        $parsed = $this->locateResourceConfigArray($source);
        if ($parsed === null) {
            return [];
        }

        $uses      = $this->extractUseMap($source);
        $namespace = $this->extractNamespace($source);
        $result    = [];

        foreach ($parsed['entries'] as $key => $entry) {
            if ($key === 'columns') {
                $result['columns'] = $this->extractColumnSummaries($entry['val_tokens']);
                continue;
            }
            if ($key === 'fields') {
                $result['field_keys'] = $this->extractKeyList($entry['val_tokens']);
                continue;
            }
            if (in_array($key, ['stats', 'filters', 'import', 'custom_actions'], true)) {
                $result["has_{$key}"] = !$this->isEmptyArrayTokens($entry['val_tokens']);
                continue;
            }

            $value = $this->parseLiteralValue($entry['val_tokens'], $uses, $namespace);
            if ($value !== '__UNSUPPORTED__') {
                $result[$key] = $value;
            }
        }

        return $result;
    }

    /**
     * Patch specific top-level keys inside `resourceConfig()`, optionally updating sticky
     * flags on columns and appending new DB columns / form fields cleanly.
     *
     * @param  array<string, mixed>  $updates       Key => PHP value to set (scalar, bool, array)
     * @param  string[]              $removals      Top-level keys to remove cleanly
     * @param  array{left?: string|null, clear_others?: bool}|null  $stickyUpdate
     * @param  string[]              $appendColumns Raw PHP lines to append to 'columns'
     * @param  string[]              $appendFields  Raw PHP lines to append to 'fields'
     */
    public function patch(
        string $source,
        array $updates = [],
        array $removals = [],
        ?array $stickyUpdate = null,
        array $appendColumns = [],
        array $appendFields = [],
    ): string {
        $parsed = $this->locateResourceConfigArray($source);
        if ($parsed === null) {
            return $source;
        }

        $entries = $parsed['entries'];
        $indent  = $parsed['indent'];
        $edits   = []; // list of ['start' => int, 'end' => int, 'replacement' => string]

        // 1. Removals
        foreach ($removals as $key) {
            if (isset($entries[$key])) {
                $edits[] = [
                    'start'       => $entries[$key]['line_start'],
                    'end'         => $entries[$key]['entry_end'],
                    'replacement' => '',
                ];
            }
        }

        // 2. Updates to existing keys vs inserts for new keys
        $toInsert = [];
        foreach ($updates as $key => $value) {
            if (in_array($key, $removals, true)) {
                continue;
            }

            if (isset($entries[$key])) {
                $formatted = $this->formatPhpValue($value, $indent);
                $edits[]   = [
                    'start'       => $entries[$key]['val_start'],
                    'end'         => $entries[$key]['val_end'],
                    'replacement' => $formatted,
                ];
            } else {
                $toInsert[$key] = $value;
            }
        }

        // 3. Column sticky updates & appending new columns
        if (($stickyUpdate !== null || !empty($appendColumns)) && isset($entries['columns'])) {
            $colEntry = $entries['columns'];
            $colRaw   = substr($source, $colEntry['val_start'], $colEntry['val_end'] - $colEntry['val_start']);
            $newCol   = $colRaw;

            if ($stickyUpdate !== null) {
                $newCol = $this->patchColumnsSticky($newCol, $stickyUpdate['left'] ?? null, (bool) ($stickyUpdate['clear_others'] ?? true));
            }

            if (!empty($appendColumns)) {
                $newCol = $this->appendLinesToPhpArray($newCol, $appendColumns);
            }

            if ($newCol !== $colRaw) {
                $edits[] = [
                    'start'       => $colEntry['val_start'],
                    'end'         => $colEntry['val_end'],
                    'replacement' => $newCol,
                ];
            }
        }

        // 4. Append new fields
        if (!empty($appendFields) && isset($entries['fields'])) {
            $fieldEntry = $entries['fields'];
            $fieldRaw   = substr($source, $fieldEntry['val_start'], $fieldEntry['val_end'] - $fieldEntry['val_start']);
            $newField   = $this->appendLinesToPhpArray($fieldRaw, $appendFields);

            if ($newField !== $fieldRaw) {
                $edits[] = [
                    'start'       => $fieldEntry['val_start'],
                    'end'         => $fieldEntry['val_end'],
                    'replacement' => $newField,
                ];
            }
        }

        // 5. Insert brand-new top-level keys after a logical anchor key
        if (!empty($toInsert)) {
            $anchorOrder = ['show_actions_max_visible', 'sticky_actions', 'sticky_first_column', 'column_header_menu', 'row_actions_style', 'bulk_actions_style', 'row_selection', 'actions', 'searchable', 'per_page', 'page_prefix', 'route_prefix', 'model'];
            $anchorEntry = null;
            foreach ($anchorOrder as $candidate) {
                if (isset($entries[$candidate]) && !in_array($candidate, $removals, true)) {
                    $anchorEntry = $entries[$candidate];
                    break;
                }
            }

            $insertLines = '';
            foreach ($toInsert as $key => $value) {
                $formatted    = $this->formatPhpValue($value, $indent);
                $insertLines .= "{$indent}'{$key}' => {$formatted},\n";
            }

            if ($anchorEntry !== null) {
                $insertPos = $anchorEntry['entry_end'];
                $prefix    = $anchorEntry['has_comma'] ? '' : ",\n";
                $edits[]   = [
                    'start'       => $insertPos,
                    'end'         => $insertPos,
                    'replacement' => $prefix . $insertLines,
                ];
            } else {
                // Insert right before the closing bracket of resourceConfig()
                $closePos = $parsed['array_close'];
                $edits[]  = [
                    'start'       => $closePos,
                    'end'         => $closePos,
                    'replacement' => "\n{$insertLines}",
                ];
            }
        }

        // Sort edits in reverse offset order so byte positions never shift
        usort($edits, fn ($a, $b) => $b['start'] <=> $a['start']);

        $patched = $source;
        foreach ($edits as $edit) {
            $patched = substr($patched, 0, $edit['start'])
                . $edit['replacement']
                . substr($patched, $edit['end']);
        }

        return $patched;
    }

    /**
     * Validate PHP syntax of generated/patched code via `php -l`.
     */
    public function isValidPhp(string $source): bool
    {
        try {
            $process = new Process([PHP_BINARY, '-l']);
            $process->setInput($source);
            $process->setTimeout(10);
            $process->run();

            return $process->isSuccessful();
        } catch (\Throwable) {
            // If Process execution is restricted, fall back to tokenizing cleanly
            try {
                token_get_all($source, TOKEN_PARSE);
                return true;
            } catch (\ParseError) {
                return false;
            }
        }
    }

    /**
     * Format a PHP scalar or array value cleanly with proper indentation.
     */
    public function formatPhpValue(mixed $value, string $baseIndent = '            '): string
    {
        if (is_bool($value)) {
            return $value ? 'true' : 'false';
        }

        if ($value === null) {
            return 'null';
        }

        if (is_int($value) || is_float($value)) {
            return (string) $value;
        }

        if (is_string($value)) {
            return "'" . str_replace(["\\", "'"], ["\\\\", "\\'"], $value) . "'";
        }

        if (is_array($value)) {
            if (empty($value)) {
                return '[]';
            }

            if (array_is_list($value) && collect($value)->every(fn ($v) => is_scalar($v) || $v === null)) {
                $items = array_map(fn ($v) => $this->formatPhpValue($v, $baseIndent), $value);
                return '[' . implode(', ', $items) . ']';
            }

            $innerIndent = $baseIndent . '    ';
            $lines       = ['['];
            foreach ($value as $k => $v) {
                $valStr = $this->formatPhpValue($v, $innerIndent);
                if (is_int($k)) {
                    $lines[] = "{$innerIndent}{$valStr},";
                } else {
                    $keyStr  = "'" . str_replace(["\\", "'"], ["\\\\", "\\'"], (string) $k) . "'";
                    $lines[] = "{$innerIndent}{$keyStr} => {$valStr},";
                }
            }
            $lines[] = "{$baseIndent}]";

            return implode("\n", $lines);
        }

        return 'null';
    }

    // ── Tokenization & Parsing Internals ─────────────────────

    /**
     * Locate `protected function resourceConfig()` return array and index all top-level entries.
     *
     * @return array{array_open: int, array_close: int, indent: string, entries: array<string, array<string, mixed>>}|null
     */
    protected function locateResourceConfigArray(string $source): ?array
    {
        $rawTokens = token_get_all($source);
        $tokens    = [];
        $offset    = 0;

        foreach ($rawTokens as $tok) {
            if (is_array($tok)) {
                $text     = $tok[1];
                $tokens[] = ['id' => $tok[0], 'text' => $text, 'start' => $offset, 'end' => $offset + strlen($text)];
                $offset  += strlen($text);
            } else {
                $tokens[] = ['id' => null, 'text' => $tok, 'start' => $offset, 'end' => $offset + strlen($tok)];
                $offset  += strlen($tok);
            }
        }

        $count = count($tokens);

        // 1. Find `function resourceConfig`
        $fnBodyStart = null;
        for ($i = 0; $i < $count; $i++) {
            if ($tokens[$i]['id'] !== T_FUNCTION) {
                continue;
            }
            $nameIdx = $this->nextNonTrivia($tokens, $i + 1);
            if ($nameIdx === null || $tokens[$nameIdx]['id'] !== T_STRING || strcasecmp($tokens[$nameIdx]['text'], 'resourceConfig') !== 0) {
                continue;
            }
            for ($j = $nameIdx + 1; $j < $count; $j++) {
                if ($tokens[$j]['text'] === '{') {
                    $fnBodyStart = $j;
                    break 2;
                }
            }
        }

        if ($fnBodyStart === null) {
            return null;
        }

        // 2. Find top-level `return [` inside resourceConfig()
        $braceDepth     = 0;
        $arrayOpenIdx   = null;
        $openChar       = '[';
        $closeChar      = ']';

        for ($i = $fnBodyStart; $i < $count; $i++) {
            $txt = $tokens[$i]['text'];
            if ($txt === '{' || $tokens[$i]['id'] === T_CURLY_OPEN || $tokens[$i]['id'] === T_DOLLAR_OPEN_CURLY_BRACES) {
                $braceDepth++;
            } elseif ($txt === '}') {
                $braceDepth--;
                if ($braceDepth <= 0) {
                    break;
                }
            } elseif ($braceDepth === 1 && $tokens[$i]['id'] === T_RETURN) {
                $next = $this->nextNonTrivia($tokens, $i + 1);
                if ($next !== null && $tokens[$next]['text'] === '[') {
                    $arrayOpenIdx = $next;
                    $openChar     = '[';
                    $closeChar    = ']';
                    break;
                }
                if ($next !== null && $tokens[$next]['id'] === T_ARRAY) {
                    $paren = $this->nextNonTrivia($tokens, $next + 1);
                    if ($paren !== null && $tokens[$paren]['text'] === '(') {
                        $arrayOpenIdx = $paren;
                        $openChar     = '(';
                        $closeChar    = ')';
                        break;
                    }
                }
            }
        }

        if ($arrayOpenIdx === null) {
            return null;
        }

        // 3. Walk top-level key => value entries inside the returned array
        $depth         = 0;
        $entries       = [];
        $arrayCloseIdx = null;
        $i             = $arrayOpenIdx + 1;

        while ($i < $count) {
            $tok = $tokens[$i];

            if ($this->isTrivia($tok)) {
                $i++;
                continue;
            }

            if ($tok['text'] === $closeChar && $depth === 0) {
                $arrayCloseIdx = $i;
                break;
            }

            // Expect a top-level string key followed by `=>`
            if ($depth === 0 && $tok['id'] === T_CONSTANT_ENCAPSED_STRING) {
                $arrowIdx = $this->nextNonTrivia($tokens, $i + 1);
                if ($arrowIdx !== null && $tokens[$arrowIdx]['id'] === T_DOUBLE_ARROW) {
                    $keyName = $this->unquoteString($tok['text']);
                    $valIdx  = $this->nextNonTrivia($tokens, $arrowIdx + 1);

                    if ($valIdx !== null) {
                        $subDepth  = 0;
                        $valTokens = [];
                        $k         = $valIdx;
                        $hasComma  = false;
                        $endIdx    = $valIdx;

                        while ($k < $count) {
                            $t = $tokens[$k];
                            if ($subDepth === 0 && $t['text'] === ',') {
                                $hasComma = true;
                                $endIdx   = $k;
                                break;
                            }
                            if ($subDepth === 0 && $t['text'] === $closeChar) {
                                $endIdx = $k - 1;
                                break;
                            }

                            if (in_array($t['text'], ['[', '(', '{'], true) || $t['id'] === T_CURLY_OPEN || $t['id'] === T_DOLLAR_OPEN_CURLY_BRACES) {
                                $subDepth++;
                            } elseif (in_array($t['text'], [']', ')', '}'], true)) {
                                $subDepth--;
                            }

                            $valTokens[] = $t;
                            $endIdx      = $k;
                            $k++;
                        }

                        // Trim trailing trivia from valTokens
                        while (!empty($valTokens) && $this->isTrivia(end($valTokens))) {
                            array_pop($valTokens);
                        }

                        $valStart = $valTokens[0]['start'] ?? $tokens[$valIdx]['start'];
                        $valEnd   = !empty($valTokens) ? end($valTokens)['end'] : $valStart;

                        // Compute start of the line for clean removal & indentation detection
                        $lineStart = strrpos(substr($source, 0, $tok['start']), "\n");
                        $lineStart = $lineStart === false ? 0 : $lineStart + 1;
                        $indent    = substr($source, $lineStart, $tok['start'] - $lineStart);
                        if (!preg_match('/^[ \t]*$/', $indent)) {
                            $indent = '            ';
                        }

                        // Compute entry_end including trailing comma and newline (not swallowing comments on next line)
                        $entryEnd = $hasComma ? $tokens[$endIdx]['end'] : $valEnd;
                        if (isset($source[$entryEnd])) {
                            $restOfLine = substr($source, $entryEnd);
                            if (preg_match('/^[ \t]*(?:\/\/[^\n]*)?\r?\n/', $restOfLine, $m)) {
                                $entryEnd += strlen($m[0]);
                            }
                        }

                        $entries[$keyName] = [
                            'line_start' => $lineStart,
                            'key_start'  => $tok['start'],
                            'key_end'    => $tok['end'],
                            'val_start'  => $valStart,
                            'val_end'    => $valEnd,
                            'entry_end'  => $entryEnd,
                            'has_comma'  => $hasComma,
                            'indent'     => $indent,
                            'val_tokens' => $valTokens,
                        ];

                        $i = $hasComma ? $endIdx + 1 : $k;
                        continue;
                    }
                }
            }

            // Track nested depth for any unexpected non-key expressions
            if (in_array($tok['text'], ['[', '(', '{'], true) || $tok['id'] === T_CURLY_OPEN || $tok['id'] === T_DOLLAR_OPEN_CURLY_BRACES) {
                $depth++;
            } elseif (in_array($tok['text'], [']', ')', '}'], true)) {
                $depth--;
            }

            $i++;
        }

        if ($arrayCloseIdx === null) {
            return null;
        }

        $firstIndent = '            ';
        foreach ($entries as $e) {
            if ($e['indent'] !== '') {
                $firstIndent = $e['indent'];
                break;
            }
        }

        return [
            'array_open'  => $tokens[$arrayOpenIdx]['end'],
            'array_close' => $tokens[$arrayCloseIdx]['start'],
            'indent'      => $firstIndent,
            'entries'     => $entries,
        ];
    }

    /**
     * Parse safe literal values (strings, bools, numbers, null, Class::class, arrays of literals).
     *
     * @param  array<int, array{id: ?int, text: string, start: int, end: int}>  $tokens
     * @param  array<string, string>                                            $uses
     */
    protected function parseLiteralValue(array $tokens, array $uses, string $namespace): mixed
    {
        $clean = array_values(array_filter($tokens, fn ($t) => !$this->isTrivia($t)));
        if (empty($clean)) {
            return '__UNSUPPORTED__';
        }

        // Single token scalars
        if (count($clean) === 1) {
            $t = $clean[0];
            if ($t['id'] === T_CONSTANT_ENCAPSED_STRING) {
                return $this->unquoteString($t['text']);
            }
            if ($t['id'] === T_LNUMBER) {
                return (int) $t['text'];
            }
            if ($t['id'] === T_DNUMBER) {
                return (float) $t['text'];
            }
            if ($t['id'] === T_STRING) {
                $lower = strtolower($t['text']);
                if ($lower === 'true') return true;
                if ($lower === 'false') return false;
                if ($lower === 'null') return null;
            }
            return '__UNSUPPORTED__';
        }

        // Class::class reference (e.g., Post::class or \App\Models\Post::class)
        $last = end($clean);
        $prev = $clean[count($clean) - 2] ?? null;
        if ($last['id'] === T_CLASS && $prev && $prev['id'] === T_DOUBLE_COLON) {
            $classParts = array_slice($clean, 0, -2);
            $rawClass   = implode('', array_column($classParts, 'text'));
            return $this->resolveClassName($rawClass, $uses, $namespace);
        }

        // Array literal `[...]`
        if ($clean[0]['text'] === '[' && $last['text'] === ']') {
            return $this->parseArrayLiteral(array_slice($clean, 1, -1), $uses, $namespace);
        }

        return '__UNSUPPORTED__';
    }

    /**
     * @param  array<int, array{id: ?int, text: string, start: int, end: int}>  $inner
     * @param  array<string, string>                                            $uses
     */
    protected function parseArrayLiteral(array $inner, array $uses, string $namespace): mixed
    {
        if (empty($inner)) {
            return [];
        }

        $result = [];
        $items  = $this->splitTopLevelArrayItems($inner);

        foreach ($items as $itemTokens) {
            if (empty($itemTokens)) {
                continue;
            }

            // Check for top-level `=>`
            $arrowPos = null;
            $depth    = 0;
            foreach ($itemTokens as $idx => $t) {
                if (in_array($t['text'], ['[', '(', '{'], true)) {
                    $depth++;
                } elseif (in_array($t['text'], [']', ')', '}'], true)) {
                    $depth--;
                } elseif ($depth === 0 && $t['id'] === T_DOUBLE_ARROW) {
                    $arrowPos = $idx;
                    break;
                }
            }

            if ($arrowPos !== null) {
                $k = $this->parseLiteralValue(array_slice($itemTokens, 0, $arrowPos), $uses, $namespace);
                $v = $this->parseLiteralValue(array_slice($itemTokens, $arrowPos + 1), $uses, $namespace);
                if ($k !== '__UNSUPPORTED__' && $v !== '__UNSUPPORTED__') {
                    $result[$k] = $v;
                }
            } else {
                $v = $this->parseLiteralValue($itemTokens, $uses, $namespace);
                if ($v !== '__UNSUPPORTED__') {
                    $result[] = $v;
                }
            }
        }

        return $result;
    }

    /**
     * Extract `key` + `sticky` metadata from each column definition inside `'columns' => [...]`.
     *
     * @param  array<int, array{id: ?int, text: string, start: int, end: int}>  $tokens
     * @return array<int, array{key: string, sticky: string|false}>
     */
    protected function extractColumnSummaries(array $tokens): array
    {
        $clean = array_values(array_filter($tokens, fn ($t) => !$this->isTrivia($t)));
        if (count($clean) < 2 || $clean[0]['text'] !== '[' || end($clean)['text'] !== ']') {
            return [];
        }

        $items     = $this->splitTopLevelArrayItems(array_slice($clean, 1, -1));
        $summaries = [];

        foreach ($items as $itemTokens) {
            if (count($itemTokens) < 2 || $itemTokens[0]['text'] !== '[') {
                continue;
            }
            $parsed = $this->parseArrayLiteral(array_slice($itemTokens, 1, -1), [], '');
            if (is_array($parsed) && !empty($parsed['key'])) {
                $sticky = $parsed['sticky'] ?? false;
                $summaries[] = [
                    'key'    => (string) $parsed['key'],
                    'sticky' => $sticky === true || $sticky === 'left'
                        ? 'left'
                        : ($sticky === 'right' ? 'right' : false),
                ];
            }
        }

        return $summaries;
    }

    /**
     * Extract `'key'` strings from a list of schema entries (e.g., `'fields'`).
     *
     * @param  array<int, array{id: ?int, text: string, start: int, end: int}>  $tokens
     * @return string[]
     */
    protected function extractKeyList(array $tokens): array
    {
        $clean = array_values(array_filter($tokens, fn ($t) => !$this->isTrivia($t)));
        if (count($clean) < 2 || $clean[0]['text'] !== '[' || end($clean)['text'] !== ']') {
            return [];
        }

        $items = $this->splitTopLevelArrayItems(array_slice($clean, 1, -1));
        $keys  = [];

        foreach ($items as $itemTokens) {
            if (count($itemTokens) < 2 || $itemTokens[0]['text'] !== '[') {
                continue;
            }
            $parsed = $this->parseArrayLiteral(array_slice($itemTokens, 1, -1), [], '');
            if (is_array($parsed) && !empty($parsed['key'])) {
                $keys[] = (string) $parsed['key'];
            }
        }

        return $keys;
    }

    /**
     * Update `'sticky' => 'left'` inside the raw PHP `'columns'` array source cleanly,
     * supporting both single-line and multi-line column definitions.
     */
    protected function patchColumnsSticky(string $columnsSource, ?string $leftKey, bool $clearOthers = true): string
    {
        $rawTokens = token_get_all("<?php\n" . $columnsSource);
        $prefixLen = 6; // strlen("<?php\n")
        $tokens    = [];
        $offset    = 0;

        foreach ($rawTokens as $tok) {
            if (is_array($tok)) {
                $text = $tok[1];
                if ($tok[0] !== T_OPEN_TAG) {
                    $tokens[] = ['id' => $tok[0], 'text' => $text, 'start' => $offset - $prefixLen, 'end' => $offset - $prefixLen + strlen($text)];
                }
                $offset += strlen($text);
            } else {
                $tokens[] = ['id' => null, 'text' => $tok, 'start' => $offset - $prefixLen, 'end' => $offset - $prefixLen + strlen($tok)];
                $offset  += strlen($tok);
            }
        }

        $clean = array_values(array_filter($tokens, fn ($t) => !$this->isTrivia($t)));
        if (count($clean) < 2 || $clean[0]['text'] !== '[' || end($clean)['text'] !== ']') {
            return $columnsSource;
        }

        $items = $this->splitTopLevelArrayItems(array_slice($clean, 1, -1));
        $edits = [];

        foreach ($items as $itemTokens) {
            if (count($itemTokens) < 2 || $itemTokens[0]['text'] !== '[' || end($itemTokens)['text'] !== ']') {
                continue;
            }

            $parsed = $this->parseArrayLiteral(array_slice($itemTokens, 1, -1), [], '');
            if (!is_array($parsed) || empty($parsed['key'])) {
                continue;
            }

            $colKey    = (string) $parsed['key'];
            $itemStart = $itemTokens[0]['start'];
            $itemEnd   = end($itemTokens)['end'];
            $itemRaw   = substr($columnsSource, $itemStart, $itemEnd - $itemStart);
            $updated   = $itemRaw;

            if ($leftKey !== null && $colKey === $leftKey) {
                if (preg_match("/['\"]sticky['\"]\s*=>\s*(?:true|false|'[^']*'|\"[^\"]*\")/", $updated)) {
                    $updated = preg_replace(
                        "/['\"]sticky['\"]\s*=>\s*(?:true|false|'[^']*'|\"[^\"]*\")/",
                        "'sticky' => 'left'",
                        $updated,
                        1
                    ) ?? $updated;
                } elseif (str_contains($updated, "\n")) {
                    // Multi-line column definition: insert before closing bracket preserving indentation
                    $lastBracket = strrpos($updated, ']');
                    if ($lastBracket !== false) {
                        $before   = rtrim(substr($updated, 0, $lastBracket));
                        $comma    = str_ends_with($before, ',') || str_ends_with($before, '[') ? '' : ',';
                        $innerInd = preg_match('/\n([ \t]+)["\']key["\']/', $updated, $im) ? $im[1] : '                    ';
                        $closeInd = preg_match('/\n([ \t]*)\]$/', $updated, $cm) ? $cm[1] : '                ';
                        $updated  = $before . "{$comma}\n{$innerInd}'sticky' => 'left',\n{$closeInd}]";
                    }
                } else {
                    // Single-line column definition
                    $updated = preg_replace('/(\s*\])$/', ", 'sticky' => 'left'$1", $updated, 1) ?? $updated;
                }
            } elseif ($clearOthers) {
                $updated = preg_replace(
                    "/[ \t]*['\"]sticky['\"]\s*=>\s*(?:true|'left'|\"left\")\s*,?\r?\n/",
                    '',
                    $updated
                ) ?? $updated;
                $updated = preg_replace(
                    "/,\s*['\"]sticky['\"]\s*=>\s*(?:true|'left'|\"left\")/",
                    '',
                    $updated
                ) ?? $updated;
                $updated = preg_replace(
                    "/['\"]sticky['\"]\s*=>\s*(?:true|'left'|\"left\")\s*,\s*/",
                    '',
                    $updated
                ) ?? $updated;
            }

            if ($updated !== $itemRaw) {
                $edits[] = [
                    'start'       => $itemStart,
                    'end'         => $itemEnd,
                    'replacement' => $updated,
                ];
            }
        }

        usort($edits, fn ($a, $b) => $b['start'] <=> $a['start']);
        $patched = $columnsSource;
        foreach ($edits as $edit) {
            $patched = substr($patched, 0, $edit['start']) . $edit['replacement'] . substr($patched, $edit['end']);
        }

        return $patched;
    }

    /**
     * Append raw PHP element lines cleanly right before the closing `]` of an array block.
     *
     * @param  string[]  $newLines
     */
    protected function appendLinesToPhpArray(string $arraySource, array $newLines): string
    {
        $lastBracket = strrpos($arraySource, ']');
        if ($lastBracket === false || empty($newLines)) {
            return $arraySource;
        }

        $before = rtrim(substr($arraySource, 0, $lastBracket));
        $after  = substr($arraySource, $lastBracket);

        // Determine indentation of the closing `]` line
        $lastNl     = strrpos(substr($arraySource, 0, $lastBracket), "\n");
        $closeLine  = $lastNl === false ? '' : substr($arraySource, $lastNl + 1, $lastBracket - $lastNl - 1);
        $closeIndent = preg_match('/^[ \t]*$/', $closeLine) ? $closeLine : '            ';

        // Ensure preceding element ends with a comma if array isn't empty
        if (!str_ends_with($before, '[') && !str_ends_with($before, ',')) {
            $before .= ',';
        }

        $block = implode("\n", array_map(fn ($l) => rtrim($l), $newLines));

        return $before . "\n" . $block . "\n" . $closeIndent . $after;
    }

    /**
     * @param  array<int, array{id: ?int, text: string, start: int, end: int}>  $tokens
     * @return array<int, array<int, array{id: ?int, text: string, start: int, end: int}>>
     */
    protected function splitTopLevelArrayItems(array $tokens): array
    {
        $items   = [];
        $current = [];
        $depth   = 0;

        foreach ($tokens as $tok) {
            if ($depth === 0 && $tok['text'] === ',') {
                if (!empty($current)) {
                    $items[] = $current;
                    $current = [];
                }
                continue;
            }
            if (in_array($tok['text'], ['[', '(', '{'], true)) {
                $depth++;
            } elseif (in_array($tok['text'], [']', ')', '}'], true)) {
                $depth--;
            }
            $current[] = $tok;
        }

        if (!empty($current)) {
            $items[] = $current;
        }

        return $items;
    }

    protected function isEmptyArrayTokens(array $tokens): bool
    {
        $clean = array_values(array_filter($tokens, fn ($t) => !$this->isTrivia($t)));
        return count($clean) === 2 && $clean[0]['text'] === '[' && $clean[1]['text'] === ']';
    }

    protected function isTrivia(array $tok): bool
    {
        return in_array($tok['id'], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true);
    }

    protected function nextNonTrivia(array $tokens, int $start): ?int
    {
        $count = count($tokens);
        for ($i = $start; $i < $count; $i++) {
            if (!$this->isTrivia($tokens[$i])) {
                return $i;
            }
        }
        return null;
    }

    protected function unquoteString(string $literal): string
    {
        $quote = $literal[0] ?? "'";
        $inner = substr($literal, 1, -1);

        if ($quote === "'") {
            return str_replace(["\\'", "\\\\"], ["'", "\\"], $inner);
        }

        return stripcslashes($inner);
    }

    protected function extractNamespace(string $source): string
    {
        if (preg_match('/^\s*namespace\s+([^;\s]+)\s*;/m', $source, $m)) {
            return trim($m[1], '\\');
        }
        return '';
    }

    /**
     * @return array<string, string>  [Alias => FQCN]
     */
    protected function extractUseMap(string $source): array
    {
        $map = [];
        if (preg_match_all('/^\s*use\s+([A-Za-z0-9_\\\\]+)(?:\s+as\s+([A-Za-z0-9_]+))?\s*;/m', $source, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $m) {
                $fqcn  = ltrim($m[1], '\\');
                $alias = !empty($m[2]) ? $m[2] : class_basename($fqcn);
                $map[$alias] = $fqcn;
            }
        }
        return $map;
    }

    /**
     * @param  array<string, string>  $uses
     */
    protected function resolveClassName(string $raw, array $uses, string $namespace): string
    {
        if (str_starts_with($raw, '\\')) {
            return ltrim($raw, '\\');
        }

        $firstSegment = explode('\\', $raw)[0];
        if (isset($uses[$firstSegment])) {
            $rest = substr($raw, strlen($firstSegment));
            return $uses[$firstSegment] . $rest;
        }

        return $namespace !== '' ? "{$namespace}\\{$raw}" : $raw;
    }
}
