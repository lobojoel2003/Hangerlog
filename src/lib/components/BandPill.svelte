<script lang="ts">
	import { BAND_INFO, type Band } from '#lib/risk.ts';

	let {
		band,
		score,
		compact = false
	}: { band: Band; score?: number; compact?: boolean } = $props();
</script>

<span class="pill band-{band}" title={BAND_INFO[band].description}>
	<span class="dot"></span>
	{BAND_INFO[band].label}{#if score !== undefined && !compact}<span class="score">
			{Math.round(score)}
		</span>{/if}
</span>

<style>
	.score {
		font-variant-numeric: tabular-nums;
		opacity: 0.7;
		font-weight: 600;
	}
</style>
