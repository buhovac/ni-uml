<?php

use App\Models\Diagram;
use App\Models\Project;
use App\Models\User;

const ABILITIES = ['view', 'update', 'delete', 'restore', 'forceDelete'];

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->stranger = User::factory()->create();
    $this->project = Project::factory()->for($this->owner)->create();
    $this->diagram = Diagram::factory()->for($this->project)->create();
});

test('only the owner can act on a project', function (string $ability) {
    expect($this->owner->can($ability, $this->project))->toBeTrue()
        ->and($this->stranger->can($ability, $this->project))->toBeFalse();
})->with(ABILITIES);

test('only the project owner can act on a diagram', function (string $ability) {
    expect($this->owner->can($ability, $this->diagram))->toBeTrue()
        ->and($this->stranger->can($ability, $this->diagram))->toBeFalse();
})->with(ABILITIES);

test('diagrams can be listed and created only in own projects', function (string $ability) {
    expect($this->owner->can($ability, [Diagram::class, $this->project]))->toBeTrue()
        ->and($this->stranger->can($ability, [Diagram::class, $this->project]))->toBeFalse();
})->with(['viewAny', 'create']);

test('sharing a workspace does not grant access to its projects', function () {
    $this->project->workspace->members()->attach($this->stranger, ['role' => 'member']);

    expect($this->stranger->can('view', $this->project))->toBeFalse()
        ->and($this->stranger->can('view', $this->diagram))->toBeFalse();
});

test('diagrams of a deleted project are inaccessible until it is restored', function () {
    $this->project->delete();
    expect($this->owner->can('view', $this->diagram->fresh()))->toBeFalse()
        ->and($this->owner->can('create', [Diagram::class, $this->project]))->toBeFalse()
        ->and($this->owner->can('restore', $this->project))->toBeTrue();

    $this->project->restore();
    expect($this->owner->can('view', $this->diagram->fresh()))->toBeTrue();
});

test('listing projects returns only own projects', function () {
    Project::factory()->for($this->stranger)->create();

    expect($this->owner->projects()->pluck('id')->all())->toBe([$this->project->id]);
});
