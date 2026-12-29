<?php

use App\Models\Diagram;
use App\Models\Project;
use App\Models\User;

/**
 * Valjan dokument kakav šalje editor.
 *
 * @return array<string, mixed>
 */
function sampleDocument(): array
{
    $style = ['fill' => '#ffffff', 'stroke' => '#222222', 'strokeWidth' => 1.5, 'fontSize' => 14, 'textAlign' => 'center'];
    $element = fn (string $id, string $type, array $data, array $extra = []) => [
        'id' => $id, 'type' => $type, 'position' => ['x' => -12.5, 'y' => 40],
        'size' => ['width' => 170, 'height' => 80], 'zIndex' => 1, 'style' => $style, 'data' => $data, ...$extra,
    ];

    return [
        ...Diagram::emptyDocument('Naručivanje'),
        'metadata' => ['title' => 'Naručivanje', 'createdAt' => '2026-07-13T08:00:00.000Z', 'updatedAt' => '2026-07-13T08:30:00.123Z'],
        'elements' => [
            $element('b1', 'uml.system-boundary', ['label' => 'Sustav']),
            $element('a1', 'uml.actor', ['label' => 'Žana "Š" 日本 🙂', 'stereotype' => 'system']),
            $element('u1', 'uml.use-case', ['label' => ''], ['parentId' => 'b1']),
            $element('n1', 'uml.note', ['text' => "  uvučeno\n\nzadnji red \n"]),
        ],
        'connections' => [[
            'id' => 'c1', 'type' => 'uml.include',
            'source' => ['elementId' => 'a1', 'anchorId' => 'right'],
            'target' => ['elementId' => 'u1', 'anchorId' => 'left'],
            'routing' => ['type' => 'straight', 'points' => []],
            'labels' => [['text' => ' plaća ', 'position' => 0.5]],
            'style' => ['stroke' => '#222222', 'strokeWidth' => 2, 'dash' => [6, 4], 'arrowEnd' => 'open'],
        ]],
    ];
}

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->project = Project::factory()->for($this->user)->create();
    $this->actingAs($this->user);
    $this->save = fn (Diagram $diagram, mixed $document, ?int $version = null) => $this
        ->putJson("/api/diagrams/{$diagram->id}/document", [
            'version' => $version ?? $diagram->fresh()->version,
            'document' => $document,
        ]);
});

test('a diagram without a document gets an empty one that the API itself accepts', function () {
    $response = $this->postJson("/api/projects/{$this->project->id}/diagrams", ['name' => 'Prvi'])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Prvi')
        ->assertJsonPath('data.project_id', $this->project->id)
        ->assertJsonPath('data.diagram_type', 'uml-use-case')
        ->assertJsonPath('data.schema_version', 1)
        ->assertJsonPath('data.version', 1)
        ->assertJsonPath('data.document.metadata.title', 'Prvi')
        ->assertJsonPath('data.document.elements', []);

    ($this->save)(Diagram::findOrFail($response->json('data.id')), $response->json('data.document'))->assertOk();
});

test('a diagram can be created with a document', function () {
    $response = $this->postJson("/api/projects/{$this->project->id}/diagrams", [
        'name' => 'Prvi', 'document' => sampleDocument(),
    ])->assertCreated();

    expect($response->json('data.document'))->toEqual(sampleDocument());
});

test('an invalid document prevents creation', function (mixed $document) {
    $this->postJson("/api/projects/{$this->project->id}/diagrams", ['name' => 'X', 'document' => $document])
        ->assertUnprocessable();

    expect(Diagram::count())->toBe(0);
})->with(['null' => null, 'text' => 'x', 'empty object' => [new stdClass], 'list' => [[]]]);

test('the list has metadata only and skips deleted diagrams and other projects', function () {
    $diagram = Diagram::factory()->for($this->project)->create();
    Diagram::factory()->for($this->project)->create()->delete();
    Diagram::factory()->for(Project::factory()->for($this->user))->create();

    $this->getJson("/api/projects/{$this->project->id}/diagrams")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $diagram->id)
        ->assertJsonMissingPath('data.0.document')
        ->assertJsonMissingPath('data.0.document_json');
});

test('a saved document comes back unchanged and the version grows', function () {
    $diagram = Diagram::factory()->for($this->project)->create(['updated_at' => now()->subDay()]);

    ($this->save)($diagram, sampleDocument())
        ->assertOk()
        ->assertJsonPath('data.version', 2)
        ->assertJsonPath('data.updated_at', $diagram->fresh()->updated_at->toJSON())
        ->assertJsonMissingPath('data.document');
    expect($diagram->fresh()->updated_at->isToday())->toBeTrue();

    ($this->save)($diagram, sampleDocument())->assertJsonPath('data.version', 3);

    // Uključuje rubne razmake i prazan tekst, koje middleware inače mijenja.
    $shown = $this->getJson("/api/diagrams/{$diagram->id}")->assertOk()->assertJsonPath('data.version', 3);
    expect($shown->json('data.document'))->toEqual(sampleDocument());
});

