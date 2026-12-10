<script lang="ts">
	import { onMount } from 'svelte';
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import Map from '#lib/components/Map.svelte';
	import HealthRing from '#lib/components/HealthRing.svelte';
	import BandPill from '#lib/components/BandPill.svelte';
	import BandBar from '#lib/components/BandBar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { BAND_INFO } from '#lib/risk.ts';
	import { ENVIRONMENT_LABELS, TRAFFIC_LABELS, can } from '#lib/domain.ts';
	import { formatDate, plural } from '#lib/format.ts';
	import { savedCrags, saveCragOffline, type SavedCrag } from '#lib/offline/download.ts';
	import { mapStyleUrl } from '#lib/map-style.ts';

	let { data } = $props();
	let crag = $derived(data.crag);

	let filter = $state<'all' | 'attention'>('all');
	let query = $state('');

	let routes = $derived(
		crag.routes.filter(
			(r) =>
				(filter === 'all' || r.risk.band !== 'good') &&
				(!query ||
					`${r.name} ${r.grade ?? ''} ${r.sector ?? ''}`
						.toLowerCase()
						.includes(query.toLowerCase()))
		)
	);

	let sectors = $derived.by(() => {
		const groups: { sector: string; routes: typeof routes }[] = [];
		for (const r of routes) {
			const s = r.sector ?? '';
			const last = groups.at(-1);
			if (last && last.sector === s) last.routes.push(r);
			else groups.push({ sector: s, routes: [r] });
		}
		return groups;
	});

	let points = $derived(
		crag.routes
			.filter((r) => r.lng !== null && r.lat !== null)
			.map((r) => ({
				id: r.id,
				lng: r.lng!,
				lat: r.lat!,
				color: BAND_INFO[r.risk.band].color,
				label: `${r.name}${r.grade ? ` ${r.grade}` : ''}`,
				sublabel: `${BAND_INFO[r.risk.band].label}${r.risk.openReports ? ` · ${plural(r.risk.openReports, 'open report')}` : ''}`,
				href: `/crags/${crag.slug}/routes/${r.slug}`,
				radius: 7
			}))
	);
	let mapPoints = $derived(
		points.length
			? points
			: crag.lng !== null && crag.lat !== null
				? [
						{
							id: crag.id,
							lng: crag.lng,
							lat: crag.lat,
							color: BAND_INFO[crag.health.band].color,
							label: crag.name,
							radius: 12
						}
					]
				: []
	);

	let saved = $state<SavedCrag | null>(null);
	let progress = $state<{ done: number; total: number } | null>(null);
	let saveError = $state('');

	onMount(() => {
		saved = savedCrags()[crag.slug] ?? null;
	});

	async function saveOffline() {
		saveError = '';
		progress = { done: 0, total: 1 };
		try {
			saved = await saveCragOffline(
				crag.slug,
				mapStyleUrl(PUBLIC_MAP_STYLE_URL),
				(done, total) => (progress = { done, total })
			);
		} catch (err) {
			saveError = err instanceof Error ? err.message : 'Could not save for offline use';
		} finally {
			progress = null;
		}
	}
</script>

<svelte:head>
	<title>{crag.name} · Hangerlog</title>
</svelte:head>

