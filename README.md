# Rundgang

Next.js-Website mit scrollgesteuerten Video-Rundgängen durch Wohnungen und Häuser. Jedes Objekt ist
ein Ordner mit einem Datenblatt (`objekt.json`), Einzelbildern aus dem Video und Raumfotos. Seiten,
Exposé und Terminbuchung entstehen daraus automatisch, auf Deutsch und Englisch.

Die vier Objekte unter `public/objekte/` sind Beispiele mit erfundenen Angaben, jedes in einem
der vier Designs. Videos und Fotos stammen von Pexels (freie Lizenz); die Fotos zeigen andere
Wohnungen als die Videos.

```
app/[lang]/page.tsx                  Übersicht aller Objekte            /de, /en
app/[lang]/[objekt]/page.tsx         Rundgang                           /de/<id>
app/[lang]/[objekt]/expose/page.tsx  Exposé zum Drucken bzw. als PDF    /de/<id>/expose
app/[lang]/verwaltung/page.tsx       Terminverwaltung für Makler        /de/verwaltung
app/api/…                            Termine, Kalender-Feed, REST-API, Cron
components/Rundgang.tsx              Tour-Engine (Canvas, Scroll, Haltepunkte, Overlays, Laden)
components/Grundriss.tsx             Grundriss und bemaßter Raumplan aus Raumpolygonen
lib/objekt.ts                        Datentypen und Hilfsfunktionen
lib/termine/                         freie Zeiten, Buchung, Supabase, Webhooks, iCal
supabase/                            Migration und Beispieldaten
tools/frames.sh                      Video → WebP-Einzelbilder in drei Varianten
tools/haltepunkte.py                 schärfstes Standbild je Raum
public/objekte/<id>/                 objekt.json, frames/, fotos/
```

## Entwickeln

