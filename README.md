# Rundgang

Next.js-Website mit scrollgesteuerten Video-Rundgängen durch Wohnungen und Häuser. Jedes Objekt ist
ein Ordner mit einem Datenblatt (`objekt.json`), Einzelbildern aus dem Video und Raumfotos. Seiten,
Exposé und Terminbuchung entstehen daraus automatisch, auf Deutsch und Englisch.

Die vier Objekte unter `public/objekte/` sind Beispiele mit erfundenen Angaben, jedes in einem
der vier Designs. Videos und Fotos stammen von Pexels (freie Lizenz); die Fotos zeigen andere
Wohnungen als die Videos.

```
app/[lang]/page.tsx                  Startseite mit Video und Vorschauen /de, /en
app/[lang]/[objekt]/page.tsx         Rundgang                           /de/<id>
app/[lang]/[objekt]/expose/page.tsx  Exposé zum Drucken bzw. als PDF    /de/<id>/expose
app/[lang]/verwaltung/page.tsx       Terminverwaltung für Makler        /de/verwaltung
app/api/…                            Termine, Kalender-Feed, REST-API, Cron
components/Rundgang.tsx              Tour-Engine (Canvas, Scroll, Haltepunkte, Blätter, Laden)
components/Einstieg.tsx              Fakten-Seite, je Design ein eigener Aufbau
components/Grundriss.tsx             Grundriss und bemaßter Raumplan aus Raumpolygonen
lib/objekt.ts                        Datentypen und Hilfsfunktionen
lib/termine/                         freie Zeiten, Buchung, Supabase, Webhooks, iCal
supabase/                            Migration und Beispieldaten
tools/frames.sh                      Video → WebP-Einzelbilder in drei Varianten
tools/haltepunkte.py                 schärfstes Standbild je Raum
tools/vorschau.js                    Vorschaubilder der Fakten-Seiten für die Startseite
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

1. **Fakten-Seite** auf weißem Grund, je Design anders aufgebaut. Unten ein flacher Ladebalken,
   der den echten Ladestand zeigt und bei 100 % verschwindet. Wer weiterscrollen will, bevor
   35 % geladen sind, sieht kurz einen Hinweis darüber.
2. **Übergang**: Sobald das Ende der Fakten-Seite in der oberen Bildhälfte steht, blendet das
   Weiß in das scharfe Video über.
3. **Rundgang**: Scrollen spielt das Video vor und zurück. In jedem Raum hält die Tour auf einem
   scharfen Standbild an. Name, m² und Maße stehen in einem deckenden Block am Rand, darüber
   Satz, Stichworte und Foto, solange man im Raum ist. Magazin und Magazin und Plan zeigen die
   Infos rechts, Bauplan und Wohnlich links, der kleine Grundriss steht auf der anderen Seite.
   Auf dem Handy nur das Wichtigste.
4. **Raum im Detail**: deckendes Blatt am Rand mit bemaßtem Raumplan, Daten, längerem Text und
   allen Fotos untereinander (Antippen öffnet sie groß). Das Video bleibt daneben scharf.
5. **Grundriss**: klein mit mitlaufendem Punkt, groß mit Geschoss-Umschalter; Antippen eines
   Raums springt dorthin.
6. **Ende**: zurück ins Weiß, dann großer Preis, alle Daten, Grundrisse, Lage mit Karte,
   Terminbuchung, Makler und Exposé.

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
6. `npm run build`: Startseite, Rundgang und Exposé sind in beiden Sprachen dabei.
7. Vorschau für die Startseite erzeugen, bei laufendem Server: `node tools/vorschau.js
   http://localhost:3000`, danach neu bauen. Ohne Vorschau zeigt die Startseite ein Standbild.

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

Makler wählen ein Design, sie gestalten nicht frei. Es gibt nur drei Schriften, alle frei
(SIL Open Font License, Google Fonts): Schibsted Grotesk, Chivo und Familjen Grotesk.

Die Designs unterscheiden sich im Aufbau der Fakten-Seite, nicht nur in der Schrift. Jedes
nutzt höchstens zwei Gestaltungsmittel.

| Design | Schriften | Fakten-Seite | Mittel |
|---|---|---|---|
| `magazin` | Schibsted Grotesk | großes Standbild läuft rechts aus der Seite, der Titel ragt hinein; Eckdaten als Fließtext, nach großem Abstand ein sehr großer Preis | großer Titel, Weißraum |
| `bauplan` | Chivo | Grundriss auf der halben Seite, Daten im Schriftfeld unten rechts wie auf einer Planzeichnung | Linien, Zahlen in fester Breite |
| `wohnlich` | Familjen Grotesk | kleinere Schrift, Standbilder in verschiedenen Größen leicht versetzt, kein Zwei-Spalten-Raster | weiche Ecken, Versatz |
| `mix` | Schibsted Grotesk, Zahlen in Chivo | riesiger Preis, Zahlen auf Haarlinien, Bild läuft links aus der Seite | Haarlinien, große Zahlen |

Die Bilder der Fakten-Seite sind Standbilder aus dem Video, gehören also sicher zur selben
Wohnung. Jedes Objekt lässt sich mit `?design=<name>` in einem anderen Design ansehen.

Die HomeView-Seiten (Startseite, Verwaltung) nutzen das Logo aus `components/Logo.tsx`
(Bildmarke und Schriftzug) und Schibsted Grotesk für Schriftzug und Text. Das Startvideo
`public/start/rundgaenge.mp4` ist ein Zusammenschnitt der vier Beispielvideos. Das Favicon liegt als `app/icon.svg`.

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
