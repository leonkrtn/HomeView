-- Terminverwaltung für Besichtigungen
-- Makler melden sich per E-Mail-Link (Supabase Auth) an und sehen nur ihre eigenen Daten.
-- Besucher buchen über die Next.js-API, die mit dem Service-Role-Schlüssel schreibt.

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- ---------- Makler ----------
create table public.makler (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  email text not null unique,
  firma text,
  user_id uuid unique references auth.users (id) on delete set null,
  zeitzone text not null default 'Europe/Berlin',
  termin_dauer_min int not null default 30 check (termin_dauer_min between 10 and 240),
  puffer_min int not null default 15 check (puffer_min between 0 and 120),
  vorlauf_std int not null default 12 check (vorlauf_std between 0 and 336),
  tage_voraus int not null default 14 check (tage_voraus between 1 and 60),
  -- Schnittstellen
  feed_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  api_key_hash text,
  webhook_url text check (webhook_url is null or webhook_url ~ '^https://'),
  webhook_secret text not null default encode(gen_random_bytes(24), 'hex'),
  ics_import_url text check (ics_import_url is null or ics_import_url ~ '^https://'),
  ics_import_stand timestamptz,
  erstellt timestamptz not null default now()
);

-- Wöchentliche Verfügbarkeit in der Zeitzone des Maklers (0 = Sonntag ... 6 = Samstag)
create table public.verfuegbarkeit (
  id uuid primary key default gen_random_uuid(),
  makler_id uuid not null references public.makler (id) on delete cascade,
  wochentag smallint not null check (wochentag between 0 and 6),
  von time not null,
  bis time not null,
  check (bis > von)
);
create index on public.verfuegbarkeit (makler_id);

-- Einzelne gesperrte Zeiträume (Urlaub, andere Termine)
create table public.sperrzeit (
  id uuid primary key default gen_random_uuid(),
  makler_id uuid not null references public.makler (id) on delete cascade,
  start timestamptz not null,
  ende timestamptz not null,
  grund text,
  check (ende > start)
);
create index on public.sperrzeit (makler_id, start);

-- Belegte Zeiten aus einem externen Kalender (ICS-Import, wird regelmäßig ersetzt)
create table public.belegt_extern (
  id uuid primary key default gen_random_uuid(),
  makler_id uuid not null references public.makler (id) on delete cascade,
  start timestamptz not null,
  ende timestamptz not null,
  check (ende > start)
);
create index on public.belegt_extern (makler_id, start);

-- ---------- Termine ----------
create type public.termin_status as enum ('angefragt', 'bestaetigt', 'abgesagt');

create table public.termin (
  id uuid primary key default gen_random_uuid(),
  makler_id uuid not null references public.makler (id) on delete cascade,
  objekt_id text not null,
  objekt_titel text not null,
  start timestamptz not null,
  ende timestamptz not null,
  status public.termin_status not null default 'angefragt',
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  telefon text check (char_length(telefon) <= 40),
  nachricht text check (char_length(nachricht) <= 2000),
  sprache text not null default 'de' check (sprache in ('de', 'en')),
  storno_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  erstellt timestamptz not null default now(),
  geaendert timestamptz not null default now(),
  check (ende > start),
  -- Kein Doppelbuchen: aktive Termine eines Maklers dürfen sich nicht überschneiden
  constraint termin_keine_ueberschneidung exclude using gist (
    makler_id with =,
    tstzrange(start, ende) with &&
  ) where (status <> 'abgesagt')
);
create index on public.termin (makler_id, start);

create or replace function public.termin_geaendert() returns trigger
language plpgsql as $$
begin
  new.geaendert := now();
  return new;
end $$;
create trigger termin_geaendert before update on public.termin
  for each row execute function public.termin_geaendert();

-- ---------- Anmeldung: Auth-Konto mit Makler-Eintrag verknüpfen ----------
create or replace function public.verknuepfe_makler() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.makler set user_id = new.id
   where lower(email) = lower(new.email) and user_id is null;
  return new;
end $$;
create trigger verknuepfe_makler after insert on auth.users
  for each row execute function public.verknuepfe_makler();

-- Hilfsfunktion für Zugriffsregeln: Makler-ID des angemeldeten Kontos
create or replace function public.mein_makler() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.makler where user_id = auth.uid()
$$;

-- Neuen API-Schlüssel erzeugen. Er wird nur einmal im Klartext zurückgegeben,
-- gespeichert wird nur der SHA-256-Hash.
create or replace function public.neuer_api_schluessel() returns text
language plpgsql security definer set search_path = public as $$
declare
  schluessel text := 'tk_' || encode(gen_random_bytes(24), 'hex');
begin
  if public.mein_makler() is null then
    raise exception 'kein Makler-Konto';
  end if;
  update public.makler set api_key_hash = encode(digest(schluessel, 'sha256'), 'hex')
   where id = public.mein_makler();
  return schluessel;
end $$;

create or replace function public.neues_feed_token() returns text
language plpgsql security definer set search_path = public as $$
declare
  token text := encode(gen_random_bytes(18), 'hex');
begin
  update public.makler set feed_token = token where id = public.mein_makler();
  return token;
end $$;

-- ---------- Zugriffsregeln ----------
alter table public.makler enable row level security;
alter table public.verfuegbarkeit enable row level security;
alter table public.sperrzeit enable row level security;
alter table public.belegt_extern enable row level security;
alter table public.termin enable row level security;

-- Makler sehen und ändern nur ihren eigenen Eintrag (ohne Schlüssel-Spalten zu ändern, siehe unten)
create policy makler_lesen on public.makler for select to authenticated using (user_id = auth.uid());
create policy makler_aendern on public.makler for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy verfuegbarkeit_alles on public.verfuegbarkeit for all to authenticated
  using (makler_id = public.mein_makler()) with check (makler_id = public.mein_makler());
create policy sperrzeit_alles on public.sperrzeit for all to authenticated
  using (makler_id = public.mein_makler()) with check (makler_id = public.mein_makler());
create policy belegt_lesen on public.belegt_extern for select to authenticated
  using (makler_id = public.mein_makler());
-- Termine: nur lesen. Statusänderungen laufen über die API, damit Webhooks ausgelöst werden.
create policy termin_lesen on public.termin for select to authenticated
  using (makler_id = public.mein_makler());

-- Spalten, die Makler selbst nicht setzen dürfen
revoke update on public.makler from authenticated;
grant update (name, firma, zeitzone, termin_dauer_min, puffer_min, vorlauf_std, tage_voraus, webhook_url, ics_import_url)
  on public.makler to authenticated;
-- Den Hash des API-Schlüssels nie an Clients ausliefern: Lesen nur spaltenweise erlauben
revoke select on public.makler from authenticated, anon;
grant select (id, slug, name, email, firma, user_id, zeitzone, termin_dauer_min, puffer_min, vorlauf_std,
  tage_voraus, feed_token, webhook_url, webhook_secret, ics_import_url, ics_import_stand, erstellt)
  on public.makler to authenticated;
-- Besucher ohne Anmeldung greifen nie direkt auf die Tabellen zu, nur über die API
revoke all on public.makler, public.verfuegbarkeit, public.sperrzeit, public.belegt_extern, public.termin from anon;

grant execute on function public.neuer_api_schluessel() to authenticated;
grant execute on function public.neues_feed_token() to authenticated;
revoke execute on function public.neuer_api_schluessel() from anon;
revoke execute on function public.neues_feed_token() from anon;
