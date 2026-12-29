<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateDiagramDocumentRequest extends FormRequest
{
    use ReadsDiagramDocument;

    /**
     * Dokument se provjerava u after(), nad sirovim tijelom zahtjeva. Gornja
     * granica za `version` je granica kolone, da baza ne odgovori greškom.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return ['version' => ['required', 'integer:strict', 'min:1', 'max:2147483647']];
    }

    /** Verzija na kojoj se klijent temelji. */
    public function baseVersion(): int
    {
        return $this->validated('version');
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [fn (Validator $validator) => $this->validateDocument($validator, required: true)];
    }
}
