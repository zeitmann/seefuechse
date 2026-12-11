# Seefüchse-App – Entwicklungskontext für KI-Assistenten

> Verbindlicher Entwicklungskontext für GitHub Copilot und neue Mitwirkende. Das README bleibt der kompakte Überblick für Menschen; hier stehen Architekturentscheidungen, Konventionen, Workarounds und der technische Stand.
> Stand: 10.11.2026.
> Hinweis: Abschnitte 4, 6 und 11 wurden am 10.11.2026 gegen den Code geprüft. Bei Abweichungen im Code gilt der Code, und diese Datei wird angepasst.

## 1. Projekt

Verwaltungstool für Dauerkarten-Freigaben des SC-Freiburg-Fanclubs „die Seefüchse" (Bodensee-Region, ca. 28 Mitglieder, 12 Dauerkarten + 2 Fanclubkarten). Es löst einen Excel-Workflow ab. Ursprung: Prototyping-Modul an der Uni („StadionTracker").

Kernmechanik: Ein DK-Besitzer gibt seinen Platz für ein Spiel frei → Mitglieder bewerben sich → der Besitzer entscheidet manuell, wer die Karte bekommt. Alle Mitglieder sehen verfügbare Karten. Benachrichtigungen sind rein In-App, kein E-Mail-Versand.

## 2. Tech-Stack (final, nicht zur Diskussion stellen)

- SvelteKit 5 mit Runes (`$props`, `$state`, `$effect`, `$derived`)
- PostgreSQL via Supabase (Frankfurt, eu-central-1) + Drizzle ORM (postgres-js-Driver, `prepare: false`, Transaction Pooler, Port 6543)
- Netlify Hosting (`adapter-netlify`)
- `@lucide/svelte` (**nicht** `lucide-svelte`, das ist deprecated)
- Leaflet.js (konkreter Einsatz noch offen)
- Custom CSS, mobile-first (375px Basis, 720px max. Desktop), Design-Tokens in `app.css`
- Fonts: Inter + JetBrains Mono
- VS Code + GitHub

Keine alternativen Frameworks/Libraries vorschlagen. Next.js/React ist bewusst zurückgestellt. Neue npm-Pakete nur nach Rücksprache.

## 3. Verbindliche Konventionen

- DK-Besitzer-Status wird zur Laufzeit abgeleitet (`dauerkarten.besitzer_id = user.id`), niemals als eigene Rolle gespeichert.
- Sämtlicher DB-Zugriff läuft server-seitig über Drizzle. `supabase-js` ausschließlich für Auth. Einzige Ausnahme: Datei-Upload/-Löschen im Storage-Bucket `profilbilder` serverseitig über `supabaseAdmin` (`src/lib/server/profilbild.ts`); der Pfad steht per Drizzle in `mitglieder.profilbild_pfad`.
- Data API (PostgREST) ist bewusst deaktiviert, nur server-seitiges Drizzle.
- Postgres-Enum-Werte exakt einhalten:
  - `mitglieder.status`: `ausstehend` / `aktiv` / `abgelehnt`
  - `freigaben.status`: `offen` / `vergeben` / `zurueckgezogen`
  - `bewerbungen.status`: `angefragt` / `angenommen` / `abgelehnt`