```
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

Ohne Supabase-Zugangsdaten läuft alles im Demo-Modus: Termine lassen sich auswählen und
„buchen“, werden aber nicht gespeichert.

## Ablauf des Rundgangs

1. **Fakten-Seite** über dem stark unscharfen ersten Videobild. Unten ein flacher Ladebalken.
   Wer weiterscrollen will, bevor 35 % geladen sind, sieht kurz einen Hinweis darüber.
2. **Rundgang**: Scrollen spielt das Video vor und zurück. In jedem Raum hält die Tour auf einem
   scharfen Standbild an. Name, m² und Maße stehen fest unten links; Satz, Stichworte und Foto
   laufen rechts durch, solange man im Raum ist. Auf dem Handy nur das Wichtigste.
3. **Raum im Detail**: Der Raum wird unscharf und dient als Hintergrund. Darauf der bemaßte
   Raumplan, Daten, längerer Text und alle Fotos untereinander (Antippen öffnet sie groß).
4. **Grundriss**: klein mit mitlaufendem Punkt, groß mit Geschoss-Umschalter; Antippen eines
   Raums springt dorthin.
5. **Ende**: wieder unscharf, darauf alle Daten, Grundrisse, Lage mit Karte, Terminbuchung,
   Makler und Exposé.

## Neues Objekt

1. Video in 4K drehen, ruhig gehen und in jedem Raum 2–3 Sekunden stehen bleiben.
2. Ordner `public/objekte/<id>/` anlegen und eine vorhandene `objekt.json` als Vorlage kopieren.
   Die `id` wird zur Adresse.
3. Einzelbilder erzeugen:
   ```
   tools/frames.sh video.mp4 public/objekte/<id> 10
   ```
   Schreibt `frames/2560`, `frames/1920` (Querformat) und `frames/hoch` (Mittelausschnitt für
   Handys) plus `frames/frames.json`. `QUALITAET=76` setzt die WebP-Qualität.
4. Je Raum `von` (Sekunde, ab der der Raum gilt) und `halt` (Sekunde des Standbilds) eintragen,
   dann die Standbilder suchen lassen:
   ```
   python3 tools/haltepunkte.py video.mp4 public/objekte/<id>
   ```
5. Raumfotos nach `fotos/` legen (WebP, etwa 1800 px breit).
6. `npm run build`: Übersicht, Rundgang und Exposé sind in beiden Sprachen dabei.

## objekt.json

Texte sind immer `{ "de": "…", "en": "…" }`. Längen in Metern.

| Feld | Inhalt |
|---|---|
| `id`, `demo` | Ordnername; `demo: true` blendet „Beispielobjekt, alle Angaben erfunden“ ein |
| `design` | `magazin`, `bauplan`, `wohnlich` oder `mix` |
| `akzent` | optional: Akzentfarbe des Maklers, überschreibt die des Designs |
| `titel`, `kurz`, `beschreibung` | Überschrift, ein Satz, Fließtext |
| `adresse` | `strasse`, `plz`, `ort`, `stadtteil` |
| `angebot` | Kauf: `art: "kauf"`, `kaufpreis`, optional `hausgeld`, `provision`. Miete: `art: "miete"`, `kaltmiete`, `nebenkosten`, `heizkosten`, `kaution`, `provision` |
| `eckdaten` | `wohnflaeche`, `zimmer`, `grundstueck`, `baujahr`, `etage`, `bezug`, `heizung`, `energie`, `stellplatz` |
| `ausstattung` | Stichworte |
| `geschosse` | `[{ id, name }]`, eines oder mehrere |
| `raeume[]` | `id`, `name`, `geschoss`, `von`, `halt`, `form` (Polygon `[[x, y], …]` in Metern), `deckenhoehe`, `satz` (in der Tour), `text` (in der Detailansicht), `merkmale`, `fotos[]` (`datei`, `alt`, `quelle`) |
| `nebenraeume` | Räume, die nur im Grundriss erscheinen: `name`, `geschoss`, `form` |
| `lage` | `lat`, `lng`, `radius` (Meter, ungefähre Lage), `text`, `wege[]` (`ziel`, `minuten`, `art`) |
| `makler` | `id` (= `slug` in Supabase), `name`, `firma`, `telefon`, `email`, optional `foto`, `logo` |
| `termine` | `dauer` einer Besichtigung in Minuten |
| `quellen` | Quellenzeile für Exposé und Seitenende |

Fläche, Maße und Grundriss werden aus `form` berechnet. L-förmige Räume sind einfach Polygone
mit mehr Ecken.

## Designs

Makler wählen ein Design, sie gestalten nicht frei. Alle Schriften sind frei (Google Fonts).

| Design | Schriften | Charakter |
|---|---|---|
| `magazin` | Bodoni Moda, Libre Franklin | viel Weißraum, große ruhige Typografie |
| `bauplan` | IBM Plex Sans Condensed, IBM Plex Mono | feine Linien, Maße, Raster |
| `wohnlich` | Alegreya, Alegreya Sans | warmer Papierton, Holz- und Erdfarben |
| `mix` | Spectral, Archivo, IBM Plex Mono | ruhiges Layout, Zahlen und Pläne präzise |

Jedes Objekt lässt sich mit `?design=<name>` in einem anderen Design ansehen.

Die HomeView-Seiten (Übersicht, Verwaltung) nutzen die Hausschrift Geist und das Logo aus
`components/Logo.tsx`. Die Bildmarke liegt einzeln als `public/homeview-bildmarke.svg`, das
Favicon als `app/icon.svg`.

## Terminverwaltung mit Supabase

### Einrichten

1. Supabase-Projekt anlegen.
2. Migration einspielen: `supabase db push` (Supabase CLI) oder den Inhalt von
   `supabase/migrations/20261221000000_terminverwaltung.sql` im SQL-Editor ausführen.
3. Makler anlegen: `supabase/seed.sql` anpassen (echte E-Mail-Adressen) und ausführen.
   `slug` muss zu `makler.id` in der `objekt.json` passen.
4. Unter Authentication die E-Mail-Anmeldung (Magic Link) aktivieren und die Website-Adresse
   als Redirect-URL eintragen. Meldet sich ein Makler mit seiner E-Mail an, wird das Konto
   automatisch mit seinem Eintrag in `makler` verknüpft.
5. Umgebungsvariablen in Vercel (bzw. `.env.local`):

   | Variable | Wert |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Projekt-URL |
   | `NEXT_PUBLIC_SUPABASE_KEY` | Publishable Key (früher „anon“) |
   | `SUPABASE_SECRET_KEY` | Secret Key (früher „service_role“), nur auf dem Server |
   | `CRON_SECRET` | beliebige lange Zeichenkette für den Kalender-Import |

### Datenmodell

- `makler`: Stammdaten, Termindauer, Puffer, Vorlauf, Buchungszeitraum, Webhook, iCal-Import.
- `verfuegbarkeit`: Sprechzeiten je Wochentag.
- `sperrzeit`: Urlaub, Feiertage, einzelne Blöcke.
- `belegt_extern`: belegte Zeiten aus dem Kalender des Maklers.
- `termin`: Anfragen mit Status `angefragt`, `bestaetigt`, `abgesagt`. Eine Exclusion-Constraint
  verhindert Doppelbuchungen auch bei gleichzeitigen Anfragen.

Row Level Security: Ein angemeldeter Makler sieht und ändert nur seine eigenen Daten. Besucher
greifen nie direkt auf die Datenbank zu; Buchungen laufen über die API-Routen mit dem Secret Key.

### Schnittstellen zu anderen Systemen

| Weg | Wofür |
|---|---|
| iCal-Feed `/api/kalender/<feed_token>.ics` | Termine in Google Kalender, Outlook, Apple Kalender abonnieren |
| iCal-Import (`ics_import_url`) | belegte Zeiten aus dem Kalender des Maklers übernehmen; täglich per Vercel-Cron |
| Webhook (`webhook_url`) | POST bei `termin.angefragt`, `termin.bestaetigt`, `termin.abgesagt`; signiert mit HMAC-SHA256 im Header `x-rundgang-signatur: sha256=…`. Passt zu Zapier, Make, n8n und CRM-Systemen wie onOffice oder FlowFact über deren Webhook-Eingang |
| REST `GET /api/v1/termine?seit=…&status=…` | Termine abrufen, mit `Authorization: Bearer tk_…` |
| REST `PATCH /api/v1/termine/<id>` | Status setzen, Body `{ "status": "bestaetigt" }` |

API-Schlüssel und Feed-Token erzeugt der Makler in der Verwaltung; gespeichert wird nur ein Hash.

### Grenzen

- Die Website verschickt selbst keine E-Mails. Bestätigungen laufen über den Webhook
  (z. B. Zapier → Mail) oder der Makler schreibt selbst.
- Der iCal-Import löst keine Serientermine (RRULE) auf, nur einzelne Termine.
- Der Cron läuft täglich, weil der Vercel-Hobby-Tarif nicht öfter erlaubt.

## Medien und Größe

Die vier Beispielobjekte belegen rund 270 MB in `public/objekte`. Für viele Objekte lohnt sich
ein Speicher außerhalb des Repos, etwa ein öffentlicher Supabase-Storage-Bucket mit derselben
Ordnerstruktur. Dann `NEXT_PUBLIC_MEDIEN_BASIS` auf dessen Adresse setzen; `objekt.json` und
`frames.json` bleiben im Repo.

Die Karte nutzt Kacheln von OpenStreetMap. Für viel Verkehr einen eigenen Kachel-Anbieter
eintragen (`components/Karte.tsx`), die OSM-Server sind dafür nicht gedacht.
