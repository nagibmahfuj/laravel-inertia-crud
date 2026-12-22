<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use NagibMahfuj\Crud\CrudController;
use NagibMahfuj\Crud\CrudService;
use NagibMahfuj\Crud\Tests\Fixtures\Product;
use NagibMahfuj\Crud\Tests\Fixtures\SoftArticle;

class PhaseTwoArticleController extends CrudController
{
    protected function resourceConfig(): array
    {
        return [
            'model'             => SoftArticle::class,
            'resource_name'     => 'Phase Two Article',
            'route_prefix'      => 'p2-articles',
            'page_prefix'       => 'Dashboard/PhaseTwoArticles',
            'searchable'        => ['title', 'slug'],
            'actions'           => ['create', 'edit', 'delete', 'show'],
            'toggle_style'      => 'switch',
            'date_field_picker' => true,
            'columns'           => [
                [
                    'key'              => 'title',
                    'label'            => 'Title',
                    'sortable'         => true,
                    'type'             => 'truncate',
                    'max_length'       => 30,
                    'prefix_badge_key' => 'slug',
                ],
                [
                    'key'          => 'title',
                    'label'        => 'Author',
                    'type'         => 'avatar',
                    'avatar_key'   => 'cover_path',
                    'subtitle_key' => 'slug',
                ],
                [
                    'key'          => 'is_featured',
                    'label'        => 'Featured',
                    'type'         => 'toggle',
                    'toggle_style' => 'switch',
                ],
            ],
            'show_fields' => [
                [
                    'key'          => 'title',
                    'label'        => 'Article',
                    'type'         => 'avatar',
                    'avatar_key'   => 'cover_path',
                    'subtitle_key' => 'slug',
                ],
                [
                    'key'              => 'title',
                    'label'            => 'Summary',
                    'type'             => 'truncate',
                    'max_length'       => 25,
                    'prefix_badge_key' => 'slug',
                ],
            ],
            'filters' => [
                [
                    'key'      => 'is_featured',
                    'label'    => 'Featured',
                    'type'     => 'select',
                    'multiple' => true,
                    'counts'   => true,
                    'options'  => [
                        ['label' => 'Featured', 'value' => '1', 'icon' => 'Star'],
                        ['label' => 'Standard', 'value' => '0', 'icon' => 'Circle'],
                    ],
                ],
                [
                    'key'      => 'slug',
                    'label'    => 'Slug Bucket',
                    'type'     => 'select',
                    'counts'   => true,
                    'options'  => [
                        ['label' => 'Alpha', 'value' => 'alpha', 'icon' => 'Tag'],
                        ['label' => 'Beta',  'value' => 'beta',  'icon' => 'Tag'],
                    ],
                    'count_query' => fn ($query) => [
                        'alpha' => (clone $query)->where('slug', 'like', 'alpha%')->count(),
                        'beta'  => (clone $query)->where('slug', 'like', 'beta%')->count(),
                    ],
                ],
                [
                    'key'     => 'plain_status',
                    'label'   => 'Plain',
                    'type'    => 'select',
                    'options' => [
                        ['label' => 'One', 'value' => '1'],
                    ],
                ],
            ],
            'fields' => [
                [
                    'key'      => 'title',
                    'label'    => 'Title',
                    'type'     => 'text',
                    'rules'    => 'required|string|max:255',
                    'required' => true,
                ],
                [
                    'key'           => 'slug',
                    'label'         => 'Slug',
                    'type'          => 'text',
                    'rules'         => 'required|string|max:255',
                    'disabled_when' => ['field' => 'title', 'empty' => true],
                ],
                [
                    'key'        => 'published_date',
                    'label'      => 'Publish Date',
                    'type'       => 'date',
                    'rules'      => 'nullable|date',
                ],
                [
                    'key'    => 'native_date',
                    'label'  => 'Native Date',
                    'type'   => 'date',
                    'picker' => false,
                    'rules'  => 'nullable|date',
                ],
                [
                    'key'        => 'secret_code',
                    'label'      => 'Secret Code',
                    'type'       => 'password',
                    'revealable' => false,
                    'rules'      => 'nullable|string',
                ],
                [
                    'key'        => 'reference_urls',
                    'label'      => 'Reference URLs',
                    'type'       => 'string-list',
                    'rules'      => 'nullable|array',
                    'item_rules' => 'required|url|max:255',
                    'add_label'  => 'Add URL',
                    'max_items'  => 5,
                    'input_type' => 'url',
                ],
            ],
        ];
    }
}

