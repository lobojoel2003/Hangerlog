<script lang="ts">
	import { page } from '$app/state';
	import Icon from '#lib/components/Icon.svelte';
	import { formatUsd } from '#lib/grant-report.ts';
	import { formatDate, plural } from '#lib/format.ts';

	let { data } = $props();
	let r = $derived(data.report);
	let t = $derived(r.totals);
	let csvHref = $derived(`/grant-report.csv${page.url.search}`);

	function share(n: number, total: number) {
		return total === 0 ? 0 : Math.round((n / total) * 100);
	}
</script>

<svelte:head><title>Grant report · Hangerlog</title></svelte:head>

<div class="container">
	<header class="head">
		<div>
			<p class="eyebrow">Funder reporting</p>
			<h1>Grant report</h1>
			<p class="muted">
				{data.organization ?? 'Your coalition'} · {formatDate(r.from)} to {formatDate(r.to)}
				{#if r.fundingSource}· {r.fundingSource}{/if}
			</p>
		</div>
		<div class="row no-print">
			<a class="btn" href={csvHref} download><Icon name="download" /> CSV</a>
			<button class="btn btn-dark" onclick={() => window.print()}>
				<Icon name="print" /> Print / PDF
			</button>
		</div>
	</header>

	<form class="card card-pad filters no-print" method="GET">
		<div class="field">
			<label for="from">From</label>
			<input id="from" type="date" name="from" value={data.filter.from ?? ''} />
		</div>
		<div class="field">
			<label for="to">To</label>
			<input id="to" type="date" name="to" value={data.filter.to ?? ''} />
		</div>
		<div class="field">
			<label for="crag">Crag</label>
			<select id="crag" name="crag">
				<option value="">All crags</option>
				{#each data.crags as c (c.slug)}
					<option value={c.slug} selected={c.slug === data.filter.cragSlug}>{c.name}</option>
				{/each}
			</select>
		</div>
		<div class="field">
			<label for="funding">Funding source</label>
			<select id="funding" name="funding">
				<option value="">All sources</option>
				{#each data.fundingSources as f (f)}
					<option value={f} selected={f === data.filter.fundingSource}>{f}</option>
				{/each}
			</select>
		</div>
		<button class="btn btn-primary">Update</button>
	</form>

	<section class="kpis">
		<div class="card kpi big"><strong>{t.bolts}</strong><span>bolts replaced</span></div>
		<div class="card kpi big"><strong>{t.anchors}</strong><span>anchors replaced</span></div>
		<div class="card kpi"><strong>{t.routes}</strong><span>routes made safer</span></div>
		<div class="card kpi">
			<strong>{t.crags}</strong><span>{t.crags === 1 ? 'crag' : 'crags'}</span>
		</div>
		<div class="card kpi"><strong>{t.volunteerHours}</strong><span>volunteer hours</span></div>
		<div class="card kpi"><strong>{t.volunteers}</strong><span>volunteers</span></div>
		<div class="card kpi"><strong>{t.workDays}</strong><span>work days</span></div>
		<div class="card kpi"><strong>{formatUsd(t.costCents)}</strong><span>hardware cost</span></div>
		<div class="card kpi"><strong>{t.reportsResolved}</strong><span>reports closed</span></div>
	</section>

	{#if t.installations === 0}
		<div class="card card-pad muted">No replacements logged in this period.</div>
	{:else}
		<div class="grid-3">
			{#each [{ title: 'Steel', rows: r.bySteel }, { title: 'Installation type', rows: r.byMethod }, { title: 'Brand', rows: r.byBrand }, { title: 'Funding', rows: r.byFunding }] as block (block.title)}
				<div class="card card-pad">
					<h3>{block.title}</h3>
					<ul class="bars">
						{#each block.rows as b (b.key)}
							<li>
								<div class="spread small"><span>{b.label}</span><strong>{b.count}</strong></div>
								<div class="track">
									<div class="fill" style="width:{share(b.count, t.installations)}%"></div>
								</div>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>

		<div class="card section">
			<h2 class="pad">By crag</h2>
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th>Crag</th><th class="num">Routes</th><th class="num">Bolts</th><th class="num">
								Anchors
							</th>
						</tr>
					</thead>
					<tbody>
						{#each r.byCrag as c (c.cragId)}
							<tr>
								<td>{c.cragName}</td><td class="num">{c.routes}</td><td class="num">
									{c.bolts}
								</td><td class="num">{c.anchors}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>

		<div class="card section">
			<div class="spread pad">
				<h2>Line items</h2>
				<span class="small muted">{plural(t.installations, 'installation')}</span>
			</div>
			<div class="table-wrap">
				<table class="items">
					<thead>
						<tr>
							<th>Date</th><th>Route</th><th>Position</th><th>Hardware</th><th>Removed</th><th>
								Funding
							</th>
							<th class="num">Hours</th><th class="num">Cost</th>
						</tr>
					</thead>
					<tbody>
						{#each r.rows as i (i.id)}
							<tr>
								<td class="nowrap">{i.installedOn}</td>
								<td>
									{i.routeName}
									<div class="tiny muted">
										{i.cragName}{i.routeGrade ? ` · ${i.routeGrade}` : ''}
									</div>
								</td>
								<td>{i.boltKind === 'anchor' ? 'Anchor' : `Bolt ${i.boltPosition}`}</td>
								<td class="small">
									{[i.brand, i.model].filter(Boolean).join(' ')}
									<div class="tiny muted">{i.steelGrade} · {i.method}</div>
								</td>
								<td class="small muted">{i.removedHardware ?? ''}</td>
								<td class="small">{i.fundingSource ?? ''}</td>
								<td class="num">{i.volunteerHours ?? ''}</td>
								<td class="num">{i.costCents !== null ? formatUsd(i.costCents) : ''}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}

	<p class="tiny muted">
		Generated by Hangerlog on {formatDate(new Date().toISOString())}. Counts exclude hardware
		documented as original. Bolt data is licensed CC BY 4.0.
	</p>
</div>

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 16px;
		flex-wrap: wrap;
		padding: 26px 0 14px;
	}

	.filters {
		display: flex;
		gap: 12px;
		align-items: flex-end;
		flex-wrap: wrap;
		margin-bottom: 18px;
	}

	.filters .field {
		margin: 0;
		flex: 1;
		min-width: 150px;
	}

	.kpis {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 10px;
		margin-bottom: 18px;
	}

	.kpi {
		padding: 14px 16px;
		display: flex;
		flex-direction: column;
		box-shadow: none;
	}

	.kpi strong {
		font-size: 1.4rem;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}

	.kpi.big strong {
		font-size: 2.1rem;
		color: var(--accent-ink);
	}

	.kpi span {
		font-size: 0.8rem;
		color: var(--muted);
	}

	.grid-3 {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
		gap: 14px;
		margin-bottom: 18px;
	}

	.bars {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	.bars li + li {
		margin-top: 10px;
	}

	.track {
		height: 7px;
		border-radius: 99px;
		background: var(--line);
		margin-top: 4px;
		overflow: hidden;
	}

	.fill {
		height: 100%;
		background: var(--accent);
		border-radius: 99px;
	}

	.section {
		margin-bottom: 18px;
	}

	.pad {
		padding: 16px 18px 6px;
		margin: 0;
	}

	.nowrap {
		white-space: nowrap;
	}

	.items td {
		vertical-align: top;
	}
</style>
