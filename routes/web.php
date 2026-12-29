<?php

use App\Http\Controllers\ProjectPageController;
use App\Models\Project;
use Illuminate\Support\Facades\Route;

Route::middleware('auth')->group(function () {
    Route::redirect('/', '/projects')->name('home');

    Route::get('projects', [ProjectPageController::class, 'index'])
        ->can('viewAny', Project::class)->name('projects.index');
    Route::get('projects/{project}', [ProjectPageController::class, 'show'])
        ->can('view', 'project')->name('projects.show');

    // Samostalni editor: dokument živi samo u pregledniku (spremanje je P6c-2).
    Route::inertia('editor', 'Editor')->name('editor');
});

require __DIR__.'/settings.php';
require __DIR__.'/api.php';
