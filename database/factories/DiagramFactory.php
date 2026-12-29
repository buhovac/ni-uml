<?php

namespace Database\Factories;

use App\Models\Diagram;
use App\Models\Project;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Diagram>
 */
class DiagramFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->words(3, true);

        return [
            'project_id' => Project::factory(),
            'name' => $name,
            'diagram_type' => Diagram::TYPE_USE_CASE,
            'schema_version' => 1,
            // Isti oblik kao createEmptyDocument() u editor/types/document.ts.
            'document_json' => [
                'schemaVersion' => 1,
                'diagramType' => Diagram::TYPE_USE_CASE,
                'metadata' => [
                    'title' => $name,
                    'createdAt' => '2026-01-01T00:00:00.000Z',
                    'updatedAt' => '2026-01-01T00:00:00.000Z',
                ],
                'canvas' => [
                    'width' => 2400,
                    'height' => 1600,
                    'background' => '#ffffff',
                    'gridSize' => 20,
                    'snapToGrid' => true,
                ],
                'elements' => [],
                'connections' => [],
            ],
        ];
    }
}
