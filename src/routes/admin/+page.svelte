<script lang="ts">
	import { onMount } from 'svelte';
	import { supabase } from '$lib/supabase';
	import { playSuccess, playError, playWarning } from '$lib/sounds';
	import type { Ticket } from '$lib/supabase';
	import Papa from 'papaparse';

	let tickets: Ticket[] = $state([]);
	let loading = $state(true);
	let searchQuery = $state('');
	let importStatus = $state('');
	let importing = $state(false);
	let totalCount = $derived(tickets.length);
	let usedCount = $derived(tickets.filter((t) => t.used).length);
	let lookupCode = $state('');
	let lookupResult: Ticket | null = $state(null);
	let lookupError = $state('');
	let dragOver = $state(false);

	const filtered = $derived(
		searchQuery.trim()
			? tickets.filter(
					(t) =>
						t.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
						(t.holder_name ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
						(t.ticket_type ?? '').toLowerCase().includes(searchQuery.toLowerCase())
				)
			: tickets
	);

	onMount(() => {
		loadTickets();

		// Subscribe to real-time updates
		const channel = supabase
			.channel('tickets-changes')
			.on('postgres_changes', { event: '*', schema: 'public', table: 'tickets' }, () => {
				loadTickets();
			})
			.subscribe();

		return () => {
			supabase.removeChannel(channel);
		};
	});

	async function loadTickets() {
		loading = true;
		const { data, error } = await supabase
			.from('tickets')
			.select('*')
			.order('created_at', { ascending: false });
		if (!error && data) {
			tickets = data as Ticket[];
		}
		loading = false;
	}

	function handleDragOver(e: DragEvent) {
		e.preventDefault();
		dragOver = true;
	}

	function handleDragLeave() {
		dragOver = false;
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		dragOver = false;
		const file = e.dataTransfer?.files[0];
		if (file) processCSV(file);
	}

	function handleFileInput(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (file) processCSV(file);
		input.value = '';
	}

	function processCSV(file: File) {
		importing = true;
		importStatus = 'Parsing CSV…';

		Papa.parse(file, {
			header: true,
			skipEmptyLines: true,
			complete: async (results) => {
				const rows = results.data as Record<string, string>[];
				if (!rows.length) {
					importStatus = '⚠️ CSV appears empty.';
					importing = false;
					return;
				}

				// Map CSV fields → ticket fields
				const inserts = rows.map((row) => ({
					code: row['code'] ?? row['Code'] ?? row['qr_code'] ?? '',
					holder_name: row['holder_name'] ?? row['Holder Name'] ?? row['name'] ?? null,
					ticket_type: row['ticket_type'] ?? row['Ticket Type'] ?? row['type'] ?? 'general'
				})).filter((r) => r.code);

				importStatus = `Importing ${inserts.length} tickets…`;

				const { error } = await supabase
					.from('tickets')
					.upsert(inserts, { onConflict: 'code' });

				if (error) {
					importStatus = `❌ Import failed: ${error.message}`;
				} else {
					importStatus = `✅ Imported ${inserts.length} tickets successfully!`;
					await loadTickets();
				}
				importing = false;
			},
			error: (err) => {
				importStatus = `❌ Parse error: ${err.message}`;
				importing = false;
			}
		});
	}

	async function lookupTicket() {
		lookupError = '';
		lookupResult = null;
		if (!lookupCode.trim()) return;

		const { data, error } = await supabase
			.from('tickets')
			.select('*')
			.eq('code', lookupCode.trim())
			.single();

		if (error || !data) {
			lookupError = 'Ticket not found.';
		} else {
			lookupResult = data as Ticket;
		}
	}

	function testSounds() {
		playSuccess();
		setTimeout(playWarning, 800);
		setTimeout(playError, 1700);
	}

	function formatDate(iso: string | null) {
		if (!iso) return '—';
		return new Date(iso).toLocaleString();
	}
</script>

<div class="admin-page">
	<header class="page-header">
		<div class="header-main">
			<h1 class="page-title">Management Dashboard</h1>
			<button class="btn btn-outline" onclick={testSounds}>
				Test Audio Signals
			</button>
		</div>
		<p class="page-desc">System Node: Primary // Admin Access Active</p>
	</header>

	<!-- Stats Grid -->
	<div class="stats-grid">
		<div class="stat-card card">
			<span class="stat-label">Total Records</span>
			<span class="stat-value">{totalCount}</span>
		</div>
		<div class="stat-card card success">
			<span class="stat-label">Checked In</span>
			<span class="stat-value">{usedCount}</span>
		</div>
		<div class="stat-card card warning">
			<span class="stat-label">Pending</span>
			<span class="stat-value">{totalCount - usedCount}</span>
		</div>
		<div class="stat-card card info">
			<span class="stat-label">Attendance</span>
			<span class="stat-value">{totalCount ? Math.round((usedCount / totalCount) * 100) : 0}%</span>
		</div>
	</div>

	<div class="admin-grid">
		<!-- Sidebar: Actions -->
		<aside class="sidebar">
			<section class="card action-section">
				<h2 class="card-title">Bulk Import</h2>
				<p class="card-desc">Upload a CSV file with a "code" column.</p>
				
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div
					class="dropzone"
					class:drag-over={dragOver}
					ondragover={handleDragOver}
					ondragleave={handleDragLeave}
					ondrop={handleDrop}
					role="button"
					tabindex="0"
					onkeydown={(e) => e.key === 'Enter' && document.getElementById('csv-input')?.click()}
					onclick={() => document.getElementById('csv-input')?.click()}
				>
					<span class="drop-icon">{importing ? '...' : '+'}</span>
					<span class="drop-text">{importing ? importStatus : 'Click to Upload CSV'}</span>
					<input
						id="csv-input"
						type="file"
						accept=".csv"
						style="display:none"
						onchange={handleFileInput}
					/>
				</div>

				{#if importStatus && !importing}
					<div class="status-msg" class:success={importStatus.startsWith('✅')} class:error={importStatus.startsWith('❌')}>
						{importStatus}
					</div>
				{/if}
			</section>

			<section class="card action-section">
				<h2 class="card-title">Manual Lookup</h2>
				<div class="lookup-form">
					<input
						class="form-input"
						type="text"
						placeholder="Search code..."
						bind:value={lookupCode}
						onkeydown={(e) => e.key === 'Enter' && lookupTicket()}
					/>
					<button class="btn btn-primary" onclick={lookupTicket}>Search</button>
				</div>

				{#if lookupError}
					<div class="status-msg error">Entry not found</div>
				{/if}

				{#if lookupResult}
					<div class="lookup-result card" class:used={lookupResult.used}>
						<div class="result-header">
							<span class="result-badge">{lookupResult.used ? 'Already Used' : 'Valid Entry'}</span>
						</div>
						<div class="result-body">
							<p><strong>Code:</strong> {lookupResult.code}</p>
							<p><strong>Name:</strong> {lookupResult.holder_name || 'Anonymous'}</p>
							<p><strong>Type:</strong> <span class="uppercase">{lookupResult.ticket_type}</span></p>
						</div>
					</div>
				{/if}
			</section>
		</aside>

		<!-- Main: Table -->
		<section class="card main-table-section">
			<div class="table-header">
				<h2 class="card-title">Attendee Registry</h2>
				<div class="search-wrapper">
					<input
						class="form-input search"
						type="search"
						placeholder="Filter attendees..."
						bind:value={searchQuery}
					/>
				</div>
			</div>

			<div class="table-wrap">
				{#if loading}
					<div class="table-status">Loading registry data...</div>
				{:else if filtered.length === 0}
					<div class="table-status">No attendees found.</div>
				{:else}
					<table class="data-table">
						<thead>
							<tr>
								<th>ID Code</th>
								<th>Attendee Name</th>
								<th>Classification</th>
								<th>Status</th>
								<th>Activity Log</th>
							</tr>
						</thead>
						<tbody>
							{#each filtered as ticket (ticket.id)}
								<tr class:row-used={ticket.used}>
									<td class="font-mono">{ticket.code}</td>
									<td>{ticket.holder_name || '—'}</td>
									<td><span class="class-badge">{ticket.ticket_type}</span></td>
									<td>
										<span class="status-indicator" class:valid={!ticket.used} class:used={ticket.used}>
											{ticket.used ? 'Inactive' : 'Active'}
										</span>
									</td>
									<td class="timestamp">{formatDate(ticket.used_at)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{/if}
			</div>
		</section>
	</div>
</div>

<style>
	.admin-page {
		display: flex;
		flex-direction: column;
		gap: 2rem;
	}

	.page-header {
		margin-bottom: 0.5rem;
	}

	.header-main {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.5rem;
	}

	.page-title {
		font-size: 1.875rem;
		font-weight: 800;
		color: var(--text-main);
	}

	.page-desc {
		font-size: 0.875rem;
		color: var(--text-muted);
	}

	/* Stats */
	.stats-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 1rem;
	}

	@media (min-width: 768px) {
		.stats-grid { grid-template-columns: repeat(4, 1fr); }
	}

	.stat-card {
		padding: 1.25rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.stat-label {
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.025em;
		color: var(--text-muted);
	}

	.stat-value {
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--text-main);
	}

	.stat-card.success { border-left: 4px solid var(--success); }
	.stat-card.warning { border-left: 4px solid var(--warning); }
	.stat-card.info { border-left: 4px solid var(--accent); }

	/* Grid Layout */
	.admin-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1.5rem;
		align-items: start;
	}

	@media (min-width: 1024px) {
		.admin-grid { grid-template-columns: 320px 1fr; }
	}

	.sidebar {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.action-section {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.card-title {
		font-size: 1rem;
		font-weight: 700;
		color: var(--text-main);
	}

	.card-desc {
		font-size: 0.75rem;
		color: var(--text-muted);
	}

	/* Components */
	.form-input {
		width: 100%;
		padding: 0.625rem 0.875rem;
		background: #f1f5f9;
		border: 1px solid var(--border);
		border-radius: 8px;
		font-family: inherit;
		font-size: 0.875rem;
		outline: none;
		transition: all 0.2s;
	}

	.form-input:focus {
		background: #fff;
		border-color: var(--accent);
		box-shadow: 0 0 0 3px rgb(99 102 241 / 0.1);
	}

	.dropzone {
		border: 2px dashed var(--border);
		border-radius: 10px;
		padding: 2rem 1rem;
		text-align: center;
		cursor: pointer;
		transition: all 0.2s;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.dropzone:hover, .dropzone.drag-over {
		border-color: var(--accent);
		background: rgb(99 102 241 / 0.05);
	}

	.drop-icon { font-size: 1.5rem; color: var(--text-muted); }
	.drop-text { font-size: 0.875rem; color: var(--text-muted); font-weight: 500; }

	.lookup-form {
		display: flex;
		gap: 0.5rem;
	}

	.status-msg {
		font-size: 0.75rem;
		font-weight: 600;
		padding: 0.75rem;
		border-radius: 8px;
	}

	.status-msg.success { background: #ecfdf5; color: var(--success); }
	.status-msg.error { background: #fef2f2; color: var(--error); }

	.lookup-result {
		padding: 1rem;
		border-left: 3px solid var(--success);
		background: #f8fafc;
	}

	.lookup-result.used { border-color: var(--warning); }

	.result-badge { font-size: 0.75rem; font-weight: 700; }
	.result-body { font-size: 0.875rem; margin-top: 0.5rem; display: flex; flex-direction: column; gap: 0.25rem; }

	/* Main Table */
	.main-table-section {
		padding: 0;
		overflow: hidden;
	}

	.table-header {
		padding: 1.5rem;
		border-bottom: 1px solid var(--border);
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.search-wrapper { max-width: 250px; flex: 1; }

	.table-wrap {
		overflow-x: auto;
	}

	.data-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.875rem;
		text-align: left;
	}

	.data-table th {
		background: #f8fafc;
		padding: 0.75rem 1.5rem;
		font-weight: 600;
		color: var(--text-muted);
		border-bottom: 1px solid var(--border);
	}

	.data-table td {
		padding: 1rem 1.5rem;
		border-bottom: 1px solid var(--border);
	}

	.data-table tr:hover {
		background: #f1f5f9;
	}

	.data-table tr.row-used {
		background: #fafbfc;
		opacity: 0.6;
	}

	.font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 0.8rem; }
	
	.class-badge {
		background: #eef2ff;
		color: var(--accent);
		padding: 0.25rem 0.5rem;
		border-radius: 4px;
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: capitalize;
	}

	.status-indicator {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.75rem;
		font-weight: 600;
	}

	.status-indicator::before {
		content: '';
		width: 6px;
		height: 6px;
		border-radius: 50%;
	}

	.status-indicator.valid { color: var(--success); }
	.status-indicator.valid::before { background: var(--success); }

	.status-indicator.used { color: var(--warning); }
	.status-indicator.used::before { background: var(--warning); }

	.timestamp { color: var(--text-muted); font-size: 0.75rem; }

	.table-status {
		padding: 3rem;
		text-align: center;
		color: var(--text-muted);
	}
</style>


