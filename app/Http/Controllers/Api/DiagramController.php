<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\NameRequest;
use App\Http\Requests\Api\StoreDiagramRequest;
use App\Http\Requests\Api\UpdateDiagramDocumentRequest;
use App\Http\Resources\DiagramResource;
use App\Http\Resources\DiagramWithDocumentResource;
use App\Models\Diagram;
use App\Models\Project;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * Autorizacija je na rutama (routes/api.php), da se izvrši prije validacije.
 */
class DiagramController extends Controller
{
    public function index(Project $project): AnonymousResourceCollection
    {
        return DiagramResource::collection(
            $project->diagrams()
                // Bez document_json: dokument može imati i 2 MB.
                ->select(Diagram::METADATA_COLUMNS)
                ->latest('updated_at')
                ->orderBy('id')
                ->get(),
        );
    }

    public function store(StoreDiagramRequest $request, Project $project): DiagramWithDocumentResource
    {
        $name = $request->validated('name');
        $document = $request->hasDocument() ? $request->document() : Diagram::emptyDocument($name);

        $diagram = $project->diagrams()->make(['name' => $name]);
        $diagram->setDocument($document);
        $diagram->save();

        return new DiagramWithDocumentResource($diagram);
    }

    public function show(Diagram $diagram): DiagramWithDocumentResource
    {
        return new DiagramWithDocumentResource($diagram);
    }

    /**
     * Preimenovanje. Naslov unutar dokumenta (metadata.title) ostaje isti.
     */
    public function update(NameRequest $request, Diagram $diagram): DiagramResource
    {
        $diagram->update($request->validated());

        return new DiagramResource($diagram);
    }

    /**
     * Spremanje dokumenta. Još ne provjerava sukob verzija (Etapa 9): zadnje
     * spremanje pobjeđuje.
     */
    public function updateDocument(UpdateDiagramDocumentRequest $request, Diagram $diagram): DiagramResource
    {
        $diagram->setDocument($request->document());

        // Jedan UPDATE umjesto save(): `version + 1` računa baza, pa dva
        // istovremena spremanja ne mogu dobiti isti broj, a Eloquent ne
        // dekodira stari i novi dokument samo da ih usporedi.
        $saved = DB::transaction(function () use ($diagram): Diagram {
            $query = Diagram::query()->whereKey($diagram->id);
            $query->clone()->update([
                ...Arr::only($diagram->getAttributes(), ['document_json', 'diagram_type', 'schema_version']),
                'version' => DB::raw('version + 1'),
            ]);

            return $query->select(Diagram::METADATA_COLUMNS)->firstOrFail();
        });

        return new DiagramResource($saved);
    }

    public function destroy(Diagram $diagram): Response
    {
        $diagram->delete();

        return response()->noContent();
    }
}
