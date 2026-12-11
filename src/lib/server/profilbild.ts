// src/lib/server/profilbild.ts
//
// Profilbild hochladen und entfernen. Ausnahme von der Regel "supabase-js nur
// für Auth": Für Supabase Storage gibt es keinen Drizzle-Weg, deshalb läuft der
// Datei-Upload serverseitig über den Admin-Client. Der Pfad selbst steht in
// mitglieder.profilbild_pfad und wird wie alles andere per Drizzle geschrieben.

import { error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { mitglieder } from '$lib/server/db/schema';
import { supabaseAdmin } from '$lib/server/supabaseAdmin';
import { PROFILBILD_BUCKET } from '$lib/profilbild';

/** Obergrenze nach der Verkleinerung im Browser (dort ~256 px WebP, meist < 50 KB). */
export const PROFILBILD_MAX_BYTES = 512 * 1024;

const ERLAUBTE_TYPEN: Record<string, string> = {
	'image/webp': 'webp',
	'image/jpeg': 'jpg',
	'image/png': 'png'
};

async function alteDateiLoeschen(pfad: string | null): Promise<void> {
	if (!pfad) return;
	const { error: fehler } = await supabaseAdmin.storage.from(PROFILBILD_BUCKET).remove([pfad]);
	// Eine verwaiste alte Datei ist kein Grund, die Aktion scheitern zu lassen.
	if (fehler) console.error('[profilbild] Alte Datei nicht gelöscht:', pfad, fehler.message);
}

/**
 * Speichert ein neues Profilbild für `userId` und ersetzt ein vorhandenes.
 * Jeder Upload bekommt einen neuen, zufälligen Dateinamen – so gibt es keine
 * veralteten Bilder im Browser-Cache und der Pfad ist nicht erratbar.
 */
export async function profilbildSpeichern(userId: string, datei: File): Promise<void> {
	const endung = ERLAUBTE_TYPEN[datei.type];
	if (!endung) error(409, 'Bitte ein Bild als JPG, PNG oder WebP hochladen.');
	if (datei.size === 0) error(409, 'Die Datei ist leer.');
	if (datei.size > PROFILBILD_MAX_BYTES) error(409, 'Das Bild ist zu groß (max. 512 KB).');

	const mitglied = await db.query.mitglieder.findFirst({
		columns: { profilbildPfad: true },
		where: eq(mitglieder.id, userId)
	});
	if (!mitglied) error(403, 'Kein Mitglied');

	const neuerPfad = `${userId}/${crypto.randomUUID()}.${endung}`;
	const { error: uploadFehler } = await supabaseAdmin.storage
		.from(PROFILBILD_BUCKET)
		.upload(neuerPfad, datei, { contentType: datei.type, upsert: false });
	if (uploadFehler) {
		console.error('[profilbild] Upload fehlgeschlagen:', uploadFehler.message);
		error(500, 'Das Bild konnte nicht gespeichert werden.');
	}

	// Bedingtes Update: nur wenn der Pfad noch der gelesene ist. Hat ein paralleler
	// Upload ihn schon geändert, wird die eigene Datei wieder entfernt.
	const alterPfad = mitglied.profilbildPfad;
	const aktualisiert = await db
		.update(mitglieder)
		.set({ profilbildPfad: neuerPfad })
		.where(
			and(
				eq(mitglieder.id, userId),
				alterPfad === null
					? isNull(mitglieder.profilbildPfad)
					: eq(mitglieder.profilbildPfad, alterPfad)
			)
		)
		.returning({ id: mitglieder.id });
	if (aktualisiert.length === 0) {
		await alteDateiLoeschen(neuerPfad);
		error(409, 'Das Profilbild wurde gerade parallel geändert. Bitte noch einmal versuchen.');
	}

	await alteDateiLoeschen(alterPfad);
}

/** Entfernt das Profilbild; danach werden wieder Initialen angezeigt. */
export async function profilbildEntfernen(userId: string): Promise<void> {
	const [vorher] = await db
		.select({ pfad: mitglieder.profilbildPfad })
		.from(mitglieder)
		.where(eq(mitglieder.id, userId));
	if (!vorher) error(403, 'Kein Mitglied');
	if (!vorher.pfad) return;

	const entfernt = await db
		.update(mitglieder)
		.set({ profilbildPfad: null })
		.where(and(eq(mitglieder.id, userId), eq(mitglieder.profilbildPfad, vorher.pfad)))
		.returning({ id: mitglieder.id });
	// Nur die Datei löschen, die tatsächlich ausgetragen wurde.
	if (entfernt.length > 0) await alteDateiLoeschen(vorher.pfad);
}