<div class="container">
	<nav class="crumbs small"><a href="/">Health map</a> / <span>{crag.name}</span></nav>

	<header class="head">
		<HealthRing health={crag.health.health} band={crag.health.band} size={88} />
		<div class="title">
			<h1>{crag.name}</h1>
			<p class="muted">
				{[crag.region, ENVIRONMENT_LABELS[crag.environment]].filter(Boolean).join(' · ')}
				{#if crag.organization}
					<span> · Stewarded by </span>
					{#if crag.organization.website}
						<a href={crag.organization.website}>{crag.organization.name}</a>
					{:else}
						<span>{crag.organization.name}</span>
					{/if}
				{/if}
			</p>
			<div class="row">
				<BandPill band={crag.health.band} />
				{#if crag.openbetaUuid}
					<a class="tiny" href="https://openbeta.io/area/{crag.openbetaUuid}" rel="external">
						OpenBeta ↗
					</a>
				{/if}
			</div>
		</div>
		<div class="actions no-print">
			<button class="btn" onclick={saveOffline} disabled={progress !== null}>
				<Icon name="download" />
				{#if progress}
					Saving {Math.round((progress.done / Math.max(1, progress.total)) * 100)}%
				{:else if saved}
					Update offline copy
				{:else}
					Save for offline
				{/if}
			</button>
			{#if can(data.user?.role, 'manage-crags')}
				<a class="btn" href="/crags/{crag.slug}/edit"><Icon name="edit" /> Edit</a>
				<a class="btn btn-primary" href="/crags/{crag.slug}/routes/new">
					<Icon name="plus" /> Route
				</a>
			{/if}
		</div>
	</header>

	{#if saveError}<div class="alert alert-error">{saveError}</div>{/if}
	{#if saved && !progress}
		<p class="tiny muted saved">
			<Icon name="check" size={13} /> Saved for offline {formatDate(saved.savedAt)}: {plural(
				saved.pages,
				'page'
			)},
			{plural(saved.photos, 'photo')}, {plural(saved.tiles, 'map tile')}{saved.failed
				? ` (${saved.failed} failed)`
				: ''}
		</p>
	{/if}

	<div class="stats">
		<div class="card stat"><strong>{crag.routes.length}</strong><span>routes</span></div>
		<div class="card stat"><strong>{crag.stats.bolts}</strong><span>bolts</span></div>
		<div class="card stat"><strong>{crag.stats.anchors}</strong><span>anchors</span></div>
		<div class="card stat warn">
			<strong>{crag.health.openReports}</strong><span>open reports</span>
		</div>
		<div class="card stat ok">
			<strong>{crag.stats.replacedThisYear}</strong><span>replaced this year</span>
		</div>
		<div class="card stat">
			<strong class="date">
				{formatDate(crag.stats.lastReplacement, {
					year: 'numeric',
					month: 'short',
					day: undefined
				})}
			</strong><span>last rebolt</span>
		</div>
	</div>

	<div class="grid">
		<section>
			<div class="card card-pad">
				<BandBar counts={crag.health.routesByBand} />
			</div>

			<div class="toolbar no-print">
				<div class="seg" role="tablist" aria-label="Filter routes">
					<button
						role="tab"
						aria-selected={filter === 'all'}
						class:on={filter === 'all'}
						onclick={() => (filter = 'all')}
					>
						All routes
					</button>
					<button
						role="tab"
						aria-selected={filter === 'attention'}
						class:on={filter === 'attention'}
						onclick={() => (filter = 'attention')}
					>
						Needs attention
					</button>
				</div>
				<input
					type="search"
					placeholder="Search routes"
					bind:value={query}
					aria-label="Search routes"
				/>
			</div>

			<div class="card routes">
				{#each sectors as group (group.sector)}
					{#if group.sector}<h3 class="sector">{group.sector}</h3>{/if}
					<ul>
						{#each group.routes as r (r.id)}
							<li>
								<a href="/crags/{crag.slug}/routes/{r.slug}" class="route">
									<span class="dot band-{r.risk.band}" aria-hidden="true"></span>
									<span class="rmain">
										<strong>{r.name}</strong>
										<span class="tiny muted">
											{r.grade ?? 'ungraded'} · {r.boltCount
												? plural(r.boltCount - 1, 'bolt') + ' + anchor'
												: 'no bolts mapped'} ·
											{TRAFFIC_LABELS[r.traffic]}
										</span>
										{#if r.worstBolt && r.risk.band !== 'good'}
											<span class="tiny why">
												{r.worstBolt.kind === 'anchor' ? 'Anchor' : `Bolt ${r.worstBolt.position}`}: {r.worstBolt.reasons.join(
													', '
												)}
											</span>
										{/if}
									</span>
									{#if r.risk.openReports}
										<span class="reports" title="Open reports">
											<Icon name="alert" size={14} />
											{r.risk.openReports}
										</span>
									{/if}
									<BandPill band={r.risk.band} score={r.risk.hazard} />
								</a>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="muted empty">
						{crag.routes.length ? 'No routes match.' : 'No routes yet.'}
					</p>
				{/each}
			</div>
		</section>

		<aside>
			{#if mapPoints.length}
				<Map points={mapPoints} height="420px" maxZoom={17} label="Map of routes at {crag.name}" />
			{/if}
			{#if crag.description}
				<div class="card card-pad about">
					<h3>About this crag</h3>
					<p class="small">{crag.description}</p>
				</div>
			{/if}
			<div class="card card-pad about">
				<h3>How health is scored</h3>
				<p class="small muted">
					Each bolt's risk blends open reports with its age against the expected life of its steel
					in a
					{ENVIRONMENT_LABELS[crag.environment].toLowerCase()} climate. Anchors and the first two clips
					count extra; busy routes rank higher in the work queue.
					<a href="/about#risk">Read the model</a>.
				</p>
			</div>
		</aside>
	</div>
</div>

<style>
	.crumbs {
		padding: 18px 0 8px;
		color: var(--muted);
	}

	.head {
		display: flex;
		align-items: center;
		gap: 20px;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}

	.title {
		flex: 1;
		min-width: 240px;
	}

	.title h1 {
		margin-bottom: 2px;
	}

	.title p {
		margin-bottom: 6px;
	}

	.actions {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}

	.saved {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 8px;
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 10px;
		margin: 8px 0 18px;
	}

	.stat {
		padding: 12px 14px;
		display: flex;
		flex-direction: column;
		box-shadow: none;
	}

	.stat strong {
		font-size: 1.45rem;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}

	.stat strong.date {
		font-size: 1.05rem;
		padding: 5px 0 4px;
	}

	.stat span {
		font-size: 0.78rem;
		color: var(--muted);
	}

	.stat.warn strong {
		color: var(--replace);
	}

	.stat.ok strong {
		color: var(--good);
	}

	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(280px, 1fr);
		gap: 20px;
		align-items: start;
	}

	aside {
		display: flex;
		flex-direction: column;
		gap: 14px;
		position: sticky;
		top: calc(var(--header-h) + 16px);
	}

	.toolbar {
		display: flex;
		gap: 12px;
		align-items: center;
		margin: 16px 0 10px;
		flex-wrap: wrap;
	}

	.toolbar input {
		flex: 1;
		min-width: 180px;
		border-radius: 99px;
	}

	.seg {
		display: inline-flex;
		background: #e9ebe8;
		border-radius: 99px;
		padding: 3px;
	}

	.seg button {
		border: 0;
		background: transparent;
		padding: 7px 14px;
		border-radius: 99px;
		font: inherit;
		font-weight: 600;
		font-size: 0.86rem;
		cursor: pointer;
		color: var(--ink-2);
	}

	.seg button.on {
		background: white;
		color: var(--ink);
		box-shadow: var(--shadow);
	}

	.routes ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.sector {
		margin: 0;
		padding: 14px 18px 6px;
		font-size: 0.78rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
		border-top: 1px solid var(--line);
	}

	.sector:first-child {
		border-top: 0;
	}

	.route {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 18px;
		color: var(--ink);
		border-top: 1px solid var(--line);
	}

	ul:first-child li:first-child .route,
	.sector + ul li:first-child .route {
		border-top: 0;
	}

	.route:hover {
		background: var(--chalk);
		text-decoration: none;
	}

	.rmain {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.why {
		color: var(--ink-2);
	}

	.reports {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--replace);
	}

	.empty {
		padding: 18px;
	}

	.about h3 {
		margin-bottom: 6px;
	}

	@media (max-width: 960px) {
		.grid {
			grid-template-columns: 1fr;
		}

		aside {
			position: static;
			order: -1;
		}

		.stats {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
