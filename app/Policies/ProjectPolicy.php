<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/**
 * Tuđi projekt vraća 404, ne 403, da se ne otkriva da postoji.
 */
class ProjectPolicy
{
    /**
     * Popis se uvijek čita kroz $user->projects(), pa je dopušten svima.
     */
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Project $project): Response
    {
        return $this->owns($user, $project);
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, Project $project): Response
    {
        return $this->owns($user, $project);
    }

    public function delete(User $user, Project $project): Response
    {
        return $this->owns($user, $project);
    }

    public function restore(User $user, Project $project): Response
    {
        return $this->owns($user, $project);
    }

    public function forceDelete(User $user, Project $project): Response
    {
        return $this->owns($user, $project);
    }

    private function owns(User $user, Project $project): Response
    {
        return $project->user_id === $user->id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
