<?php

use App\Models\Project;
use App\Models\User;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

test('only the listed routes work without authentication', function () {
    $public = collect(Route::getRoutes()->getRoutes())
        ->reject(fn ($route) => in_array('auth', $route->gatherMiddleware(), true)
            || collect($route->gatherMiddleware())->contains(fn ($name) => is_string($name) && str_starts_with($name, 'auth:')))
        ->map(fn ($route) => $route->methods()[0].' '.$route->uri())
        ->unique()->sort()->values()->all();

    expect($public)->toBe([
        // Adresa stranice za passkeye; preglednik je čita bez sesije.
        'GET .well-known/passkey-endpoints',
        'GET forgot-password',
        'GET login',
        'GET passkeys/login/options',
        'GET reset-password/{token}',
        // Laravelov lokalni disk: samo uz potpisan URL.
        'GET storage/{path}',
        'GET two-factor-challenge',
        // Provjera da aplikacija radi.
        'GET up',
        'POST forgot-password',
        'POST login',
        'POST passkeys/login',
        'POST reset-password',
        'POST two-factor-challenge',
        'PUT storage/{path}',
    ]);
});

test('guests are redirected to the login page', function (string $uri) {
    $this->get($uri)->assertRedirect(route('login'));
})->with(['/', '/projects', '/editor', '/settings', '/settings/profile']);

test('a guest is redirected from a project page', function () {
    $this->get(route('projects.show', Project::factory()->create()))->assertRedirect(route('login'));
});

test('home leads a logged in user to projects', function () {
    $this->actingAs(User::factory()->create())->get(route('home'))->assertRedirect(route('projects.index'));
});

test('a logged in user can open the editor', function () {
    $this->actingAs(User::factory()->create())->get(route('editor'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Editor'));
});

test('an unknown address shows the error page, also to guests', function () {
    $this->get('/nema-me')->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page->component('Error')->where('status', 404));
});

test('the API and JSON clients keep JSON errors', function () {
    $this->get('/api/nema-me')->assertNotFound()->assertExactJson(['message' => 'Not found.']);
    $this->getJson('/nema-me')->assertNotFound()->assertJsonStructure(['message']);
});
