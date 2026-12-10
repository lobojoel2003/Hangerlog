<script lang="ts">
	import { enhance } from '$app/forms';
	import { stayOnPage } from '#lib/forms.ts';
	import Topo, { schematicPosition } from '#lib/components/Topo.svelte';
	import RouteFields from '#lib/components/RouteFields.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { boltLabel } from '#lib/domain.ts';
	import { compressOrOriginal } from '#lib/image.ts';

	let { data, form } = $props();

	// Local, editable copy of positions; recomputed whenever the server data changes.
	let positions = $derived<Record<string, { x: number | null; y: number | null }>>(
		Object.fromEntries(data.bolts.map((b) => [b.id, { x: b.topoX, y: b.topoY }]))
	);

	let selectedId = $state<string | null>(null);
	let dirty = $state(false);
	let photo: { blob: Blob; width: number | null; height: number | null } | null = null;
	let photoName = $state('');

	let leadCount = $derived(data.bolts.filter((b) => b.kind === 'bolt').length);
	let hasAnchor = $derived(data.bolts.some((b) => b.kind === 'anchor'));

	let topoBolts = $derived(
		data.bolts.map((b) => ({
			id: b.id,
			position: b.position,
			kind: b.kind,
			label: boltLabel(b),
			x: positions[b.id]?.x ?? null,
			y: positions[b.id]?.y ?? null,
			band: b.risk.band
		}))
	);

	function move(id: string, x: number, y: number) {
		positions = {
			...positions,
			[id]: { x: Math.round(x * 10000) / 10000, y: Math.round(y * 10000) / 10000 }
		};
		dirty = true;
	}

	function autoPlace() {
		const sorted = data.bolts.slice().sort((a, b) => a.position - b.position);
		positions = Object.fromEntries(
			sorted.map((b, i) => [b.id, schematicPosition(i, sorted.length)])
		);
		dirty = true;
	}

	function nextBolt() {
		const sorted = data.bolts.slice().sort((a, b) => a.position - b.position);
		const idx = sorted.findIndex((b) => b.id === selectedId);
		selectedId = sorted[(idx + 1) % sorted.length]?.id ?? null;
	}

	async function onPhoto(e: Event) {
		const f = (e.currentTarget as HTMLInputElement).files?.[0];
		photo = f ? await compressOrOriginal(f) : null;
		photoName = f?.name ?? '';
	}

	let serialized = $derived(
		JSON.stringify(Object.entries(positions).map(([id, p]) => ({ id, x: p.x, y: p.y })))
	);
</script>

<svelte:head><title>Edit {data.route.name} · Hangerlog</title></svelte:head>

