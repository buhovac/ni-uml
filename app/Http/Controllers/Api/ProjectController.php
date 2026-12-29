<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\NameRequest;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * Autorizacija je na rutama (routes/api.php), da se izvrši prije validacije.
 */
class ProjectController extends Controller
{
    public function index(#[CurrentUser] User $user): AnonymousResourceCollection
    {
        return ProjectResource::collection(
            $user->projects()->latest('updated_at')->orderBy('id')->get(),
        );
    }

    public function store(NameRequest $request, #[CurrentUser] User $user): ProjectResource
    {
        $project = $user->projects()->make($request->validated());
        $project->workspace()->associate($user->personalWorkspace());
        $project->save();

        return new ProjectResource($project);
    }

    public function show(Project $project): ProjectResource
    {
        return new ProjectResource($project);
    }

    public function update(NameRequest $request, Project $project): ProjectResource
    {
        $project->update($request->validated());

        return new ProjectResource($project);
    }

    public function destroy(Project $project): Response
    {
        $project->delete();

        return response()->noContent();
    }
}
