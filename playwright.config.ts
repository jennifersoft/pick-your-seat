import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/pick-your-seat/';

export default defineConfig({
    testDir: './e2e',
    timeout: 60_000,
    forbidOnly: !!process.env.CI,
    reporter: 'list',
    projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
    use: {
        baseURL,
        locale: 'ko-KR',
        viewport: { width: 1440, height: 900 },
        trace: 'retain-on-failure'
    },
    webServer: {
        command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
        url: baseURL
    }
});
