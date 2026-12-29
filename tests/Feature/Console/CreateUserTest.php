<?php

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

test('it creates a user who can log in and owns a personal workspace', function () {
    $this->artisan('app:create-user')
        ->expectsQuestion('Name', 'Ana')
        ->expectsQuestion('Email', 'Ana@Example.com')
        ->expectsQuestion('Password', 'correct-horse')
        ->expectsQuestion('Confirm password', 'correct-horse')
        ->expectsOutputToContain('ana@example.com')
        ->doesntExpectOutputToContain('correct-horse')
        ->assertSuccessful();

    $user = User::sole();
    expect($user->name)->toBe('Ana')
        ->and($user->email)->toBe('ana@example.com')
        ->and(Hash::check('correct-horse', $user->password))->toBeTrue();

    $workspace = Workspace::sole();
    expect($workspace->owner_id)->toBe($user->id)
        ->and($user->workspaces()->sole()->id)->toBe($workspace->id)
        ->and($workspace->members()->sole()->pivot->role)->toBe('owner');

    $this->post(route('login.store'), ['email' => 'Ana@Example.com', 'password' => 'correct-horse']);
    $this->assertAuthenticatedAs($user);
});

test('invalid input creates nothing', function (array $answers, string $error) {
    User::factory()->create(['email' => 'taken@example.com']);

    $this->artisan('app:create-user')
        ->expectsQuestion('Name', $answers[0])
        ->expectsQuestion('Email', $answers[1])
        ->expectsQuestion('Password', $answers[2])
        ->expectsQuestion('Confirm password', $answers[3])
        ->expectsOutputToContain($error)
        ->assertFailed();

    expect(User::count())->toBe(1)
        ->and(Workspace::count())->toBe(0);
})->with([
    'missing name' => [['', 'a@example.com', 'correct-horse', 'correct-horse'], 'name field is required'],
    'bad email' => [['Ana', 'nije-email', 'correct-horse', 'correct-horse'], 'valid email'],
    'taken email, other case' => [['Ana', 'TAKEN@example.com', 'correct-horse', 'correct-horse'], 'already been taken'],
    'short password' => [['Ana', 'a@example.com', 'kratka', 'kratka'], 'at least 8 characters'],
    'password mismatch' => [['Ana', 'a@example.com', 'correct-horse', 'wrong-horse'], 'confirmation does not match'],
]);

test('it accepts no arguments or options that could carry a password', function () {
    $definition = Artisan::all()['app:create-user']->getNativeDefinition();

    expect($definition->getArguments())->toBeEmpty()
        ->and($definition->getOptions())->toBeEmpty();
});
