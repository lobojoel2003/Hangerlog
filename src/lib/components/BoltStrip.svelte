<script lang="ts">
	import type { Band } from '#lib/risk.ts';

	// A compact horizontal read-out of a route's bolts: bolt 1 on the left, anchor on the right.
	let { bolts }: { bolts: { kind: 'bolt' | 'anchor'; band: Band }[] } = $props();
</script>

{#if bolts.length === 0}
	<span class="tiny muted">no bolts mapped</span>
{:else}
	<span class="strip" aria-label="{bolts.length} bolts">
		{#each bolts as b, i (i)}
			<span class="b band-{b.band}" class:anchor={b.kind === 'anchor'}></span>
		{/each}
	</span>
{/if}

<style>
	.strip {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		flex-wrap: nowrap;
	}

	.b {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--band);
	}

	.b.anchor {
		width: 12px;
		height: 12px;
		border-radius: 3px;
		box-shadow: inset 0 0 0 2px rgb(255 255 255 / 55%);
	}
</style>
