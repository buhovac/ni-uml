<?php

namespace App\Http\Requests\Api;

use Illuminate\Validation\Validator;

class StoreDiagramRequest extends NameRequest
{
    use ReadsDiagramDocument;

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [fn (Validator $validator) => $this->validateDocument($validator, required: false)];
    }
}
