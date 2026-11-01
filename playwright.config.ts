import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Teste de usuário real (navegador de verdade) — roda pelo MUSA-PRIVE.cmd.
 *  - "computador" e "celular": testam o site compilado rodando no seu PC (localhost:3000)
 *  - "producao": testa o site no ar (www.musaprive.net)  →  npm run e2e:prod
 */
const LOCAL = process.env.E2E_BASE_URL || 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'relatorio-testes' }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'], baseURL: LOCAL, viewport: { width: 1440, height: 900 } } },
    { name: 'celular', use: { ...devices['Pixel 7'], baseURL: LOCAL }, grep: /@ui|@mobile/ },
    { name: 'producao', use: { ...devices['Desktop Chrome'], baseURL: 'https://www.musaprive.net' } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'npm start', url: 'http://localhost:3000/api/health', reuseExistingServer: true, timeout: 120_000 },
});
