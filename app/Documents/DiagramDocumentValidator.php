<?php

namespace App\Documents;

use Opis\JsonSchema\Errors\ErrorFormatter;
use Opis\JsonSchema\Errors\ValidationError;
use Opis\JsonSchema\Validator;
use RuntimeException;
use stdClass;

/**
 * Validira DiagramDocument prije spremanja: struktura prema istoj JSON shemi
 * koju koristi frontend, zatim referencijalni integritet (BR04), koji shema ne
 * može izraziti.
 *
 * Radi nad objektima iz json_decode() BEZ asocijativnih nizova, inače se `{}`
 * i `[]` ne razlikuju.
 *
 * Greške su `putanja => poruke`, npr. `elements.0.data.label`; prazna putanja
 * je sam dokument.
 *
 * @phpstan-type Errors array<string, list<string>>
 */
class DiagramDocumentValidator
{
    /**
     * Verzije sheme koje server poznaje.
     */
    private const SCHEMAS = [
        1 => 'schemas/diagram-document.v1.schema.json',
    ];

    private const MAX_ERRORS = 20;

    /**
     * @return Errors
     */
    public function validate(mixed $document): array
    {
        if (! $document instanceof stdClass) {
            return ['' => ['The document must be a JSON object.']];
        }

        $version = $document->schemaVersion ?? null;

        if (! is_int($version) || ! isset(self::SCHEMAS[$version])) {
            return ['schemaVersion' => [sprintf(
                'Unsupported schemaVersion. Supported: %s.',
                implode(', ', array_keys(self::SCHEMAS)),
            )]];
        }

        return $this->unstorableValues($document)
            ?: $this->schemaErrors($document, self::SCHEMAS[$version])
            ?: $this->integrityErrors($document);
    }

    /**
     * Valjan JSON koji PostgreSQL (NUL znak) ili json_encode (beskonačan broj,
     * npr. 1e999) ne mogu spremiti.
     *
     * @return Errors
     */
    private function unstorableValues(mixed $value, string $path = ''): array
    {
        if (is_string($value) && str_contains($value, "\0")) {
            return [$path => ['The text must not contain null characters.']];
        }

        if (is_float($value) && ! is_finite($value)) {
            return [$path => ['The number is out of range.']];
        }

        if (is_array($value) || $value instanceof stdClass) {
            foreach ((array) $value as $key => $child) {
                if (str_contains((string) $key, "\0")) {
                    return [$path => ['Property names must not contain null characters.']];
                }

                $errors = $this->unstorableValues($child, $path === '' ? (string) $key : "{$path}.{$key}");

                if ($errors !== []) {
                    return $errors;
                }
            }
        }

        return [];
    }

    /**
     * @return Errors
     */
    private function schemaErrors(stdClass $document, string $schemaPath): array
    {
        $schema = file_get_contents(base_path($schemaPath));

        if ($schema === false) {
            throw new RuntimeException("Cannot read {$schemaPath}.");
        }

        $error = (new Validator(max_errors: self::MAX_ERRORS))
            ->validate($document, $schema)
            ->error();

        if ($error === null) {
            return [];
        }

        $formatter = new ErrorFormatter;
        $errors = [];

        foreach (array_slice($this->leaves($error), 0, self::MAX_ERRORS) as $leaf) {
            $errors[$this->path($leaf)][] = $formatter->formatErrorMessage($leaf);
        }

        return $errors;
    }

    /**
     * Konkretne greške iz stabla. Kod `oneOf` (tip elementa) zanima nas samo
     * grana čiji `type` odgovara; ostale bi prijavile greške za tuđe tipove.
     *
     * @return list<ValidationError>
     */
    private function leaves(ValidationError $error): array
    {
        $children = array_values($error->subErrors());

        if ($children === []) {
            return [$error];
        }

        $branches = array_map($this->leaves(...), $children);

        if ($error->keyword() === 'oneOf') {
            $isTypeMismatch = fn (ValidationError $leaf): bool => $leaf->keyword() === 'const'
                && str_ends_with($this->path($leaf), '.type');
            $matching = array_values(array_filter(
                $branches,
                fn (array $leaves): bool => ! array_any($leaves, $isTypeMismatch),
            ));

            // Nijedan tip ne odgovara: jedna greška, na samom `type`.
            $branches = $matching !== []
                ? $matching
                : [array_slice(array_values(array_filter($branches[0], $isTypeMismatch)), 0, 1)];
        }

        return array_merge(...$branches);
    }

    private function path(ValidationError $error): string
    {
        return implode('.', $error->data()->fullPath());
    }

    /**
     * Pandan validateReferentialIntegrity() na frontendu, uz provjeru parenta.
     *
     * @return Errors
     */
    private function integrityErrors(stdClass $document): array
    {
        $errors = [];
        $parents = [];

        foreach ($document->elements as $element) {
            $parents[$element->id] = $element->parentId ?? null;
        }

        foreach ($document->connections as $i => $connection) {
            foreach (['source', 'target'] as $end) {
                $id = $connection->{$end}->elementId;

                if (! array_key_exists($id, $parents)) {
                    $errors["connections.{$i}.{$end}.elementId"][] = "Element {$id} does not exist.";
                }
            }
        }

        $cyclic = $this->cyclicElements($parents);

        foreach ($document->elements as $i => $element) {
            $parentId = $element->parentId ?? null;

            if ($parentId !== null && ! array_key_exists($parentId, $parents)) {
                $errors["elements.{$i}.parentId"][] = "Element {$parentId} does not exist.";
            } elseif (isset($cyclic[$element->id])) {
                $errors["elements.{$i}.parentId"][] = 'The element is its own ancestor.';
            }
        }

        return array_slice($errors, 0, self::MAX_ERRORS);
    }

    /**
     * ID-evi elemenata koji čine ciklus. Svaki element se obiđe jednom.
     *
     * @param  array<array-key, string|null>  $parents
     * @return array<array-key, true>
     */
    private function cyclicElements(array $parents): array
    {
        $done = [];
        $cyclic = [];

        foreach (array_keys($parents) as $start) {
            $trail = [];
            $id = $start;

            while ($id !== null && array_key_exists($id, $parents) && ! isset($done[$id])) {
                if (isset($trail[$id])) {
                    $cycle = array_slice(array_keys($trail), $trail[$id] - 1);
                    $cyclic += array_fill_keys($cycle, true);

                    break;
                }

                $trail[$id] = count($trail) + 1;
                $id = $parents[$id];
            }

            $done += $trail;
        }

        return $cyclic;
    }
}
