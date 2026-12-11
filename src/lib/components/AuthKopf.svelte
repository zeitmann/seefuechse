<script lang="ts">
	// Gemeinsamer Kopf der Auth-Seiten (Login, Registrieren, Passwort) mit Fuchs-Logo.
	let { untertitel = 'Mitglieder-App' }: { untertitel?: string } = $props();
</script>

<div class="auth-header">
	<span class="auth-logo" aria-hidden="true">🦊</span>
	<h1 class="auth-title">Seefüchse</h1>
	<p class="auth-subtitle">{untertitel}</p>
</div>

<style>
	.auth-header {
		text-align: center;
	}

	.auth-logo {
		display: block;
		font-size: 40px;
		line-height: 1;
		margin-bottom: 8px;
	}

	.auth-title {
		margin: 0;
		font-size: 28px;
		font-weight: 800;
		color: var(--color-accent);
	}

	.auth-subtitle {
		margin: 4px 0 0;
		color: var(--color-text-muted);
		font-size: 14px;
	}
</style>
