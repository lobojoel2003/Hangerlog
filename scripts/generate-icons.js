#!/usr/bin/env node
// Renders the PWA icons in static/icons from static/favicon.svg. Run: node scripts/generate-icons.js
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = await readFile(path.join(root, 'static/favicon.svg'), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

const variants = [
	{ file: 'icon-192.png', size: 192, pad: 0, bg: 'transparent' },
	{ file: 'icon-512.png', size: 512, pad: 0, bg: 'transparent' },
	// Maskable icons need a safe zone: draw the mark at 70% on a solid background.
	{ file: 'maskable-512.png', size: 512, pad: 0.15, bg: '#1f2a30' }
];
for (const v of variants) {
	await page.setViewportSize({ width: v.size, height: v.size });
	const inner = Math.round(v.size * (1 - v.pad * 2));
	await page.setContent(
		`<html><body style="margin:0;background:${v.bg};display:grid;place-items:center;width:${v.size}px;height:${v.size}px">
		<div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body></html>`
	);
	await page.screenshot({
		path: path.join(root, 'static/icons', v.file),
		omitBackground: v.bg === 'transparent'
	});
	console.log(`wrote static/icons/${v.file}`);
}
await browser.close();
