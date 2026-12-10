<script lang="ts">
	import { ISSUES, ISSUE_INFO, SEVERITY_INFO, type Issue, type Severity } from '#lib/domain.ts';
	import { compressOrOriginal } from '#lib/image.ts';
	import { queueReport, reportFormData, reportUrl } from '#lib/offline/outbox.ts';
	import {
		connectivity,
		refreshQueued,
		requestBackgroundSync
	} from '#lib/offline/status.svelte.ts';
	import { todayIso } from '#lib/format.ts';
	import Icon from './Icon.svelte';

	let {
		boltId,
		boltLabel,
		context,
		isGuest,
		oncancel,
		ondone
	}: {
		boltId: string;
		boltLabel: string;
		/** e.g. "Tamarack Wall · Rust Never Sleeps" — shown in the outbox */
		context: string;
		isGuest: boolean;
		oncancel: () => void;
		ondone: (outcome: 'sent' | 'queued') => void;
	} = $props();

	const problemIssues = ISSUES.filter((i) => i !== 'ok');
	let issue = $state<Issue>('spinner');
	let severity = $state<Severity>(ISSUE_INFO.spinner.defaultSeverity);
	let note = $state('');
	let observedOn = $state(todayIso());
	let reporterName = $state('');
	let photo = $state<{ blob: Blob; width: number | null; height: number | null } | null>(null);
	let preview = $state<string | null>(null);
	let busy = $state(false);
	let errorMsg = $state('');

	function pickIssue(i: Issue) {
		issue = i;
		severity = ISSUE_INFO[i].defaultSeverity;
	}

	async function onPhoto(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const f = input.files?.[0];
		if (preview) URL.revokeObjectURL(preview);
		photo = null;
		preview = null;
		if (!f) return;
		photo = await compressOrOriginal(f);
		preview = URL.createObjectURL(photo.blob);
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		errorMsg = '';
		busy = true;
		const fields: Record<string, string> = {
			issue,
			severity: String(severity),
			note,
			observedOn
		};
		if (isGuest && reporterName) fields.reporterName = reporterName;
		if (photo?.width) fields.photoWidth = String(photo.width);
		if (photo?.height) fields.photoHeight = String(photo.height);
		const clientId = crypto.randomUUID();
		const queued = {
			clientId,
			boltId,
			label: `${context} · ${boltLabel}`,
			fields,
			photo: photo?.blob
		};

		const enqueue = async () => {
			await queueReport(queued);
			await refreshQueued();
			await requestBackgroundSync();
			ondone('queued');
		};

		try {
			if (!navigator.onLine) {
				await enqueue();
				return;
			}
			let res: Response;
			try {
				res = await fetch(reportUrl(boltId), {
					method: 'POST',
					body: reportFormData(queued),
					headers: { accept: 'application/json' }
				});
			} catch {
				await enqueue();
				return;
			}
			if (res.ok) {
				ondone('sent');
			} else if (res.status >= 500) {
				await enqueue();
			} else {
				const body = (await res.json().catch(() => null)) as { message?: string } | null;
				errorMsg = body?.message ?? `Could not send the report (${res.status})`;
			}
		} finally {
			busy = false;
		}
	}
</script>

