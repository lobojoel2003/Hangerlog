<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';

	let { form } = $props();
	let next = $derived(page.url.searchParams.get('next') ?? '/');
</script>

<svelte:head><title>Sign in · Hangerlog</title></svelte:head>

<div class="auth">
	<div class="card card-pad">
		<div class="row brand">
			<Logo size={36} />
			<h1>Sign in</h1>
		</div>
		<p class="muted small">Climbers can report bolts. Rebolters log new hardware.</p>
		{#if form?.error}<div class="alert alert-error" role="alert">{form.error}</div>{/if}
		<form method="POST" action="?next={encodeURIComponent(next)}">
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
				<label for="password">Password</label>
				<input
					id="password"
					name="password"
					type="password"
					autocomplete="current-password"
					required
				/>
			</div>
			<button class="btn btn-primary btn-block">Sign in</button>
		</form>
		<p class="small muted foot">
			New here? <a href="/signup?next={encodeURIComponent(next)}">Create an account</a>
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
