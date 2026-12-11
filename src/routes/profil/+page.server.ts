import { error, fail } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { mitglieder } from '$lib/server/db/schema';
import { alsAktionsFehler } from '$lib/server/aktionen';
import { profilbildEntfernen, profilbildSpeichern } from '$lib/server/profilbild';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { user } = await locals.safeGetSession();
	if (!user) error(403, 'Nicht angemeldet');

	const mitglied = await db.query.mitglieder.findFirst({
		columns: { name: true, email: true, profilbildPfad: true },
		where: eq(mitglieder.id, user.id)
	});
	if (!mitglied) error(403, 'Kein Mitglied');

	return { mitglied };
};

export const actions: Actions = {
	hochladen: async ({ request, locals }) => {
		const { user } = await locals.safeGetSession();
		if (!user) error(403, 'Nicht angemeldet');

		const form = await request.formData();
		const bild = form.get('bild');
		// Als Meldung auf der Seite statt als Fehlerseite
		if (!(bild instanceof File) || bild.size === 0) {
			return fail(400, { fehler: 'Es kam kein Bild an. Bitte noch einmal auswählen.' });
		}

		try {
			await profilbildSpeichern(user.id, bild);
		} catch (e) {
			return alsAktionsFehler(e);
		}
		return { gespeichert: true };
	},

	entfernen: async ({ locals }) => {
		const { user } = await locals.safeGetSession();
		if (!user) error(403, 'Nicht angemeldet');

		try {
			await profilbildEntfernen(user.id);
		} catch (e) {
			return alsAktionsFehler(e);
		}
		return { entfernt: true };
	}
};
