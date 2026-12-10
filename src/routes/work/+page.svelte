<script lang="ts">
	import { goto } from '$app/navigation';
	import BandPill from '#lib/components/BandPill.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { BAND_INFO } from '#lib/risk.ts';
	import { ISSUE_INFO, SEVERITY_INFO, TRAFFIC_LABELS } from '#lib/domain.ts';
	import { formatDate, plural, timeAgo } from '#lib/format.ts';

	let { data } = $props();

	type QueueBolt = (typeof data.queue)[number]['bolts'][number];

	/** Bolts flagged only by age, grouped by band so a 1989 route doesn't produce ten identical chips. */
	function agingGroups(bolts: QueueBolt[]) {
		const order: QueueBolt['band'][] = ['urgent', 'replace', 'watch', 'good'];
		const aging = bolts.filter((b) => b.openReports === 0);
		return order
			.map((band) => {
				const list = aging.filter((b) => b.band === band).sort((a, b) => a.position - b.position);
				return { band, bolts: list, reason: list[0]?.reasons.find((r) => r.includes('yr')) ?? '' };
			})
			.filter((g) => g.bolts.length > 0);
	}

	let tab = $state<'routes' | 'reports'>('routes');

	let boltsToReplace = $derived(
		data.queue.reduce((n, q) => n + q.bolts.filter((b) => b.hazard >= 50).length, 0)
	);
</script>

<svelte:head><title>Work queue · Hangerlog</title></svelte:head>

