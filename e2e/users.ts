/**
 * Lažni korisnici koje pravi database/seeders/E2eSeeder.php, samo u testnoj
 * bazi i samo dok je APP_ENV=testing.
 */
export const E2E_USER = { email: 'e2e@example.test', password: 'password' };

/** Nema projekata i nijedan test ih ne smije napraviti. */
export const NEW_USER = { email: 'e2e-new@example.test', password: 'password' };

/** Za test koji se više puta prijavljuje (ograničenje je 5 u minuti po računu). */
export const SESSION_USER = {
    email: 'e2e-session@example.test',
    password: 'password',
};

/** Sesija korisnika E2E_USER; test-results/ je u .gitignore. */
export const STORAGE_STATE = 'test-results/e2e-session.json';

export const GUEST = { cookies: [], origins: [] };
