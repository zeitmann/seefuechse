import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

// Versionsnummer aus package.json – wird beim Build fest eingesetzt und in der
// App angezeigt (siehe AppVersion.svelte, CHANGELOG.md).
const { version } = pkg;

export default defineConfig({
	plugins: [sveltekit()],
	define: {
		__APP_VERSION__: JSON.stringify(version)
	}
});
