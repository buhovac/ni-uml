<?php

use App\Http\Controllers\Api\DiagramController;
use App\Http\Controllers\Api\ProjectController;
use App\Models\Diagram;
use App\Models\Project;
use Illuminate\Support\Facades\Route;

/*
 * JSON API za editor. Učitava se iz web.php, pa vrijede sesija i CSRF zaštita
 * kao u ostatku aplikacije (nema tokena).
 *
 * `can` je na ruti, ne u kontroleru, da tuđi resurs vrati 404 prije nego
 * validacija stigne vratiti 422 i tako otkrije da resurs postoji.
 */
Route::middleware('auth')->prefix('api')->name('api.')->group(function () {
    Route::get('projects', [ProjectController::class, 'index'])
        ->can('viewAny', Project::class)->name('projects.index');
    Route::post('projects', [ProjectController::class, 'store'])
        ->can('create', Project::class)->name('projects.store');
    Route::get('projects/{project}', [ProjectController::class, 'show'])
        ->can('view', 'project')->name('projects.show');
    Route::patch('projects/{project}', [ProjectController::class, 'update'])
        ->can('update', 'project')->name('projects.update');
    Route::delete('projects/{project}', [ProjectController::class, 'destroy'])
        ->can('delete', 'project')->name('projects.destroy');

    Route::get('projects/{project}/diagrams', [DiagramController::class, 'index'])
        ->can('viewAny', [Diagram::class, 'project'])->name('projects.diagrams.index');
    Route::post('projects/{project}/diagrams', [DiagramController::class, 'store'])
        ->can('create', [Diagram::class, 'project'])->name('projects.diagrams.store');

    Route::get('diagrams/{diagram}', [DiagramController::class, 'show'])
        ->can('view', 'diagram')->name('diagrams.show');
    Route::patch('diagrams/{diagram}', [DiagramController::class, 'update'])
        ->can('update', 'diagram')->name('diagrams.update');
    Route::put('diagrams/{diagram}/document', [DiagramController::class, 'updateDocument'])
        ->can('update', 'diagram')->name('diagrams.document.update');
    Route::delete('diagrams/{diagram}', [DiagramController::class, 'destroy'])
        ->can('delete', 'diagram')->name('diagrams.destroy');
});
