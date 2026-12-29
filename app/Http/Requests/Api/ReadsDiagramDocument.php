<?php

namespace App\Http\Requests\Api;

use App\Documents\DiagramDocumentValidator;
use Illuminate\Validation\Validator;
use stdClass;

/**
 * Čita `document` iz SIROVOG tijela zahtjeva, ne iz input(): globalni
 * middleware (TrimStrings, ConvertEmptyStringsToNull) bi inače promijenio
 * tekstove u dijagramu.
 */
trait ReadsDiagramDocument
{
    private mixed $decodedBody = null;

    private bool $bodyIsValidJson = false;

    protected function prepareForValidation(): void
    {
        $limit = config()->integer('diagrams.max_document_bytes');
        $content = $this->getContent();

        abort_if(
            strlen($content) > $limit,
            413,
            "The document is too large. The limit is {$limit} bytes.",
        );

        $this->decodedBody = json_decode($content);
        $this->bodyIsValidJson = json_last_error() === JSON_ERROR_NONE;
    }

    public function hasDocument(): bool
    {
        return $this->decodedBody instanceof stdClass
            && property_exists($this->decodedBody, 'document');
    }

    /**
     * Tek nakon uspješne validacije.
     */
    public function document(): stdClass
    {
        return $this->decodedBody->document;
    }

    protected function validateDocument(Validator $validator, bool $required): void
    {
        if (! $this->bodyIsValidJson) {
            $validator->errors()->add('document', 'The request body is not valid JSON.');

            return;
        }

        if (! $this->hasDocument()) {
            if ($required) {
                $validator->errors()->add('document', 'The document field is required.');
            }

            return;
        }

        $errors = app(DiagramDocumentValidator::class)->validate($this->decodedBody->document);

        foreach ($errors as $path => $messages) {
            foreach ($messages as $message) {
                $validator->errors()->add($path === '' ? 'document' : "document.{$path}", $message);
            }
        }
    }
}
