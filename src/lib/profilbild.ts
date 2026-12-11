// src/lib/profilbild.ts
//
// Gemeinsame Helfer für Profilbilder, auch im Browser nutzbar (nur öffentliche Werte).

import { PUBLIC_SUPABASE_URL } from '$env/static/public';

/** Name des Storage-Buckets (angelegt per DB-stucture/sql/2026-12-11_profilbild.sql). */
export const PROFILBILD_BUCKET = 'profilbilder';

/** Öffentliche URL eines Profilbilds oder null, wenn keins gesetzt ist. */
export function profilbildUrl(pfad: string | null | undefined): string | null {
	if (!pfad) return null;
	return `${PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PROFILBILD_BUCKET}/${pfad}`;
}

/** Initialen als Platzhalter, z. B. "Max Muster" → "MM" (höchstens zwei Buchstaben). */
export function initialen(name: string): string {
	const teile = name.trim().split(/\s+/).filter(Boolean);
	if (teile.length === 0) return '?';
	const erste = teile[0][0];
	const letzte = teile.length > 1 ? teile[teile.length - 1][0] : '';
	return (erste + letzte).toUpperCase();
}
