<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>{page.status} · Hangerlog</title></svelte:head>

<div class="container wrap">
	<div class="card card-pad">
		<p class="eyebrow">Error {page.status}</p>
		<h1>{page.status === 404 ? 'That page is not on the topo' : 'Something slipped'}</h1>
		<p class="muted">{page.error?.message}</p>
		<a class="btn btn-primary" href="/">Back to the health map</a>
	</div>
</div>

<style>
	.wrap {
		max-width: 560px;
		padding-top: 64px;
	}
</style>
