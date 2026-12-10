import { expect, test } from '@playwright/test';

test('route page works on a phone: tap a bolt, see its record', async ({ page }) => {
	await page.goto('/crags/sea-stack-point/routes/spray-zone', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: /^Anchor:/ }).tap();
	await expect(page.getByRole('heading', { name: 'Anchor', level: 2 })).toBeVisible();
	await expect(page.locator('.timeline')).toContainText('Cracked hanger');
	await page.getByRole('button', { name: 'Menu' }).tap();
	await expect(page.getByRole('link', { name: 'Work queue' })).toBeVisible();
});
