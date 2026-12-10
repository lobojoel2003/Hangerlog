<script lang="ts">
	import Map from '#lib/components/Map.svelte';
	import HealthRing from '#lib/components/HealthRing.svelte';
	import BandPill from '#lib/components/BandPill.svelte';
	import BandBar from '#lib/components/BandBar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { BAND_INFO } from '#lib/risk.ts';
	import { ISSUE_INFO, boltLabel } from '#lib/domain.ts';
	import { plural, timeAgo } from '#lib/format.ts';

	let { data } = $props();

	let points = $derived(
		data.crags
			.filter((c) => c.lng !== null && c.lat !== null)
			.map((c) => ({
				id: c.id,
				lng: c.lng!,
				lat: c.lat!,
				color: BAND_INFO[c.health.band].color,
				label: c.name,
				sublabel: `Health ${c.health.health} · ${plural(c.routeCount, 'route')} · ${plural(c.health.openReports, 'open report')}`,
				href: `/crags/${c.slug}`,
				radius: 8 + Math.min(10, Math.sqrt(c.routeCount) * 1.6)
			}))
	);

	let totals = $derived({
		routes: data.crags.reduce((n, c) => n + c.routeCount, 0),
		bolts: data.crags.reduce((n, c) => n + c.boltCount, 0),
		bands: data.crags.reduce(
			(acc, c) => {
				for (const k of Object.keys(acc) as (keyof typeof acc)[])
					acc[k] += c.health.routesByBand[k];
				return acc;
			},
			{ good: 0, watch: 0, replace: 0, urgent: 0 }
		)
	});
</script>

<svelte:head>
	<title>Health map · Hangerlog</title>
</svelte:head>

<section class="hero">
	<div class="container">
		<p class="eyebrow light">Crag health</p>
		<h1>Every bolt, every anchor, one record.</h1>
		<p class="lede">
			Climbers report bad bolts from the base of the route. Rebolters see the riskiest, busiest
			routes first, and every replacement goes into a lifetime record for funders.
		</p>
		<div class="kpis">
			<div><strong>{data.crags.length}</strong><span>crags</span></div>
			<div><strong>{totals.routes.toLocaleString()}</strong><span>routes</span></div>
			<div><strong>{totals.bolts.toLocaleString()}</strong><span>bolts tracked</span></div>
			<div class="warn"><strong>{data.totals.open_reports}</strong><span>open reports</span></div>
			<div class="ok">
				<strong>{data.totals.replaced_this_year}</strong><span>replaced this year</span>
			</div>
		</div>
	</div>
</section>

