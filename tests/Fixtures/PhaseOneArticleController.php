<?php

namespace NagibMahfuj\Crud\Tests\Fixtures;

use Illuminate\Http\Request;
use Illuminate\Support\Str;
use NagibMahfuj\Crud\CrudController;

class PhaseOneArticleController extends CrudController
{
    public static array $lastHeaderValidated = [];

    protected function resourceConfig(): array
    {
        return [
            'model'                     => SoftArticle::class,
            'resource_name'             => 'Article',
            'route_prefix'              => 'p1-articles',
            'page_prefix'               => 'Dashboard/PhaseOneArticles',
            'row_selection'             => true,
            'bulk_actions_style'        => 'floating',
            'row_actions_style'         => 'dropdown',
            'column_header_menu'        => true,
            'sticky_actions'            => true,
            'delete_confirm'            => [
                'field'   => 'slug',
                'warning' => 'Permanent removal cannot be undone.',
            ],
            'bulk_force_delete_confirm' => false,
            'actions'                   => ['create', 'edit', 'duplicate', 'delete', 'show', 'export'],
            'columns'                   => [
                ['key' => 'title', 'label' => 'Title', 'sortable' => true, 'type' => 'text', 'sticky' => true],
                ['key' => 'slug',  'label' => 'Slug',  'sortable' => true, 'type' => 'copyable'],
                ['key' => 'price', 'label' => 'Price', 'sortable' => true, 'type' => 'number', 'sticky' => 'right'],
            ],
            'fields' => [
                ['key' => 'title', 'label' => 'Title', 'type' => 'text', 'rules' => 'required|string|max:255'],
                ['key' => 'slug',  'label' => 'Slug',  'type' => 'slug', 'rules' => 'nullable|string|max:255'],
                [
                    'key'         => 'cover',
                    'label'       => 'Cover',
                    'type'        => 'image',
                    'path_column' => 'cover_path',
                ],
            ],
            'custom_actions' => [
                [
                    'key'               => 'quick_create',
                    'label'             => 'Quick Create',
                    'scope'             => 'header',
                    'icon'              => 'FilePlus2',
                    'permission'        => 'create',
                    'visible'           => fn () => true,
                    'modal_title'       => 'Quick Create Article',
                    'modal_description' => 'Add an article directly from the header.',
                    'submit_label'      => 'Save Quick Article',
                    'modal_columns'     => 2,
                    'fields'            => [
                        ['key' => 'title', 'label' => 'Headline', 'type' => 'text', 'rules' => 'required|string|max:120'],
                        [
                            'key'     => 'tag_choice',
                            'label'   => 'Topic',
                            'type'    => 'select',
                            'rules'   => 'nullable|string',
                            'options' => fn () => ['news' => 'News', 'guide' => 'Guide'],
                        ],
                    ],
                    'handler' => function ($target, Request $request, array $validated) {
                        self::$lastHeaderValidated = [
                            'target'    => $target,
                            'validated' => $validated,
                        ];

                        SoftArticle::create([
                            'title' => $validated['title'],
                            'slug'  => Str::slug($validated['title']),
                        ]);
                    },
                ],
                [
                    'key'        => 'hidden_header_action',
                    'label'      => 'Hidden Header',
                    'scope'      => 'header',
                    'visible'    => fn () => false,
                    'handler'    => fn () => null,
                ],
                [
                    'key'        => 'set_featured',
                    'label'      => 'Featured State',
                    'scope'      => 'bulk',
                    'icon'       => 'Star',
                    'permission' => 'update',
                    'options'    => fn () => [
                        ['label' => 'Featured',     'value' => '1', 'icon' => 'Star'],
                        ['label' => 'Not Featured', 'value' => '0'],
                    ],
                    'confirm' => [
                        'title'        => 'Update featured state?',
                        'confirm_text' => 'APPLY',
                        'warning'      => 'Updates all selected rows.',
                    ],
                    'handler' => function ($records, Request $request) {
                        $flag = $request->input('value') === '1';
                        $records->each(fn (SoftArticle $article) => $article->update(['is_featured' => $flag]));
                    },
                ],
                [
                    'key'        => 'row_featured',
                    'label'      => 'Featured',
                    'scope'      => 'row',
                    'permission' => 'update',
                    'value_key'  => 'is_featured',
                    'options'    => [
                        '1' => 'Yes',
                        '0' => 'No',
                    ],
                    'handler' => function (SoftArticle $article, Request $request) {
                        $article->update(['is_featured' => $request->input('value') === '1']);
                    },
                ],
            ],
        ];
    }
}
