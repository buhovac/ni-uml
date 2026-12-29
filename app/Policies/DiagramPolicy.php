<?php

namespace App\Policies;

use App\Models\Diagram;
use App\Models\Project;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/**
 * Pristup dijagramu određuje vlasništvo nad projektom. Tuđi dijagram vraća
 * 404, ne 403, da se ne otkriva da postoji.
 */
class DiagramPolicy
{
    public function viewAny(User $user, Project $project): Response
    {
        return $this->owns($user, $project);
    }

    public function view(User $user, Diagram $diagram): Response
    {
        return $this->owns($user, $diagram->project);
    }

    public function create(User $user, Project $project): Response
    {
        return $this->owns($user, $project);
    }

    public function update(User $user, Diagram $diagram): Response
    {
        return $this->owns($user, $diagram->project);
    }

    public function delete(User $user, Diagram $diagram): Response
    {
        return $this->owns($user, $diagram->project);
    }

    public function restore(User $user, Diagram $diagram): Response
    {
        return $this->owns($user, $diagram->project);
    }

    public function forceDelete(User $user, Diagram $diagram): Response
    {
        return $this->owns($user, $diagram->project);
    }

    /**
     * Projekt je null kad je (soft) obrisan: njegovi dijagrami tada nisu
     * dostupni ni vlasniku dok se projekt ne vrati.
     */
    private function owns(User $user, ?Project $project): Response
    {
        return $project !== null && ! $project->trashed() && $project->user_id === $user->id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
