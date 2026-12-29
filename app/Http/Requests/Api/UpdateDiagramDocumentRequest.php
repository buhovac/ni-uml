<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateDiagramDocumentRequest extends FormRequest
{
    use ReadsDiagramDocument;

    /**
     * Dokument se provjerava u after(), nad sirovim tijelom zahtjeva.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [fn (Validator $validator) => $this->validateDocument($validator, required: true)];
    }
}
