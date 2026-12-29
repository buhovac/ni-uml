<?php

use App\Models\Diagram;
use App\Models\User;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;

/** Sve rute koje diraju konkretan resurs, s namjerno nevaljanim tijelom. */
const RESOURCE_ROUTES = [
    ['GET', '/api/projects/{project}'],
    ['PATCH', '/api/projects/{project}'],
    ['DELETE', '/api/projects/{project}'],
    ['GET', '/api/projects/{project}/diagrams'],
    ['POST', '/api/projects/{project}/diagrams'],
    ['GET', '/api/diagrams/{diagram}'],
    ['PATCH', '/api/diagrams/{diagram}'],
    ['PUT', '/api/diagrams/{diagram}/document'],
    ['DELETE', '/api/diagrams/{diagram}'],
];

test('the route list used by these tests is complete', function () {
    $actual = collect(Route::getRoutes()->getRoutes())
        ->filter(fn ($route) => str_starts_with($route->uri(), 'api/') && str_contains($route->uri(), '{'))
        ->map(fn ($route) => [$route->methods()[0], '/'.$route->uri()])
        ->values()->all();

    expect($actual)->toEqualCanonicalizing(RESOURCE_ROUTES);
});

test('a guest gets 401', function (string $method, string $uri) {
    $diagram = Diagram::factory()->create();
    $uri = strtr($uri, ['{project}' => $diagram->project_id, '{diagram}' => $diagram->id]);

    $this->json($method, $uri)->assertUnauthorized();
    // I bez "Accept: application/json", umjesto redirecta na login.
    $this->call($method, $uri)->assertUnauthorized();
})->with([['GET', '/api/projects'], ['POST', '/api/projects'], ...RESOURCE_ROUTES]);

test('another user\'s resource is indistinguishable from a missing one', function (string $method, string $uri) {
    $diagram = Diagram::factory()->create();
    $before = $diagram->fresh()->getAttributes();
    $this->actingAs(User::factory()->create());

    $foreign = $this->json($method, strtr($uri, ['{project}' => $diagram->project_id, '{diagram}' => $diagram->id]));
    $missing = $this->json($method, strtr($uri, ['{project}' => Str::uuid7(), '{diagram}' => Str::uuid7()]));
    $malformed = $this->json($method, strtr($uri, ['{project}' => 'nije-uuid', '{diagram}' => 'nije-uuid']));

    $foreign->assertNotFound();
    expect($foreign->json())->toBe(['message' => 'Not found.'])
        ->and($missing->status())->toBe(404)
        ->and($missing->json())->toBe($foreign->json())
        ->and($malformed->status())->toBe(404)
        ->and($malformed->json())->toBe($foreign->json())
        ->and($diagram->fresh()->getAttributes())->toBe($before)
        ->and($diagram->project->fresh())->not->toBeNull();
})->with(RESOURCE_ROUTES);

test('requests without a CSRF token are rejected', function () {
    $this->actingAs(User::factory()->create());
    // Laravel preskače CSRF provjeru samo u okruženju "testing".
    $this->app['env'] = 'local';

    $this->postJson('/api/projects', ['name' => 'X'])->assertStatus(419);
});