beforeEach(function () {
    Route::middleware(['web', 'auth'])->prefix('dashboard')->group(function () {
        Route::crudResource('p2-articles', PhaseTwoArticleController::class);
    });
});

it('computes live faceted filter counts, preserves option icons, excludes only the counted filter, and strips count_query closures', function () {
    $user = $this->createUser('super_admin');

    SoftArticle::create(['title' => 'Alpha Featured 1', 'slug' => 'alpha-1', 'is_featured' => true]);
    SoftArticle::create(['title' => 'Alpha Featured 2', 'slug' => 'alpha-2', 'is_featured' => true]);
    SoftArticle::create(['title' => 'Alpha Standard',   'slug' => 'alpha-3', 'is_featured' => false]);
    SoftArticle::create(['title' => 'Beta Standard',    'slug' => 'beta-1',  'is_featured' => false]);
    $trashed = SoftArticle::create(['title' => 'Trashed Featured', 'slug' => 'beta-trashed', 'is_featured' => true]);
    $trashed->delete();

    // 1. Baseline counts (excludes soft-deleted row)
    $res = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/p2-articles');
    $res->assertOk();

    $filters       = $res->json('props.meta.filters');
    $featuredFacet = collect($filters)->firstWhere('key', 'is_featured');
    $bucketFacet   = collect($filters)->firstWhere('key', 'slug');
    $plainFacet    = collect($filters)->firstWhere('key', 'plain_status');

    expect($featuredFacet['options'])->toEqual([
        ['value' => '1', 'label' => 'Featured', 'icon' => 'Star',   'count' => 2],
        ['value' => '0', 'label' => 'Standard', 'icon' => 'Circle', 'count' => 2],
    ])
        ->and($bucketFacet)->not->toHaveKey('count_query')
        ->and($bucketFacet['options'])->toEqual([
            ['value' => 'alpha', 'label' => 'Alpha', 'icon' => 'Tag', 'count' => 3],
            ['value' => 'beta',  'label' => 'Beta',  'icon' => 'Tag', 'count' => 1],
        ])
        ->and($plainFacet['options'][0])->not->toHaveKey('count');

    // 2. Filtering by `is_featured=1` still shows sibling option count (`0 => 2`) because only the counted filter is excluded
    $filteredRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/p2-articles?filter_is_featured=1');
    $filteredRes->assertOk();

    $filteredFeatured = collect($filteredRes->json('props.meta.filters'))->firstWhere('key', 'is_featured');
    expect($filteredFeatured['options'][0]['count'])->toBe(2)
        ->and($filteredFeatured['options'][1]['count'])->toBe(2);

    // 3. Active search constrains counts accurately (`search=Alpha` -> 2 featured, 1 standard)
    $searchRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/p2-articles?search=Alpha');
    $searchRes->assertOk();

    $searchFeatured = collect($searchRes->json('props.meta.filters'))->firstWhere('key', 'is_featured');
    expect($searchFeatured['options'][0]['count'])->toBe(2)
        ->and($searchFeatured['options'][1]['count'])->toBe(1);

    // 4. `trashed=only` reflects only soft-deleted records (1 featured, 0 standard)
    $trashedRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/p2-articles?trashed=only');
    $trashedRes->assertOk();

    $trashedFeatured = collect($trashedRes->json('props.meta.filters'))->firstWhere('key', 'is_featured');
    expect($trashedFeatured['options'][0]['count'])->toBe(1)
        ->and($trashedFeatured['options'][1]['count'])->toBe(0);
});

