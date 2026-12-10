<script lang="ts">
	import CragFields from '$lib/components/CragFields.svelte';

	let { data, form } = $props();
</script>

<svelte:head><title>New crag · Hangerlog</title></svelte:head>

<div class="container narrow">
	<h1 class="title">New crag</h1>
	{#if form?.error}<div class="alert alert-error">{form.error}</div>{/if}
	<form class="card card-pad" method="POST">
		<CragFields organizations={data.organizations} />
		<button class="btn btn-primary">Create crag</button>
	</form>
	<p class="small muted">
		Tip: <a href="/import">import from OpenBeta</a> to bring in routes and bolt counts.
	</p>
</div>

<style>
	.narrow {
		max-width: 760px;
	}

	.title {
		padding-top: 26px;
	}
</style>
