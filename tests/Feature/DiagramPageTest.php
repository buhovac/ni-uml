<?php

use App\Models\Diagram;
use App\Models\Project;
use App\Models\User;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->project = Project::factory()->for($this->user)->create();
    $this->diagram = Diagram::factory()->for($this->project)->create();
});

test('a guest is redirected to login', function () {
    $this->get(route('projects.diagrams.show', [$this->project, $this->diagram]))
        ->assertRedirect(route('login'));
});

test('the editor page has the project, the diagram and its document', function () {
    $this->actingAs($this->user)
        ->get(route('projects.diagrams.show', [$this->project, $this->diagram]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Editor')
            ->where('project.id', $this->project->id)
            ->where('project.name', $this->project->name)
            ->where('diagram.id', $this->diagram->id)
            ->where('diagram.name', $this->diagram->name)
            ->where('diagram.version', 1)
            ->where('diagram.document.metadata.title', $this->diagram->name)
            ->where('diagram.document.elements', []));
});

test('empty objects in the document stay objects', function () {
    $document = Diagram::emptyDocument('X');
    $document['elements'][] = ['meta' => new stdClass];
    $this->diagram->update(['document_json' => $document]);

    $this->actingAs($this->user)
        ->get(route('projects.diagrams.show', [$this->project, $this->diagram]))
        ->assertSee('"meta":{}', false);
});

test('anything that is not an own diagram of this project is a 404', function (Closure $ids) {
    $this->actingAs($this->user)
        ->get(route('projects.diagrams.show', $ids->call($this)))
        ->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page->component('Error')->where('status', 404));
})->with([
    'foreign' => [function () {
        $diagram = Diagram::factory()->create();

        return [$diagram->project_id, $diagram->id];
    }],
    'foreign diagram under own project' => [fn () => [$this->project->id, Diagram::factory()->create()->id]],
    'own diagram under another own project' => [
        fn () => [Project::factory()->for($this->user)->create()->id, $this->diagram->id],
    ],
    'deleted diagram' => [function () {
        $this->diagram->delete();

        return [$this->project->id, $this->diagram->id];
    }],
    'deleted project' => [function () {
        $this->project->delete();

        return [$this->project->id, $this->diagram->id];
    }],
    'missing' => [fn () => [$this->project->id, (string) Str::uuid7()]],
    'malformed' => [fn () => [$this->project->id, 'nije-uuid']],
]);
