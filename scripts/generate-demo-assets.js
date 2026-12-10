#!/usr/bin/env node
// Renders the procedural rock-face "photos" used by the demo seed (scripts/seed-assets/).
// They are drawn with SVG lighting filters in headless Chromium, so the demo ships
// without anyone's real photos. Run: node scripts/generate-demo-assets.js

import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'seed-assets');

/**
 * @param {{ seed: number, base: string, light: string, streaks: number, w?: number, h?: number, ledge?: number }} options
 */
function face({ seed, base, light, streaks, w = 1200, h = 1600, ledge = 0.55 }) {
	const skyline = `M0 ${h * 0.07} C ${w * 0.2} ${h * 0.03}, ${w * 0.35} ${h * 0.09}, ${w * 0.55} ${h * 0.05} S ${w * 0.85} ${h * 0.02}, ${w} ${h * 0.06} V ${h} H 0 Z`;
	const trees = [0.02, 0.09, 0.15, 0.84, 0.91, 0.97]
		.map((x, i) => {
			const cx = x * w;
			const th = h * (0.13 + ((i * 37) % 5) * 0.012);
			const by = h * 0.95;
			return (
				[0, 1, 2]
					.map((k) => {
						const tw = w * (0.075 - k * 0.018);
						const ty = by - th * (0.35 + k * 0.28);
						return `<polygon points="${cx - tw},${ty + th * 0.42} ${cx},${ty - th * 0.08} ${cx + tw},${ty + th * 0.42}" fill="${k % 2 ? '#2c4425' : '#24391f'}"/>`;
					})
					.join('') +
				`<rect x="${cx - 6}" y="${by - th * 0.12}" width="12" height="${th * 0.14}" fill="#3a2c1f"/>`
			);
		})
		.join('');
	return `<!doctype html><html><body style="margin:0">
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
	<defs>
		<clipPath id="wall"><path d="${skyline}"/></clipPath>
		<filter id="relief" x="0" y="0" width="100%" height="100%">
			<feTurbulence type="fractalNoise" baseFrequency="0.0035 0.008" numOctaves="7" seed="${seed}" result="noise"/>
			<feDiffuseLighting in="noise" lighting-color="${light}" surfaceScale="28" result="lit">
				<feDistantLight azimuth="235" elevation="32"/>
			</feDiffuseLighting>
		</filter>
		<filter id="patches" x="0" y="0" width="100%" height="100%">
			<feTurbulence type="fractalNoise" baseFrequency="0.0025" numOctaves="3" seed="${seed + 5}"/>
			<feColorMatrix values="0 0 0 0 0.16 0 0 0 0 0.14 0 0 0 0 0.11 0 0 0 1.6 -0.75"/>
		</filter>
		<filter id="fine" x="0" y="0" width="100%" height="100%">
			<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="${seed + 3}"/>
			<feColorMatrix values="0 0 0 0 0.2 0 0 0 0 0.18 0 0 0 0 0.15 0 0 0 0.3 0"/>
		</filter>
		<filter id="streak" x="0" y="0" width="100%" height="100%">
			<feTurbulence type="fractalNoise" baseFrequency="0.03 0.0012" numOctaves="3" seed="${seed + 9}"/>
			<feColorMatrix values="0 0 0 0 0.1 0 0 0 0 0.08 0 0 0 0 0.06 0 0 0 ${streaks} -0.3"/>
		</filter>
		<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#7fa9cf"/><stop offset="1" stop-color="#cfe0ec"/>
		</linearGradient>
		<linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
			<stop offset="0" stop-color="#000" stop-opacity="0.3"/>
			<stop offset="0.45" stop-color="#000" stop-opacity="0"/>
			<stop offset="1" stop-color="#000" stop-opacity="0.22"/>
		</linearGradient>
		<linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#5d6b45"/><stop offset="1" stop-color="#3d4a2e"/>
		</linearGradient>
	</defs>
	<rect width="${w}" height="${h}" fill="url(#sky)"/>
	<g clip-path="url(#wall)">
		<rect width="${w}" height="${h}" fill="${base}"/>
		<rect width="${w}" height="${h}" filter="url(#relief)" style="mix-blend-mode:multiply"/>
		<rect width="${w}" height="${h}" filter="url(#patches)"/>
		<rect width="${w}" height="${h}" filter="url(#streak)"/>
		<rect width="${w}" height="${h}" filter="url(#fine)"/>
		<rect width="${w}" height="${h}" fill="url(#shade)"/>
		<g fill="none" stroke="rgba(25,20,15,0.6)" stroke-linecap="round" stroke-linejoin="round">
			<path d="M${w * 0.18} ${h * 0.1} c 30 120 -20 240 15 380 s -30 260 10 420" stroke-width="8"/>
			<path d="M${w * 0.82} ${h * 0.14} c -25 140 30 260 -10 400 s 25 300 -5 520" stroke-width="7"/>
			<path d="M${w * 0.42} ${h * ledge} l ${w * 0.25} 18 l ${w * 0.12} -6" stroke-width="6"/>
			<path d="M${w * 0.6} ${h * 0.25} l 40 60 l -12 90" stroke-width="4"/>
			<path d="M${w * 0.3} ${h * 0.7} l -30 40 l 20 70" stroke-width="4"/>
		</g>
		<path d="M${w * 0.4} ${h * ledge + 5} l ${w * 0.26} 18 l ${w * 0.12} -6" stroke="rgba(255,255,255,0.22)" stroke-width="3" fill="none"/>
	</g>
	<rect x="0" y="${h * 0.935}" width="${w}" height="${h * 0.065}" fill="url(#ground)"/>
	${trees}
</svg></body></html>`;
}

