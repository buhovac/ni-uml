<?php

namespace App\Http\Controllers;

use App\Http\Resources\DiagramResource;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Samo početni podaci za stranice. Izmjene idu kroz JSON API (routes/api.php).
 */
class ProjectPageController extends Controller
{
    public function index(#[CurrentUser] User $user): Response
    {
        return Inertia::render('Projects', [
            'projects' => ProjectResource::collection($user->projects()->recentFirst()->get())->resolve(),
        ]);
    }

    public function show(Project $project): Response
    {
        return Inertia::render('Project', [
            'project' => (new ProjectResource($project))->resolve(),
            'diagrams' => DiagramResource::collection($project->diagrams()->metadataRecentFirst()->get())->resolve(),
        ]);
    }
}
