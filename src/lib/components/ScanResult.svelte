<script lang="ts">
	interface Props {
		status: 'valid' | 'used' | 'invalid' | null;
		holderName?: string | null;
		ticketType?: string | null;
		usedAt?: string | null;
	}

	let { status, holderName, ticketType, usedAt }: Props = $props();

	const config = $derived(
		status === 'valid'
			? {
					title: 'Access Granted',
					icon: '✓',
					color: 'var(--success)',
					bg: 'rgb(16 185 129 / 0.1)'
				}
			: status === 'used'
				? {
						title: 'Already Used',
						icon: '!',
						color: 'var(--warning)',
						bg: 'rgb(245 158, 11 / 0.1)'
					}
				: {
						title: 'Invalid Ticket',
						icon: '✕',
						color: 'var(--error)',
						bg: 'rgb(239 68 68 / 0.1)'
					}
	);
</script>

{#if status}
	<div class="result-overlay">
		<div class="result-card card animate-in" style="--accent: {config.color}">
			<div class="icon-circle" style="background: {config.bg}">
				{config.icon}
			</div>
			
			<h2 class="result-title">{config.title}</h2>
			
			<div class="result-details">
				{#if holderName}
					<div class="detail-row">
						<span class="label">Attendee</span>
						<span class="value">{holderName}</span>
					</div>
				{/if}
				{#if ticketType}
					<div class="detail-row">
						<span class="label">Ticket Type</span>
						<span class="value uppercase">{ticketType}</span>
					</div>
				{/if}
				{#if status === 'used' && usedAt}
					<div class="detail-row alert">
						<span class="label">Used At</span>
						<span class="value">{new Date(usedAt).toLocaleTimeString()}</span>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.result-overlay {
		position: fixed;
		inset: 0;
		z-index: 1000;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(15, 23, 42, 0.4);
		backdrop-filter: blur(8px);
	}

	.result-card {
		width: 90%;
		max-width: 360px;
		text-align: center;
		padding: 2.5rem 2rem;
		border-top: 4px solid var(--accent);
	}

	.animate-in {
		animation: popIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
	}

	@keyframes popIn {
		from { opacity: 0; transform: scale(0.9) translateY(20px); }
		to { opacity: 1; transform: scale(1) translateY(0); }
	}

	.icon-circle {
		width: 4rem;
		height: 4rem;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		margin: 0 auto 1.5rem;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--accent);
	}

	.result-title {
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--text-main);
		margin-bottom: 2rem;
	}

	.result-details {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		text-align: left;
	}

	.detail-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-bottom: 0.75rem;
		border-bottom: 1px solid var(--border);
	}

	.detail-row:last-child {
		border-bottom: none;
	}

	.detail-row.alert {
		color: var(--error);
	}

	.label {
		font-size: 0.75rem;
		color: var(--text-muted);
		font-weight: 500;
	}

	.value {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text-main);
	}

	.detail-row.alert .value {
		color: var(--error);
	}
</style>


