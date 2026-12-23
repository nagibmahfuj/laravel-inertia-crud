<?php

namespace NagibMahfuj\Crud\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use NagibMahfuj\Crud\Services\ThemeService;

/**
 * Native package controller for saving or resetting the global Admin Shell theme preset.
 * Strictly restricted to `mode === 'global'` and authorized roles/abilities.
 */
class CrudThemeController extends Controller
{
    public function __construct(protected ThemeService $theme)
    {
    }

    public function update(Request $request): JsonResponse|RedirectResponse
    {
        if ($this->theme->mode() !== 'global' || !$this->theme->canManage($request->user())) {
            abort(403, 'You are not authorized to update the global theme.');
        }

        $input = $this->theme->normalizeInputKeys($request->all());

        $allowedFonts = $this->theme->allowedFonts();
        $validator    = Validator::make($input, [
            'palette'         => ['sometimes', 'string', Rule::in(ThemeService::PALETTES)],
            'color_preset'    => [
                'sometimes',
                'string',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (!is_string($value) || !ThemeService::isValidColorPreset(strtolower(trim($value)))) {
                        $fail('The accent color must be a valid preset key or #RRGGBB hex color.');
                    }
                },
            ],
            'radius'          => ['sometimes', 'string', Rule::in(ThemeService::RADIUS_PRESETS)],
            'font'            => ['sometimes', 'string', Rule::in($allowedFonts)],
            'heading_font'    => ['sometimes', 'string', Rule::in($allowedFonts)],
            'sidebar_variant' => ['sometimes', 'string', Rule::in(ThemeService::SIDEBAR_VARIANTS)],
            'sidebar_layout'  => ['sometimes', 'string', Rule::in(ThemeService::SIDEBAR_LAYOUTS)],
            'sidebar_theme'   => [
                'sometimes',
                'string',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (!is_string($value) || !ThemeService::isValidSidebarTheme(strtolower(trim($value)))) {
                        $fail('The sidebar color must be a valid preset key or #RRGGBB hex color.');
                    }
                },
            ],
            'menu_color'      => ['sometimes', 'string', Rule::in(ThemeService::MENU_COLORS)],
            'menu_accent'     => ['sometimes', 'string', Rule::in(ThemeService::MENU_ACCENTS)],
            'density'         => ['sometimes', 'string', Rule::in(ThemeService::DENSITIES)],
            'dir'             => ['sometimes', 'string', Rule::in(ThemeService::DIRECTIONS)],
        ]);

        if ($validator->fails()) {
            if ($request->expectsJson()) {
                return response()->json([
                    'message' => $validator->errors()->first(),
                    'errors'  => $validator->errors(),
                ], 422);
            }

            return back()->withErrors($validator);
        }

        $this->theme->save($validator->validated());

        if ($request->expectsJson()) {
            return response()->json([
                'message'   => 'Global theme saved for all users.',
                'crudTheme' => $this->theme->sharedProps($request->user()),
            ]);
        }

        return back()->with('success', 'Global theme saved for all users.');
    }

    public function reset(Request $request): JsonResponse|RedirectResponse
    {
        if ($this->theme->mode() !== 'global' || !$this->theme->canManage($request->user())) {
            abort(403, 'You are not authorized to reset the global theme.');
        }

        $this->theme->reset();

        if ($request->expectsJson()) {
            return response()->json([
                'message'   => 'Global theme reset to defaults.',
                'crudTheme' => $this->theme->sharedProps($request->user()),
            ]);
        }

        return back()->with('success', 'Global theme reset to defaults.');
    }
}
