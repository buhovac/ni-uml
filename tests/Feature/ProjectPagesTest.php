<?php

use App\Models\Diagram;
use App\Models\Project;
use App\Models\User;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

test('the projects page lists own, not deleted projects, latest first', function () {
    $old = Project::factory()->for($this->user)->create(['updated_at' => now()->subDay()]);
    $new = Project::factory()->for($this->user)->create();
    Project::factory()->for($this->user)->create()->delete();
    Project::factory()->create();

    $this->get(route('projects.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Projects')
        ->has('projects', 2)
        ->where('projects.0.id', $new->id)
        ->where('projects.1.id', $old->id)
        ->has('projects.0', fn (Assert $project) => $project
            ->where('name', $new->name)
            ->hasAll(['id', 'created_at', 'updated_at'])));
});

test('the projects page works without any projects', function () {
    $this->get(route('projects.index'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Projects')->has('projects', 0));
});

test('the project page has the project and its diagrams without documents', function () {
    $project = Project::factory()->for($this->user)->create();
    $diagram = Diagram::factory()->for($project)->create();
    Diagram::factory()->for($project)->create()->delete();
    Diagram::factory()->for(Project::factory()->for($this->user))->create();

    $this->get(route('projects.show', $project))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Project')
        ->where('project.id', $project->id)
        ->where('project.name', $project->name)
        ->has('diagrams', 1)
        ->where('diagrams.0.id', $diagram->id)
        ->where('diagrams.0.diagram_type', 'uml-use-case')
        ->has('diagrams.0.updated_at')
        ->missing('diagrams.0.document')
        ->missing('diagrams.0.document_json'));
});

test('a foreign, deleted, missing or malformed project gives the same 404 page', function (Closure $id) {
    $this->get('/projects/'.$id($this->user))->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page->component('Error')->where('status', 404));
})->with([
    'foreign' => [fn () => Project::factory()->create()->id],
    'deleted' => [fn (User $user) => tap(Project::factory()->for($user)->create())->delete()->id],
    'missing' => [fn () => (string) Str::uuid7()],
    'malformed' => [fn () => 'nije-uuid'],
]);
