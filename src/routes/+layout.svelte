<script lang="ts">
	import { page } from '$app/stores';
	import './layout.css';

	let { children } = $props();

	const isActive = (path: string) => $page.url.pathname === path;
</script>

<svelte:head>
	<title>Ticket Scanner</title>
</svelte:head>

<div class="app-shell">
	<!-- Clean Header -->
	<header class="header">
		<div class="header-content container">
			<div class="brand">
				<span class="brand-name">TicketScan</span>
			</div>
			
			<nav class="nav">
				<a href="/" class="nav-link" class:active={isActive('/')}>
					Scanner
				</a>
				<a href="/admin" class="nav-link" class:active={isActive('/admin')}>
					Admin
				</a>
			</nav>
		</div>
	</header>

	<!-- Main Content Area -->
	<main class="main-content container">
		{@render children()}
	</main>
</div>

<style>
	.app-shell {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
	}

	.header {
		background: var(--bg-card);
		border-bottom: 1px solid var(--border);
		position: sticky;
		top: 0;
		z-index: 50;
		box-shadow: var(--shadow-sm);
	}

	.header-content {
		height: 64px;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.brand-name {
		font-size: 1.25rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--accent);
	}

	.nav {
		display: flex;
		gap: 0.5rem;
	}

	.nav-link {
		text-decoration: none;
		color: var(--text-muted);
		font-size: 0.875rem;
		font-weight: 600;
		padding: 0.5rem 1rem;
		border-radius: 6px;
		transition: all 0.2s;
	}

	.nav-link:hover {
		color: var(--text-main);
		background: #f1f5f9;
	}

	.nav-link.active {
		color: var(--accent);
		background: rgb(99 102 241 / 0.1);
	}

	.main-content {
		flex: 1;
		padding-top: 2rem;
		padding-bottom: 4rem;
	}
</style>


