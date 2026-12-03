import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:31209';

export default defineConfig({
    testDir: './e2e',
    testMatch: '**/*.pw.ts',
    use: { baseURL, browserName: 'chromium' },
    webServer: {
        command: 'pnpm exec next start --hostname 127.0.0.1 --port 31209',
        env: { API_ORIGIN: 'http://127.0.0.1:41219/upstream' },
        url: `${baseURL}/login`,
    },
});