<div class="container layout">
	<section class="map-col">
		<Map {points} height="min(62vh, 560px)" label="Map of crags coloured by health" />
		<div class="card card-pad band-card">
			<div class="spread">
				<h3>Routes by condition</h3>
				<span class="tiny muted">
					{data.totals.inspected_30d} bolts checked in the last 30 days
				</span>
			</div>
			<BandBar counts={totals.bands} />
		</div>
	</section>

	<aside class="side">
		<section class="card">
			<div class="card-head spread">
				<h2><Icon name="wrench" /> Fix first</h2>
				<a href="/work" class="small">Full work queue →</a>
			</div>
			{#if data.queue.length === 0}
				<p class="empty muted">No routes need work. Nice.</p>
			{:else}
				<ol class="queue">
					{#each data.queue as item, i (item.route.id)}
						<li>
							<span class="rank">{i + 1}</span>
							<a class="qmain" href="/crags/{item.crag.slug}/routes/{item.route.slug}">
								<strong>{item.route.name}</strong>
								<span class="tiny muted">
									{item.crag.name}{item.route.grade ? ` · ${item.route.grade}` : ''} ·
									{item.bolts
										.slice(0, 3)
										.map((b) => (b.kind === 'anchor' ? 'anchor' : `#${b.position}`))
										.join(', ')}
								</span>
							</a>
							<BandPill band={item.route.risk.band} compact />
						</li>
					{/each}
				</ol>
			{/if}
		</section>

		<section class="card">
			<div class="card-head"><h2><Icon name="pin" /> Crags</h2></div>
			<ul class="crags">
				{#each data.crags.toSorted((a, b) => a.health.health - b.health.health) as c (c.id)}
					<li>
						<a href="/crags/{c.slug}">
							<HealthRing health={c.health.health} band={c.health.band} size={46} />
							<span class="cmain">
								<strong>{c.name}</strong>
								<span class="tiny muted">
									{c.region ?? ''}{c.region ? ' · ' : ''}{plural(c.routeCount, 'route')} · {plural(
										c.health.openReports,
										'open report'
									)}
								</span>
							</span>
							<Icon name="chevron" />
						</a>
					</li>
				{:else}
					<li class="empty muted">
						No crags yet. <a href="/crags/new">Add one</a> or
						<a href="/import">import from OpenBeta</a>.
					</li>
				{/each}
			</ul>
		</section>
	</aside>
</div>

<section class="container activity">
	<h2>Latest from the crags</h2>
	<div class="feed">
		{#each data.activity as a (a.type + a.id)}
			<a class="item card" href="/crags/{a.cragSlug}/routes/{a.routeSlug}">
				<span
					class="icon {a.type === 'installation' || a.issue === 'ok'
						? 'band-good'
						: `sev-${a.severity}`}"
				>
					<Icon
						name={a.type === 'installation' ? 'wrench' : a.issue === 'ok' ? 'check' : 'alert'}
						size={16}
					/>
				</span>
				<span class="body">
					<strong>
						{#if a.type === 'installation'}
							New hardware on {boltLabel({
								kind: a.boltKind,
								position: a.boltPosition
							}).toLowerCase()}
						{:else}
							{ISSUE_INFO[a.issue ?? 'other'].label} on {boltLabel({
								kind: a.boltKind,
								position: a.boltPosition
							}).toLowerCase()}
						{/if}
					</strong>
					<span class="small">{a.routeName} · {a.cragName}</span>
					{#if a.detail}<span class="small muted detail">{a.detail}</span>{/if}
					<span class="tiny muted">{a.who ?? 'Anonymous'} · {timeAgo(a.at)}</span>
				</span>
			</a>
		{:else}
			<p class="muted">Nothing reported yet.</p>
		{/each}
	</div>
</section>

<style>
	.hero {
		background:
			radial-gradient(1200px 300px at 85% -10%, rgb(232 113 10 / 30%), transparent 60%),
			linear-gradient(180deg, #2b373d, #24303a);
		color: white;
		padding: 34px 0 30px;
		margin-bottom: 24px;
	}

	.eyebrow.light {
		color: #f3b27a;
	}

	.hero h1 {
		max-width: 720px;
	}

	.lede {
		color: rgb(255 255 255 / 78%);
		max-width: 680px;
		font-size: 1.04rem;
	}

	.kpis {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 10px;
		margin-top: 18px;
		max-width: 820px;
	}

	.kpis div {
		background: rgb(255 255 255 / 7%);
		border: 1px solid rgb(255 255 255 / 12%);
		border-radius: 12px;
		padding: 10px 14px;
		display: flex;
		flex-direction: column;
	}

	.kpis strong {
		font-size: 1.5rem;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.02em;
	}

	.kpis span {
		font-size: 0.78rem;
		color: rgb(255 255 255 / 70%);
	}

	.kpis .warn strong {
		color: #ffb27a;
	}

	.kpis .ok strong {
		color: #8fe0b6;
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1.65fr) minmax(300px, 1fr);
		gap: 20px;
		align-items: start;
	}

	.band-card {
		margin-top: 14px;
	}

	.side {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.card-head {
		padding: 14px 18px 6px;
	}

	.card-head h2 {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 1.05rem;
	}

	.queue,
	.crags {
		list-style: none;
		margin: 0;
		padding: 4px 8px 10px;
	}

	.queue li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border-radius: 10px;
	}

	.queue li:hover {
		background: var(--chalk);
	}

	.rank {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: var(--granite);
		color: white;
		display: grid;
		place-items: center;
		font-size: 0.78rem;
		font-weight: 800;
		flex: none;
	}

	.qmain {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		color: var(--ink);
	}

	.qmain:hover {
		text-decoration: none;
	}

	.crags a {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 10px;
		border-radius: 10px;
		color: var(--ink);
	}

	.crags a:hover {
		background: var(--chalk);
		text-decoration: none;
	}

	.cmain {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.empty {
		padding: 10px 18px 16px;
	}

	.activity {
		margin-top: 30px;
	}

	.feed {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 12px;
	}

	.item {
		display: flex;
		gap: 12px;
		padding: 14px;
		color: var(--ink);
	}

	.item:hover {
		text-decoration: none;
		border-color: var(--line-strong);
	}

	.item .body {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.detail {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.icon {
		width: 32px;
		height: 32px;
		border-radius: 10px;
		display: grid;
		place-items: center;
		flex: none;
		background: var(--band-soft, var(--watch-soft));
		color: var(--band, var(--watch));
	}

	.sev-4,
	.sev-3 {
		background: var(--urgent-soft);
		color: var(--urgent);
	}

	.sev-2 {
		background: var(--replace-soft);
		color: var(--replace);
	}

	@media (max-width: 960px) {
		.layout {
			grid-template-columns: 1fr;
		}

		.kpis {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	@media (max-width: 520px) {
		.kpis {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
