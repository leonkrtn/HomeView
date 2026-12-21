-- Anfragen, Makler-Konten, Einreichungen, Uploads und Zahlen der Rundgänge
-- Speicher "supabase" aus lib/speicher/supabase.ts. Unabhängig von der Terminverwaltung: läuft
-- auch, wenn die Migrationen davor nie ausgeführt wurden.
--
-- Alles ist nur für den Server (Secret Key) erreichbar: Row Level Security ohne Regeln, keine
-- Rechte für anon und authenticated, der Bucket ist privat. Makler melden sich bei HomeView an,
-- nicht bei Supabase.
--
-- Ausführen: Supabase-Dashboard → SQL Editor → Inhalt einfügen → Run
--            oder mit der CLI: supabase db push

-- ---------- Tabellen ----------

-- JSON-Dokumente: anfragen/<id>.json, konten/<id>.json, einreichungen/<id>/einreichung.json
create table if not exists public.homeview_dokument (
  schluessel text primary key check (schluessel ~ '^[a-z0-9][a-z0-9._-]*(/[a-z0-9][a-z0-9._-]*)*$'),
  inhalt jsonb not null,
  -- steigt bei jeder Änderung; damit gehen gleichzeitige Änderungen nicht verloren
  version bigint not null default 1,
  erstellt timestamptz not null default now(),
  geaendert timestamptz not null default now()
);

-- Hochgeladene Dateien, in Stücken (je höchstens 4 MB) im Bucket. Eine Zeile je Stück.
create table if not exists public.homeview_teil (
  schluessel text not null,
  nr integer not null check (nr > 0),
  groesse bigint not null check (groesse > 0),
  -- Größe der Datei bis einschließlich dieses Stücks
  bis bigint not null,
  -- CRC32 der Datei bis einschließlich dieses Stücks (für das ZIP, ohne alles neu zu lesen)
  crc bigint not null check (crc >= 0 and crc <= 4294967295),
  -- Pfad des Stücks im Bucket
  objekt text not null,
  erstellt timestamptz not null default now(),
  primary key (schluessel, nr)
);

-- Zeilen, die nur angehängt werden: statistik/<objekt>/<tag>.jsonl
create table if not exists public.homeview_zeile (
  id bigint generated always as identity primary key,
  schluessel text not null,
  zeile text not null check (length(zeile) <= 2000),
  erstellt timestamptz not null default now()
);
create index if not exists homeview_zeile_schluessel on public.homeview_zeile (schluessel, id);

alter table public.homeview_dokument enable row level security;
alter table public.homeview_teil enable row level security;
alter table public.homeview_zeile enable row level security;
revoke all on public.homeview_dokument, public.homeview_teil, public.homeview_zeile from anon, authenticated;
-- Der Server (Secret Key = service_role) darf alles; in Supabase ohnehin so, hier ausdrücklich
grant all on public.homeview_dokument, public.homeview_teil, public.homeview_zeile to service_role;

-- ---------- Funktionen ----------

-- Liegt ein Schlüssel unter einem Ordner? (ohne LIKE: "_" in Schlüsseln wäre dort ein Platzhalter)
create or replace function public.homeview_unter(p_schluessel text, p_ordner text)
returns boolean language sql immutable as $$
  select left(p_schluessel, length(p_ordner) + 1) = p_ordner || '/'
$$;

-- JSON schreiben.
--   p_immer = true:          immer schreiben (anlegen oder ersetzen)
--   p_erwartet = null:       nur anlegen, wenn es den Schlüssel noch nicht gibt
--   p_erwartet = <version>:  nur ändern, wenn niemand dazwischen geschrieben hat
-- Gibt die neue Version zurück, oder null, wenn nichts geschrieben wurde.
create or replace function public.homeview_schreiben(p_schluessel text, p_inhalt jsonb, p_erwartet bigint, p_immer boolean)
returns bigint language plpgsql as $$
declare
  v bigint;
begin
  if p_immer then
    insert into public.homeview_dokument (schluessel, inhalt) values (p_schluessel, p_inhalt)
    on conflict (schluessel) do update
      set inhalt = excluded.inhalt, version = public.homeview_dokument.version + 1, geaendert = now()
    returning version into v;
  elsif p_erwartet is null then
    insert into public.homeview_dokument (schluessel, inhalt) values (p_schluessel, p_inhalt)
    on conflict (schluessel) do nothing
    returning version into v;
  else
    update public.homeview_dokument
      set inhalt = p_inhalt, version = version + 1, geaendert = now()
      where schluessel = p_schluessel and version = p_erwartet
    returning version into v;
  end if;
  return v;