<form class="report" onsubmit={submit}>
	<div class="spread">
		<h3>Report a problem with {boltLabel.toLowerCase()}</h3>
		<button type="button" class="btn btn-ghost btn-sm" onclick={oncancel} aria-label="Cancel">
			<Icon name="x" />
		</button>
	</div>

	{#if errorMsg}<div class="alert alert-error">{errorMsg}</div>{/if}
	{#if !connectivity.online}
		<div class="alert alert-info">
			You're offline. The report stays on this phone and sends itself when you have signal.
		</div>
	{/if}

	<fieldset>
		<legend>What's wrong?</legend>
		<div class="chips">
			{#each problemIssues as i (i)}
				<label class="chip" class:on={issue === i}>
					<input
						type="radio"
						name="issue"
						value={i}
						checked={issue === i}
						onchange={() => pickIssue(i)}
					/>
					<strong>{ISSUE_INFO[i].label}</strong>
					<span>{ISSUE_INFO[i].hint}</span>
				</label>
			{/each}
		</div>
	</fieldset>

	<fieldset>
		<legend>How serious?</legend>
		<div class="sev" role="radiogroup">
			{#each [1, 2, 3, 4] as const as s (s)}
				<label class="sev-{s}" class:on={severity === s}>
					<input
						type="radio"
						name="severity"
						value={s}
						checked={severity === s}
						onchange={() => (severity = s)}
					/>
					<strong>{SEVERITY_INFO[s].label}</strong>
					<span>{SEVERITY_INFO[s].hint}</span>
				</label>
			{/each}
		</div>
	</fieldset>

	<div class="field">
		<label for="photo-{boltId}">Photo <span class="hint">(strongly recommended)</span></label>
		<label class="photo-drop" for="photo-{boltId}">
			{#if preview}
				<img src={preview} alt="Selected bolt" />
			{:else}
				<Icon name="camera" size={22} />
				<span>Take or choose a photo</span>
			{/if}
		</label>
		<input
			id="photo-{boltId}"
			class="sr-only"
			type="file"
			accept="image/*"
			capture="environment"
			onchange={onPhoto}
		/>
	</div>

	<div class="field">
		<label for="note-{boltId}">Notes <span class="hint">(what you saw, how it moved)</span></label>
		<textarea
			id="note-{boltId}"
			bind:value={note}
			maxlength="2000"
			placeholder="Hanger spins a quarter turn by hand; rust streak below."></textarea>
	</div>

	<div class="form-grid">
		<div class="field">
			<label for="date-{boltId}">Seen on</label>
			<input id="date-{boltId}" type="date" bind:value={observedOn} max={todayIso()} required />
		</div>
		{#if isGuest}
			<div class="field">
				<label for="name-{boltId}">Your name <span class="hint">(optional)</span></label>
				<input
					id="name-{boltId}"
					type="text"
					bind:value={reporterName}
					maxlength="80"
					autocomplete="name"
				/>
			</div>
		{/if}
	</div>

	<div class="row">
		<button class="btn btn-primary" type="submit" disabled={busy}>
			<Icon name="alert" />
			{busy ? 'Sending…' : connectivity.online ? 'Send report' : 'Save report'}
		</button>
		<button class="btn" type="button" onclick={oncancel}>Cancel</button>
	</div>
</form>

<style>
	.report {
		border-top: 1px solid var(--line);
		padding-top: 14px;
		margin-top: 14px;
	}

	.chips {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 8px;
	}

	.chip,
	.sev label {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 9px 11px;
		border: 1.5px solid var(--line-strong);
		border-radius: 11px;
		cursor: pointer;
		font-weight: 400;
		margin: 0;
		background: white;
	}

	.chip input,
	.sev input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.chip strong,
	.sev strong {
		font-size: 0.88rem;
	}

	.chip span,
	.sev span {
		font-size: 0.74rem;
		color: var(--muted);
		line-height: 1.3;
	}

	.chip.on {
		border-color: var(--accent);
		background: var(--accent-soft);
	}

	.chip:has(input:focus-visible),
	.sev label:has(input:focus-visible) {
		outline: 3px solid var(--accent-soft);
	}

	.sev {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
	}

	.sev label.on.sev-1 {
		border-color: var(--watch);
		background: var(--watch-soft);
	}

	.sev label.on.sev-2 {
		border-color: var(--replace);
		background: var(--replace-soft);
	}

	.sev label.on.sev-3,
	.sev label.on.sev-4 {
		border-color: var(--urgent);
		background: var(--urgent-soft);
	}

	.photo-drop {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		min-height: 88px;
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

	@media (max-width: 560px) {
		.sev {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.chips {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 6px;
		}

		.chip,
		.sev label {
			padding: 7px 9px;
		}

		.chip span,
		.sev span {
			font-size: 0.7rem;
		}
	}
</style>
