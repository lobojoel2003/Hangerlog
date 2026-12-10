import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'hangerlog-demo';
export const PHOTO = 'scripts/seed-assets/closeup-rusty.jpg';

export async function login(page: Page, email: string) {
	await page.goto('/login', { waitUntil: 'networkidle' });
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).not.toHaveURL(/\/login/);
}

/** Opens a route page with a bolt selected and waits for the app to hydrate. */
export async function openBolt(page: Page, crag: string, route: string, bolt: number) {
	await page.goto(`/crags/${crag}/routes/${route}?bolt=${bolt}`, { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
}