test('a second save based on the same version is a conflict and changes nothing', function () {
    $diagram = Diagram::factory()->for($this->project)->create();
    $first = sampleDocument();
    $second = [...sampleDocument(), 'connections' => []];

    ($this->save)($diagram, $first, 1)->assertOk()->assertJsonPath('data.version', 2);

    ($this->save)($diagram, $second, 1)
        ->assertConflict()
        ->assertExactJson([
            'message' => 'The diagram was changed elsewhere since it was loaded.',
            'code' => 'version_conflict',
            'version' => 2,
            'updated_at' => $diagram->fresh()->updated_at->toJSON(),
        ]);
    expect($diagram->fresh()->version)->toBe(2)
        ->and($diagram->fresh()->document_json)->toEqual($first);

    // Verzija iz 409 odgovora je dovoljna za namjerno prepisivanje.
    ($this->save)($diagram, $second, 2)->assertOk()->assertJsonPath('data.version', 3);
    expect($diagram->fresh()->document_json)->toEqual($second);
});

test('a version newer than the saved one is a conflict too', function () {
    $diagram = Diagram::factory()->for($this->project)->create();

    ($this->save)($diagram, sampleDocument(), 5)->assertConflict()->assertJsonPath('version', 1);
});

test('the base version is required and must be a whole number', function (array $version) {
    $diagram = Diagram::factory()->for($this->project)->create();

    $this->putJson("/api/diagrams/{$diagram->id}/document", ['document' => sampleDocument(), ...$version])
        ->assertUnprocessable()
        ->assertJsonValidationErrorFor('version')
        ->assertJsonMissingValidationErrors('document');
    expect($diagram->fresh()->version)->toBe(1);
})->with([
    'missing' => [[]],
    'null' => [['version' => null]],
    'text' => [['version' => '1']],
    'fraction' => [['version' => 1.5]],
    'zero' => [['version' => 0]],
    'over the column limit' => [['version' => 2147483648]],
]);

test('an invalid document is 422 even when the version is outdated', function () {
    $diagram = Diagram::factory()->for($this->project)->create();

    ($this->save)($diagram, [], 9)->assertUnprocessable();
});

test('renaming does not cause a conflict', function () {
    $diagram = Diagram::factory()->for($this->project)->create();
    $this->patchJson("/api/diagrams/{$diagram->id}", ['name' => 'Novo'])->assertOk()->assertJsonPath('data.version', 1);

    ($this->save)($diagram, sampleDocument(), 1)->assertOk()->assertJsonPath('data.name', 'Novo');
});

test('another user gets 404 for a save, with the right or a wrong version', function (int $version) {
    $diagram = Diagram::factory()->create();

    ($this->save)($diagram, sampleDocument(), $version)->assertNotFound()->assertExactJson(['message' => 'Not found.']);
    expect($diagram->fresh()->version)->toBe(1);
})->with([1, 2]);

test('empty objects stay objects', function () {
    $diagram = Diagram::factory()->for($this->project)->create();
    $document = sampleDocument();
    // Shema dopušta dodatna polja na elementu.
    $document['elements'][0]['meta'] = new stdClass;

    ($this->save)($diagram, $document)->assertOk();

    expect($this->getJson("/api/diagrams/{$diagram->id}")->getContent())->toContain('"meta":{}');
});

test('renaming does not touch the document or the version', function () {
    $diagram = Diagram::factory()->for($this->project)->create(['document_json' => sampleDocument()]);

    $this->patchJson("/api/diagrams/{$diagram->id}", ['name' => 'Novo', 'document' => [], 'version' => 9])
        ->assertOk()
        ->assertJsonPath('data.name', 'Novo');

    $fresh = $diagram->fresh();
    expect($fresh->name)->toBe('Novo')
        ->and($fresh->version)->toBe(1)
        ->and($fresh->document_json)->toEqual(sampleDocument());
});

test('a diagram is soft deleted', function () {
    $diagram = Diagram::factory()->for($this->project)->create();

    $this->deleteJson("/api/diagrams/{$diagram->id}")->assertNoContent();

    $this->assertSoftDeleted($diagram);
    $this->getJson("/api/diagrams/{$diagram->id}")->assertNotFound();
    ($this->save)($diagram, sampleDocument())->assertNotFound();
});

test('diagrams of a deleted project are not reachable', function () {
    $diagram = Diagram::factory()->for($this->project)->create();
    $this->deleteJson("/api/projects/{$this->project->id}")->assertNoContent();

    $this->getJson("/api/diagrams/{$diagram->id}")->assertNotFound();
});

