-- Anbindung an onOffice enterprise
-- Je Makler ein API-Benutzer aus onOffice (Token und Secret). Die Tabelle ist nur für den Server
-- (Secret Key) lesbar: keine Zugriffsregeln für angemeldete Makler oder Besucher, damit das Secret
-- nie in einen Browser gelangt.

create table public.onoffice_zugang (
  makler_id uuid primary key references public.makler (id) on delete cascade,
  token text not null,
  secret text not null,
  aktiv boolean not null default true,
  -- Art und Typ der Aktivität, wie sie im onOffice-Konto heißen (z. B. "Besichtigung"); leer lassen,
  -- wenn das Konto keine passenden Werte hat
  aktivitaet_art text,
  aktivitaet_typ text,
  -- andere API-Adresse, nur für Tests
  server text check (server is null or server ~ '^https://'),
  stand timestamptz,
  letzte_meldung text,
  erstellt timestamptz not null default now()
);

alter table public.onoffice_zugang enable row level security;
revoke all on public.onoffice_zugang from anon, authenticated;

-- Adresse des Interessenten in onOffice, damit Bestätigung und Absage am selben Datensatz landen
alter table public.termin add column onoffice_adresse_id bigint;
