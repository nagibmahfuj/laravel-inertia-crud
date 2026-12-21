<?php

use Illuminate\Support\Facades\File;
use NagibMahfuj\Crud\CrudService;
use NagibMahfuj\Crud\Support\NavBuilder;
use NagibMahfuj\Crud\Tests\Fixtures\Product;
use NagibMahfuj\Crud\Tests\Fixtures\SoftArticle;

it('preserves active index query string on in-place mutations and ignores cross-origin or non-index referers', function () {
    $user    = $this->createUser('super_admin');
    $article = SoftArticle::create(['title' => 'Alpha Post', 'slug' => 'alpha-post', 'is_featured' => false]);

    $indexWithQuery = 'http://localhost/dashboard/articles?search=Alpha&trashed=with&page=2';

    // Inline PATCH from index preserves full query string
    $this->actingAs($user)
        ->from($indexWithQuery)
        ->patch("/dashboard/articles/{$article->id}", ['is_featured' => true])
        ->assertRedirect($indexWithQuery);

    // Embedded modal/drawer PUT from index preserves query string
    $this->actingAs($user)
        ->from($indexWithQuery)
        ->withHeader('X-Crud-Embedded', '1')
        ->put("/dashboard/articles/{$article->id}", [
            'title' => 'Alpha Updated',
            'slug'  => 'alpha-post',
        ])
        ->assertRedirect($indexWithQuery);

    // Soft-delete from index preserves query string
    $this->actingAs($user)
        ->from($indexWithQuery)
        ->delete("/dashboard/articles/{$article->id}")
        ->assertRedirect($indexWithQuery);

    // Restore from trashed view preserves `?trashed=only`
    $onlyTrashedUrl = 'http://localhost/dashboard/articles?trashed=only&page=1';
    $this->actingAs($user)
        ->from($onlyTrashedUrl)
        ->post("/dashboard/articles/{$article->id}/restore")
        ->assertRedirect($onlyTrashedUrl);

    // Delete originating from Show page falls back to index route (never redirects back to deleted Show URL!)
    $this->actingAs($user)
        ->from("http://localhost/dashboard/articles/{$article->id}")
        ->delete("/dashboard/articles/{$article->id}")
        ->assertRedirect('/dashboard/articles');

    // Cross-origin Referer is rejected cleanly (no open redirect)
    $this->actingAs($user)
        ->withHeader('Referer', 'https://evil.example.com/dashboard/articles?trashed=only')
        ->post("/dashboard/articles/{$article->id}/restore")
        ->assertRedirect('/dashboard/articles');
});

it('exposes searchable, default_sort, default_direction, max_per_page, soft_delete_abilities, and per-row _can/_actions metadata', function () {
    $user    = $this->createUser('super_admin');
    $article = SoftArticle::create(['title' => 'Featured Story', 'slug' => 'featured-story', 'is_featured' => true]);

    $res = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/articles');
    $res->assertOk();

    $meta = $res->json('props.meta');
    $row  = $res->json('props.data.data.0');

    expect($meta['searchable'])->toBeFalse()
        ->and($meta['default_direction'])->toBe('desc')
        ->and($meta['max_per_page'])->toBe(100)
        ->and($meta['soft_delete_abilities'])->toEqual([
            'restore'      => true,
            'force_delete' => true,
        ])
        ->and($row['_can'])->toEqual([
            'view'         => true,
            'update'       => true,
            'delete'       => true,
            'restore'      => true,
            'force_delete' => true,
        ])
        ->and($row['_record_title'])->toBe('Featured Story')
        ->and($row['_actions'])->toHaveKey('feature_one');

    // ProductController defines `searchable` columns -> meta.searchable === true
    // Empty `filters` must serialize as a JSON object (`{}`) rather than `[]` so JS `[].sort` never shadows `default_sort`
    $prodRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get('/dashboard/products');
    $prodRes->assertOk();
    expect($prodRes->json('props.meta.searchable'))->toBeTrue()
        ->and($prodRes->getContent())->toContain('"filters":{}');

    // Show page enriches record_title & Show breadcrumb with record title
    $showRes = $this->actingAs($user)
        ->withHeader('X-Inertia', 'true')
        ->get("/dashboard/articles/{$article->id}");
    $showRes->assertOk();

    expect($showRes->json('props.meta.record_title'))->toBe('Featured Story')
        ->and($showRes->json('props.meta.breadcrumbs.2.title'))->toBe('Featured Story')
        ->and($showRes->json('props.record._can.delete'))->toBeTrue();
});

