<script lang="ts">
	import { enhance } from '$app/forms';
	import { METHODS, METHOD_LABELS, STEEL_GRADES, STEEL_LABELS } from '#lib/domain.ts';
	import { compressOrOriginal } from '#lib/image.ts';
	import { todayIso } from '#lib/format.ts';
	import Icon from './Icon.svelte';

	let {
		boltId,
		boltLabel,
		isAnchor,
		fundingSources,
		error,
		oncancel,
		ondone
	}: {
		boltId: string;
		boltLabel: string;
		isAnchor: boolean;
		fundingSources: string[];
		error?: string | null;
		oncancel: () => void;
		ondone: () => void;
	} = $props();

	let photo: { blob: Blob; width: number | null; height: number | null } | null = null;
	let preview = $state<string | null>(null);
	let busy = $state(false);
	let isOriginal = $state(false);

	async function onPhoto(e: Event) {
		const f = (e.currentTarget as HTMLInputElement).files?.[0];
		if (preview) URL.revokeObjectURL(preview);
		preview = null;
		photo = null;
		if (!f) return;
		photo = await compressOrOriginal(f);
		preview = URL.createObjectURL(photo.blob);
	}
</script>

<form
	class="install"
	method="POST"
	action="?/install"
	enctype="multipart/form-data"
	use:enhance={({ formData }) => {
		busy = true;
		formData.delete('photo');
		if (photo) {
			formData.set('photo', photo.blob, 'photo.jpg');
			if (photo.width) formData.set('photoWidth', String(photo.width));
			if (photo.height) formData.set('photoHeight', String(photo.height));
		}
		return async ({ result, update }) => {
			busy = false;
			await update({ reset: false, navigate: false });
			if (result.type === 'success') ondone();
		};
	}}
