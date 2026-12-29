import { defineConfig } from '@playwright/test'

import { STORAGE_STATE } from './e2e/users'

// Vlastiti port i `reuseExistingServer: false`: testovi nikad ne smiju pogoditi
// razvojni server, koji koristi razvojnu bazu.
const baseURL = 'http://127.0.0.1:8010'

export default defineConfig({
  testDir: './e2e',
  // Trace se snima tek pri ponovnom pokušaju, pa jedan mora postojati. Test koji
  // prođe tek tada ipak ruši pokretanje: povremen pad je i dalje pad.
  retries: 1,
  failOnFlakyTests: true,
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'login', testMatch: 'login.setup.ts' },
    {
      name: 'e2e',
      testMatch: '*.spec.ts',
      dependencies: ['login'],
      use: { storageState: STORAGE_STATE },
    },
  ],
  webServer: {
    // Prazna testna baza (ista kao za Pest, pa ne pokretati istovremeno).
    command:
      'php artisan migrate:fresh --force --seeder=E2eSeeder && php artisan serve --no-reload --host=127.0.0.1 --port=8010',
    url: `${baseURL}/up`,
    reuseExistingServer: false,
    env: {
      APP_ENV: 'testing',
      APP_URL: baseURL,
      // Keširana konfiguracija bi zanemarila ove varijable i time i bazu.
      APP_CONFIG_CACHE: 'bootstrap/cache/e2e-config.php',
      DB_CONNECTION: 'pgsql',
      DB_DATABASE: 'ni_uml_testing',
      DB_URL: '',
      SESSION_DRIVER: 'database',
      SESSION_DOMAIN: 'null',
      SESSION_SECURE_COOKIE: 'false',
      CACHE_STORE: 'database',
      QUEUE_CONNECTION: 'sync',
      MAIL_MAILER: 'array',
      // S više procesa PHP server preživi gašenje i Playwright visi.
      PHP_CLI_SERVER_WORKERS: '1',
    },
  },
})
