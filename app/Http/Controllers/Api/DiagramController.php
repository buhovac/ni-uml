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
use Illuminate\Http\JsonResponse;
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
            $project->diagrams()->metadataRecentFirst()->get(),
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
     * Spremanje dokumenta, samo ako je klijentova verzija i dalje zadnja. Inače
     * 409 (docs/api.md), a dokument u bazi ostaje netaknut.
     */
    public function updateDocument(UpdateDiagramDocumentRequest $request, Diagram $diagram): DiagramResource|JsonResponse
    {
        $diagram->setDocument($request->document());

        // Provjera verzije i upis su jedan UPDATE, pa od dva istovremena
        // spremanja s istom verzijom prolazi samo jedno. Uz to Eloquent ne
        // dekodira stari i novi dokument samo da ih usporedi, kao u save().
        [$updated, $current] = DB::transaction(function () use ($request, $diagram): array {
            $query = Diagram::query()->whereKey($diagram->id);
            $updated = $query->clone()->where('version', $request->baseVersion())->update([
                ...Arr::only($diagram->getAttributes(), ['document_json', 'diagram_type', 'schema_version']),
                'version' => DB::raw('version + 1'),
            ]);

            // 404 ako je dijagram u međuvremenu obrisan.
            return [$updated, $query->select(Diagram::METADATA_COLUMNS)->firstOrFail()];
        });

        if ($updated === 0) {
            return response()->json([
                'message' => 'The diagram was changed elsewhere since it was loaded.',
                'code' => 'version_conflict',
                'version' => $current->version,
                'updated_at' => $current->updated_at,
            ], 409);
        }

        return new DiagramResource($current);
    }

    public function destroy(Diagram $diagram): Response
    {
        $diagram->delete();

        return response()->noContent();
    }
}
