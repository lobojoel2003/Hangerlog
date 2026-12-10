<script lang="ts">
	import { enhance } from '$app/forms';
	import { stayOnPage } from '#lib/forms.ts';
	import { goto, refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import Topo from '#lib/components/Topo.svelte';
	import BandPill from '#lib/components/BandPill.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import ReportForm from '#lib/components/ReportForm.svelte';
	import InstallForm from '#lib/components/InstallForm.svelte';
	import { BAND_INFO } from '#lib/risk.ts';
	import {
		ISSUE_INFO,
		METHOD_LABELS,
		SEVERITY_INFO,
		STEEL_LABELS,
		TRAFFIC_LABELS,
		boltLabel,
		can
	} from '#lib/domain.ts';
	import { formatDate, timeAgo } from '#lib/format.ts';
	import { formatUsd } from '#lib/grant-report.ts';
	import { queueReport, reportFormData, reportUrl } from '#lib/offline/outbox.ts';
	import { refreshQueued, requestBackgroundSync } from '#lib/offline/status.svelte.ts';
	import { todayIso } from '#lib/format.ts';

	let { data, form } = $props();

	let user = $derived(data.user);
	let canInstall = $derived(can(user?.role, 'log-installation'));
	let canTriage = $derived(can(user?.role, 'triage'));
	let canEditTopo = $derived(can(user?.role, 'edit-topo'));
	let canReport = $derived(user ? can(user.role, 'report') : data.guestReports);

	let selectedPos = $derived(Number(page.url.searchParams.get('bolt')) || null);
	let selected = $derived(data.bolts.find((b) => b.position === selectedPos) ?? null);
	let mode = $state<'view' | 'report' | 'install'>('view');
	let flash = $state<{ kind: 'success' | 'info'; text: string } | null>(null);

	function select(id: string) {
		const b = data.bolts.find((x) => x.id === id);
		if (!b) return;
		mode = 'view';
		flash = null;
		const url = new URL(page.url.href);
		url.searchParams.set('bolt', String(b.position));
		goto(url, { replace: true, reset: false });
	}

	let topoBolts = $derived(
		data.bolts.map((b) => ({
			id: b.id,
			position: b.position,
			kind: b.kind,
			label: boltLabel(b),
			x: b.topoX,
			y: b.topoY,
			band: b.risk.band,
			lowConfidence: b.risk.confidence === 'low',
			openReports: b.openReports.length
		}))
	);

	type HistoryItem =
		| { type: 'report'; date: string; item: (typeof data.bolts)[number]['reports'][number] }
		| { type: 'install'; date: string; item: (typeof data.bolts)[number]['installations'][number] };

	let history = $derived.by((): HistoryItem[] => {
		if (!selected) return [];
		const items: HistoryItem[] = [
			...selected.reports.map((r) => ({ type: 'report' as const, date: r.createdAt, item: r })),
			...selected.installations.map((i) => ({
				type: 'install' as const,
				date: `${i.installedOn}T12:00:00Z`,
				item: i
			}))
		];
		return items.sort((a, b) => b.date.localeCompare(a.date));
	});

	async function reportDone(outcome: 'sent' | 'queued') {
		mode = 'view';
		flash =
			outcome === 'sent'
				? {
						kind: 'success',
						text: 'Thanks! Your report is in. Rebolters will see it in the work queue.'
					}
				: { kind: 'info', text: 'Saved on this phone. It will send itself when you have signal.' };
		if (outcome === 'sent') await refreshAll();
	}

	async function looksGood() {
		if (!selected) return;
		const clientId = crypto.randomUUID();
		const fields = { issue: 'ok', severity: '0', observedOn: todayIso() };
		const queued = {
			clientId,
			boltId: selected.id,
			label: `${data.crag.name} · ${data.route.name} · ${boltLabel(selected)}`,
			fields
		};
		const label = boltLabel(selected).toLowerCase();
		let res: Response | null;
		try {
			res = navigator.onLine
				? await fetch(reportUrl(selected.id), { method: 'POST', body: reportFormData(queued) })
				: null;
		} catch {
			res = null;
		}
		if (res?.ok) {
			flash = { kind: 'success', text: `Logged: ${label} checked and looks good.` };
			await refreshAll();
		} else if (!res || res.status >= 500) {
			await queueReport(queued);
			await refreshQueued();
			await requestBackgroundSync();
			flash = {
				kind: 'info',
				text: 'Check-in saved on this phone; it will send when you have signal.'
			};
		} else {
			const body = (await res.json().catch(() => null)) as { message?: string } | null;
			flash = { kind: 'info', text: body?.message ?? 'Could not log the check-in.' };
		}
	}

	let installError = $derived(
		form && 'install' in form && form.install && 'error' in form.install
			? (form.install.error as string)
			: null
	);

	const typeLabel: Record<string, string> = {
		sport: 'Sport',
		mixed: 'Mixed',
		trad: 'Trad',
		'top-rope': 'Top rope'
	};
</script>

<svelte:head>
	<title>{data.route.name} · {data.crag.name} · Hangerlog</title>
</svelte:head>

<div class="container">
	<nav class="crumbs small">
		<a href="/">Health map</a> / <a href="/crags/{data.crag.slug}">{data.crag.name}</a> /
		<span>{data.route.name}</span>
	</nav>

	<header class="head">
		<div>
			<h1>
				{data.route.name}
				{#if data.route.grade}<span class="grade">{data.route.grade}</span>{/if}
			</h1>
			<p class="facts small muted">
				{typeLabel[data.route.routeType]}
				{#if data.route.sector}· {data.route.sector}{/if}
				{#if data.route.lengthM}· {data.route.lengthM} m{/if}
				· {data.bolts.filter((b) => b.kind === 'bolt').length} bolts + anchor · {TRAFFIC_LABELS[
					data.route.traffic
				]}
				{#if data.route.boltedYear}· bolted {data.route.boltedYear}{/if}
				{#if data.route.firstAscent}· FA {data.route.firstAscent}{/if}
			</p>
		</div>
		<div class="row">
			<BandPill band={data.risk.band} score={data.risk.hazard} />
			{#if canEditTopo}
				<a class="btn btn-sm" href="/crags/{data.crag.slug}/routes/{data.route.slug}/edit">
					<Icon name="edit" size={15} /> Edit topo
				</a>
			{/if}
		</div>
	</header>

	<div class="layout">
		<section class="topo-col">
			<Topo
				bolts={topoBolts}
				photoUrl={data.route.topo ? `/photos/${data.route.topo.photoId}` : null}
				aspect={data.route.topo?.width && data.route.topo?.height
					? data.route.topo.height / data.route.topo.width
					: null}
				selectedId={selected?.id ?? null}
				onselect={select}
				routeName={data.route.name}
			/>
			<p class="tiny muted hint">
				{#if data.bolts.length}
					Tap a bolt to see its history or report a problem.
					{#if !data.route.topo}Schematic diagram: no photo topo yet.{/if}
					Dashed outline = age unknown and not inspected in 3 years.
				{:else}
					No bolts mapped on this route yet.
					{#if canEditTopo}<a href="/crags/{data.crag.slug}/routes/{data.route.slug}/edit">
							Add bolts
						</a>.{/if}
				{/if}
			</p>
			<div class="legend tiny">
				{#each Object.entries(BAND_INFO) as [band, info] (band)}
					<span class="band-{band}"><span class="dot"></span>{info.label}</span>
				{/each}
			</div>
		</section>

		<section class="panel">
			{#if flash}
				<div class="alert alert-{flash.kind}" role="status">{flash.text}</div>
			{/if}

			{#if !selected}
				<div class="card card-pad">
					<h2>Bolts on this route</h2>
					<p class="small muted">From the anchor down. Pick one to see its full record.</p>
					<ol class="bolt-list">
						{#each data.bolts.toReversed() as b (b.id)}
							<li>
								<button class="bolt-row" onclick={() => select(b.id)}>
									<span class="marker band-{b.risk.band}" class:anchor={b.kind === 'anchor'}>
										{b.kind === 'anchor' ? 'A' : b.position}
									</span>
									<span class="bmain">
										<strong>{boltLabel(b)}</strong>
										<span class="tiny muted">
											{#if b.hardware}
												{STEEL_LABELS[b.hardware.steelGrade]} · {b.hardware.installedOn.slice(0, 4)}
											{:else}
												Hardware not logged
											{/if}
											{#if b.risk.reasons.length}· {b.risk.reasons[0]}{/if}
										</span>
									</span>
									{#if b.openReports.length}
										<span class="count">
											<Icon name="alert" size={13} />
											{b.openReports.length}
										</span>
									{/if}
									<BandPill band={b.risk.band} compact />
								</button>
							</li>
						{/each}
					</ol>
				</div>
			{:else}
				{@const b = selected}
				<div class="card card-pad">
					<div class="spread">
						<div class="row">
							<span class="marker big band-{b.risk.band}" class:anchor={b.kind === 'anchor'}>
								{b.kind === 'anchor' ? 'A' : b.position}
							</span>
							<div>
								<h2 class="bolt-title">{boltLabel(b)}</h2>
								<BandPill band={b.risk.band} score={b.risk.hazard} />
							</div>
						</div>
						<button
							class="btn btn-ghost btn-sm"
							onclick={() => {
								const url = new URL(page.url.href);
								url.searchParams.delete('bolt');
								mode = 'view';
								goto(url, { replace: true, reset: false });
							}}
						>
							<Icon name="back" size={15} /> All bolts
						</button>
					</div>

					{#if b.risk.reasons.length}
						<ul class="reasons">
							{#each b.risk.reasons as r (r)}<li>{r}</li>{/each}
						</ul>
					{/if}

					<dl class="facts-grid">
						<div>
							<dt>Hardware</dt>
							<dd>
								{#if b.hardware}
									{[b.hardware.brand, b.hardware.model].filter(Boolean).join(' ') || 'Unspecified'}
								{:else}
									<span class="muted">Not logged</span>
								{/if}
							</dd>
						</div>
						<div>
							<dt>Steel · type</dt>
							<dd>
								{#if b.hardware}
									{STEEL_LABELS[b.hardware.steelGrade]} · {METHOD_LABELS[b.hardware.method]}
								{:else}<span class="muted">Unknown</span>{/if}
							</dd>
						</div>
						<div>
							<dt>In the rock since</dt>
							<dd>
								{b.hardware
									? formatDate(b.hardware.installedOn)
									: data.route.boltedYear
										? `~${data.route.boltedYear}`
										: 'Unknown'}
								{#if b.risk.ageYears !== null}<span class="muted">
										({b.risk.ageYears} yrs)
									</span>{/if}
							</dd>
						</div>
						<div>
							<dt>Expected life here</dt>
							<dd>~{b.risk.expectedLifeYears} yrs</dd>
						</div>
						<div>
							<dt>Last checked</dt>
							<dd>{b.lastInspected ? formatDate(b.lastInspected) : 'Never'}</dd>
						</div>
						<div>
							<dt>Open reports</dt>
							<dd>{b.openReports.length}</dd>
						</div>
					</dl>

					{#if mode === 'view'}
						<div class="row actions">
							{#if canReport}
								<button class="btn btn-primary" onclick={() => (mode = 'report')}>
									<Icon name="alert" /> Report a problem
								</button>
								<button class="btn" onclick={looksGood}><Icon name="check" /> Looks good</button>
							{:else}
								<a
									class="btn btn-primary"
									href="/login?next={encodeURIComponent(page.url.pathname + page.url.search)}"
								>
									Sign in to report
								</a>
							{/if}
							{#if canInstall}
								<button class="btn btn-dark" onclick={() => (mode = 'install')}>
									<Icon name="wrench" /> Log replacement
								</button>
							{/if}
						</div>
					{:else if mode === 'report'}
						<ReportForm
							boltId={b.id}
							boltLabel={boltLabel(b)}
							context="{data.crag.name} · {data.route.name}"
							isGuest={!user}
							oncancel={() => (mode = 'view')}
							ondone={reportDone}
						/>
					{:else if mode === 'install'}
						<InstallForm
							boltId={b.id}
							boltLabel={boltLabel(b)}
							isAnchor={b.kind === 'anchor'}
							fundingSources={data.fundingSources}
							error={installError}
							oncancel={() => (mode = 'view')}
							ondone={() => {
								mode = 'view';
								flash = {
									kind: 'success',
									text: 'Replacement logged. The lifetime record is updated.'
								};
							}}
						/>
					{/if}
				</div>

				<div class="card card-pad">
					<h3>Lifetime record</h3>
					{#if history.length === 0}
						<p class="small muted">Nothing on record yet. Be the first to check this bolt.</p>
					{:else}
						<ol class="timeline">
							{#each history as h (h.type + h.item.id)}
								{#if h.type === 'install'}
									{@const i = h.item}
									<li class="ev install">
										<span class="ev-icon"><Icon name="wrench" size={14} /></span>
										<div class="ev-body">
											<div class="spread">
												<strong>{i.isOriginal ? 'Hardware on record' : 'Replaced'}</strong>
												<span class="tiny muted">{formatDate(i.installedOn)}</span>
											</div>
											<p class="small">
												{[
													[i.brand, i.model].filter(Boolean).join(' ') || 'Unspecified hardware',
													STEEL_LABELS[i.steelGrade],
													METHOD_LABELS[i.method],
													i.diameterMm ? `${i.diameterMm} mm` : null
												]
													.filter(Boolean)
													.join(' · ')}
											</p>
											{#if i.removedHardware}<p class="small muted">
													Removed: {i.removedHardware}
												</p>{/if}
											{#if i.notes}<p class="small">{i.notes}</p>{/if}
											{#if !i.isOriginal || i.crew}
												<p class="tiny muted">
													{[
														i.crew ?? i.installedByName ?? 'Unknown crew',
														i.fundingSource,
														i.volunteerHours ? `${i.volunteerHours} h` : null,
														i.costCents ? formatUsd(i.costCents) : null
													]
														.filter(Boolean)
														.join(' · ')}
												</p>
											{/if}
											{#if i.photoId}
												<a href="/photos/{i.photoId}" target="_blank" rel="noopener">
													<img
														class="thumb"
														src="/photos/{i.photoId}"
														alt="New hardware"
														loading="lazy"
													/>
												</a>
											{/if}
										</div>
									</li>
								{:else}
									{@const r = h.item}
									<li
										class="ev report sev-{r.severity}"
										class:closed={r.status === 'resolved' || r.status === 'dismissed'}
									>
										<span class="ev-icon">
											<Icon name={r.issue === 'ok' ? 'check' : 'alert'} size={14} />
										</span>
										<div class="ev-body">
											<div class="spread">
												<strong>
													{ISSUE_INFO[r.issue].label}
													{#if r.issue !== 'ok'}<span class="sev-tag">
															{SEVERITY_INFO[r.severity].label}
														</span>{/if}
												</strong>
												<span class="tiny muted" title={formatDate(r.observedOn)}>
													{timeAgo(r.createdAt)}
												</span>
											</div>
											{#if r.note}<p class="small">{r.note}</p>{/if}
											{#if r.photoId}
												<a href="/photos/{r.photoId}" target="_blank" rel="noopener">
													<img
														class="thumb"
														src="/photos/{r.photoId}"
														alt="Reported problem"
														loading="lazy"
													/>
												</a>
											{/if}
											<p class="tiny muted">
												{r.reporterName ?? 'Anonymous climber'} · seen {formatDate(r.observedOn)}
												{#if r.issue !== 'ok'}· <span class="status status-{r.status}">
														{r.status}
													</span>{/if}
												{#if r.resolutionNote && r.issue !== 'ok'}· {r.resolutionNote}{/if}
											</p>
											{#if canTriage && (r.status === 'open' || r.status === 'acknowledged') && r.issue !== 'ok'}
												<div class="row triage">
													{#if r.status === 'open'}
														<form method="POST" action="?/triage" use:enhance={stayOnPage}>
															<input type="hidden" name="reportId" value={r.id} />
															<button class="btn btn-sm" name="status" value="acknowledged">
																Acknowledge
															</button>
														</form>
													{/if}
													<form method="POST" action="?/triage" use:enhance={stayOnPage}>
														<input type="hidden" name="reportId" value={r.id} />
														<input type="hidden" name="note" value="Closed without new hardware" />
														<button class="btn btn-sm" name="status" value="resolved">
															Resolve
														</button>
													</form>
													<form method="POST" action="?/triage" use:enhance={stayOnPage}>
														<input type="hidden" name="reportId" value={r.id} />
														<input type="hidden" name="note" value="Not a real problem" />
														<button class="btn btn-sm btn-danger" name="status" value="dismissed">
															Dismiss
														</button>
													</form>
												</div>
											{/if}
										</div>
									</li>
								{/if}
							{/each}
						</ol>
					{/if}
				</div>
			{/if}

			{#if data.route.description}
				<div class="card card-pad">
					<h3>Route notes</h3>
					<p class="small">{data.route.description}</p>
				</div>
			{/if}
		</section>
	</div>
</div>

<style>
	.crumbs {
		padding: 18px 0 8px;
		color: var(--muted);
	}

	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 16px;
		flex-wrap: wrap;
		margin-bottom: 16px;
	}

	.head h1 {
		margin-bottom: 4px;
	}

	.grade {
		font-size: 0.6em;
		font-weight: 700;
		background: var(--granite);
		color: white;
		padding: 3px 10px;
		border-radius: 8px;
		vertical-align: middle;
		margin-left: 6px;
	}

	.facts {
		margin: 0;
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(280px, 0.9fr) minmax(0, 1.1fr);
		gap: 22px;
		align-items: start;
	}

	.topo-col {
		position: sticky;
		top: calc(var(--header-h) + 16px);
	}

	.hint {
		margin: 8px 2px 4px;
	}

	.legend {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		color: var(--muted);
	}

	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}

	.panel {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.bolt-list {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	.bolt-row {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		text-align: left;
		background: none;
		border: 0;
		border-top: 1px solid var(--line);
		padding: 10px 4px;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
	}

	.bolt-row:hover {
		background: var(--chalk);
	}

	li:first-child .bolt-row {
		border-top: 0;
	}

	.marker {
		width: 30px;
		height: 30px;
		border-radius: 50%;
		background: var(--band);
		color: white;
		display: grid;
		place-items: center;
		font-weight: 800;
		font-size: 0.85rem;
		flex: none;
		box-shadow:
			0 0 0 2px white,
			0 1px 4px rgb(0 0 0 / 25%);
	}

	.marker.anchor {
		border-radius: 8px;
	}

	.marker.big {
		width: 46px;
		height: 46px;
		font-size: 1.15rem;
	}

	.bmain {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.count {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		font-weight: 700;
		font-size: 0.8rem;
		color: var(--replace);
	}

	.bolt-title {
		margin: 0 0 4px;
	}

	.reasons {
		margin: 12px 0 4px;
		padding-left: 18px;
		color: var(--ink-2);
		font-size: 0.9rem;
	}

	.facts-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
		gap: 12px 18px;
		margin: 14px 0 4px;
	}

	.facts-grid dt {
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted);
		font-weight: 700;
	}

	.facts-grid dd {
		margin: 2px 0 0;
		font-weight: 600;
	}

	.actions {
		margin-top: 16px;
	}

	.timeline {
		list-style: none;
		margin: 8px 0 0;
		padding: 0;
	}

	.ev {
		display: flex;
		gap: 12px;
		padding: 12px 0;
		border-top: 1px solid var(--line);
	}

	.ev:first-child {
		border-top: 0;
	}

	.ev-icon {
		width: 28px;
		height: 28px;
		border-radius: 9px;
		display: grid;
		place-items: center;
		flex: none;
		background: var(--watch-soft);
		color: #8a6a00;
	}

	.ev.install .ev-icon,
	.ev.sev-0 .ev-icon {
		background: var(--good-soft);
		color: var(--good);
	}

	.ev.sev-2 .ev-icon {
		background: var(--replace-soft);
		color: var(--replace);
	}

	.ev.sev-3 .ev-icon,
	.ev.sev-4 .ev-icon {
		background: var(--urgent-soft);
		color: var(--urgent);
	}

	.ev.closed {
		opacity: 0.72;
	}

	.ev-body {
		flex: 1;
		min-width: 0;
	}

	.ev-body p {
		margin: 2px 0;
	}

	.sev-tag {
		font-size: 0.72rem;
		font-weight: 700;
		padding: 1px 7px;
		border-radius: 99px;
		background: var(--line);
		margin-left: 4px;
		vertical-align: middle;
	}

	.status {
		font-weight: 700;
		text-transform: capitalize;
	}

	.status-open {
		color: var(--urgent);
	}

	.status-acknowledged {
		color: var(--replace);
	}

	.status-resolved {
		color: var(--good);
	}

	.thumb {
		margin-top: 6px;
		width: 140px;
		height: 100px;
		object-fit: cover;
		border-radius: 10px;
		border: 1px solid var(--line);
	}

	.triage {
		margin-top: 8px;
		gap: 6px;
	}

	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}

		.topo-col {
			position: static;
			max-width: 520px;
			margin-inline: auto;
			width: 100%;
		}
	}
</style>