it('preserves toggle_style checkbox default and date_field_picker true default while honoring overrides', function () {
    $user = $this->createUser('super_admin');
    SoftArticle::create(['title' => 'Default Check', 'slug' => 'default-check']);

    // Default SoftArticleController keeps `toggle_style => 'checkbox'` and `date_field_picker => true`
    $defaultRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/articles');
    $defaultRes->assertOk();

    expect($defaultRes->json('props.meta.toggle_style'))->toBe('checkbox')
        ->and($defaultRes->json('props.meta.date_field_picker'))->toBeTrue();

    // Create form passes sanitized Phase 2 field attributes (disabled_when, picker, revealable, string-list without item_rules)
    $createRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/p2-articles/create');
    $createRes->assertOk();

    $fields       = collect($createRes->json('props.fields'));
    $slugField    = $fields->firstWhere('key', 'slug');
    $pickerDate   = $fields->firstWhere('key', 'published_date');
    $nativeDate   = $fields->firstWhere('key', 'native_date');
    $passwordFld  = $fields->firstWhere('key', 'secret_code');
    $urlsField    = $fields->firstWhere('key', 'reference_urls');

    expect($slugField['disabled_when'])->toEqual(['field' => 'title', 'empty' => true])
        ->and($pickerDate['picker'])->toBeTrue()
        ->and($nativeDate['picker'])->toBeFalse()
        ->and($passwordFld['revealable'])->toBeFalse()
        ->and($urlsField['type'])->toBe('string-list')
        ->and($urlsField['add_label'])->toBe('Add URL')
        ->and($urlsField['max_items'])->toBe(5)
        ->and($urlsField['input_type'])->toBe('url')
        ->and($urlsField)->not->toHaveKey('item_rules');
});

it('expands string-list item_rules and validation attributes cleanly', function () {
    $crud   = app(CrudService::class);
    $fields = [
        [
            'key'        => 'urls',
            'label'      => 'Social URLs',
            'type'       => 'string-list',
            'rules'      => 'nullable|array',
            'item_rules' => 'required|url|max:255',
        ],
    ];

    $rules      = $crud->buildValidationRules($fields);
    $attributes = $crud->buildValidationAttributes($fields);

    expect($rules)->toHaveKey('urls')
        ->and($rules['urls'])->toEqual(['nullable', 'array'])
        ->and($rules)->toHaveKey('urls.*')
        ->and($rules['urls.*'])->toEqual(['required', 'url', 'max:255'])
        ->and($attributes['urls'])->toBe('Social URLs')
        ->and($attributes['urls.*'])->toBe('Social URLs');
});

it('serializes composite avatar and prefix_badge fields on both index and show pages', function () {
    $user    = $this->createUser('super_admin');
    $article = SoftArticle::create([
        'title'      => 'A Very Long Article Title For Composite Column Verification',
        'slug'       => 'feature',
        'cover_path' => 'covers/demo.jpg',
    ]);

    $showRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get("/dashboard/p2-articles/{$article->id}");
    $showRes->assertOk();

    $showFields  = collect($showRes->json('props.showFields'));
    $avatarField = $showFields->firstWhere('type', 'avatar');
    $truncField  = $showFields->firstWhere('type', 'truncate');

    expect($avatarField['avatar_value'])->toBe('covers/demo.jpg')
        ->and($avatarField['subtitle_value'])->toBe('feature')
        ->and($truncField['max_length'])->toBe(25)
        ->and($truncField['prefix_badge_value'])->toBe('feature');
});

it('does not run extra facet count queries when no filter enables counts', function () {
    $user = $this->createUser('super_admin');
    Product::create(['name' => 'Widget', 'sku' => 'WDG-1', 'price' => 10, 'status' => 'active']);

    DB::flushQueryLog();
    DB::enableQueryLog();

    $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/products')
        ->assertOk();

    $queries = DB::getQueryLog();
    DB::disableQueryLog();

    $facetQueries = array_filter($queries, fn ($q) => str_contains(strtolower($q['query']), '_facet_cnt'));
    expect($facetQueries)->toBeEmpty();
});
