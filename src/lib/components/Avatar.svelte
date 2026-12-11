<script lang="ts">
	// Rundes Profilbild; ohne Bild (oder wenn es nicht lädt) die Initialen.
	import { initialen, profilbildUrl } from '$lib/profilbild';

	let {
		name,
		pfad = null,
		groesse = 28,
		hervorgehoben = false
	}: {
		name: string;
		pfad?: string | null;
		/** Durchmesser in px */
		groesse?: number;
		/** Farbverlauf statt neutralem Hintergrund (z. B. eigenes Profil) */
		hervorgehoben?: boolean;
	} = $props();

	const url = $derived(profilbildUrl(pfad));
	let ladefehler = $state(false);

	// Neues Bild → Fehlerzustand zurücksetzen
	$effect(() => {
		void url;
		ladefehler = false;
	});
</script>

<span
	class="avatar"
	class:hervorgehoben
	style:width="{groesse}px"
	style:height="{groesse}px"
	style:font-size="{Math.round(groesse * 0.36)}px"
	title={name}
>
	{#if url && !ladefehler}
		<img src={url} alt={name} width={groesse} height={groesse} onerror={() => (ladefehler = true)} />
	{:else}
		<span aria-label={name}>{initialen(name)}</span>
	{/if}
</span>

<style>
	.avatar {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: var(--radius-full);
		background-color: var(--color-surface);
		border: 1px solid var(--color-border);
		color: var(--color-text-muted);
		font-weight: 600;
		line-height: 1;
	}

	.avatar.hervorgehoben {
		background: linear-gradient(135deg, var(--color-accent), var(--color-warning));
		border: none;
		color: #fff;
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
</style>
