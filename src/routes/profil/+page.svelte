<script lang="ts">
	import { enhance } from '$app/forms';
	import Header from '$lib/components/Header.svelte';
	import Card from '$lib/components/Card.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import FehlerHinweis from '$lib/components/FehlerHinweis.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Kantenlänge des gespeicherten Bildes. Quadratisch zugeschnitten, als WebP –
	// so bleibt jedes Bild bei wenigen KB, egal wie groß das Handyfoto ist.
	const ZIEL_PX = 256;

	let dateiInput: HTMLInputElement | undefined = $state();
	let vorschauBlob: Blob | null = $state(null);
	let vorschauUrl: string | null = $state(null);
	let verarbeitet = $state(false);
	let laedt = $state(false);
	let lokalerFehler: string | null = $state(null);

	const fehler = $derived(lokalerFehler ?? form?.fehler ?? null);

	/** Schneidet die Bildmitte quadratisch zu und verkleinert auf ZIEL_PX. */
	async function verkleinern(datei: File): Promise<Blob> {
		const bitmap = await createImageBitmap(datei, { imageOrientation: 'from-image' });
		const seite = Math.min(bitmap.width, bitmap.height);
		const sx = (bitmap.width - seite) / 2;
		const sy = (bitmap.height - seite) / 2;

		const canvas = document.createElement('canvas');
		canvas.width = ZIEL_PX;
		canvas.height = ZIEL_PX;
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('Canvas nicht verfügbar');
		ctx.imageSmoothingQuality = 'high';
		ctx.drawImage(bitmap, sx, sy, seite, seite, 0, 0, ZIEL_PX, ZIEL_PX);
		bitmap.close();

		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, 'image/webp', 0.85)
		);
		// Ältere Safari-Versionen können kein WebP erzeugen → JPEG
		if (blob && blob.type === 'image/webp') return blob;
		const jpeg = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, 'image/jpeg', 0.85)
		);
		if (!jpeg) throw new Error('Bild konnte nicht umgewandelt werden');
		return jpeg;
	}

	async function dateiGewaehlt(event: Event) {
		lokalerFehler = null;
		const datei = (event.currentTarget as HTMLInputElement).files?.[0];
		if (!datei) return;
		if (!datei.type.startsWith('image/')) {
			lokalerFehler = 'Bitte eine Bilddatei auswählen.';
			return;
		}
		verarbeitet = true;
		try {
			vorschauBlob = await verkleinern(datei);
			if (vorschauUrl) URL.revokeObjectURL(vorschauUrl);
			vorschauUrl = URL.createObjectURL(vorschauBlob);
		} catch {
			lokalerFehler = 'Das Bild konnte nicht gelesen werden. Versuch es mit einem JPG oder PNG.';
			vorschauBlob = null;
		} finally {
			verarbeitet = false;
		}
	}

	function abbrechen() {
		if (vorschauUrl) URL.revokeObjectURL(vorschauUrl);
		vorschauUrl = null;
		vorschauBlob = null;
		if (dateiInput) dateiInput.value = '';
	}
</script>

<div class="page-container">
	<Header />

	<main class="main-content">
		<div class="page-title">
			<h2>Mein Profil</h2>
			<p class="subtitle">{data.mitglied.email}</p>
		</div>

		<FehlerHinweis nachricht={fehler} />
		{#if form?.gespeichert}
			<p class="erfolg" role="status">Dein Profilbild wurde gespeichert.</p>
		{:else if form?.entfernt}
			<p class="erfolg" role="status">Dein Profilbild wurde entfernt.</p>
		{/if}

		<Card>
			<div class="profilbild">
				{#if vorschauUrl}
					<img class="vorschau" src={vorschauUrl} alt="Vorschau des neuen Profilbilds" />
				{:else}
					<Avatar
						name={data.mitglied.name}
						pfad={data.mitglied.profilbildPfad}
						groesse={120}
						hervorgehoben
					/>
				{/if}
				<p class="name">{data.mitglied.name}</p>
				<p class="hinweis">Dein Bild sehen alle Mitglieder, z. B. bei Anfragen und Interessenten.</p>

				<input
					bind:this={dateiInput}
					id="bild-auswahl"
					class="datei-input"
					type="file"
					accept="image/*"
					onchange={dateiGewaehlt}
				/>

				{#if vorschauBlob}
					<form
						method="POST"
						action="?/hochladen"
						enctype="multipart/form-data"
						use:enhance={({ formData, cancel }) => {
							if (!vorschauBlob) return cancel();
							const endung = vorschauBlob.type === 'image/webp' ? 'webp' : 'jpg';
							formData.set('bild', vorschauBlob, `profilbild.${endung}`);
							laedt = true;
							return async ({ update }) => {
								await update();
								laedt = false;
								abbrechen();
							};
						}}
						class="aktionen"
					>
						<button type="submit" class="btn btn-primaer" disabled={laedt}>
							{laedt ? 'Speichert …' : 'Speichern'}
						</button>
						<button type="button" class="btn" onclick={abbrechen} disabled={laedt}>Abbrechen</button>
					</form>
				{:else}
					<div class="aktionen">
						<label for="bild-auswahl" class="btn btn-primaer" class:deaktiviert={verarbeitet}>
							{verarbeitet ? 'Bereite vor …' : data.mitglied.profilbildPfad ? 'Bild ändern' : 'Bild hochladen'}
						</label>
						{#if data.mitglied.profilbildPfad}
							<form method="POST" action="?/entfernen" use:enhance>
								<button type="submit" class="btn">Entfernen</button>
							</form>
						{/if}
					</div>
				{/if}
			</div>
		</Card>
	</main>
</div>

<style>
	.page-container {
		min-height: 100vh;
		background: var(--color-bg);
		color: var(--color-text);
	}

	.main-content {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding: 20px 16px 100px;
		max-width: var(--container-max);
		margin: 0 auto;
	}

	.page-title h2 {
		margin: 0;
		font-size: 22px;
		font-weight: 700;
	}

	.subtitle {
		margin: 4px 0 0;
		font-size: 13px;
		color: var(--color-text-muted);
	}

	.erfolg {
		margin: 0;
		padding: 10px 14px;
		border-radius: var(--radius-md);
		border: 1px solid var(--color-success);
		background: var(--color-success-muted);
		font-size: 14px;
	}

	.profilbild {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		text-align: center;
	}

	.vorschau {
		width: 120px;
		height: 120px;
		border-radius: var(--radius-full);
		object-fit: cover;
	}

	.name {
		margin: 4px 0 0;
		font-size: 18px;
		font-weight: 600;
	}

	.hinweis {
		margin: 0;
		font-size: 13px;
		color: var(--color-text-muted);
	}

	/* Optisch versteckt, aber per Label bedienbar (auch mit Tastatur/Screenreader) */
	.datei-input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
		pointer-events: none;
	}

	.aktionen {
		display: flex;
		gap: 8px;
		margin: 6px 0 0;
	}

	.aktionen form {
		margin: 0;
	}

	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 40px;
		padding: 8px 16px;
		border-radius: var(--radius-md);
		border: 1px solid var(--color-border);
		background: var(--color-surface);
		color: var(--color-text);
		font-family: inherit;
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.btn-primaer {
		background: var(--color-accent);
		border-color: var(--color-accent);
		color: #fff;
	}

	.btn:disabled,
	.deaktiviert {
		opacity: 0.6;
		pointer-events: none;
	}
</style>