<div class="container">
	<nav class="crumbs small">
		<a href="/crags/{data.crag.slug}">{data.crag.name}</a> /
		<a href="/crags/{data.crag.slug}/routes/{data.route.slug}">{data.route.name}</a> /
		<span>Edit</span>
	</nav>
	<h1>Trace the topo for {data.route.name}</h1>

	{#if form && 'error' in form && form.error}<div class="alert alert-error" role="alert">
			{form.error}
		</div>{/if}
	{#if form && 'saved' in form && form.saved}<div class="alert alert-success" role="status">
			{form.saved}
		</div>{/if}

	<div class="layout">
		<section>
			<Topo
				bolts={topoBolts}
				photoUrl={data.route.topo ? `/photos/${data.route.topo.photoId}` : null}
				aspect={data.route.topo?.width && data.route.topo?.height
					? data.route.topo.height / data.route.topo.width
					: null}
				{selectedId}
				editable
				onselect={(id) => (selectedId = id)}
				onmove={move}
				routeName={data.route.name}
			/>
			<p class="tiny muted">
				Drag bolts into place, or select a bolt and tap the photo. Arrow keys nudge the selected
				bolt (Shift for bigger steps).
			</p>
		</section>

		<section class="side">
			<div class="card card-pad">
				<h2>1 · Photo of the wall</h2>
				<p class="small muted">
					A straight-on photo from the base works best. It is resized on your phone before upload.
				</p>
				<form
					method="POST"
					action="?/photo"
					enctype="multipart/form-data"
					use:enhance={({ formData }) => {
						formData.delete('photo');
						if (photo) {
							formData.set('photo', photo.blob, 'topo.jpg');
							if (photo.width) formData.set('photoWidth', String(photo.width));
							if (photo.height) formData.set('photoHeight', String(photo.height));
						}
						return async ({ update }) => update({ reset: true, navigate: false });
					}}
				>
					<label class="photo-pick">
						<Icon name="camera" />
						<span>{photoName || (data.route.topo ? 'Replace photo' : 'Choose photo')}</span>
						<input class="sr-only" type="file" name="photo" accept="image/*" onchange={onPhoto} />
					</label>
					<button class="btn btn-sm" disabled={!photoName}>
						<Icon name="upload" size={15} /> Upload
					</button>
				</form>
			</div>

			<div class="card card-pad">
				<h2>2 · Place the bolts</h2>
				<div class="chips">
					{#each data.bolts as b (b.id)}
						<button
							type="button"
							class="chip"
							class:on={selectedId === b.id}
							class:placed={positions[b.id]?.x != null}
							onclick={() => (selectedId = b.id)}
						>
							{b.kind === 'anchor' ? 'Anchor' : b.position}
						</button>
					{/each}
				</div>
				<div class="row">
					<button type="button" class="btn btn-sm" onclick={nextBolt}>Next bolt</button>
					<button type="button" class="btn btn-sm" onclick={autoPlace}>
						<Icon name="move" size={15} /> Auto-place
					</button>
				</div>
				<form
					method="POST"
					action="?/positions"
					use:enhance={() =>
						async ({ update }) => {
							await update({ reset: false, navigate: false });
							dirty = false;
						}}
				>
					<input type="hidden" name="positions" value={serialized} />
					<button class="btn btn-primary btn-block save" disabled={!dirty}>
						<Icon name="check" /> Save positions
					</button>
				</form>
			</div>

			<div class="card card-pad">
				<h2>3 · Bolt count</h2>
				<form method="POST" action="?/bolts" use:enhance={stayOnPage} class="row">
					<label class="inline">
						Lead bolts
						<input type="number" name="count" min="0" max="80" value={leadCount} />
					</label>
					<label class="inline check">
						<input type="checkbox" name="hasAnchor" checked={hasAnchor} /> Anchor
					</label>
					<button class="btn btn-sm">Update</button>
				</form>
				<p class="tiny muted">Bolts with reports or hardware on record are never deleted.</p>
			</div>

			{#if data.canEditDetails}
				<details class="card card-pad">
					<summary><strong>Route details</strong></summary>
					<form
						method="POST"
						action="?/details"
						use:enhance={() =>
							async ({ update }) =>
								update({ reset: false, navigate: false })}
					>
						<RouteFields
							values={{
								name: data.route.name,
								grade: data.route.grade,
								sector: data.route.sector,
								routeType: data.route.routeType,
								lengthM: data.route.lengthM,
								traffic: data.route.traffic,
								boltedYear: data.route.boltedYear,
								firstAscent: data.route.firstAscent,
								description: data.route.description,
								lat: data.route.lat,
								lng: data.route.lng
							}}
						/>
						<button class="btn btn-primary">Save details</button>
					</form>
				</details>
			{/if}

			<a class="btn btn-block" href="/crags/{data.crag.slug}/routes/{data.route.slug}">Done</a>
		</section>
	</div>
</div>

<style>
	.crumbs {
		padding: 18px 0 8px;
		color: var(--muted);
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(280px, 1fr) minmax(300px, 0.9fr);
		gap: 22px;
		align-items: start;
	}

	.side {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.side h2 {
		font-size: 1rem;
	}

	.photo-pick {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px;
		border: 1.5px dashed var(--line-strong);
		border-radius: 12px;
		cursor: pointer;
		margin-bottom: 10px;
		font-weight: 600;
		background: var(--chalk);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-bottom: 12px;
	}

	.chip {
		min-width: 38px;
		height: 34px;
		border-radius: 99px;
		border: 1.5px dashed var(--line-strong);
		background: white;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
		padding: 0 10px;
	}

	.chip.placed {
		border-style: solid;
	}

	.chip.on {
		background: var(--granite);
		color: white;
		border-color: var(--granite);
	}

	.save {
		margin-top: 12px;
	}

	.inline {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin: 0;
	}

	.inline input[type='number'] {
		width: 80px;
	}

	.check {
		font-weight: 500;
	}

	details summary {
		cursor: pointer;
		margin-bottom: 8px;
	}

	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
