<script lang="ts">
	// Zeigt die aktuelle App-Version (aus package.json), damit Tester melden
	// können, welchen Stand sie sehen. Änderungen stehen in CHANGELOG.md.
	const version = __APP_VERSION__;
</script>

<p class="app-version">Seefüchse-App v{version}</p>

<style>
	.app-version {
		margin: 8px 0 0;
		text-align: center;
		font-family: var(--font-mono);
		font-size: 11px;
		color: var(--color-text-muted);
	}
</style>
