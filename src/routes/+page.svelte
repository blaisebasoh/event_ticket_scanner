<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { supabase } from '$lib/supabase';
	import { playSuccess, playError, playWarning } from '$lib/sounds';
	import ScanResult from '$lib/components/ScanResult.svelte';

	type ScanStatus = 'valid' | 'used' | 'invalid' | null;

	let scannerEl: HTMLDivElement;
	let scanner: unknown = null;
	let scanStatus: ScanStatus = $state(null);
	let holderName: string | null = $state(null);
	let ticketType: string | null = $state(null);
	let usedAt: string | null = $state(null);
	let cooldown = false;
	let overlayTimer: ReturnType<typeof setTimeout>;
	let scannerStarted = $state(false);
	let cameraError = $state('');

	async function handleScan(decodedText: string) {
		if (cooldown) return;
		cooldown = true;

		clearTimeout(overlayTimer);

		// Look up the ticket
		const { data, error } = await supabase
			.from('tickets')
			.select('*')
			.eq('code', decodedText)
			.single();

		if (error || !data) {
			scanStatus = 'invalid';
			holderName = null;
			ticketType = null;
			usedAt = null;
			playError();
		} else if (data.used) {
			scanStatus = 'used';
			holderName = data.holder_name;
			ticketType = data.ticket_type;
			usedAt = data.used_at;
			playWarning();
		} else {
			// Mark as used
			const now = new Date().toISOString();
			await supabase
				.from('tickets')
				.update({ used: true, used_at: now })
				.eq('id', data.id);

			scanStatus = 'valid';
			holderName = data.holder_name;
			ticketType = data.ticket_type;
			usedAt = null;
			playSuccess();
		}

		overlayTimer = setTimeout(() => {
			scanStatus = null;
			cooldown = false;
		}, 1500);
	}

	async function startScanner() {
		cameraError = '';
		const { Html5Qrcode } = await import('html5-qrcode');
		scanner = new Html5Qrcode('qr-reader');

		try {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			await (scanner as any).start(
				{ facingMode: 'environment' },
				{
					fps: 10,
					qrbox: { width: 260, height: 260 },
					aspectRatio: 1.0
				},
				handleScan,
				() => {} // ignore decode errors
			);
			scannerStarted = true;
		} catch (err: unknown) {
			cameraError =
				err instanceof Error ? err.message : 'Camera not accessible. Please grant permission.';
		}
	}

	onMount(() => {
		startScanner();
	});

	onDestroy(async () => {
		clearTimeout(overlayTimer);
		if (scanner) {
			try {
				await (scanner as { stop: () => Promise<void> }).stop();
			} catch {
				/* ignore */
			}
		}
	});
</script>

<svelte:head>
	<title>AnimeScan — Ticket Scanner</title>
	<meta name="description" content="Real-time anime festival ticket scanner" />
</svelte:head>

<div class="scanner-page">
	<div class="page-header">
		<h1 class="page-title">Scan Ticket</h1>
		<p class="page-desc">Position the QR code within the frame below</p>
	</div>

	<div class="scanner-container card">
		<div class="scanner-viewport">
			<div id="qr-reader" bind:this={scannerEl}></div>

			{#if !scannerStarted && !cameraError}
				<div class="status-overlay">
					<div class="spinner"></div>
					<p>Initializing camera...</p>
				</div>
			{/if}

			{#if cameraError}
				<div class="status-overlay error">
					<span class="error-icon">!</span>
					<p>{cameraError}</p>
					<button class="btn btn-primary" onclick={startScanner}>Retry Access</button>
				</div>
			{/if}

			{#if scannerStarted}
				<div class="guide-box"></div>
			{/if}
		</div>
	</div>

	<div class="instruction-list">
		<div class="instruction-item">
			<span class="bullet">1</span>
			<span>Ensure the QR code is well-lit</span>
		</div>
		<div class="instruction-item">
			<span class="bullet">2</span>
			<span>Hold your phone steady</span>
		</div>
	</div>
</div>

<style>
	.scanner-page {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2rem;
	}

	.page-header {
		text-align: center;
	}

	.page-title {
		font-size: 1.875rem;
		font-weight: 800;
		color: var(--text-main);
		margin-bottom: 0.5rem;
	}

	.page-desc {
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	.scanner-container {
		width: 100%;
		max-width: 440px;
		padding: 0.75rem;
	}

	.scanner-viewport {
		position: relative;
		aspect-ratio: 1;
		background: #000;
		border-radius: 8px;
		overflow: hidden;
	}

	:global(#qr-reader) {
		width: 100% !important;
		height: 100% !important;
		border: none !important;
	}

	:global(#qr-reader video) {
		object-fit: cover !important;
	}

	/* Hide default UI */
	:global(#qr-reader__dashboard) { display: none !important; }

	.status-overlay {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		background: var(--bg-card);
		gap: 1rem;
		z-index: 10;
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	.status-overlay.error {
		color: var(--error);
		padding: 2rem;
		text-align: center;
	}

	.error-icon {
		font-size: 2.5rem;
		font-weight: 800;
		margin-bottom: 0.5rem;
	}

	.spinner {
		width: 2.5rem;
		height: 2.5rem;
		border: 3px solid var(--border);
		border-top-color: var(--accent);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}

	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	.guide-box {
		position: absolute;
		inset: 20%;
		border: 2px solid rgba(255, 255, 255, 0.4);
		border-radius: 12px;
		box-shadow: 0 0 0 100vmax rgba(0, 0, 0, 0.3);
		pointer-events: none;
		z-index: 5;
	}

	.instruction-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		width: 100%;
		max-width: 300px;
	}

	.instruction-item {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.875rem;
		color: var(--text-muted);
	}

	.bullet {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.25rem;
		height: 1.25rem;
		background: rgb(99 102 241 / 0.1);
		color: var(--accent);
		border-radius: 50%;
		font-weight: 700;
		font-size: 0.75rem;
	}
</style>


