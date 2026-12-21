<?php

use Illuminate\Support\Facades\Route;
use NagibMahfuj\Crud\Tests\Fixtures\PhaseOneArticleController;
use NagibMahfuj\Crud\Tests\Fixtures\SoftArticle;

beforeEach(function () {
    PhaseOneArticleController::$lastHeaderValidated = [];

    Route::middleware(['web', 'auth'])->prefix('dashboard')->group(function () {
        Route::crudResource('p1-articles', PhaseOneArticleController::class);
    });
});

it('preserves inline defaults for bulk_actions_style, row_actions_style, and sticky_actions while supporting overrides', function () {
    $user = $this->createUser('super_admin');
    SoftArticle::create(['title' => 'Baseline', 'slug' => 'baseline']);

    // Default SoftArticleController preserves inline bulk & row actions, sticky_actions false, and DELETE bulk force-delete confirm
    $defaultRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/articles');
    $defaultRes->assertOk();

    $defaultMeta = $defaultRes->json('props.meta');
    expect($defaultMeta['bulk_actions_style'])->toBe('inline')
        ->and($defaultMeta['row_actions_style'])->toBe('inline')
        ->and($defaultMeta['column_header_menu'])->toBeTrue()
        ->and($defaultMeta['sticky_actions'])->toBeFalse()
        ->and($defaultMeta['delete_confirm'])->toBeNull()
        ->and($defaultMeta['bulk_force_delete_confirm']['confirm_text'])->toBe('DELETE');

    // Global config/crud.php defaults take effect when resourceConfig omits the keys
    config()->set('crud.bulk_actions_style', 'floating');
    config()->set('crud.row_actions_style', 'dropdown');
    config()->set('crud.sticky_actions', true);
    config()->set('crud.column_header_menu', false);

    $globalRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/articles');
    $globalRes->assertOk();

    $globalMeta = $globalRes->json('props.meta');
    expect($globalMeta['bulk_actions_style'])->toBe('floating')
        ->and($globalMeta['row_actions_style'])->toBe('dropdown')
        ->and($globalMeta['sticky_actions'])->toBeTrue()
        ->and($globalMeta['column_header_menu'])->toBeFalse();

    // Per-resource overrides on PhaseOneArticleController + normalized sticky columns & confirm metadata
    $p1Res = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/p1-articles');
    $p1Res->assertOk();

    $p1Meta = $p1Res->json('props.meta');
    $p1Row  = $p1Res->json('props.data.data.0');

    expect($p1Meta['bulk_actions_style'])->toBe('floating')
        ->and($p1Meta['row_actions_style'])->toBe('dropdown')
        ->and($p1Meta['sticky_actions'])->toBeTrue()
        ->and($p1Meta['columns'][0]['sticky'])->toBe('left')
        ->and($p1Meta['columns'][2]['sticky'])->toBe('right')
        ->and($p1Meta['delete_confirm'])->toEqual([
            'confirm_field' => 'slug',
            'warning'       => 'Permanent removal cannot be undone.',
        ])
        ->and($p1Meta['bulk_force_delete_confirm'])->toBeFalse()
        ->and($p1Meta['actions'])->toContain('duplicate')
        ->and($p1Row['_can']['duplicate'])->toBeTrue()
        // Header actions must NOT appear in per-row `_actions`
        ->and($p1Row['_actions'])->not->toHaveKey('quick_create')
        ->and($p1Row['_actions'])->toHaveKey('row_featured');

    // Hidden header action is filtered out; visible header action serializes sanitized fields without closures
    $actionKeys = array_column($p1Meta['custom_actions'], 'key');
    expect($actionKeys)->toContain('quick_create')
        ->and($actionKeys)->not->toContain('hidden_header_action');

    $quickAction = collect($p1Meta['custom_actions'])->firstWhere('key', 'quick_create');
    expect($quickAction['scope'])->toBe('header')
        ->and($quickAction['modal_title'])->toBe('Quick Create Article')
        ->and($quickAction['modal_columns'])->toBe(2)
        ->and($quickAction['fields'][0]['required'])->toBeTrue()
        ->and($quickAction['fields'][1]['options'])->toHaveCount(2);

    $bulkAction = collect($p1Meta['custom_actions'])->firstWhere('key', 'set_featured');
    expect($bulkAction['options'])->toEqual([
        ['label' => 'Featured', 'value' => '1', 'icon' => 'Star'],
        ['label' => 'Not Featured', 'value' => '0'],
    ])->and($bulkAction['confirm']['confirm_text'])->toBe('APPLY');
});

