import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against the production build (`npm run build` first) and a seeded
// database: DATABASE_URL must point at a database loaded with `npm run db:reset`.
const PORT = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
	testDir: 'tests/e2e',
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure'
	},
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec\.ts/ },
		{ name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ }
	],
	webServer: {
		command: 'node build',
		port: PORT,
		reuseExistingServer: !process.env.CI,
		env: {
			PORT: String(PORT),
			ORIGIN: `http://localhost:${PORT}`,
			DATABASE_URL: process.env.DATABASE_URL ?? '',
			UPLOAD_DIR: process.env.UPLOAD_DIR ?? './uploads',
			STORAGE_DRIVER: 'local',
			BODY_SIZE_LIMIT: '15M',
			PUBLIC_MAP_STYLE_URL: process.env.PUBLIC_MAP_STYLE_URL ?? 'none'
		}
	}
});
