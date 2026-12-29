<?php

use App\Http\Controllers\DiagramPageController;
use App\Http\Controllers\ProjectPageController;
use App\Models\Project;
use Illuminate\Support\Facades\Route;

Route::middleware('auth')->group(function () {
    Route::redirect('/', '/projects')->name('home');

    Route::get('projects', [ProjectPageController::class, 'index'])
        ->can('viewAny', Project::class)->name('projects.index');
    Route::get('projects/{project}', [ProjectPageController::class, 'show'])
        ->can('view', 'project')->name('projects.show');

    // scopeBindings: dijagram iz drugog projekta je 404.
    Route::get('projects/{project}/diagrams/{diagram}', [DiagramPageController::class, 'show'])
        ->scopeBindings()->can('view', 'diagram')->name('projects.diagrams.show');
});

require __DIR__.'/settings.php';
require __DIR__.'/api.php';
