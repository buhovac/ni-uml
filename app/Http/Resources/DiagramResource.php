<?php

namespace App\Http\Resources;

use App\Models\Diagram;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Metapodaci, bez dokumenta (vidi DiagramWithDocumentResource).
 *
 * @mixin Diagram
 */
class DiagramResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'name' => $this->name,
            'diagram_type' => $this->diagram_type,
            'schema_version' => $this->schema_version,
            'version' => $this->version,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
