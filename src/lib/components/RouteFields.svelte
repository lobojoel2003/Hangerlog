<script lang="ts">
	import { ROUTE_TYPES, TRAFFIC_LABELS, type RouteType } from '#lib/domain.ts';

	let {
		values = {}
	}: {
		values?: Partial<{
			name: string;
			grade: string | null;
			sector: string | null;
			routeType: RouteType;
			lengthM: number | null;
			traffic: number;
			boltedYear: number | null;
			firstAscent: string | null;
			description: string | null;
			lat: number | null;
			lng: number | null;
		}>;
	} = $props();
</script>

<div class="form-grid">
	<div class="field">
		<label for="name">Name</label>
		<input id="name" name="name" type="text" required maxlength="120" value={values.name ?? ''} />
	</div>
	<div class="field">
		<label for="grade">Grade</label>
		<input
			id="grade"
			name="grade"
			type="text"
			maxlength="20"
			placeholder="5.10b / 6b+"
			value={values.grade ?? ''}
		/>
	</div>
	<div class="field">
		<label for="sector">Sector / wall</label>
		<input id="sector" name="sector" type="text" maxlength="120" value={values.sector ?? ''} />
	</div>
	<div class="field">
		<label for="routeType">Type</label>
		<select id="routeType" name="routeType">
			{#each ROUTE_TYPES as t (t)}<option value={t} selected={t === (values.routeType ?? 'sport')}>
					{t}
				</option>{/each}
		</select>
	</div>
	<div class="field">
		<label for="traffic">Traffic</label>
		<select id="traffic" name="traffic">
			{#each [1, 2, 3, 4, 5] as t (t)}
				<option value={t} selected={t === (values.traffic ?? 3)}>{t} · {TRAFFIC_LABELS[t]}</option>
			{/each}
		</select>
	</div>
	<div class="field">
		<label for="lengthM">Length (m)</label>
		<input
			id="lengthM"
			name="lengthM"
			type="number"
			min="1"
			max="2000"
			step="0.5"
			value={values.lengthM ?? ''}
		/>
	</div>
	<div class="field">
		<label for="boltedYear">Year bolted</label>
		<input
			id="boltedYear"
			name="boltedYear"
			type="number"
			min="1950"
			max="2100"
			value={values.boltedYear ?? ''}
		/>
	</div>
	<div class="field">
		<label for="firstAscent">First ascent</label>
		<input
			id="firstAscent"
			name="firstAscent"
			type="text"
			maxlength="200"
			value={values.firstAscent ?? ''}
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
	<label for="description">Notes</label>
	<textarea id="description" name="description" maxlength="4000"
		>{values.description ?? ''}</textarea
	>
</div>
