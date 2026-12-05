import { defineConfig, devices } from '@playwright/test';

// Requiere: `npm run build` y Barberout corriendo en PUBLIC_API_URL (docker compose up en el repo barberout).
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  use: { baseURL: 'http://localhost:4321', locale: 'es-MX', timezoneId: 'America/Merida' },
  webServer: { command: 'npx astro preview --port 4321', url: 'http://localhost:4321', reuseExistingServer: true },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
