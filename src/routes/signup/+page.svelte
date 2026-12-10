<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';

	let { data, form } = $props();
	let next = $derived(page.url.searchParams.get('next') ?? '/');
</script>

<svelte:head><title>Create account · Hangerlog</title></svelte:head>

<div class="auth">
	<div class="card card-pad">
		<div class="row brand">
			<Logo size={36} />
			<h1>Create account</h1>
		</div>
		{#if data.firstUser}
			<div class="alert alert-info">
				This is a fresh install. The first account becomes the admin.
			</div>
		{:else}
			<p class="muted small">
				New accounts can report bolts. An admin can make you a rebolter or steward.
			</p>
		{/if}
		{#if form?.error}<div class="alert alert-error" role="alert">{form.error}</div>{/if}
		<form method="POST" action="?next={encodeURIComponent(next)}">
			<div class="field">
				<label for="name">Display name</label>
				<input
					id="name"
					name="name"
					type="text"
					autocomplete="nickname"
					required
					minlength="2"
					maxlength="60"
					defaultValue={form?.name ?? ''}
				/>
			</div>
			<div class="field">
				<label for="email">Email</label>
				<input
					id="email"
					name="email"
					type="email"
					autocomplete="email"
					required
					defaultValue={form?.email ?? ''}
				/>
			</div>
			<div class="field">
				<label for="password">
					Password <span class="hint">({data.minLength}+ characters)</span>
				</label>
				<input
					id="password"
					name="password"
					type="password"
					autocomplete="new-password"
					required
					minlength={data.minLength}
				/>
			</div>
			<button class="btn btn-primary btn-block">Create account</button>
		</form>
		<p class="small muted foot">
			Have an account? <a href="/login?next={encodeURIComponent(next)}">Sign in</a>
		</p>
	</div>
</div>

<style>
	.auth {
		max-width: 420px;
		margin: 56px auto 0;
		padding: 0 16px;
	}

	.brand h1 {
		margin: 0;
	}

	.foot {
		margin: 14px 0 0;
	}
</style>