/** @param {{ seed: number, rusty: boolean }} options */
function closeup({ seed, rusty }) {
	const w = 1200;
	const h = 900;
	return `<!doctype html><html><body style="margin:0">
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
	<defs>
		<filter id="rock" x="0" y="0" width="100%" height="100%">
			<feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="6" seed="${seed}"/>
			<feDiffuseLighting lighting-color="#e9e0cf" surfaceScale="6"><feDistantLight azimuth="225" elevation="45"/></feDiffuseLighting>
		</filter>
		<linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="${rusty ? '#9a7457' : '#dfe3e6'}"/>
			<stop offset="0.5" stop-color="${rusty ? '#6e4a32' : '#a7b0b6'}"/>
			<stop offset="1" stop-color="${rusty ? '#8a5a3a' : '#eef1f3'}"/>
		</linearGradient>
		<filter id="rust"><feTurbulence type="turbulence" baseFrequency="0.05" numOctaves="3" seed="${seed + 1}"/>
			<feColorMatrix values="0 0 0 0 0.45 0 0 0 0 0.2 0 0 0 0 0.08 0 0 0 1.4 -0.6"/>
			<feComposite in2="SourceGraphic" operator="in"/></filter>
		<filter id="shadow"><feDropShadow dx="10" dy="14" stdDeviation="10" flood-opacity="0.45"/></filter>
		<linearGradient id="streak" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#7a3d14" stop-opacity="0.75"/><stop offset="1" stop-color="#7a3d14" stop-opacity="0"/>
		</linearGradient>
	</defs>
	<rect width="${w}" height="${h}" fill="#b8ad99"/>
	<rect width="${w}" height="${h}" filter="url(#rock)"/>
	${rusty ? `<path d="M560 520 C 540 650 600 760 570 ${h} L 660 ${h} C 640 760 690 650 660 520 Z" fill="url(#streak)"/>` : ''}
	<g filter="url(#shadow)" transform="translate(600 430) rotate(${rusty ? 12 : -4})">
		<path d="M-95 -150 h190 a40 40 0 0 1 40 40 v110 c0 110 -60 190 -135 190 s-135 -80 -135 -190 v-110 a40 40 0 0 1 40 -40 z" fill="url(#steel)"/>
		${rusty ? '<path d="M-95 -150 h190 a40 40 0 0 1 40 40 v110 c0 110 -60 190 -135 190 s-135 -80 -135 -190 v-110 a40 40 0 0 1 40 -40 z" fill="#fff" filter="url(#rust)"/>' : ''}
		<circle cx="0" cy="-60" r="46" fill="${rusty ? '#5b3a26' : '#8d979e'}"/>
		<polygon points="0,-102 36,-81 36,-39 0,-18 -36,-39 -36,-81" fill="${rusty ? '#7c5236' : '#c9d0d5'}" stroke="rgba(0,0,0,0.35)" stroke-width="3"/>
		<ellipse cx="0" cy="70" rx="62" ry="54" fill="#3b3630"/>
		${rusty ? '<path d="M -70 -10 l 40 25" stroke="#1d1510" stroke-width="5"/>' : ''}
	</g>
</svg></body></html>`;
}

const FACES = [
	{ name: 'topo-tamarack-1', seed: 11, base: '#b7ab95', light: '#f1e8d6', streaks: 1.1 },
	{
		name: 'topo-tamarack-2',
		seed: 23,
		base: '#aea596',
		light: '#ece6da',
		streaks: 0.8,
		ledge: 0.42
	},
	{ name: 'topo-ochre-1', seed: 37, base: '#c49a6c', light: '#f7e3c6', streaks: 1.3 },
	{
		name: 'topo-seastack-1',
		seed: 51,
		base: '#8f8a84',
		light: '#e6e4df',
		streaks: 1.6,
		ledge: 0.62
	},
	{ name: 'topo-juniper-1', seed: 67, base: '#c7865a', light: '#fbe1c4', streaks: 0.9 }
];

const browser = await chromium.launch();
await mkdir(out, { recursive: true });
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const f of FACES) {
	await page.setViewportSize({ width: 1200, height: 1600 });
	await page.setContent(face(f));
	await page.screenshot({ path: path.join(out, `${f.name}.jpg`), type: 'jpeg', quality: 80 });
	console.log(`wrote ${f.name}.jpg`);
}
for (const c of [
	{ name: 'closeup-rusty', seed: 5, rusty: true },
	{ name: 'closeup-new', seed: 8, rusty: false }
]) {
	await page.setViewportSize({ width: 1200, height: 900 });
	await page.setContent(closeup(c));
	await page.screenshot({ path: path.join(out, `${c.name}.jpg`), type: 'jpeg', quality: 80 });
	console.log(`wrote ${c.name}.jpg`);
}
await browser.close();
