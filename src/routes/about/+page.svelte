<script lang="ts">
	import Logo from '#lib/components/Logo.svelte';
	import { BAND_INFO } from '#lib/risk.ts';
	import { ENVIRONMENT_LABELS, ENVIRONMENTS } from '#lib/domain.ts';
	import { expectedLife } from '#lib/risk.ts';
	import { VERSION_LABEL } from '#lib/version.ts';

	const steels = ['plated', '304', '316', 'hcr', 'titanium'] as const;
	const steelNames: Record<(typeof steels)[number], string> = {
		plated: 'Zinc-plated',
		'304': 'Stainless 304',
		'316': 'Stainless 316',
		hcr: 'HCR',
		titanium: 'Titanium'
	};
</script>

<svelte:head><title>About · Hangerlog</title></svelte:head>

<div class="container narrow">
	<header class="head row">
		<Logo size={56} />
		<div>
			<h1>About Hangerlog</h1>
			<p class="muted">Bolt condition and replacement tracking for climbing coalitions.</p>
		</div>
	</header>

	<section class="card card-pad">
		<h2>Why</h2>
		<p>
			Sport routes depend on bolts and anchors that volunteers placed decades ago. Plated steel
			rusts, stainless near the sea cracks, and mechanical bolts start to spin. Local climbing
			organizations replace them with volunteer crews and small grants, but they hear about bad
			bolts by chance, track them in web forms and lose the record of which bolt was replaced, when,
			and with what hardware.
		</p>
		<p>
			Hangerlog gives every route a bolt diagram. Climbers tap a bolt to report a spinner, rust or a
			cracked hanger, with a photo, even with no signal. Reports roll up into a crag health map that
			ranks work by risk and traffic. Rebolters log what they placed, which builds a lifetime record
			per bolt and the report funders ask for.
		</p>
	</section>

	<section class="card card-pad" id="risk">
		<h2>How risk is scored</h2>
		<ol class="steps">
			<li>
				<strong>Condition</strong> comes from open reports: low 15, moderate 40, high 62, critical 100.
				Each extra report on the same bolt adds 8, because a second climber confirming a spinner makes
				it more certain.
			</li>
			<li>
				<strong>Age</strong> compares years in the rock with the expected life of that steel in that climate
				(table below), shortened 15% for mechanical bolts. It reaches 70 at the end of expected life and
				100 at 1.5×. Without a logged installation Hangerlog assumes the steel typical for the bolting
				year. Age counts at 60%, and a bolt nobody has reported tops out at "replace soon": only eyes
				on the bolt make it urgent.
			</li>
			<li>
				<strong>Likelihood</strong> combines the two as independent signals: 1 − (1 − condition)(1 − 0.6
				× age).
			</li>
			<li>
				<strong>Hazard</strong> multiplies by consequence: ×1.5 for anchors (everyone lowers off them),
				×1.25 for the first two clips (ground-fall zone).
			</li>
			<li>
				<strong>Priority</strong> ranks routes in the work queue: worst bolt hazard (+5 per extra bad
				bolt) × traffic factor (0.6 for rarely climbed to 1.4 for classics).
			</li>
		</ol>
		<div class="bands">
			{#each Object.entries(BAND_INFO) as [band, info], i (band)}
				<div class="band band-{band}">
					<span class="dot"></span>
					<strong>{info.label}</strong>
					<span class="tiny muted">
						{['0–24', '25–49', '50–74', '75–100'][i]} · {info.description}
					</span>
				</div>
			{/each}
		</div>

		<h3>Expected service life (years)</h3>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>Steel</th>{#each ENVIRONMENTS as e (e)}<th class="num">
								{ENVIRONMENT_LABELS[e].split(' ')[0]}
							</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each steels as s (s)}
						<tr>
							<td>{steelNames[s]}</td>
							{#each ENVIRONMENTS as e (e)}<td class="num">
									{expectedLife(s, 'glue-in', e, 2000)}
								</td>{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="tiny muted">
			Rough planning figures for glue-in bolts, not engineering guarantees. Inspect hardware; don't
			trust a number.
		</p>
	</section>

	<section class="card card-pad">
		<h2>Open data</h2>
		<p>
			The app is free software under the <a href="https://www.gnu.org/licenses/agpl-3.0.html">
				GNU AGPL-3.0
			</a>. Bolt data is published under
			<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>: download it as
			<a href="/api/export/bolts.geojson">GeoJSON</a> or <a href="/api/export/bolts.csv">CSV</a>.
			Route data can be imported from <a href="https://openbeta.io">OpenBeta</a>.
		</p>
		<p class="tiny muted mono">{VERSION_LABEL}</p>
	</section>
</div>

<style>
	.narrow {
		max-width: 860px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.head {
		padding: 26px 0 4px;
		gap: 16px;
	}

	.head h1 {
		margin: 0;
	}

	.head p {
		margin: 0;
	}

	.steps {
		padding-left: 20px;
	}

	.steps li + li {
		margin-top: 8px;
	}

	.bands {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 10px;
		margin: 16px 0 20px;
	}

	.band {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 10px 12px;
		border-radius: 12px;
		background: var(--band-soft);
	}
</style>
