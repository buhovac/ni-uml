<?php

namespace App\Models;

use Database\Factories\DiagramFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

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
