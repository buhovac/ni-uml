<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * Lažni korisnici za Playwright (e2e/users.ts). Samo za testnu bazu.
 */
class E2eSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('testing')) {
            throw new RuntimeException('E2eSeeder may only run in the testing environment.');
        }

        foreach (['e2e@example.test', 'e2e-new@example.test', 'e2e-session@example.test'] as $email) {
            User::factory()->create(['name' => 'E2E User', 'email' => $email, 'password' => 'password'])
                ->createPersonalWorkspace();
        }
    }
}
