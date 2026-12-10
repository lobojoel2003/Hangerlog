import { expect, test } from '@playwright/test';
import { PHOTO, login, openBolt } from './helpers';

test('health map lists crags and the routes to fix first', async ({ page }) => {
	await page.goto('/');
	await expect(
		page.getByRole('heading', { name: 'Every bolt, every anchor, one record.' })
	).toBeVisible();
	await expect(page.getByRole('link', { name: /Tamarack Wall/ }).first()).toBeVisible();
	const fixFirst = page.locator('ol.queue li');
	await expect(fixFirst.first()).toBeVisible();
	await expect(fixFirst.first()).toContainText('Urgent');
});

test('health map draws crag markers without console errors', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(m.text());
	});
	await page.goto('/', { waitUntil: 'networkidle' });
	await expect(page.locator('.maplibregl-canvas')).toBeVisible();
	// The crag markers are built by maplibre's web workers; a broken worker URL only shows up here.
	await page.waitForTimeout(1500);
	expect(errors).toEqual([]);
});

test('a crag page opened once still loads with no signal', async ({ page, context }) => {
	await page.goto('/', { waitUntil: 'networkidle' });
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	await page.reload({ waitUntil: 'networkidle' });
	await page.goto('/crags/ochre-canyon', { waitUntil: 'networkidle' });

	await context.setOffline(true);
	await page.goto('/crags/ochre-canyon');
	await expect(page.getByRole('heading', { name: 'Ochre Canyon' })).toBeVisible();
	await page.goto('/crags/ochre-canyon/routes/never-opened');
	await expect(
		page.getByRole('heading', { name: "This page isn't saved on your phone" })
	).toBeVisible();
	await context.setOffline(false);
});

test('crag page ranks routes and filters to those needing attention', async ({ page }) => {
	await page.goto('/crags/tamarack-wall');
	await expect(page.getByRole('heading', { name: 'Tamarack Wall' })).toBeVisible();
	await page.getByRole('tab', { name: 'Needs attention' }).click();
	await expect(page.getByRole('link', { name: /Second Thoughts/ })).toHaveCount(0);
	await expect(page.getByRole('link', { name: /Rust Never Sleeps/ })).toBeVisible();
	await page.getByPlaceholder('Search routes').fill('spinner');
	await expect(page.locator('.route')).toHaveCount(1);
});

test('a guest reports a spinner with a photo from the bolt diagram', async ({ page }) => {
	await page.goto('/crags/tamarack-wall/routes/quickdraw-mcgraw', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: /^Bolt 4:/ }).click();
	await expect(page).toHaveURL(/bolt=4/);
	await page.getByRole('button', { name: 'Report a problem' }).click();
	await page.locator('label.chip', { hasText: 'Spinner' }).click();
	await page.locator('input[type=file]').setInputFiles(PHOTO);
	await page.getByLabel(/Notes/).fill('E2E: spins half a turn');
	await page.getByLabel(/Your name/).fill('E2E guest');
	await page.getByRole('button', { name: 'Send report' }).click();
	await expect(page.getByRole('status')).toContainText('Your report is in');
	const record = page.locator('.timeline li').filter({ hasText: 'E2E: spins half a turn' });
	await expect(record).toContainText('E2E guest');
	await expect(record.locator('img')).toBeVisible();
});

test('reports made offline wait in the outbox and send when back online', async ({
	page,
	context
}) => {
	await openBolt(page, 'ochre-canyon', 'mirage', 6);
	await context.setOffline(true);
	await page.getByRole('button', { name: 'Report a problem' }).click();
	await page.locator('label.chip', { hasText: 'Loose nut' }).click();
	await page.getByLabel(/Notes/).fill('E2E: filed with no signal');
	await page.getByRole('button', { name: 'Save report' }).click();
	await expect(page.getByRole('status')).toContainText('Saved on this phone');
	await expect(page.getByRole('button', { name: /1 queued/ })).toBeVisible();

	await context.setOffline(false);
	await expect(page.getByRole('button', { name: /queued/ })).toHaveCount(0, { timeout: 15_000 });
	await page.reload();
	await expect(page.locator('.timeline')).toContainText('E2E: filed with no signal');
});

test('a rebolter logs a replacement and the open report closes', async ({ page }) => {
	await login(page, 'rebolter@example.org');
	await openBolt(page, 'ochre-canyon', 'heat-shimmer', 2);
	const openReports = page.locator('.facts-grid > div', { hasText: 'Open reports' }).locator('dd');
	await expect(openReports).toHaveText('1');
	await page.getByRole('button', { name: 'Log replacement' }).click();
	await page.getByLabel('Brand').fill('Fixe');
	await page.getByLabel('Model').fill('E2E glue-in');
	await page.getByLabel('Funding source').fill('E2E Grant');
	await page.getByLabel('Volunteer hours').fill('2');
	await page.getByLabel(/Hardware cost/).fill('24.00');
	await page.locator('form.install').getByRole('button', { name: 'Log replacement' }).click();
	await expect(page.getByRole('status')).toContainText('Replacement logged');
	await expect(openReports).toHaveText('0');
	await expect(page.locator('.timeline')).toContainText('Replaced');
	await expect(page.locator('.timeline')).toContainText('resolved');
});

test('climbers cannot open steward pages; admins get the grant report and CSV', async ({
	page
}) => {
	await login(page, 'climber@example.org');
	const denied = await page.goto('/grant-report');
	expect(denied?.status()).toBe(403);
	await page.locator('summary').click();
	await page.getByRole('button', { name: 'Sign out' }).click();

	await login(page, 'admin@example.org');
	await page.goto('/grant-report?from=2000-01-01&to=2100-12-31&funding=E2E+Grant');
	await expect(page.locator('.kpi.big').first()).toContainText('1');
	await expect(page.locator('table.items')).toContainText('E2E glue-in');
	const csv = await page.request.get(
		'/grant-report.csv?from=2000-01-01&to=2100-12-31&funding=E2E+Grant'
	);
	expect(csv.ok()).toBe(true);
	expect(await csv.text()).toContain('E2E glue-in');
});

test('a steward traces a topo by placing bolts', async ({ page }) => {
	await login(page, 'admin@example.org');
	await page.goto('/crags/juniper-towers/routes/cedar-waxwing/edit', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Auto-place' }).click();
	await page.getByRole('button', { name: 'Save positions' }).click();
	await expect(page.getByRole('status')).toContainText('Bolt positions saved');
	await page.getByLabel('Lead bolts').fill('9');
	await page.getByRole('button', { name: 'Update' }).click();
	await expect(page.getByRole('status')).toContainText('Bolt line updated');
	await page.goto('/crags/juniper-towers/routes/cedar-waxwing');
	await expect(page.getByText('9 bolts + anchor')).toBeVisible();
});

test('health endpoint reports version and database status', async ({ request }) => {
	const res = await request.get('/api/health');
	expect(res.ok()).toBe(true);
	const body = await res.json();
	expect(body).toMatchObject({ status: 'ok', database: 'ok' });
	expect(body.version).toMatch(/^\d+\.\d+\.\d+/);
});

test('open data exports are CC BY licensed', async ({ request }) => {
	const geo = await (await request.get('/api/export/bolts.geojson')).json();
	expect(geo.license).toBe('CC-BY-4.0');
	expect(geo.features.length).toBeGreaterThan(100);
	const csv = await (await request.get('/api/export/bolts.csv')).text();
	expect(csv.split('\n')[0]).toContain('CC BY 4.0');
});
