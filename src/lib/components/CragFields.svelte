<script lang="ts">
	import { ENVIRONMENTS, ENVIRONMENT_LABELS, type Environment } from '#lib/domain.ts';

	let {
		values = {},
		organizations
	}: {
		values?: Partial<{
			name: string;
			region: string | null;
			description: string | null;
			environment: Environment;
			defaultBoltedYear: number | null;
			lat: number | null;
			lng: number | null;
			organizationId: string | null;
		}>;
		organizations: { id: string; name: string }[];
	} = $props();
</script>

<div class="field">
	<label for="name">Name</label>
	<input id="name" name="name" type="text" required maxlength="120" value={values.name ?? ''} />
</div>
<div class="form-grid">
	<div class="field">
		<label for="region">Region</label>
		<input
			id="region"
			name="region"
			type="text"
			maxlength="120"
			value={values.region ?? ''}
			placeholder="County, state"
		/>
	</div>
	<div class="field">
		<label for="organizationId">Coalition</label>
		<select id="organizationId" name="organizationId">
			<option value="">None</option>
			{#each organizations as o (o.id)}
				<option value={o.id} selected={o.id === values.organizationId}>{o.name}</option>
			{/each}
		</select>
	</div>
	<div class="field">
		<label for="environment">Climate <span class="hint">(drives corrosion)</span></label>
		<select id="environment" name="environment">
			{#each ENVIRONMENTS as e (e)}
				<option value={e} selected={e === (values.environment ?? 'inland')}>
					{ENVIRONMENT_LABELS[e]}
				</option>
			{/each}
		</select>
	</div>
	<div class="field">
		<label for="defaultBoltedYear">Typical bolting year</label>
		<input
			id="defaultBoltedYear"
			name="defaultBoltedYear"
			type="number"
			min="1950"
			max="2100"
			value={values.defaultBoltedYear ?? ''}
		/>
	</div>
	<div class="field">
		<label for="lat">Latitude</label>
		<input
			id="lat"
			name="lat"
			type="number"
			step="any"
			min="-90"
			max="90"
			value={values.lat ?? ''}
		/>
	</div>
	<div class="field">
		<label for="lng">Longitude</label>
		<input
			id="lng"
			name="lng"
			type="number"
			step="any"
			min="-180"
			max="180"
			value={values.lng ?? ''}
		/>
	</div>
</div>
<div class="field">
	<label for="description">Description</label>
	<textarea id="description" name="description" maxlength="4000"
		>{values.description ?? ''}</textarea
	>
</div>
