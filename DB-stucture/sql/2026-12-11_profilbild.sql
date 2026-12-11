-- Profilbild für Mitglieder (v0.3.0)
-- Im Supabase SQL Editor ausführen (drizzle-kit push wegen Cross-Schema-FK nicht nutzen).
-- Rückwärtskompatibel: Die Spalte darf NULL sein, die Live-App läuft unverändert weiter.

-- 1. Spalte für den Speicherpfad des Bildes
alter table public.mitglieder
	add column if not exists profilbild_pfad text;

-- 2. Öffentlicher Storage-Bucket: lesen darf jeder mit dem Link (Dateinamen sind
--    zufällig), schreiben nur der Server mit dem Service-Role-Key.
--    Max. 512 KB, nur WebP/JPEG/PNG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profilbilder', 'profilbilder', true, 524288, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;
