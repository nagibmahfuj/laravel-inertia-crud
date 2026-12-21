import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Search, Trash2, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { DataTableFacetedFilter } from './DataTableFacetedFilter';
import { DatePicker } from './DatePicker';
import { DatePickerWithRange } from './DatePickerWithRange';
import type { FilterConfig } from './types';

export type { FilterConfig };

interface FilterBarProps {
    filters: FilterConfig[];
    values: Record<string, string>;
    onChange: (key: string, value: string) => void;
    onChangeMany?: (updates: Record<string, string>) => void;
    onReset: () => void;
    search: string;
    onSearch: (value: string) => void;
    searchable?: boolean;
    defaultSeparator?: string;
    softDeletes?: boolean;
}

const DEFAULT_SEPARATOR = '--';

export function FilterBar({
    filters,
    values: rawValues,
    onChange,
    onChangeMany,
    onReset,
    search,
    onSearch,
    searchable = true,
    defaultSeparator = DEFAULT_SEPARATOR,
    softDeletes = false,
}: FilterBarProps) {
    const values: Record<string, string> =
        rawValues && !Array.isArray(rawValues) ? rawValues : {};
    const [localSearch, setLocalSearch] = useState(search);
    const searchInputId = useId();

    useEffect(() => {
        setLocalSearch(search);
    }, [search]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (localSearch !== search) {
                onSearch(localSearch);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [localSearch, search, onSearch]);

    // Only count active search, trashed, and filter_* params (not sort/direction/per_page)
    const hasActiveFilters =
        (searchable && search.length > 0) ||
        Boolean(values.trashed) ||
        Object.entries(values).some(
            ([k, v]) => k.startsWith('filter_') && Boolean(v && v.length > 0),
        );

    const handleFilterToggle = (key: string, value: string) => {
        const filter = filters.find((f) => `filter_${f.key}` === key);
        const separator = filter?.separator ?? defaultSeparator;
        const currentVal = values[key] ?? '';
        const currentArray = currentVal ? currentVal.split(separator) : [];

        const nextArray = currentArray.includes(value)
            ? currentArray.filter((v) => v !== value)
            : [...currentArray, value];

        onChange(key, nextArray.join(separator));
    };

    const normalizeBooleanValue = (val: string) => {
        if (val === '1') return 'true';
        if (val === '0') return 'false';
        return val;
    };

    return (
        <div className="flex w-full flex-wrap items-center gap-2">
            {searchable && (
                <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1 lg:max-w-xs">
                    <Search
                        className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                        aria-hidden="true"
                    />
                    <Input
                        id={searchInputId}
                        name="search"
                        type="search"
                        aria-label="Search records"
                        placeholder="Search…"
                        value={localSearch}
                        onChange={(e) => setLocalSearch(e.target.value)}
                        className={cn(
                            'h-8 pl-8 text-sm [&::-webkit-search-cancel-button]:hidden',
                            localSearch ? 'pr-7' : 'pr-3',
                        )}
                    />
                    {localSearch && (
                        <button
                            type="button"
                            aria-label="Clear search"
                            title="Clear search"
                            onClick={() => {
                                setLocalSearch('');
                                onSearch('');
                            }}
                            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute top-1/2 right-1.5 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm focus-visible:ring-2 focus-visible:outline-none"
                        >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                    )}
                </div>
            )}

            {softDeletes && (
                <Select
                    value={values.trashed || 'active'}
                    onValueChange={(v) =>
                        onChange('trashed', v === 'active' ? '' : v)
                    }
                >
                    <SelectTrigger
                        aria-label="Record trash state"
                        className={cn(
                            'h-8 w-auto min-w-[155px] cursor-pointer whitespace-nowrap data-[size=default]:h-8',
                            values.trashed &&
                                'border-primary/50 bg-primary/5 text-foreground',
                        )}
                    >
                        <Trash2
                            className="text-muted-foreground mr-1.5 h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <SelectValue placeholder="Records" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="active">Active Only</SelectItem>
                        <SelectItem value="with">With Trashed</SelectItem>
                        <SelectItem value="only">Only Trashed</SelectItem>
                    </SelectContent>
                </Select>
            )}

            {filters.map((filter) => {
                const filterKey = `filter_${filter.key}`;
                const currentValue = values[filterKey] ?? '';

                if (filter.type === 'text') {
                    return (
                        <TextFilterInput
                            key={filter.key}
                            filterKey={filter.key}
                            placeholder={filter.placeholder ?? filter.label}
                            value={currentValue}
                            onChange={(v) => onChange(filterKey, v)}
                        />
                    );
                }

                if (filter.type === 'boolean') {
                    const normalizedBool = normalizeBooleanValue(currentValue);
                    return (
                        <Select
                            key={filter.key}
                            value={normalizedBool}
                            onValueChange={(v) => onChange(filterKey, v)}
                        >
                            <SelectTrigger
                                aria-label={`Filter by ${filter.label}`}
                                className={cn(
                                    'h-8 w-auto min-w-[125px] cursor-pointer whitespace-nowrap data-[size=default]:h-8',
                                    normalizedBool &&
                                        'border-primary/50 bg-primary/5 text-foreground',
                                )}
                            >
                                <SelectValue placeholder={filter.label} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    {filter.all_label ?? 'All'}
                                </SelectItem>
                                <SelectItem value="true">Yes</SelectItem>
                                <SelectItem value="false">No</SelectItem>
                            </SelectContent>
                        </Select>
                    );
                }

                if (filter.type === 'select' && filter.options) {
                    if (filter.multiple) {
                        const separator = filter.separator ?? defaultSeparator;
                        const selectedValues = new Set(
                            currentValue ? currentValue.split(separator) : [],
                        );
                        return (
                            <DataTableFacetedFilter
                                key={filter.key}
                                title={filter.label}
                                options={filter.options}
                                selectedValues={selectedValues}
                                onSelect={(v) =>
                                    handleFilterToggle(filterKey, v)
                                }
                                onClear={() => onChange(filterKey, '')}
                            />
                        );
                    }

                    return (
                        <Select
                            key={filter.key}
                            value={currentValue}
                            onValueChange={(v) => onChange(filterKey, v)}
                        >
                            <SelectTrigger
                                aria-label={`Filter by ${filter.label}`}
                                className={cn(
                                    'h-8 w-auto min-w-[140px] cursor-pointer whitespace-nowrap data-[size=default]:h-8',
                                    currentValue &&
                                        'border-primary/50 bg-primary/5 text-foreground',
                                )}
                            >
                                <SelectValue placeholder={filter.label} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    {filter.all_label ?? 'All'}
                                </SelectItem>
                                {filter.options.map((option) => (
                                    <SelectItem
                                        key={String(option.value)}
                                        value={String(option.value)}
                                    >
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    );
                }

                if (filter.type === 'date_range') {
                    const from = values[`filter_${filter.key}_from`] ?? '';
                    const to = values[`filter_${filter.key}_to`] ?? '';

                    return (
                        <DatePickerWithRange
                            key={filter.key}
                            id={`filter-${filter.key}`}
                            placeholder={filter.label}
                            value={
                                from || to
                                    ? {
                                          from: from || undefined,
                                          to: to || undefined,
                                      }
                                    : undefined
                            }
                            onChange={(range) => {
                                if (onChangeMany) {
                                    if (range) {
                                        onChangeMany({
                                            [`filter_${filter.key}_from`]:
                                                range.from,
                                            [`filter_${filter.key}_to`]:
                                                range.to,
                                        });
                                    } else {
                                        onChangeMany({
                                            [`filter_${filter.key}_from`]: '',
                                            [`filter_${filter.key}_to`]: '',
                                        });
                                    }
                                } else {
                                    if (range) {
                                        onChange(
                                            `filter_${filter.key}_from`,
                                            range.from,
                                        );
                                        onChange(
                                            `filter_${filter.key}_to`,
                                            range.to,
                                        );
                                    } else {
                                        onChange(
                                            `filter_${filter.key}_from`,
                                            '',
                                        );
                                        onChange(
                                            `filter_${filter.key}_to`,
                                            '',
                                        );
                                    }
                                }
                            }}
                        />
                    );
                }

                if (filter.type === 'date') {
                    const value = values[`filter_${filter.key}`] ?? '';
                    return (
                        <DatePicker
                            key={filter.key}
                            id={`filter-${filter.key}`}
                            placeholder={filter.label}
                            value={value}
                            onChange={(date) =>
                                onChange(`filter_${filter.key}`, date || '')
                            }
                        />
                    );
                }

                return null;
            })}

            {hasActiveFilters && (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onReset}
                    className="h-8 cursor-pointer px-2 lg:px-3"
                >
                    Reset
                    <X className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                </Button>
            )}
        </div>
    );
}

function TextFilterInput({
    filterKey,
    placeholder,
    value,
    onChange,
}: {
    filterKey: string;
    placeholder: string;
    value: string;
    onChange: (value: string) => void;
}) {
    const [local, setLocal] = useState(value);
    const inputId = useId();

    useEffect(() => {
        setLocal(value);
    }, [value]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (local !== value) {
                onChange(local);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [local, value, onChange]);

    return (
        <div className="relative">
            <Input
                id={inputId}
                name={`filter_${filterKey}`}
                aria-label={`Filter by ${placeholder}`}
                placeholder={placeholder}
                value={local}
                onChange={(e) => setLocal(e.target.value)}
                className={cn(
                    'h-8 w-[150px] text-sm',
                    local
                        ? 'border-primary/50 bg-primary/5 pr-7'
                        : 'pr-3',
                )}
            />
            {local && (
                <button
                    type="button"
                    aria-label={`Clear ${placeholder}`}
                    onClick={() => {
                        setLocal('');
                        onChange('');
                    }}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1.5 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm"
                >
                    <X className="h-3 w-3" aria-hidden="true" />
                </button>
            )}
        </div>
    );
}
