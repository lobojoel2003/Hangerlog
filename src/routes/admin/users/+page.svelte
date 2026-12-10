<script lang="ts">
	import { enhance } from '$app/forms';
	import { stayOnPage } from '#lib/forms.ts';
	import { ROLES, ROLE_LABELS } from '#lib/domain.ts';
	import { formatDate } from '#lib/format.ts';

	let { data, form } = $props();
</script>

<svelte:head><title>People · Hangerlog</title></svelte:head>

<div class="container narrow">
	<header class="head">
		<p class="eyebrow">Admin</p>
		<h1>People</h1>
		<p class="muted small">
			<strong>Climbers</strong> report bolts. <strong>Rebolters</strong> also log hardware, trace
			topos and triage reports.
			<strong>Stewards</strong> add crags, import routes and run grant reports.
			<strong>Admins</strong> manage people.
		</p>
	</header>
	{#if form?.error}<div class="alert alert-error">{form.error}</div>{/if}
	<div class="card table-wrap">
		<table>
			<thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Role</th></tr></thead>
			<tbody>
				{#each data.users as u (u.id)}
					<tr>
						<td><strong>{u.displayName}</strong></td>
						<td class="small">{u.email}</td>
						<td class="small muted">{formatDate(u.createdAt)}</td>
						<td>
							<form method="POST" action="?/role" use:enhance={stayOnPage} class="row">
								<input type="hidden" name="userId" value={u.id} />
								<select
									name="role"
									aria-label="Role for {u.displayName}"
									onchange={(e) => e.currentTarget.form?.requestSubmit()}
								>
									{#each ROLES as r (r)}<option value={r} selected={r === u.role}>
											{ROLE_LABELS[r]}
										</option>{/each}
								</select>
							</form>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.narrow {
		max-width: 900px;
	}

	.head {
		padding: 26px 0 12px;
	}

	select {
		width: auto;
		min-height: 36px;
	}
</style>
