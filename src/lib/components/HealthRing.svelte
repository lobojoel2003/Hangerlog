<script lang="ts">
	import { BAND_INFO, type Band } from '#lib/risk.ts';

	let {
		health,
		band,
		size = 64,
		label = 'Health'
	}: { health: number; band: Band; size?: number; label?: string } = $props();

	const r = 26;
	const c = 2 * Math.PI * r;
	let dash = $derived((Math.max(0, Math.min(100, health)) / 100) * c);
</script>

<div class="ring" style="width:{size}px;height:{size}px" title="{label}: {health}/100">
	<svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
		<circle cx="32" cy="32" {r} fill="none" stroke="#e7e9e6" stroke-width="7" />
		<circle
			cx="32"
			cy="32"
			{r}
			fill="none"
			stroke={BAND_INFO[band].color}
			stroke-width="7"
			stroke-linecap="round"
			stroke-dasharray="{dash} {c}"
			transform="rotate(-90 32 32)"
		/>
	</svg>
	<span class="value" style="font-size:{Math.round(size * 0.3)}px">{health}</span>
	<span class="sr-only">{label} {health} out of 100, {BAND_INFO[band].label}</span>
</div>

<style>
	.ring {
		position: relative;
		display: inline-grid;
		place-items: center;
		flex: none;
	}

	svg {
		position: absolute;
		inset: 0;
	}

	.value {
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.03em;
	}
</style>
