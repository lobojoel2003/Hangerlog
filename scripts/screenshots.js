#!/usr/bin/env node
// Captures the README screenshots in docs/images from a running instance with demo data.
//   npm run build && npm run db:reset && PUBLIC_MAP_STYLE_URL=none node build &
//   BASE_URL=http://localhost:3000 npm run screenshots

import { chromium, devices } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.env.BASE_URL ?? 'http://localhost:4173';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'images');
const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };

const browser = await chromium.launch();

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} email
 */
async function login(page, email) {
	await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill('hangerlog-demo');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

/**
 * Photo-heavy pages compress far better as JPEG; UI-only pages stay PNG.
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 * @param {{ photo?: boolean }} [options]
 */
async function shot(page, name, { photo = false } = {}) {
	await page.waitForTimeout(900); // let the map and fonts settle
	const file = `${name}.${photo ? 'jpg' : 'png'}`;
	await page.screenshot({
		path: path.join(out, file),
		...(photo ? { type: 'jpeg', quality: 86 } : {})
	});
	console.log(`docs/images/${file}`);
}

// Guest views
{
	const ctx = await browser.newContext(desktop);
	const page = await ctx.newPage();
	await page.goto(`${base}/`, { waitUntil: 'networkidle' });
	await shot(page, 'health-map');
	await page.goto(`${base}/crags/tamarack-wall`, { waitUntil: 'networkidle' });
	await shot(page, 'crag');
	await page.goto(`${base}/crags/tamarack-wall/routes/rust-never-sleeps?bolt=3`, {
		waitUntil: 'networkidle'
	});
	await shot(page, 'route-topo', { photo: true });
	await ctx.close();
}

// Phone: report a bolt from the base of the route
{
	const ctx = await browser.newContext({ ...devices['iPhone 13'] });
	const page = await ctx.newPage();
	await page.goto(`${base}/crags/sea-stack-point/routes/salt-lick?bolt=4`, {
		waitUntil: 'networkidle'
	});
	await shot(page, 'mobile-topo', { photo: true });
	await page.getByRole('button', { name: 'Report a problem' }).click();
	await page.locator('label.chip', { hasText: 'Spinner' }).click();
	await page.evaluate(() =>
		document.querySelector('form.report')?.scrollIntoView({ block: 'start' })
	);
	await page.evaluate(() => window.scrollBy(0, -70));
	await shot(page, 'mobile-report');
	await ctx.close();
}

// Rebolter and steward views
{
	const ctx = await browser.newContext(desktop);
	const page = await ctx.newPage();
	await login(page, 'admin@example.org');
	await page.goto(`${base}/work`, { waitUntil: 'networkidle' });
	await shot(page, 'work-queue');
	const year = new Date().getFullYear();
	await page.goto(`${base}/grant-report?from=${year - 1}-01-01&to=${year}-12-31`, {
		waitUntil: 'networkidle'
	});
	await shot(page, 'grant-report');
	await page.goto(`${base}/crags/tamarack-wall/routes/old-faithful/edit`, {
		waitUntil: 'networkidle'
	});
	await page.getByRole('button', { name: '3', exact: true }).click();
	await shot(page, 'topo-editor', { photo: true });
	await ctx.close();
}

await browser.close();
