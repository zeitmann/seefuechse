# Changelog

Alle nennenswerten Änderungen an der Seefüchse-App. Format angelehnt an
[Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionen nach
[Semantic Versioning](https://semver.org/lang/de/) (Regeln siehe README, Abschnitt „Versionierung“).

## [Unveröffentlicht]

### Neu
- Profilbild: Auf der neuen Seite `/profil` (Klick auf den eigenen Avatar im Dashboard) kann jedes Mitglied ein Bild hochladen, ändern oder entfernen. Das Bild wird im Browser quadratisch auf 256 px (WebP) verkleinert und in Supabase Storage (Bucket `profilbilder`) gespeichert.
- Profilbilder erscheinen überall, wo Personen angezeigt werden: Dashboard (eigenes Profil, Bewerber, freie Karten), Spieldetail (Freigaben, Empfänger, Bewerber, Interessenten), Anfragen, Meine Karte, Verwaltung (Freischaltung, Dauerkarten, Rollen). Ohne Bild bleiben die Initialen.
- Datenbank: neue Spalte `mitglieder.profilbild_pfad` (SQL in `DB-stucture/sql/2026-12-11_profilbild.sql`).

## [0.2.0] – 2026-12-11

Vorschläge aus der Vorstand-Testphase.

### Neu
- Spielplan: zusätzlicher Filter „Alle / Heim / Auswärts“, kombinierbar mit dem Wettbewerbsfilter.
- Fuchs-Logo 🦊 im Kopf von Login, Registrieren und Passwort-Seiten (gemeinsame Komponente `AuthKopf`).
- Versionsnummer der App auf dem Dashboard und der Login-Seite (`AppVersion`, aus `package.json`).
- `CHANGELOG.md` und Versionierungsregeln.

### Geändert
- Meine Karte: „Kommende Heimspiele freigeben“ zeigt nur noch Heimspiele, weil Dauerkarten nur dort gelten. Eine bereits aktive Freigabe für ein Auswärtsspiel bleibt sichtbar, damit sie zurückgezogen werden kann.
- Spieldetail: der Abschnitt „Deine Dauerkarte für dieses Spiel“ erscheint bei Auswärtsspielen nicht mehr (außer bei einer noch aktiven Freigabe).
- Server: Freigeben und Direktvergabe einer Dauerkarte sind bei Auswärtsspielen gesperrt (409 mit Hinweis). Zurückziehen bleibt erlaubt.

## [0.1.0] – 2026-11-17

Stand vor Einführung der Versionierung: Auth mit Freischaltung und Passwort-Reset,
Dashboard, Spielplan mit OpenLigaDB-Sync, Spieldetail mit Freigabe, Anfrage,
Interesse und Vergabe, Meine Karte, Anfragen-Seite, In-App-Benachrichtigungen,
Verwaltung (Mitglieder, Rollen, Spielplan, Dauerkarten), PWA-Grundlage.

[Unveröffentlicht]: https://github.com/zeitmann/seefuechse/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/zeitmann/seefuechse/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/zeitmann/seefuechse/releases/tag/v0.1.0
