<script lang="ts">
	import Icon from './Icon.svelte';
	import { connectivity, syncNow } from '#lib/offline/status.svelte.ts';
</script>

{#if !connectivity.online || connectivity.queued > 0}
	<button
		class="badge"
		class:offline={!connectivity.online}
		onclick={() => syncNow()}
		disabled={!connectivity.online || connectivity.syncing}
		title={connectivity.online
			? 'Send queued reports now'
			: 'You are offline. Reports are saved on this device.'}
	>
		<Icon name={connectivity.online ? 'upload' : 'offline'} size={15} />
		{#if !connectivity.online}
			Offline
		{/if}
		{#if connectivity.queued > 0}
			<span class="count">
				{connectivity.syncing ? 'Sending…' : `${connectivity.queued} queued`}
			</span>
		{/if}
	</button>
{/if}

<style>
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		border: 1px solid rgb(255 255 255 / 25%);
		background: rgb(255 255 255 / 10%);
		color: white;
		border-radius: 99px;
		padding: 4px 11px;
		font: inherit;
		font-size: 0.8rem;
		font-weight: 600;
		cursor: pointer;
	}

	.badge.offline {
		background: #8a5a00;
		border-color: #b07a10;
	}

	.badge:disabled {
		cursor: default;
	}

	.count {
		font-variant-numeric: tabular-nums;
	}
</style>
