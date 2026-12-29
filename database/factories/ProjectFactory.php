<?php

namespace Database\Factories;

use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Project>
 */
class ProjectFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            // Workspace istog korisnika, i kad test zada vlasnika.
            'workspace_id' => fn (array $attributes) => Workspace::factory()
                ->create(['owner_id' => $attributes['user_id']])
                ->id,
            'name' => fake()->words(3, true),
        ];
    }
}
