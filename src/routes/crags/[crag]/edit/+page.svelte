<script lang="ts">
	import CragFields from '#lib/components/CragFields.svelte';

	let { data, form } = $props();
</script>

<svelte:head><title>Edit {data.crag.name} · Hangerlog</title></svelte:head>

<div class="container narrow">
	<nav class="crumbs small"><a href="/crags/{data.crag.slug}">← {data.crag.name}</a></nav>
	<h1>Edit crag</h1>
	{#if form?.error}<div class="alert alert-error">{form.error}</div>{/if}
	<form class="card card-pad" method="POST">
		<CragFields values={data.crag} organizations={data.organizations} />
		<button class="btn btn-primary">Save</button>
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