end $$;

-- JSON-Schlüssel direkt unter einem Ordner
create or replace function public.homeview_liste(p_ordner text)
returns setof text language sql stable as $$
  select schluessel from public.homeview_dokument
  where public.homeview_unter(schluessel, p_ordner)
    and position('/' in substr(schluessel, length(p_ordner) + 2)) = 0
  order by schluessel
$$;

-- Unterordner direkt unter einem Ordner (aus Dokumenten, Dateien und Zeilen)
create or replace function public.homeview_ordner(p_ordner text)
returns setof text language sql stable as $$
  select distinct p_ordner || '/' || split_part(substr(k.schluessel, length(p_ordner) + 2), '/', 1) as o
  from (
    select schluessel from public.homeview_dokument
    union select schluessel from public.homeview_teil
    union select schluessel from public.homeview_zeile
  ) k
  where public.homeview_unter(k.schluessel, p_ordner)
    and position('/' in substr(k.schluessel, length(p_ordner) + 2)) > 0
  order by o
$$;

-- Ein Stück anhängen, aber nur, wenn die Datei gerade genau p_versatz Bytes groß ist.
-- Gibt die neue Größe zurück, oder -1, wenn der Versatz nicht stimmt.
create or replace function public.homeview_teil_anhaengen(p_schluessel text, p_versatz bigint, p_groesse bigint, p_crc bigint, p_objekt text)
returns bigint language plpgsql as $$
declare
  jetzt bigint;
  n integer;
begin
  -- Stücke derselben Datei nacheinander, auch über mehrere Server hinweg
  perform pg_advisory_xact_lock(hashtextextended(p_schluessel, 0));
  select coalesce(max(bis), 0), coalesce(max(nr), 0) into jetzt, n
    from public.homeview_teil where schluessel = p_schluessel;
  if jetzt <> p_versatz then
    return -1;
  end if;
  insert into public.homeview_teil (schluessel, nr, groesse, bis, crc, objekt)
    values (p_schluessel, n + 1, p_groesse, jetzt + p_groesse, p_crc, p_objekt);
  return jetzt + p_groesse;
end $$;

-- Schlüssel und alles darunter löschen. Gibt die Pfade der Stücke im Bucket zurück, die der
-- Server danach aus dem Bucket entfernt.
create or replace function public.homeview_loeschen(p_schluessel text)
returns setof text language plpgsql as $$
begin
  delete from public.homeview_dokument
    where schluessel = p_schluessel or public.homeview_unter(schluessel, p_schluessel);
  delete from public.homeview_zeile
    where schluessel = p_schluessel or public.homeview_unter(schluessel, p_schluessel);
  return query
    delete from public.homeview_teil
      where schluessel = p_schluessel or public.homeview_unter(schluessel, p_schluessel)
    returning objekt;
end $$;

-- Zeilen unter einem Ordner, in der Reihenfolge, in der sie kamen
create or replace function public.homeview_zeilen(p_ordner text)
returns setof text language sql stable as $$
  select zeile from public.homeview_zeile
  where public.homeview_unter(schluessel, p_ordner)
  order by id
$$;

revoke all on function
  public.homeview_unter(text, text),
  public.homeview_schreiben(text, jsonb, bigint, boolean),
  public.homeview_liste(text),
  public.homeview_ordner(text),
  public.homeview_teil_anhaengen(text, bigint, bigint, bigint, text),
  public.homeview_loeschen(text),
  public.homeview_zeilen(text)
from public, anon, authenticated;

grant execute on function
  public.homeview_unter(text, text),
  public.homeview_schreiben(text, jsonb, bigint, boolean),
  public.homeview_liste(text),
  public.homeview_ordner(text),
  public.homeview_teil_anhaengen(text, bigint, bigint, bigint, text),
  public.homeview_loeschen(text),
  public.homeview_zeilen(text)
to service_role;

-- ---------- Bucket ----------

-- Privat; Stücke höchstens 5 MB (der Server schickt 4 MB). Name über HOMEVIEW_BUCKET änderbar.
insert into storage.buckets (id, name, public, file_size_limit)
values ('homeview', 'homeview', false, 5242880)
on conflict (id) do update set public = false, file_size_limit = 5242880;