- Defense-in-Depth: Autorisierung in jeder Server Action und jedem Endpoint prüfen, unabhängig von der UI-Sichtbarkeit.
- Race-Condition-Schutz über bedingte WHERE-Klauseln, nicht Read-then-Write.
- Drizzle Relational Queries statt manueller Joins bevorzugen.
- Gemeinsame Business-Logik gehört nach `src/lib/server/`, nicht dupliziert in einzelne `+page.server.ts`.
- Abgeleitete Werte zur Laufzeit berechnen statt redundant zu speichern (z. B. „Uhrzeit vorläufig").
- Durchgängig deutsche Benennung im Code (Tabellen, Variablen, Routen).
- `use:enhance` mit `requestSubmit()`-Pattern für Toggle-Formulare.
- Tests gegen die echte Datenbank nur in einer Transaktion, die am Ende zurückgerollt wird.
- Weicht ein Vorschlag von diesen Konventionen ab, das explizit benennen und begründen.

## 4. Datenmodell (Kurzfassung)

Tabellen: `mitglieder` (id = FK auf `auth.users.id`), `rollen`, `mitglied_rollen`, `dauerkarten`, `spiele`, `freigaben`, `bewerbungen`, `interesse`, `benachrichtigungen`, `push_abos`, `benachrichtigung_einstellungen`, `sync_laeufe`, `einstellungen`. Das ER-Diagramm unter `DB-stucture/` zeigt nur den Planungsstand der Kerntabellen; maßgeblich ist `schema.ts`.

- `dauerkarten`: `besitzer_id` und `bezeichnung` NOT NULL, `platz` optional; kein Block/Reihe (alle Karten im selben Block). Bei der Registrierung kann „Ich habe eine Dauerkarte" angehakt werden; dann legt `/registrieren` in derselben Transaktion wie das Mitglied eine Karte mit `besitzer_id = user.id` und `bezeichnung` „DK {Name}" an. Kontrolle in `/verwaltung` (Admin und Vorstand): Liste aller Karten mit Besitzer und dessen Status, Action `dauerkarteEntfernen` (Freigaben und Bewerbungen werden per CASCADE mitgelöscht). Logik in `src/lib/server/dauerkarten.ts`.
- `interesse`: Interessensbekundung eines Mitglieds für ein Spiel ohne Freigabe, UNIQUE (`mitglied_id`, `spiel_id`). In Gebrauch (`src/lib/server/interesse.ts`, `/spielplan/[id]`, `/anfragen`, Zähler auf `/karte`).
- `benachrichtigungen`: In-App-Benachrichtigungen (Glocke), Typ-Enum `benachrichtigung_typ` (`neue_anfrage`, `anfrage_angenommen`, `anfrage_abgelehnt`, `karte_freigegeben`, `neues_interesse`), `gelesen_am` null = ungelesen. In Gebrauch (`src/lib/server/benachrichtigungen.ts`, `/benachrichtigungen`, Header).
- `push_abos` (Web-Push-Abo je Gerät) und `benachrichtigung_einstellungen` (Push an/aus je Mitglied und Typ, fehlende Zeile = an): nur im Schema, im Code noch nicht verwendet.

`spiele`: `id`, `datum` (date), `uhrzeit` (time without time zone, deutsche Ortszeit, nullable = noch unbekannt), `gegner`, `wettbewerb` (text), `heim_auswaerts` (Enum), `openligadb_id` (text, nullable, UNIQUE nur in der DB, siehe unten), `manuell_ueberschrieben` (boolean, Default false), `openligadb_aktualisiert_am` (timestamptz), `runde` (text, nullable, aus `group.groupName`), `tore_heimteam` und `tore_gastteam` (integer, nullable; Tore von Heim- bzw. Gastteam in Stadion-Reihenfolge, NICHT aus Freiburg-Sicht; beide null = noch kein Endergebnis, ein CHECK nur in der DB erzwingt „beide gesetzt oder beide null“).

`sync_laeufe`: `id`, `gestartet_am`, `quelle` (`cron` | `manuell`), `saison`, `erfolgreich`, `neu`, `geaendert`, `unveraendert`, `uebersprungen` (im Sync-Ergebnis heißt das Feld `uebersprungenManuell`), `hinweise` (zeilenweise zusammengefügt, null = keine). Der CHECK auf `quelle` und der Index `sync_laeufe_gestartet_am_idx` existieren nur in der Datenbank. Einträge älter als 90 Tage (`PROTOKOLL_AUFBEWAHRUNG_TAGE`) werden nach jedem Lauf gelöscht.

`einstellungen`: App-weite Schlüssel-Wert-Paare, `schluessel` (text, PK), `wert` (text), `geaendert_am` (timestamptz, Default now()). Manuell im SQL Editor angelegt, RLS aktiviert, Zugriff nur serverseitig über Drizzle. Bisher einziger Schlüssel: `sync_intervall` (siehe Abschnitt 6).

**Schema-Änderungen werden manuell im Supabase SQL Editor angewendet, `schema.ts` wird von Hand nachgezogen.** Der UNIQUE-Index `spiele_openligadb_id_uniq` existiert nur in der Datenbank und ist in `schema.ts` nicht deklariert. Ein `drizzle-kit push` könnte ihn entfernen und den Sync-Upsert zerstören.

## 5. Rollen und Autorisierung

Drei Rollen (Admin, Vorstand, Mitglied), many-to-many über `mitglied_rollen`. Vorstand hat den gleichen Umfang wie Admin, außer „Rollen verwalten" (nur Admin). Die Prüfung läuft über `hatVerwaltungsRolle(userId)`, im `load()` und zusätzlich in jeder Action. `hooks.server.ts` enthält Auth-Session und Routen-Schutz; der Cron-Pfad `/api/cron/spielplan-sync` ist davon ausgenommen und über ein Token geschützt.

**Gesperrte Spiele:** Offen = `datum >= heuteDatum()` (Europe/Berlin, `src/lib/spielAnzeige.ts`) UND `tore_heimteam IS NULL`, sonst gesperrt. Gesperrt werden Freigeben (Anlegen und Wieder-Öffnen in `toggleFreigabe`), `interesseAnmelden`, Bewerben (Action `bewerben` in `/spielplan/[id]`) sowie `vergebenAn` und `vergebenAnMitInteresse` (kein nachträgliches Vergeben). Zurückziehen (Freigabe, Interesse, Bewerbung) bleibt immer erlaubt. Einzige Stelle: `src/lib/server/spielStatus.ts` mit `istSpielOffen` (für `load()`), `spielOffenBedingung` (EXISTS-Ausdruck für bedingte Statements, atomar), `spielOffenSperren` (Vorabprüfung mit `FOR SHARE` in einer Transaktion) und `wennGesperrtFehler` (404/409 nach einem Statement ohne Treffer). Meldung `SPIEL_GESPERRT_MELDUNG` = „Dieses Spiel hat bereits stattgefunden.“, Rückgabe über `alsAktionsFehler` als `fail(409)`. `/spielplan/[id]` bekommt `spielOffen` aus dem `load()` und blendet die Bedienelemente aus. `/karte`, `/anfragen` (alle drei Listen) und das Dashboard (offene Freigaben, freie Karten) filtern nach dem Laden mit `istSpielOffen(spiel, heuteDatum())` und zeigen nur offene Spiele. Alle Actions, die gesperrte Funktionen aufrufen, geben den 409 per `alsAktionsFehler` zurück.

## 6. Spielplan-Sync

Quelle ist OpenLigaDB (kostenlos, ohne Auth, Community-gepflegt), kein Webscraping.

- Basis-URL: `https://api.openligadb.de/getmatchdata/{kürzel}/{saison}` (die Variante mit `www.` antwortet mit 301).
- Saison 2026/27: `bl1` → „Bundesliga", `dfb` → „DFB-Pokal", `uecl2026` → „Conference League" (Konstante `LIGEN`; das Conference-League-Kürzel steht dort als `uecl{saison}` und wird aus der Saison gebildet). Der Filter „Europa" im Spielplan umfasst Europa League und Conference League. Freiburg spielt 2026/27 in der Conference League; ein Kürzel `uel2026` existiert, wird aber nicht gebraucht.
- Liga-Kürzel sind saisonabhängig. **Beim Saisonwechsel (Sommer 2027)** `AKTUELLE_SAISON` und die Kürzel anpassen.
- Nur Spiele mit „SC Freiburg" (Konstante `EIGENES_TEAM`) werden übernommen.
- Mapping: `openligadb_id` = `matchID`; `datum`/`uhrzeit` per String-Split aus `matchDateTime` (lokale Zeit, keine Zeitzonen-Konvertierung); `lastUpdateDateTime` kommt ohne Zeitzone in deutscher Ortszeit und wird als Europe/Berlin-Zeit gespeichert.
- `runde` = `group.groupName` (getrimmt, sonst null). Endergebnis nur bei `matchIsFinished === true` und einem `matchResults`-Eintrag mit `resultTypeID === 2`: `tore_heimteam` = `pointsTeam1`, `tore_gastteam` = `pointsTeam2` (team1 ist immer das Heimteam), sonst beide null. Die drei API-Felder sind optional und werden weich geprüft: Fehlen sie oder passt der Typ nicht, wird das Spiel trotzdem übernommen.
- Upsert per `INSERT … ON CONFLICT (openligadb_id) DO UPDATE` mit `setWhere`: nur wenn `manuell_ueberschrieben = false` und sich `datum`, `uhrzeit`, `gegner`, `wettbewerb` oder `heim_auswaerts` tatsächlich ändert (`IS DISTINCT FROM`). Beim Insert werden `runde` und Tore mitgeschrieben. Spiele, die in der API fehlen, werden nie gelöscht.
- Runde und Ergebnis bestehender Spiele: danach ein eigenes `UPDATE … FROM (VALUES …)` per `openligadb_id`, nur wenn sich `(runde, tore_heimteam, tore_gastteam)` unterscheidet (`IS DISTINCT FROM`), **auch bei `manuell_ueberschrieben = true`**. Es ändert weder `openligadb_aktualisiert_am` (daran hängt die „vorläufig“-Heuristik) noch `manuell_ueberschrieben`. Zähler `ergebnisseAktualisiert` im `SyncErgebnis`; `neu`/`geaendert`/`terminAenderungen` betreffen nur die Terminfelder.
- Fehler pro Liga werden abgefangen, die anderen Ligen laufen weiter (`abrufFehler` zählt fehlgeschlagene Ligen, Details in `hinweise`; Timeout je Abruf 8 s, `ABRUF_TIMEOUT_MS`). Der Lauf gilt als erfolgreich, wenn `abrufFehler === 0` und das Protokoll geschrieben wurde.
- Terminänderungen (alter und neuer Wert, `terminAenderungen`) werden im Ergebnis geliefert, Grundlage für spätere Benachrichtigungen.

Code: `src/lib/server/spielplanSync.ts` (`synchronisiereSpielplan(saison)`, `fuehreSyncMitProtokollAus(quelle)`, `AKTUELLE_SAISON`, Typen `SyncErgebnis`, `SyncQuelle`). `fuehreSyncMitProtokollAus` nutzt immer `AKTUELLE_SAISON` und wirft nie.

**Manuelle Korrekturen:** `spielAendern` (`src/lib/server/spiele.ts`) setzt `manuell_ueberschrieben = true` im selben UPDATE, wenn das Spiel eine `openligadb_id` hat und sich `datum`, `uhrzeit`, `gegner`, `wettbewerb` oder `heim_auswaerts` ändert. Das Flag schützt nur diese fünf Felder, nicht `runde` und Tore. Zurücksetzen geht bisher nur per SQL. Von Hand angelegte Spiele ohne `openligadb_id` (z. B. Testspiele) erkennt der Sync nicht und fasst sie nicht an. Zuerst syncen, dann von Hand ergänzen.

**„Uhrzeit vorläufig":** Die DFL setzt Anstoßzeiten in Etappen fest, bis dahin trägt OpenLigaDB den Standard-Slot (Samstag 15:30). Der Terminierungs-Stichtag ist das späteste `datum` eines Bundesliga-Spiels, das nach dem Erstimport bearbeitet wurde (`openligadb_aktualisiert_am` > frühester Stempel + 1 Tag). Synchronisierte Bundesliga-Spiele (mit `openligadb_id`) ab heute, deren `datum` nach dem Stichtag liegt (oder wenn es noch keinen Stichtag gibt), gelten als vorläufig, außer sie sind manuell überschrieben. Wert wird zur Laufzeit abgeleitet, keine Spalte. Code: `src/lib/server/spielplanTermine.ts` (`ermittleTerminierungsStichtag`, `istUhrzeitVorlaeufig`, `mitUhrzeitVorlaeufig`). Die Verwaltung zeigt „Anstoßzeiten bestätigt bis: …".

### Automatischer Lauf

- Netlify Scheduled Function `netlify/functions/spielplan-sync-taeglich.mts`, Zeitplan `0 4,12-23 * * *` (UTC): 04:00 und stündlich 12:00–23:00, 13 Läufe pro Tag, damit Ergebnisse am Spieltag zeitnah ankommen (deutsche Zeit 05:00 und 13:00–00:00 Uhr im Winter, 06:00 und 14:00–01:00 Uhr im Sommer). Der Dateiname `…-taeglich` ist historisch; nicht umbenennen, er bestimmt den Funktionsnamen bei Netlify. Sie hat keine Imports aus `src/` und ruft nur per `fetch` den Endpoint auf (Basis-URL aus `process.env.URL`, sonst `SITE_BASE_URL`, Timeout 25 s).
- Endpoint `POST /api/cron/spielplan-sync` erwartet `Authorization: Bearer <CRON_SECRET>`. Fehlt das Secret: 503. Falsches oder fehlendes Token: 401. Andere HTTP-Methoden: 405. Vergleich zeitkonstant über SHA-256 (Web Crypto, ohne `@types/node`). Danach `sollAutomatischSynchronisieren()` und, falls erlaubt, `fuehreSyncMitProtokollAus('cron')`.
- Intervall-Steuerung (`src/lib/server/syncEinstellung.ts`): Der Cron-Zeitplan bleibt fest, der Endpoint entscheidet anhand von `einstellungen.sync_intervall` (`stuendlich` | `taeglich` | `alle_zwei_tage` | `woechentlich` | `pause`; fehlend oder ungültig = `stuendlich`). Bei `pause` wird nie synchronisiert. Sonst zählt der Abstand zum letzten `sync_laeufe`-Eintrag mit `quelle = 'cron'` (erfolgreich oder nicht; manuelle Läufe zählen nicht); Mindestabstand 0 / 23 / 47 / 167 Stunden (1 Stunde Toleranz, weil `gestartet_am` faktisch der Endzeitpunkt des Laufs ist). Wird übersprungen, schreibt der Endpoint nichts in `sync_laeufe` und antwortet 200 mit `{ uebersprungen: 'pause' | 'intervall' }`; die Function loggt dann „Sync übersprungen: …".
- Der Button in `/verwaltung` ruft dieselbe Funktion mit `quelle = 'manuell'` auf (Rollenprüfung in der Action). Die Karte zeigt „Zuletzt synchronisiert" bzw. eine Warnung bei fehlgeschlagenem Lauf. Darunter wählt Admin/Vorstand per `<select>` das Intervall des automatischen Syncs (Auto-Submit, Action `syncIntervallSetzen` mit eigener Rollenprüfung); bei „Pause" erscheint eine Warnung. Werte, Labels und Hinweistexte liegen in `src/lib/syncIntervall.ts` (auch clientseitig nutzbar), die DB-Logik in `src/lib/server/syncEinstellung.ts`.
- Scheduled Functions laufen nur auf dem veröffentlichten Production-Deploy, nicht auf Deploy Previews. Zum Testen in Netlify unter Functions → „Run now". Lokal: `curl -X POST -H "Authorization: Bearer …" http://localhost:5173/api/cron/spielplan-sync`.

## 7. Deployment

- Live: https://seefuechse.netlify.app (Branch `main`, Auto-Publishing).
- Netlify-Umgebungsvariablen: `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` (als Secret markiert), `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` (bewusst **nicht** als Secret markiert, sie landen im Browser-Code; sonst bricht das Secret-Scanning den Build ab). Notfalls Ausnahmen über `SECRETS_SCAN_SMART_DETECTION_OMIT_VALUES` bzw. `SECRETS_SCAN_OMIT_KEYS`.
- Supabase Auth → URL Configuration: Site URL `https://seefuechse.netlify.app`; Redirect URLs `https://seefuechse.netlify.app/**` und `http://localhost:5173/**`.
- Lokale Entwicklung und Live-Seite nutzen **dieselbe Datenbank**.

## 8. Sicherheit

- Das Repo ist **öffentlich**. Nie Geheimnisse committen. `.env` ist in `.gitignore`; `.env.example` enthält nur Platzhalter.
- `SUPABASE_SERVICE_ROLE_KEY` ist ein Admin-Schlüssel und darf nie in Client-Code, Repo oder Chats.
- Das DB-Passwort wurde am 10.11.2026 zurückgesetzt, weil der erste Commit eine echte `DATABASE_URL` in `.env.example` enthielt. Der alte Wert in der Git-Historie ist wertlos.

## 9. Bekannte Probleme und Workarounds

- `drizzle-kit push` crasht bei Cross-Schema-FK auf `auth.users` (bestätigter Bug): Schema-Änderungen manuell im Supabase SQL Editor anwenden, `schema.ts` bleibt ein Abbild.
- Node v24 bricht `npm run check`, aber nicht den Dev-Server. Der Check zeigt aktuell 3 bekannte Fehler, die nicht zu den neueren Änderungen gehören.
- Firmennetz blockiert Supabase-DB-Ports: für `db:push`, `db:studio` und `npm run dev` mit Live-Queries den iPhone-Hotspot nutzen.
- Das Repo darf nicht in iCloud-synchronisierten Ordnern liegen (korrumpiert `node_modules` und `.git`).
- macOS Finder blendet Punkt-Ordner (`.github`) im GUI aus: Terminal oder VS Code nutzen.
- `.svelte-kit/tsconfig.json` fehlt nach frischem `npm install`: `npx svelte-kit sync`.
- Sonderzeichen im DB-Passwort (`%`, `^`, `)`) müssen in `DATABASE_URL` URL-encodet sein. Einfacher: Passwort nur aus Buchstaben und Ziffern.
- Vite muss `^6.0.0` sein (Peer-Dependency-Konflikt mit `@sveltejs/vite-plugin-svelte@5.x`).

## 10. Arbeitsweise

- Commit-Konvention `feat:` / `docs:` / `fix:` / `refactor:` mit Bullet-Body.
- Versionierung nach SemVer (`package.json`, `CHANGELOG.md`, Git-Tag `vX.Y.Z` nach dem Merge). In `0.x`: `feat:` → MINOR, nur `fix:` → PATCH. Details im README unter „Versionierung“.
- Branch-Modell: Feature-Branch → PR nach `develop` (Test-URL) → Release per Merge `develop` → `main` (live). Nicht direkt auf `main` arbeiten.
- Größere Schritte werden als strukturierter Prompt formuliert und in VS Code mit Copilot umgesetzt. Danach folgt eine Kontrolle durch den Entwickler.
- Bei Unsicherheit über den Implementierungsstand nachfragen statt annehmen.
- Antworten und Kommentare auf Deutsch.

## 11. Offene Punkte

Stand 10.11.2026, gegen den Code geprüft. Bereits fertig und daher **nicht** offen: Anfragen-Seite, Rollen-Verwaltungs-UI, NavBar mit „Anfragen" für alle, Interesse-Funktion, In-App-Benachrichtigungen (Anlegen beim Auslösen, Glocke mit Zähler, Liste, gelesen markieren; Zähler wird beim Seitenladen ermittelt, kein Realtime).

- Web-Push: Versand in `benachrichtigen()` (TODO im Code) und `push`-/`notificationclick`-Handler in `src/service-worker.ts` (auskommentiert) fehlen; `push_abos` und `benachrichtigung_einstellungen` sind ungenutzt.
- In-App-Benachrichtigung bei Datums- oder Uhrzeitänderung von Spielen mit Freigaben/Bewerbungen (der Sync liefert `terminAenderungen` bereits, angezeigt wird nur die Anzahl in `/verwaltung`).
- Dauerkarten in `/verwaltung` anlegen oder einem anderen Mitglied zuordnen (aktuell nur anzeigen und entfernen; Anlegen nur über die Registrierung).
- Admin-UI zum Zurücksetzen von `manuell_ueberschrieben`.
- Mehrfach-Dauerkarten pro Besitzer: `/karte` und `/spielplan/[id]` nutzen `findFirst`, das Dashboard die erste Karte.
- Vorverkaufstermine (Heim/Auswärts): keine Spalten im Schema.
- Spielplan-UI: Badge-Farben (Auswärts neutral, Wettbewerbe farblich unterscheiden); der Filter-Chip „Testspiele" existiert.
- Leaflet ist installiert, aber nirgends eingebunden; Teststrategie offen, keine automatisierten Tests.
- Saisonwechsel 2027/28: `AKTUELLE_SAISON` und Liga-Kürzel anpassen.
