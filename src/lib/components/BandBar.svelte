<script lang="ts">
	import { BAND_INFO, type Band } from '#lib/risk.ts';

	let { counts, label = 'routes' }: { counts: Record<Band, number>; label?: string } = $props();
	const order: Band[] = ['urgent', 'replace', 'watch', 'good'];
	let total = $derived(order.reduce((n, b) => n + counts[b], 0));
</script>

<div
	class="bar"
	role="img"
	aria-label={order.map((b) => `${counts[b]} ${BAND_INFO[b].label}`).join(', ')}
>
	{#each order as b (b)}
		{#if counts[b] > 0}
			<span
				class="seg band-{b}"
				style="flex:{counts[b]}"
				title="{counts[b]} {label}: {BAND_INFO[b].label}"
			></span>
		{/if}
	{/each}
	{#if total === 0}<span class="seg empty"></span>{/if}
</div>
<div class="legend tiny">
	{#each order as b (b)}
		<span class="band-{b}">
			<span class="dot"></span>
			{counts[b]}
			{BAND_INFO[b].label.toLowerCase()}
		</span>
	{/each}
</div>

<style>
	.bar {
		display: flex;
		height: 10px;
		border-radius: 99px;
		overflow: hidden;
		gap: 2px;
		background: transparent;
	}

	.seg {
		background: var(--band);
		min-width: 6px;
	}

	.seg.empty {
		flex: 1;
		background: var(--line);
	}

	.legend {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		margin-top: 6px;
		color: var(--muted);
	}

	.legend > span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}

	.legend .dot {
		width: 8px;
		height: 8px;
	}
</style>
