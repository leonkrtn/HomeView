-- Beispiel-Makler der vier Demo-Objekte mit Sprechzeiten.
-- E-Mails sind Platzhalter: durch echte Adressen ersetzen, damit die Anmeldung funktioniert.
insert into public.makler (slug, name, email, firma, termin_dauer_min) values
  ('anna-beispiel', 'Anna Beispiel', 'anna@example.com', 'Torbogen Immobilien', 60),
  ('jonas-muster', 'Jonas Muster', 'jonas@example.com', 'Kubus Immobilien', 45),
  ('lea-probe', 'Lea Probe', 'lea@example.com', 'Eichenhaus Immobilien', 30),
  ('tom-exempel', 'Tom Exempel', 'tom@example.com', 'Nordlicht Immobilien', 30)
on conflict (slug) do nothing;

-- Montag bis Freitag 10 bis 18 Uhr, Samstag 10 bis 14 Uhr
insert into public.verfuegbarkeit (makler_id, wochentag, von, bis)
select m.id, d, '10:00', case when d = 6 then '14:00'::time else '18:00'::time end
  from public.makler m cross join generate_series(1, 6) d
 where not exists (select 1 from public.verfuegbarkeit v where v.makler_id = m.id);