test('an invalid document is rejected with the path to the problem', function (Closure $break, array $paths) {
    $diagram = Diagram::factory()->for($this->project)->create();
    $document = sampleDocument();
    $break($document);

    $response = ($this->save)($diagram, $document)->assertUnprocessable();

    expect(array_keys($response->json('errors')))->toEqualCanonicalizing($paths)
        ->and($diagram->fresh()->version)->toBe(1)
        ->and($diagram->fresh()->document_json['elements'])->toBe([]);
})->with([
    'unknown schemaVersion' => [fn (&$d) => $d['schemaVersion'] = 2, ['document.schemaVersion']],
    'schemaVersion as text' => [fn (&$d) => $d['schemaVersion'] = '1', ['document.schemaVersion']],
    'missing schemaVersion' => [function (&$d) {
        unset($d['schemaVersion']);
    }, ['document.schemaVersion']],
    'other diagram type' => [fn (&$d) => $d['diagramType'] = 'bpmn', ['document.diagramType']],
    'missing part' => [function (&$d) {
        unset($d['canvas']);
    }, ['document']],
    'unknown element type' => [fn (&$d) => $d['elements'][1]['type'] = 'uml.robot', ['document.elements.1.type']],
    'wrong field type in element' => [fn (&$d) => $d['elements'][3]['data']['text'] = 5, ['document.elements.3.data.text']],
    'too long label' => [fn (&$d) => $d['elements'][1]['data']['label'] = str_repeat('š', 301), ['document.elements.1.data.label']],
    'unknown arrow' => [fn (&$d) => $d['connections'][0]['style']['arrowEnd'] = 'x', ['document.connections.0.style.arrowEnd']],
    'null character' => [fn (&$d) => $d['elements'][3]['data']['text'] = "a\0b", ['document.elements.3.data.text']],
    'two problems' => [function (&$d) {
        $d['elements'][0]['zIndex'] = 'x';
        $d['elements'][1]['size']['width'] = 0;
    }, ['document.elements.0.zIndex', 'document.elements.1.size.width']],
    'connection to missing elements' => [function (&$d) {
        $d['connections'][0]['source']['elementId'] = 'nema';
        $d['connections'][0]['target']['elementId'] = 'nema';
    }, ['document.connections.0.source.elementId', 'document.connections.0.target.elementId']],
    'missing parent' => [fn (&$d) => $d['elements'][2]['parentId'] = 'nema', ['document.elements.2.parentId']],
    'own parent' => [fn (&$d) => $d['elements'][0]['parentId'] = 'b1', ['document.elements.0.parentId']],
    // a1 visi na ciklusu, ali sam nije njegov dio.
    'parent cycle' => [function (&$d) {
        $d['elements'][0]['parentId'] = 'n1';
        $d['elements'][3]['parentId'] = 'u1';
        $d['elements'][1]['parentId'] = 'b1';
    }, ['document.elements.0.parentId', 'document.elements.2.parentId', 'document.elements.3.parentId']],
]);

test('a body that is not usable JSON is rejected', function (string $body) {
    $diagram = Diagram::factory()->for($this->project)->create();

    $this->call('PUT', "/api/diagrams/{$diagram->id}/document", server: ['CONTENT_TYPE' => 'application/json'], content: $body)
        ->assertUnprocessable()
        ->assertJsonValidationErrorFor('document');
})->with(['broken' => '{"document":', 'empty' => '', 'no document' => '{}', 'list' => '[]']);

test('a number too large to store is rejected', function () {
    $diagram = Diagram::factory()->for($this->project)->create();

    $this->call('PUT', "/api/diagrams/{$diagram->id}/document", server: ['CONTENT_TYPE' => 'application/json'], content: '{"document":{"schemaVersion":1,"x":1e999}}')
        ->assertUnprocessable()
        ->assertJsonValidationErrorFor('document.x');
});

test('a document over the size limit is rejected', function () {
    $diagram = Diagram::factory()->for($this->project)->create();
    $size = strlen(json_encode(['version' => 1, 'document' => sampleDocument()]));

    config(['diagrams.max_document_bytes' => $size]);
    ($this->save)($diagram, sampleDocument())->assertOk();

    config(['diagrams.max_document_bytes' => $size - 1]);
    ($this->save)($diagram, sampleDocument())
        ->assertStatus(413)
        ->assertJsonPath('message', 'The document is too large. The limit is '.($size - 1).' bytes.');
    expect($diagram->fresh()->version)->toBe(2);
});

test('the shipped limit is 2 MB', function () {
    expect(config('diagrams.max_document_bytes'))->toBe(2 * 1024 * 1024);
});
