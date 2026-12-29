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
        $name = fake()->sentence(3);

        return [
            'project_id' => Project::factory(),
            'name' => $name,
            'diagram_type' => Diagram::TYPE_USE_CASE,
            'schema_version' => 1,
            'document_json' => Diagram::emptyDocument($name),
        ];
    }
}
