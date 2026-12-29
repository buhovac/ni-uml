<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class DiagramWithDocumentResource extends DiagramResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...parent::toArray($request),
            'document' => $this->document(),
        ];
    }
}
