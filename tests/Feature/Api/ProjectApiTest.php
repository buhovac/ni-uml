<?php

use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

test('a project is created in the personal workspace', function () {
    $response = $this->postJson('/api/projects', ['name' => 'Webshop'])
        ->assertCreated()
        ->assertJsonStructure(['data' => ['id', 'name', 'created_at', 'updated_at']])
        ->assertJsonPath('data.name', 'Webshop');

    // Drugi projekt ide u isti workspace.
    $this->postJson('/api/projects', ['name' => 'Drugi'])->assertCreated();

    $project = Project::findOrFail($response->json('data.id'));
    expect($project->user_id)->toBe($this->user->id)
        ->and($project->workspace_id)->toBe(Workspace::sole()->id)
        ->and(Workspace::sole()->owner_id)->toBe($this->user->id);
});

test('ownership cannot be set from the request', function () {
    $stranger = User::factory()->create();

    $id = $this->postJson('/api/projects', ['name' => 'X', 'user_id' => $stranger->id])->json('data.id');

    expect(Project::findOrFail($id)->user_id)->toBe($this->user->id);
});

test('the list contains only own, not deleted projects', function () {
    $own = Project::factory()->for($this->user)->create();
    Project::factory()->for($this->user)->create()->delete();
    Project::factory()->create();

    $this->getJson('/api/projects')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $own->id);
});

test('a project can be shown, renamed and soft deleted', function () {
    $project = Project::factory()->for($this->user)->create();

    $this->getJson("/api/projects/{$project->id}")->assertOk()->assertJsonPath('data.id', $project->id);
    $this->patchJson("/api/projects/{$project->id}", ['name' => 'Novo'])->assertOk()->assertJsonPath('data.name', 'Novo');
    expect($project->fresh()->name)->toBe('Novo');

    $this->deleteJson("/api/projects/{$project->id}")->assertNoContent();
    $this->assertSoftDeleted($project);
    $this->getJson("/api/projects/{$project->id}")->assertNotFound();
});

test('an invalid name is rejected', function (mixed $name) {
    $project = Project::factory()->for($this->user)->create();

    $this->postJson('/api/projects', ['name' => $name])->assertUnprocessable()->assertJsonValidationErrorFor('name');
    $this->patchJson("/api/projects/{$project->id}", ['name' => $name])->assertUnprocessable();
})->with(['empty' => '', 'missing' => null, 'not text' => [['x']], 'too long' => str_repeat('a', 256)]);
