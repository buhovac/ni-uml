<?php

namespace App\Http\Controllers;

use App\Http\Resources\DiagramWithDocumentResource;
use App\Http\Resources\ProjectResource;
use App\Models\Diagram;
use App\Models\Project;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Samo početni podaci za editor. Spremanje ide kroz JSON API (routes/api.php).
 */
class DiagramPageController extends Controller
{
    public function show(Project $project, Diagram $diagram): Response
    {
        return Inertia::render('Editor', [
            'project' => (new ProjectResource($project))->resolve(),
            'diagram' => (new DiagramWithDocumentResource($diagram))->resolve(),
        ]);
    }
}