it('evaluates per-row custom action visibility closures and strips closures from frontend meta', function () {
    $user    = $this->createUser('super_admin');
    $this->actingAs($user);

    $service = app(CrudService::class);
    $draft   = Product::create(['name' => 'Draft Soda', 'sku' => 'SKU-D1', 'status' => 'draft']);
    $active  = Product::create(['name' => 'Live Soda', 'sku' => 'SKU-L1', 'status' => 'active']);

    $config = [
        'model'          => Product::class,
        'route_prefix'   => 'products',
        'custom_actions' => [
            [
                'key'     => 'publish',
                'label'   => 'Publish',
                'scope'   => 'row',
                'visible' => fn (Product $p) => $p->status !== 'active',
                'handler' => fn () => null,
            ],
        ],
    ];

    $meta = $service->buildMeta($config, 'index');
    expect($meta['custom_actions'][0])->not->toHaveKey('visible')
        ->and($meta['custom_actions'][0])->not->toHaveKey('handler');

    $draftRow  = $service->evaluateRowMetadata($config, $draft, $user);
    $activeRow = $service->evaluateRowMetadata($config, $active, $user);

    expect($draftRow['_actions']['publish'])->toBeTrue()
        ->and($activeRow['_actions']['publish'])->toBeFalse();

    // Respects opt-out row_permissions => false
    $noPerms = $service->evaluateRowMetadata([...$config, 'row_permissions' => false], $draft, $user);
    expect($noPerms)->not->toHaveKey('_can');
});

it('auto-derives required indicator with optional_on_update and resolves help_on_create/help_on_edit', function () {
    $service = app(CrudService::class);
    $fields  = [
        [
            'key'                => 'password',
            'label'              => 'Password',
            'type'               => 'password',
            'rules'              => 'required|string|min:8',
            'optional_on_update' => true,
            'help_on_create'     => 'Minimum 8 characters.',
            'help_on_edit'       => 'Leave blank to keep the current password.',
        ],
    ];

    $createFields = $service->prepareFieldsForFrontend($fields, 'create');
    $editFields   = $service->prepareFieldsForFrontend($fields, 'edit');

    expect($createFields[0]['required'])->toBeTrue()
        ->and($createFields[0]['help'])->toBe('Minimum 8 characters.')
        ->and($createFields[0])->not->toHaveKey('help_on_create')
        ->and($createFields[0])->not->toHaveKey('help_on_edit')
        ->and($editFields[0]['required'])->toBeFalse()
        ->and($editFields[0]['help'])->toBe('Leave blank to keep the current password.');
});

it('uses human-readable field labels in validation error messages', function () {
    $user = $this->createUser('super_admin');

    $res = $this->actingAs($user)->postJson('/dashboard/products', [
        'name' => '',
        'sku'  => '',
    ]);

    $res->assertStatus(422);
    // ProductController defines label 'Name' and 'SKU'
    expect($res->json('errors.sku.0'))->toContain('SKU');
});

it('strips internal permission FQCNs from NavBuilder::filter output', function () {
    $admin = $this->createUser('super_admin');

    $groups = NavBuilder::filter([
        [
            'title' => 'Management',
            'items' => [
                [
                    'title'      => 'Products',
                    'href'       => '/dashboard/products',
                    'icon'       => 'Package',
                    'permission' => Product::class,
                ],
            ],
        ],
    ], $admin);

    expect($groups)->toHaveCount(1)
        ->and($groups[0]['items'][0]['title'])->toBe('Products')
        ->and($groups[0]['items'][0])->not->toHaveKey('permission');
});

it('wires mobile sidebar auto-close into NavMain when Link href={item.href} exists', function () {
    File::ensureDirectoryExists(resource_path('js/components'));
    File::put(resource_path('js/components/nav-main.tsx'), <<<'TSX'
import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import type { NavItem } from '@/types';

export function NavMain({ items = [] }: { items: NavItem[] }) {
    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel>Platform</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton asChild>
                            <Link href={item.href} prefetch>
                                <span>{item.title}</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
TSX);

    try {
        $this->artisan('crud:install', [
            '--wire-app'  => true,
            '--no-assets' => true,
            '--force'     => true,
        ])->assertSuccessful();

        $patched = File::get(resource_path('js/components/nav-main.tsx'));
        expect($patched)
            ->toContain('useSidebar')
            ->toContain('const { setOpenMobile } = useSidebar();')
            ->toContain('onClick={() => setOpenMobile(false)}')
            ->toContain('<SidebarGroupLabel>{title}</SidebarGroupLabel>');
    } finally {
        File::deleteDirectory(resource_path('js/components'));
        File::delete(config_path('crud.php'));
    }
});
