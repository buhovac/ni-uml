<?php

namespace App\Models;

use Database\Factories\DiagramFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;
use stdClass;

/**
 * `project_id` i `version` namjerno nisu fillable: projekt se postavlja kroz
 * relaciju, a verziju mijenja isključivo spremanje dokumenta (Etapa 9).
 *
 * @property string $id
 * @property string $project_id
 * @property string $name
 * @property string $diagram_type
 * @property int $schema_version
 * @property array<string, mixed> $document_json
 * @property int $version
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable(['name', 'diagram_type', 'schema_version', 'document_json'])]
class Diagram extends Model
{
    /** @use HasFactory<DiagramFactory> */
    use HasFactory, HasUuids, SoftDeletes;

    /** Ista vrijednost kao `diagramType` u dokumentu. */
    public const TYPE_USE_CASE = 'uml-use-case';

    /** Sve osim `document_json`, koji može imati i 2 MB. */
    public const METADATA_COLUMNS = [
        'id', 'project_id', 'name', 'diagram_type', 'schema_version', 'version', 'created_at', 'updated_at',
    ];

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'version' => 1,
    ];

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    /**
     * Za popise: redoslijed, i bez dokumenta.
     *
     * @param  Builder<$this>  $query
     */
    #[Scope]
    protected function metadataRecentFirst(Builder $query): void
    {
        $query->select(self::METADATA_COLUMNS)->latest('updated_at')->orderBy('id');
    }

    /**
     * Prazan dokument, isti oblik kao createEmptyDocument() u
     * resources/js/editor/types/document.ts.
     *
     * @return array<string, mixed>
     */
    public static function emptyDocument(string $title): array
    {
        $now = now()->utc()->format('Y-m-d\TH:i:s.v\Z');

        return [
            'schemaVersion' => 1,
            'diagramType' => self::TYPE_USE_CASE,
            'metadata' => ['title' => $title, 'createdAt' => $now, 'updatedAt' => $now],
            'canvas' => [
                'width' => 2400,
                'height' => 1600,
                'background' => '#ffffff',
                'gridSize' => 20,
                'snapToGrid' => true,
            ],
            'elements' => [],
            'connections' => [],
        ];
    }

    /**
     * Postavlja dokument i kolone izvedene iz njega.
     *
     * @param  stdClass|array<string, mixed>  $document
     */
    public function setDocument(stdClass|array $document): void
    {
        $meta = (array) $document;

        $this->fill([
            'document_json' => $document,
            'diagram_type' => $meta['diagramType'],
            'schema_version' => $meta['schemaVersion'],
        ]);
    }

    /**
     * Dokument kao objekt. Za razliku od `document_json` (array cast) čuva
     * razliku između `{}` i `[]`, pa klijent dobije tačno ono što je spremio.
     */
    public function document(): stdClass
    {
        return json_decode($this->getAttributes()['document_json'], flags: JSON_THROW_ON_ERROR);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'schema_version' => 'integer',
            'document_json' => 'array',
            'version' => 'integer',
        ];
    }
}