it('exports only selected rows when ids query parameter is supplied (CSV string or array)', function () {
    $user = $this->createUser('super_admin');
    $a1   = SoftArticle::create(['title' => 'First Story',  'slug' => 'first-story']);
    $a2   = SoftArticle::create(['title' => 'Second Story', 'slug' => 'second-story']);
    $a3   = SoftArticle::create(['title' => 'Third Story',  'slug' => 'third-story']);

    // Comma-separated ?ids=1,3
    $res = $this->actingAs($user)->get("/dashboard/articles/export?ids={$a1->id},{$a3->id}");
    $res->assertOk();
    $csv = $res->streamedContent();

    expect($csv)->toContain('First Story')
        ->and($csv)->toContain('Third Story')
        ->and($csv)->not->toContain('Second Story');

    // Array ?ids[]=2
    $resArr = $this->actingAs($user)->get("/dashboard/articles/export?ids[]={$a2->id}");
    $resArr->assertOk();
    $csvArr = $resArr->streamedContent();

    expect($csvArr)->toContain('Second Story')
        ->and($csvArr)->not->toContain('First Story');
});

it('validates bulk and row option dropdown actions and executes handler on allowed values', function () {
    $user = $this->createUser('super_admin');
    $a1   = SoftArticle::create(['title' => 'One', 'slug' => 'one', 'is_featured' => false]);
    $a2   = SoftArticle::create(['title' => 'Two', 'slug' => 'two', 'is_featured' => false]);

    // Invalid option value rejected with 422
    $this->actingAs($user)
        ->postJson('/dashboard/p1-articles/action/set_featured', [
            'ids'   => [$a1->id, $a2->id],
            'value' => 'tampered',
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['value']);

    // Valid option value updates selected rows
    $this->actingAs($user)
        ->post('/dashboard/p1-articles/action/set_featured', [
            'ids'   => [$a1->id, $a2->id],
            'value' => '1',
        ])
        ->assertRedirect();

    expect($a1->fresh()->is_featured)->toBeTrue()
        ->and($a2->fresh()->is_featured)->toBeTrue();

    // Row option action updates single record
    $this->actingAs($user)
        ->post('/dashboard/p1-articles/action/row_featured', [
            'id'    => $a1->id,
            'value' => '0',
        ])
        ->assertRedirect();

    expect($a1->fresh()->is_featured)->toBeFalse();
});

it('validates header modal action fields with human labels, passes validated fields to handler, and enforces permissions', function () {
    $admin  = $this->createUser('super_admin');
    $viewer = $this->createUser('viewer');

    // Viewer lacks `create` permission -> 403
    $this->actingAs($viewer)
        ->postJson('/dashboard/p1-articles/action/quick_create', [
            'title' => 'Blocked Post',
        ])
        ->assertForbidden();

    // Missing required field returns 422 using human-readable label 'Headline'
    $errRes = $this->actingAs($admin)
        ->postJson('/dashboard/p1-articles/action/quick_create', [
            'title' => '',
        ]);
    $errRes->assertStatus(422)
        ->assertJsonValidationErrors(['title']);
    expect($errRes->json('errors.title.0'))->toContain('Headline');

    // Valid submission invokes handler with (null, Request, validatedFields) and creates record
    $this->actingAs($admin)
        ->post('/dashboard/p1-articles/action/quick_create', [
            'title'      => 'Modal Created Story',
            'tag_choice' => 'guide',
        ])
        ->assertRedirect();

    expect(PhaseOneArticleController::$lastHeaderValidated['target'])->toBeNull()
        ->and(PhaseOneArticleController::$lastHeaderValidated['validated'])->toEqual([
            'title'      => 'Modal Created Story',
            'tag_choice' => 'guide',
        ])
        ->and(SoftArticle::where('slug', 'modal-created-story')->exists())->toBeTrue();
});

it('supports opt-in duplicate action with unique slug suffixing, file column exclusion, and policy enforcement', function () {
    $admin  = $this->createUser('super_admin');
    $viewer = $this->createUser('viewer');

    $original = SoftArticle::create([
        'title'      => 'Launch Notes',
        'slug'       => 'launch-notes',
        'cover_path' => 'articles/covers/hero.png',
        'price'      => 29.99,
    ]);

    // SoftArticleController does NOT include 'duplicate' in actions -> 403
    $this->actingAs($admin)
        ->post("/dashboard/articles/{$original->id}/duplicate")
        ->assertForbidden();

    // Viewer lacks create permission -> 403 on PhaseOneArticleController
    $this->actingAs($viewer)
        ->post("/dashboard/p1-articles/{$original->id}/duplicate")
        ->assertForbidden();

    // First duplicate creates "(Copy)" with "-copy" slug and clears cover_path
    $this->actingAs($admin)
        ->from('http://localhost/dashboard/p1-articles?search=Launch')
        ->post("/dashboard/p1-articles/{$original->id}/duplicate")
        ->assertRedirect('http://localhost/dashboard/p1-articles?search=Launch');

    $copy1 = SoftArticle::where('slug', 'launch-notes-copy')->first();
    expect($copy1)->not->toBeNull()
        ->and($copy1->title)->toBe('Launch Notes (Copy)')
        ->and($copy1->cover_path)->toBeNull()
        ->and((float) $copy1->price)->toBe(29.99);

    // Second duplicate increments unique slug suffix cleanly (-copy-2)
    $this->actingAs($admin)
        ->post("/dashboard/p1-articles/{$original->id}/duplicate")
        ->assertRedirect();

    expect(SoftArticle::where('slug', 'launch-notes-copy-2')->exists())->toBeTrue();
});
