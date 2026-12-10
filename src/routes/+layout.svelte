<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import OfflineBadge from '#lib/components/OfflineBadge.svelte';
	import { startOffline } from '#lib/offline/status.svelte.ts';
	import { PAGE_CACHE } from '#lib/offline/caches.ts';
	import { can, ROLE_LABELS } from '#lib/domain.ts';
	import { VERSION_LABEL, BUILD_DATE } from '#lib/version.ts';

	let { data, children } = $props();
	let menuOpen = $state(false);

	onMount(() => startOffline(() => refreshAll()));

	/** Pages cached for offline use show the signed-in view; drop them on sign-out. */
	function clearOfflinePages() {
		if ('caches' in window) caches.delete(PAGE_CACHE);
	}

	let nav = $derived(
		[
			{ href: '/', label: 'Health map', icon: 'map' as const, show: true },
			{ href: '/work', label: 'Work queue', icon: 'wrench' as const, show: true },
			{
				href: '/grant-report',
				label: 'Grant report',
				icon: 'file' as const,
				show: can(data.user?.role, 'view-grant-report')
			},
			{
				href: '/import',
				label: 'Import',
				icon: 'import' as const,
				show: can(data.user?.role, 'manage-crags')
			},
			{
				href: '/admin/users',
				label: 'People',
				icon: 'users' as const,
				show: can(data.user?.role, 'manage-users')
			},
			{ href: '/about', label: 'About', icon: 'info' as const, show: true }
		].filter((n) => n.show)
	);

	function active(href: string) {
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	}
</script>

<svelte:head>
	<title>Hangerlog</title>
</svelte:head>

<a class="skip" href="#main">Skip to content</a>

<header class="top no-print">
	<div class="container bar">
		<a class="brand" href="/" aria-label="Hangerlog home">
			<Logo size={32} />
			<span>Hangerlog</span>
		</a>

		<nav class="nav" class:open={menuOpen} aria-label="Main">
			{#each nav as n (n.href)}
				<a href={n.href} class:active={active(n.href)} onclick={() => (menuOpen = false)}>
					<Icon name={n.icon} size={16} />
					{n.label}
				</a>
			{/each}
		</nav>

		<div class="right">
			<OfflineBadge />
			{#if data.user}
				<details class="user">
					<summary>
						<span class="avatar" aria-hidden="true">
							{data.user.displayName.slice(0, 1).toUpperCase()}
						</span>
						<span class="sr-only">Account menu</span>
					</summary>
					<div class="menu card">
						<div class="who">
							<strong>{data.user.displayName}</strong>
							<span class="tiny muted">{ROLE_LABELS[data.user.role]}</span>
						</div>
						<form method="POST" action="/logout" onsubmit={clearOfflinePages}>
							<button class="btn btn-sm btn-block">
								<Icon name="logout" size={15} /> Sign out
							</button>
						</form>
					</div>
				</details>
			{:else}
				<a class="btn btn-sm signin" href="/login?next={encodeURIComponent(page.url.pathname)}">
					Sign in
				</a>
			{/if}
			<button
				class="hamburger"
				aria-label="Menu"
				aria-expanded={menuOpen}
				onclick={() => (menuOpen = !menuOpen)}
			>
				<Icon name={menuOpen ? 'x' : 'list'} size={22} />
			</button>
		</div>
	</div>
</header>

<main id="main">
	{@render children()}
</main>

<footer class="foot no-print">
	<div class="container spread">
		<div class="row">
			<Logo size={20} mono />
			<span>Hangerlog</span>
			<span class="muted">·</span>
			<span class="muted mono tiny" title="Built {BUILD_DATE}">{VERSION_LABEL}</span>
		</div>
		<div class="row small muted">
			<span>Code <a href="https://www.gnu.org/licenses/agpl-3.0.html">AGPL-3.0</a></span>
			<span>Bolt data <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></span>
			<a href="/api/export/bolts.geojson">GeoJSON</a>
			<a href="/api/export/bolts.csv">CSV</a>
			<a href="https://github.com/lobojoel2003/Hangerlog">Source</a>
		</div>
	</div>
</footer>

<style>
	.skip {
		position: absolute;
		left: -999px;
		top: 8px;
		z-index: 100;
		background: white;
		padding: 8px 12px;
		border-radius: 8px;
	}

	.skip:focus {
		left: 8px;
	}

	.top {
		position: sticky;
		top: 0;
		z-index: 20;
		background: var(--granite);
		color: white;
		box-shadow: 0 2px 12px rgb(0 0 0 / 18%);
	}

	.bar {
		display: flex;
		align-items: center;
		gap: 18px;
		min-height: var(--header-h);
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		color: white;
		font-weight: 800;
		font-size: 1.12rem;
		letter-spacing: -0.02em;
	}

	.brand:hover {
		text-decoration: none;
	}

	.nav {
		display: flex;
		gap: 2px;
		flex: 1;
	}

	.nav a {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		color: rgb(255 255 255 / 78%);
		padding: 8px 12px;
		border-radius: 99px;
		font-weight: 600;
		font-size: 0.9rem;
	}

	.nav a:hover {
		color: white;
		background: rgb(255 255 255 / 8%);
		text-decoration: none;
	}

	.nav a.active {
		color: white;
		background: rgb(255 255 255 / 14%);
	}

	.right {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-left: auto;
	}

	.signin {
		background: transparent;
		color: white;
		border-color: rgb(255 255 255 / 35%);
	}

	.signin:hover {
		background: rgb(255 255 255 / 10%);
		border-color: white;
	}

	.user {
		position: relative;
	}

	.user summary {
		list-style: none;
		cursor: pointer;
	}

	.user summary::-webkit-details-marker {
		display: none;
	}

	.avatar {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: var(--accent);
		color: white;
		font-weight: 800;
	}

	.menu {
		position: absolute;
		right: 0;
		top: 44px;
		width: 220px;
		padding: 12px;
		color: var(--ink);
		z-index: 30;
	}

	.who {
		display: flex;
		flex-direction: column;
		margin-bottom: 10px;
	}

	.hamburger {
		display: none;
		background: none;
		border: 0;
		color: white;
		padding: 6px;
		cursor: pointer;
	}

	main {
		min-height: calc(100vh - var(--header-h) - 80px);
		padding-bottom: 48px;
	}

	.foot {
		border-top: 1px solid var(--line);
		padding: 18px 0 26px;
		font-size: 0.88rem;
		background: var(--chalk);
	}

	@media (max-width: 920px) {
		.hamburger {
			display: inline-flex;
		}

		.nav {
			display: none;
			position: absolute;
			top: var(--header-h);
			left: 0;
			right: 0;
			flex-direction: column;
			background: var(--granite);
			padding: 8px 16px 16px;
			box-shadow: 0 12px 24px rgb(0 0 0 / 25%);
		}

		.nav.open {
			display: flex;
		}

		.nav a {
			padding: 12px;
			font-size: 1rem;
		}
	}
</style>
