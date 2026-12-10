import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

function gitSha(): string {
	if (process.env.GIT_SHA) return process.env.GIT_SHA.slice(0, 7);
	if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
	try {
		return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
			.toString()
			.trim();
	} catch {
		return 'unknown';
	}
}

const version: string = process.env.APP_VERSION ?? pkg.version;
const buildNumber: string = process.env.BUILD_NUMBER ?? process.env.GITHUB_RUN_NUMBER ?? '0';
const buildDate: string = process.env.BUILD_DATE ?? new Date().toISOString();

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter({ out: 'build', precompress: true }),
			// The app registers the service worker itself (see src/lib/offline/status.svelte.ts)
			// so it can skip registration in development.
			serviceWorker: { register: false },
			// Root-relative asset URLs, so the prerendered /offline page still loads its scripts when
			// the service worker serves it as the fallback for any URL that was not saved.
			paths: { relative: false }
		})
	],
	define: {
		__APP_VERSION__: JSON.stringify(version),
		__BUILD_NUMBER__: JSON.stringify(buildNumber),
		__GIT_SHA__: JSON.stringify(gitSha()),
		__BUILD_DATE__: JSON.stringify(buildDate)
	},
	build: {
		chunkSizeWarningLimit: 1200
	},
	test: {
		include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
		environment: 'node',
		coverage: {
			provider: 'v8',
			include: ['src/lib/**/*.ts'],
			exclude: [
				'src/lib/**/*.svelte.ts',
				'src/lib/offline/**',
				'src/lib/image.ts',
				'src/lib/map-style.ts'
			],
			reporter: ['text-summary', 'json-summary', 'html', 'lcov']
		}
	}
});
