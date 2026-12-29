<?php

use App\Models\Diagram;
use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

test('tests run against the dedicated PostgreSQL database', function () {
    expect(DB::connection()->getDriverName())->toBe('pgsql')
        ->and(DB::connection()->getDatabaseName())->toBe('ni_uml_testing');
});

test('migrations create the expected column types', function () {
    $types = fn (string $table) => collect(Schema::getColumns($table))->pluck('type_name', 'name')->all();

    expect($types('workspaces'))->toMatchArray(['id' => 'uuid', 'owner_id' => 'int8'])
        ->and($types('projects'))->toMatchArray([
            'id' => 'uuid', 'workspace_id' => 'uuid', 'user_id' => 'int8', 'deleted_at' => 'timestamp',
        ])
        ->and($types('diagrams'))->toMatchArray([
            'id' => 'uuid', 'project_id' => 'uuid', 'document_json' => 'jsonb',
            'schema_version' => 'int4', 'version' => 'int4', 'deleted_at' => 'timestamp',
        ]);
});

test('a nested document survives a JSONB round trip', function () {
    $document = [
        'schemaVersion' => 1,
        'elements' => [[
            'id' => 'a1',
            'type' => 'uml.actor',
            'position' => ['x' => -12.5, 'y' => 40],
            'data' => ['label' => "Žana \"Š\" <b>\n日本 🙂"],
        ]],
        'connections' => [[
            'routing' => ['type' => 'straight', 'points' => []],
            'style' => ['dash' => [6, 4], 'arrowEnd' => 'open'],
        ]],
        'canvas' => ['snapToGrid' => false, 'note' => null],
    ];

    $diagram = Diagram::factory()->create(['document_json' => $document]);

    // toEqual: JSONB ne čuva redoslijed ključeva objekta.
    expect($diagram->fresh()->document_json)->toEqual($document)
        // Stvarni JSONB upit, ne samo tekst koji se vrati isti.
        ->and(Diagram::where('document_json->elements->0->type', 'uml.actor')->count())->toBe(1);
});

test('diagram_type matches the type inside the document', function () {
    $diagram = Diagram::factory()->create()->fresh();

    expect($diagram->diagram_type)->toBe('uml-use-case')
        ->and($diagram->document_json['diagramType'])->toBe($diagram->diagram_type);
});

test('a new diagram starts at version 1', function () {
    $diagram = Diagram::factory()->create();

    expect($diagram->version)->toBe(1)
        ->and($diagram->fresh()->version)->toBe(1);
});

test('ownership and version cannot be mass assigned', function () {
    expect((new Project)->isFillable('user_id'))->toBeFalse()
        ->and((new Project)->isFillable('workspace_id'))->toBeFalse()
        ->and((new Diagram)->isFillable('project_id'))->toBeFalse()
        ->and((new Diagram)->isFillable('version'))->toBeFalse();
});

test('deleting a user removes everything they own and nothing else', function () {
    $diagram = Diagram::factory()->create();
    $other = Diagram::factory()->create();

    $diagram->project->user->delete();

    expect(Workspace::pluck('id')->all())->toBe([$other->project->workspace_id])
        ->and(DB::table('workspace_members')->count())->toBe(1)
        ->and(Project::withTrashed()->pluck('id')->all())->toBe([$other->project_id])
        ->and(Diagram::withTrashed()->pluck('id')->all())->toBe([$other->id])
        ->and(User::count())->toBe(1);
});

test('force deleting a project removes its diagrams, soft deleting keeps them', function () {
    $diagram = Diagram::factory()->create();
    $project = $diagram->project;

    $project->delete();
    $this->assertSoftDeleted($project);
    $this->assertModelExists($diagram);

    $project->forceDelete();
    $this->assertModelMissing($diagram);
});
