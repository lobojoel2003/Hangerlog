<script lang="ts">
	import RouteFields from '#lib/components/RouteFields.svelte';

	let { data, form } = $props();
</script>

<svelte:head><title>New route · {data.crag.name} · Hangerlog</title></svelte:head>

<div class="container narrow">
	<nav class="crumbs small"><a href="/crags/{data.crag.slug}">← {data.crag.name}</a></nav>
	<h1>New route</h1>
	{#if form?.error}<div class="alert alert-error">{form.error}</div>{/if}
	<form class="card card-pad" method="POST">
		<RouteFields />
		<div class="field">
			<label for="bolts">Lead bolts <span class="hint">(not counting the anchor)</span></label>
			<input id="bolts" name="bolts" type="number" min="0" max="80" value="8" />
		</div>
		<button class="btn btn-primary">Create route and trace topo</button>
	</form>
</div>

<style>
	.narrow {
		max-width: 760px;
	}

	.crumbs {
		padding: 18px 0 8px;
	}
</style>
