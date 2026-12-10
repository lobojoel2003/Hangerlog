<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import { ENVIRONMENTS, ENVIRONMENT_LABELS } from '#lib/domain.ts';
	import { plural } from '#lib/format.ts';

	let { data, form } = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Import from OpenBeta · Hangerlog</title></svelte:head>

<div class="container narrow">
	<header class="head">
		<p class="eyebrow">Stewards</p>
		<h1>Import routes from OpenBeta</h1>
		<p class="muted">
			Pull a crag and its sport routes from <a href="https://openbeta.io" rel="external">
				OpenBeta
			</a>, the open climbing route database. Bolt counts from OpenBeta become bolt diagrams.
			Re-importing updates names and grades in place and never touches bolt history.
		</p>
	</header>

	{#if form?.error}<div class="alert alert-error" role="alert">{form.error}</div>{/if}

	<form
		class="card card-pad"
		method="POST"
		enctype="multipart/form-data"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				busy = false;
				await update({ reset: false, navigate: false });
			};
		}}
	>
		<div class="field">
			<label for="area">OpenBeta area URL or UUID</label>
			<input
				id="area"
				name="area"
				type="text"
				placeholder="https://openbeta.io/area/…"
				defaultValue={form?.area ?? ''}
			/>
		</div>
		<div class="field">
			<label for="json">
				…or a saved OpenBeta JSON response <span class="hint">(for offline or bulk imports)</span>
			</label>
			<input id="json" name="json" type="file" accept="application/json,.json" />
		</div>
		<div class="form-grid">
			<div class="field">
				<label for="organizationId">Coalition</label>
				<select id="organizationId" name="organizationId">
					<option value="">None</option>
					{#each data.organizations as o (o.id)}<option value={o.id}>{o.name}</option>{/each}
				</select>
			</div>
			<div class="field">
				<label for="environment">Climate</label>
				<select id="environment" name="environment">
					{#each ENVIRONMENTS as e (e)}<option value={e}>{ENVIRONMENT_LABELS[e]}</option>{/each}
				</select>
			</div>
			<div class="field">
				<label for="defaultBoltedYear">
					Typical bolting year <span class="hint">(if known)</span>
				</label>
				<input
					id="defaultBoltedYear"
					name="defaultBoltedYear"
					type="number"
					min="1950"
					max="2100"
					placeholder="1992"
				/>
			</div>
		</div>
		<label class="check">
			<input type="checkbox" name="includeTrad" /> Include trad routes that have bolts
		</label>
		<div class="row">
			<button class="btn" formaction="?/preview" disabled={busy}>
				<Icon name="search" /> Preview
			</button>
			<button class="btn btn-primary" formaction="?/import" disabled={busy}>
				<Icon name="import" /> Import
			</button>
		</div>
	</form>

	{#if form && 'preview' in form && form.preview}
		{@const p = form.preview}
		<section class="card card-pad preview">
			<h2>{p.crag.name}</h2>
			<p class="small muted">
				{p.crag.region ?? 'No region'} · {plural(p.routes.length, 'route')} to import · {p.skipped} skipped
				(trad, boulders)
				{#if p.crag.lat === null}· no coordinates{/if}
			</p>
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th>Route</th><th>Grade</th><th>Sector</th><th>Type</th><th class="num">Bolts</th>
						</tr>
					</thead>
					<tbody>
						{#each p.routes as r, i (i)}
							<tr>
								<td>{r.name}</td>
								<td>{r.grade ?? ''}</td>
								<td class="small muted">{r.sector ?? ''}</td>
								<td class="small">{r.type}</td>
								<td class="num">{r.bolts ?? '—'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="tiny muted">
				Routes without a bolt count are imported without bolts; map them from the route page.
			</p>
		</section>
	{/if}
</div>

<style>
	.narrow {
		max-width: 860px;
	}

	.head {
		padding: 26px 0 10px;
	}

	.check {
		display: flex;
		gap: 8px;
		align-items: center;
		font-weight: 500;
		margin-bottom: 14px;
	}

	.preview {
		margin-top: 18px;
	}
</style>