<div class="container">
	<header class="head">
		<div>
			<p class="eyebrow">Rebolting</p>
			<h1>Work queue</h1>
			<p class="muted">
				Routes ranked by risk × traffic. {plural(data.queue.length, 'route')} need attention,
				{plural(boltsToReplace, 'bolt')} rated replace-soon or worse.
			</p>
		</div>
		<div class="row no-print">
			<select
				aria-label="Filter by crag"
				value={data.crag?.slug ?? ''}
				onchange={(e) => {
					const v = (e.currentTarget as HTMLSelectElement).value;
					goto(v ? `/work?crag=${v}` : '/work');
				}}
			>
				<option value="">All crags</option>
				{#each data.crags as c (c.slug)}<option value={c.slug}>{c.name}</option>{/each}
			</select>
			<button class="btn" onclick={() => window.print()}>
				<Icon name="print" /> Print work sheet
			</button>
		</div>
	</header>

	<div class="seg no-print" role="tablist">
		<button
			role="tab"
			aria-selected={tab === 'routes'}
			class:on={tab === 'routes'}
			onclick={() => (tab = 'routes')}
		>
			Ranked routes <span class="n">{data.queue.length}</span>
		</button>
		<button
			role="tab"
			aria-selected={tab === 'reports'}
			class:on={tab === 'reports'}
			onclick={() => (tab = 'reports')}
		>
			Open reports <span class="n">{data.reports.length}</span>
		</button>
	</div>

	{#if tab === 'routes'}
		<p class="print-only">
			Work sheet{data.crag ? ` for ${data.crag.name}` : ''}, printed {formatDate(
				new Date().toISOString()
			)}
		</p>
		<ol class="queue">
			{#each data.queue as item, i (item.route.id)}
				<li class="card item band-{item.route.risk.band}">
					<div class="rank">{i + 1}</div>
					<div class="main">
						<div class="spread">
							<a class="title" href="/crags/{item.crag.slug}/routes/{item.route.slug}">
								<strong>{item.route.name}</strong>
								{#if item.route.grade}<span class="grade">{item.route.grade}</span>{/if}
							</a>
							<div class="row">
								<span class="tiny muted">priority {Math.round(item.route.risk.priority)}</span>
								<BandPill band={item.route.risk.band} score={item.route.risk.hazard} />
							</div>
						</div>
						<p class="small muted meta">
							<a href="/crags/{item.crag.slug}">{item.crag.name}</a>
							{#if item.route.sector}· {item.route.sector}{/if}
							· {TRAFFIC_LABELS[item.route.traffic]}
							{#if item.route.risk.openReports}· {plural(
									item.route.risk.openReports,
									'open report'
								)}{/if}
						</p>
						<div class="bolts">
							{#each item.bolts.filter((b) => b.openReports > 0) as b (b.id)}
								<a
									class="chip band-{b.band}"
									href="/crags/{item.crag.slug}/routes/{item.route.slug}?bolt={b.position}"
									title={b.reasons.join(', ')}
								>
									<span class="m" class:anchor={b.kind === 'anchor'}>
										{b.kind === 'anchor' ? 'A' : b.position}
									</span>
									<span>{BAND_INFO[b.band].label}</span>
									<span class="why">{b.reasons.join(' · ')}</span>
								</a>
							{/each}
							{#each agingGroups(item.bolts) as g (g.band)}
								<span
									class="chip band-{g.band}"
									title="No reports: flagged by age against expected steel life"
								>
									<span class="ms">
										{#each g.bolts as b (b.id)}
											<span class="m sm" class:anchor={b.kind === 'anchor'}>
												{b.kind === 'anchor' ? 'A' : b.position}
											</span>
										{/each}
									</span>
									<span>{BAND_INFO[g.band].label}</span>
									<span class="why">
										{g.bolts.length === 1 ? 'aging' : `${g.bolts.length} aging bolts`}{g.reason
											? ` · ${g.reason}`
											: ''}
									</span>
								</span>
							{/each}
						</div>
					</div>
					<div class="check print-only" aria-hidden="true">☐ done</div>
				</li>
			{:else}
				<li class="card card-pad muted">Nothing in the queue. Every route is in good shape.</li>
			{/each}
		</ol>
	{:else}
		<div class="card table-wrap">
			<table>
				<thead>
					<tr>
						<th>Severity</th>
						<th>Issue</th>
						<th>Route · bolt</th>
						<th>Reported</th>
						<th>Status</th>
					</tr>
				</thead>
				<tbody>
					{#each data.reports as r (r.id)}
						<tr>
							<td><span class="sev sev-{r.severity}">{SEVERITY_INFO[r.severity].label}</span></td>
							<td>
								<strong>{ISSUE_INFO[r.issue].label}</strong>
								{#if r.note}<div class="tiny muted note">{r.note}</div>{/if}
							</td>
							<td>
								<a href="/crags/{r.cragSlug}/routes/{r.routeSlug}?bolt={r.boltPosition}">
									{r.routeName} · {r.boltKind === 'anchor' ? 'anchor' : `bolt ${r.boltPosition}`}
								</a>
								<div class="tiny muted">{r.cragName}</div>
							</td>
							<td class="small">
								{timeAgo(r.createdAt)}
								<div class="tiny muted">
									{r.reporterName ?? 'Anonymous'}{r.photoId ? ' · 📷' : ''}
								</div>
							</td>
							<td><span class="status status-{r.status}">{r.status}</span></td>
						</tr>
					{:else}
						<tr><td colspan="5" class="muted">No open reports.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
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

	.head select {
		width: auto;
		min-width: 180px;
		border-radius: 99px;
	}

	.seg {
		display: inline-flex;
		background: #e9ebe8;
		border-radius: 99px;
		padding: 3px;
		margin-bottom: 16px;
	}

	.seg button {
		border: 0;
		background: transparent;
		padding: 8px 16px;
		border-radius: 99px;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
		color: var(--ink-2);
	}

	.seg button.on {
		background: white;
		color: var(--ink);
		box-shadow: var(--shadow);
	}

	.n {
		font-size: 0.75rem;
		background: var(--line);
		border-radius: 99px;
		padding: 1px 7px;
		margin-left: 4px;
	}

	.queue {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.item {
		display: flex;
		gap: 16px;
		padding: 16px 18px;
		border-left: 5px solid var(--band);
	}

	.rank {
		font-size: 1.4rem;
		font-weight: 800;
		color: var(--muted);
		width: 32px;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}

	.main {
		flex: 1;
		min-width: 0;
	}

	.title {
		color: var(--ink);
		font-size: 1.08rem;
	}

	.grade {
		font-size: 0.78rem;
		font-weight: 700;
		background: var(--granite);
		color: white;
		padding: 1px 8px;
		border-radius: 6px;
		margin-left: 6px;
	}

	.meta {
		margin: 2px 0 10px;
	}

	.bolts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 4px 10px 4px 4px;
		border-radius: 99px;
		background: var(--band-soft);
		color: var(--ink);
		font-size: 0.82rem;
		font-weight: 600;
		border: 1px solid color-mix(in srgb, var(--band) 30%, white);
	}

	.chip:hover {
		text-decoration: none;
		border-color: var(--band);
	}

	.chip .m {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: var(--band);
		color: white;
		display: grid;
		place-items: center;
		font-weight: 800;
		font-size: 0.75rem;
	}

	.chip .m.anchor {
		border-radius: 6px;
	}

	.ms {
		display: inline-flex;
		gap: 2px;
	}

	.chip .m.sm {
		width: 20px;
		height: 20px;
		font-size: 0.68rem;
	}

	.chip .why {
		font-weight: 400;
		color: var(--ink-2);
	}

	.sev {
		font-weight: 700;
		font-size: 0.8rem;
		padding: 2px 9px;
		border-radius: 99px;
		background: var(--watch-soft);
	}

	.sev-2 {
		background: var(--replace-soft);
	}

	.sev-3,
	.sev-4 {
		background: var(--urgent-soft);
		color: #8a1f17;
	}

	.note {
		max-width: 380px;
	}

	.status {
		font-weight: 700;
		text-transform: capitalize;
		font-size: 0.85rem;
	}

	.status-open {
		color: var(--urgent);
	}

	.status-acknowledged {
		color: var(--replace);
	}

	.print-only {
		display: none;
	}

	@media print {
		.print-only {
			display: block;
		}

		.item {
			border: 1px solid #999;
			border-left-width: 5px;
		}
	}
</style>
