<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\CreatesNewUsers;

/**
 * Jedini način da se otvori račun: javna registracija je ugašena.
 *
 * Lozinka se samo upisuje skriveno. Nema je ni kao argument ni kao opciju, jer
 * bi tada ostala u shell historyju i popisu procesa.
 */
#[Signature('app:create-user')]
#[Description('Create a user account (public registration is disabled)')]
class CreateUser extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(CreatesNewUsers $creator): int
    {
        $input = [
            'name' => (string) $this->ask('Name'),
            // Prijava traži email malim slovima (fortify.lowercase_usernames).
            'email' => Str::lower((string) $this->ask('Email')),
            // `false`: radije greška nego vidljiv unos ako terminal ne može
            // sakriti tekst.
            'password' => (string) $this->secret('Password', false),
            'password_confirmation' => (string) $this->secret('Confirm password', false),
        ];

        try {
            $creator->create($input);
        } catch (ValidationException $e) {
            foreach ($e->validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        $this->info("User {$input['email']} created.");

        return self::SUCCESS;
    }
}