>
	<input type="hidden" name="boltId" value={boltId} />
	<div class="spread">
		<h3>
			{isOriginal ? 'Document existing hardware' : 'Log new hardware'} on {boltLabel.toLowerCase()}
		</h3>
		<button type="button" class="btn btn-ghost btn-sm" onclick={oncancel} aria-label="Cancel">
			<Icon name="x" />
		</button>
	</div>

	{#if error}<div class="alert alert-error">{error}</div>{/if}

	<label class="check">
		<input type="checkbox" name="isOriginal" bind:checked={isOriginal} />
		<span>This is the hardware already on the wall (not a replacement)</span>
	</label>

	<div class="form-grid">
		<div class="field">
			<label for="on-{boltId}">Date {isOriginal ? 'placed' : 'installed'}</label>
			<input
				id="on-{boltId}"
				name="installedOn"
				type="date"
				value={todayIso()}
				max={todayIso()}
				required
			/>
		</div>
		<div class="field">
			<label for="brand-{boltId}">Brand</label>
			<input
				id="brand-{boltId}"
				name="brand"
				type="text"
				list="brands"
				placeholder="Fixe, Petzl, Climbing Taiwan…"
				maxlength="80"
			/>
			<datalist id="brands">
				<option value="Fixe"></option>
				<option value="Petzl"></option>
				<option value="Climbing Taiwan"></option>
				<option value="Bolt Products"></option>
				<option value="Raumer"></option>
				<option value="Powers"></option>
				<option value="Hilti"></option>
			</datalist>
		</div>
		<div class="field">
			<label for="model-{boltId}">Model</label>
			<input
				id="model-{boltId}"
				name="model"
				type="text"
				maxlength="120"
				placeholder={isAnchor ? 'Rap ring anchor, chain + ring' : '10 mm glue-in staple'}
			/>
		</div>
		<div class="field">
			<label for="steel-{boltId}">Steel</label>
			<select id="steel-{boltId}" name="steelGrade">
				{#each STEEL_GRADES as s (s)}
					<option value={s} selected={s === '316'}>{STEEL_LABELS[s]}</option>
				{/each}
			</select>
		</div>
		<div class="field">
			<label for="method-{boltId}">Type</label>
			<select id="method-{boltId}" name="method">
				{#each METHODS as m (m)}
					<option value={m} selected={m === 'glue-in'}>{METHOD_LABELS[m]}</option>
				{/each}
			</select>
		</div>
		<div class="field">
			<label for="dia-{boltId}">Diameter (mm)</label>
			<input
				id="dia-{boltId}"
				name="diameterMm"
				type="number"
				min="6"
				max="20"
				step="0.5"
				placeholder="10"
			/>
		</div>
		<div class="field">
			<label for="len-{boltId}">Length (mm)</label>
			<input
				id="len-{boltId}"
				name="lengthMm"
				type="number"
				min="30"
				max="300"
				step="1"
				placeholder="100"
			/>
		</div>
	</div>

	{#if !isOriginal}
		<div class="form-grid">
			<div class="field">
				<label for="removed-{boltId}">Hardware removed</label>
				<input
					id="removed-{boltId}"
					name="removedHardware"
					type="text"
					maxlength="300"
					placeholder="3/8&quot; plated SMC hanger, 1991"
				/>
			</div>
			<div class="field">
				<label for="fund-{boltId}">Funding source</label>
				<input
					id="fund-{boltId}"
					name="fundingSource"
					type="text"
					list="funding"
					maxlength="120"
					placeholder="Anchor Replacement Fund 2026"
				/>
				<datalist id="funding">
					{#each fundingSources as f (f)}<option value={f}></option>{/each}
				</datalist>
			</div>
			<div class="field">
				<label for="hours-{boltId}">Volunteer hours</label>
				<input
					id="hours-{boltId}"
					name="volunteerHours"
					type="number"
					min="0"
					max="1000"
					step="0.25"
				/>
			</div>
			<div class="field">
				<label for="cost-{boltId}">Hardware cost ($)</label>
				<input id="cost-{boltId}" name="cost" type="text" inputmode="decimal" placeholder="18.50" />
			</div>
		</div>
		<div class="field">
			<label for="crew-{boltId}">Crew</label>
			<input
				id="crew-{boltId}"
				name="crew"
				type="text"
				maxlength="300"
				placeholder="Ana, Ben and Cy"
			/>
		</div>
	{/if}

	<div class="field">
		<label for="notes-{boltId}">Notes</label>
		<textarea
			id="notes-{boltId}"
			name="notes"
			maxlength="2000"
			placeholder="Old hole patched with epoxy and rock dust; new hole 15 cm left."></textarea>
	</div>

	<div class="field">
		<label for="iphoto-{boltId}">Photo</label>
		<label class="photo-drop" for="iphoto-{boltId}">
			{#if preview}
				<img src={preview} alt="New hardware" />
			{:else}
				<Icon name="camera" size={22} /> <span>Photo of the new hardware</span>
			{/if}
		</label>
		<input
			id="iphoto-{boltId}"
			class="sr-only"
			type="file"
			name="photo"
			accept="image/*"
			capture="environment"
			onchange={onPhoto}
		/>
	</div>

	<div class="row">
		<button class="btn btn-dark" type="submit" disabled={busy}>
			<Icon name="wrench" />
			{busy ? 'Saving…' : isOriginal ? 'Save record' : 'Log replacement'}
		</button>
		<button class="btn" type="button" onclick={oncancel}>Cancel</button>
	</div>
	{#if !isOriginal}
		<p class="tiny muted">Logging a replacement closes the open reports on this bolt.</p>
	{/if}
</form>

<style>
	.install {
		border-top: 1px solid var(--line);
		padding-top: 14px;
		margin-top: 14px;
	}

	.check {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 500;
		margin-bottom: 12px;
	}

	.photo-drop {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		min-height: 80px;
		border: 1.5px dashed var(--line-strong);
		border-radius: 12px;
		color: var(--muted);
		cursor: pointer;
		font-weight: 600;
		overflow: hidden;
		background: var(--chalk);
	}

	.photo-drop img {
		max-height: 200px;
		width: 100%;
		object-fit: cover;
	}
</style>
