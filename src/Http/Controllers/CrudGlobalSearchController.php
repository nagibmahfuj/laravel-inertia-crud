<?php

namespace NagibMahfuj\Crud\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use NagibMahfuj\Crud\Services\GlobalSearchService;

/**
 * Native package controller serving policy-enforced global record search
 * results for `<CrudCommandMenu />` (`GET /crud/search?q=...`).
 */
class CrudGlobalSearchController extends Controller
{
    public function __construct(protected GlobalSearchService $search)
    {
    }

    public function __invoke(Request $request): JsonResponse
    {
        $query = mb_substr(trim((string) $request->query('q', '')), 0, 100);

        return response()->json([
            'query'  => $query,
            'groups' => $this->search->search($query, $request->user()),
        ]);
    }
}
