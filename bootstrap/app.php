<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Ista poruka za tuđi i za nepostojeći resurs: podrazumijevane se
        // razlikuju i tako otkrivaju da tuđi postoji.
        $exceptions->render(
            fn (HttpException $e, Request $request) => $request->is('api/*') && $e->getStatusCode() === 404
                ? response()->json(['message' => 'Not found.'], 404)
                : null,
        );

        // Stranice: razumljiva poruka umjesto Laravelove podrazumijevane.
        $exceptions->respond(
            fn (Response $response, Throwable $e, Request $request) => ! $request->is('api/*')
                && ! $request->expectsJson()
                && in_array($response->getStatusCode(), [403, 404], true)
                    ? Inertia::render('Error', ['status' => $response->getStatusCode()])
                        ->toResponse($request)
                        ->setStatusCode($response->getStatusCode())
                    : $response,
        );
    })->create();
