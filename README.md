# Rundgang

Next.js-Website mit scrollgesteuerten Video-Rundgängen durch Wohnungen und Häuser. Jedes Objekt ist
ein Ordner mit einem Datenblatt (`objekt.json`), Einzelbildern aus dem Video und Raumfotos. Seiten,
Exposé und Terminbuchung entstehen daraus automatisch, auf Deutsch und Englisch.

Die vier Objekte unter `public/objekte/` sind Beispiele mit erfundenen Angaben. Videos und Fotos stammen von Pexels (freie Lizenz); die Fotos zeigen andere
Wohnungen als die Videos.

```
app/[lang]/page.tsx                  HomeView-Startseite für Makler      /de, /en
app/[lang]/[objekt]/page.tsx         Rundgang                            /de/<id>
app/[lang]/[objekt]/expose/page.tsx  Gesamtansicht des Objekts, auch als PDF  /de/<id>/expose
app/[lang]/verwaltung/page.tsx       Terminverwaltung (ausgeschaltet)    /de/verwaltung
app/api/…                            Termine, Kalender-Feed, REST-API, Cron (ausgeschaltet)
components/Rundgang.tsx              Tour-Engine (Canvas, Scroll, Haltepunkte, Karte, Raumleiste, Abschluss)
components/Einstieg.tsx              Startseite des Objekts
components/Grundriss.tsx             Grundriss und bemaßter Raumplan aus Raumpolygonen
lib/objekt.ts                        Datentypen und Hilfsfunktionen
lib/startseite.ts                    Texte der HomeView-Startseite, Kontaktadresse
lib/funktionen.ts                    Schalter für Funktionen, die im ersten Schritt aus sind
lib/termine/                         freie Zeiten, Buchung, Supabase, Webhooks, iCal
lib/onoffice/                        Anbindung an onOffice enterprise
supabase/                            Migrationen und Beispieldaten
tests/                               Tests: onOffice-Anbindung und Gestaltungsregeln (npm test)
gestaltung/verboten.md               was auf den Seiten nicht vorkommen darf
tools/frames.sh                      Video → WebP-Einzelbilder in drei Varianten
tools/haltepunkte.py                 schärfstes Standbild je Raum
tools/onoffice.ts                    Verbindung zu onOffice prüfen, Objektdaten übernehmen
public/objekte/<id>/                 objekt.json, frames/, fotos/
```

## Entwickeln

```
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm test           # Tests der onOffice-Anbindung, ohne Netz
```

### Was im ersten Schritt an ist

Besucher kommen über einen Link des Maklers auf den Rundgang und sehen Startseite, Räume, Infos
und Fotos. Mehr nicht: Terminbuchung, Verwaltung und alle Termin-Schnittstellen (REST, Kalender,
Webhook, onOffice) sind im Code fertig, aber ausgeschaltet. Die Verwaltung antwortet mit 404,
die API-Routen ebenso.

| Umgebungsvariable | Wirkung |
|---|---|
| `HOMEVIEW_TERMINE=an` | schaltet Terminbuchung (Knopf im Abschluss des Rundgangs), Verwaltung und alle Termin-Schnittstellen ein; braucht Supabase, siehe unten |
| `NEXT_PUBLIC_KONTAKT_EMAIL` | Kontaktadresse auf der HomeView-Startseite; ohne sie steht dort `kontakt@example.com` |

## Ablauf des Rundgangs

1. **Startseite des Objekts** auf weißem Grund: Logo des Maklers, Ort, Titel, ein Satz, großes
   Standbild aus dem Video, Preis, Eckdaten, Beschreibung und Ausstattung. Der Knopf „Rundgang
   starten“ zeigt beim Laden den echten Fortschritt und fährt danach sanft in den ersten Raum.
   Weiterscrollen geht, sobald jedes achte Bild oder 35 % der Daten geladen sind; vorher kommt
   kurz ein Hinweis. Danach hängt nichts mehr am Scrollen, auch auf dem Handy nicht.
2. **Übergang**: Sobald das Ende der Startseite in der oberen Bildhälfte steht, blendet das
   Weiß in das Video über.
3. **Rundgang**: Scrollen spielt das Video vor und zurück. Angehalten wird nur, solange sich
   dabei etwas bewegt: Kommt das Video in einem Raum an, steht es auf einem scharfen Standbild,
   und die Infokarte des Raums scrollt von unten einmal durchs Bild (Raum x von y, Name,
   Fläche, Maße, Satz, Stichworte, drei Fotos). Ist sie oben hinaus, läuft das Video weiter. Der
   Haltepunkt ist also genau so lang wie die Karte (`.halt` in `app/globals.css`), am Rechner
   etwa 1,4 Bildschirmhöhen, auf dem Handy etwa 1,3. Die ganze Karte ist ein Knopf zur
   Raumansicht. Auf dem Handy bleibt sie reduziert: Name, Maße, ein Satz und der Weg zu den
   Fotos. Bleibt man stehen, rastet das Bild auf ein ganzes Einzelbild ein.
4. **Raumleiste** unten: ein Abschnitt je Raum, der sich mit dem Video füllt; Antippen springt
   zum Raum. Auf dem Handy nur der Fortschritt, der Name steht in der Karte.
5. **Raumansicht**: Blatt von rechts mit Satz, allen Fotos (Antippen öffnet sie groß, Pfeile
   blättern), Text, Stichworten, bemaßtem Raumplan und Daten, dazu der Weg zum Raum davor und
   danach.
6. **Abschluss**: Nach dem letzten Raum wird das Bild unscharf. Darüber stehen das Logo des
   Maklers und ein Knopf zurück auf seine Seite (`makler.website`), bei Beispielobjekten zurück
   zur Übersicht.

### Zwei Darstellungen

Schritt 3 bis 5 oben beschreiben die Darstellung **karte** (Standard). Daneben gibt es
**film**. Auf der Startseite jedes Objekts steht unter „Rundgang starten“ die Auswahl
„Ansicht: Mit Infokarte · Als Film“. Die Wahl landet im Link (`?darstellung=film`), so bleibt
sie beim Neuladen und beim Teilen erhalten. Welche Ansicht ein Objekt von sich aus zeigt,
steht in `"darstellung"` in der `objekt.json`.

In der Darstellung **film**:

- läuft das Video ruhiger (80 statt 55 vh Scrollweg pro Videosekunde);
- steigt beim Betreten eines Raums sein Name groß über dem noch laufenden Video auf. Dann hält
  das Video an, und der Inhalt scrollt in weißer Schrift direkt über das Bild: Raum x von y,
  Fläche und Maße, Satz, Stichworte, Link „Alle Fotos und Plan“;
- wird das Bild nur dunkler, solange Text darüber steht, und fährt im Haltepunkt langsam heran
  und wieder zurück, gesteuert vom Scrollen (`ZOOM`, `DUNKEL` in `components/Rundgang.tsx`);
- folgen die Fotos groß, abwechselnd rechts und links (höchstens vier je Raum). Der Haltepunkt
  endet, wenn das letzte Foto oben hinaus ist;
- öffnet ein Knopf „Mehr zu diesem Raum“ (Rechner unten rechts, Handy unten mittig) die
  Raumansicht als Lightbox, die weich auf- und zugeht. Unten in der Lightbox geht es zur
  **Gesamtansicht** des Objekts (`/de/<id>/expose`): alle Räume mit Plan, Text und Fotos,
  Grundriss, Daten, Lage und Ansprechpartner, auch als PDF;
- zeigt das Handy über dem Video nur Raumname und Maße, alles andere steckt in der Lightbox.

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
6. `makler.website` auf die Seite des Maklers setzen, am besten die Exposé-Seite des Objekts.
7. `npm run build`: Der Rundgang ist in beiden Sprachen dabei, die HomeView-Startseite zeigt
   das Objekt mit dem Standbild des größten Raums.

Arbeitet der Makler mit onOffice, lassen sich Titel, Adresse, Preise, Eckdaten und Texte von
dort übernehmen, siehe [onOffice](#onoffice).

## objekt.json

Texte sind immer `{ "de": "…", "en": "…" }`. Längen in Metern.

| Feld | Inhalt |
|---|---|
| `id`, `demo` | Ordnername; `demo: true` blendet „Beispielobjekt, alle Angaben erfunden“ ein |
| `akzent` | Akzentfarbe des Maklers (Knöpfe, Raumplan) |
| `darstellung` | `karte` (Standard) oder `film`, siehe „Zwei Darstellungen“ |
| `titel`, `kurz`, `beschreibung` | Überschrift, ein Satz, Fließtext |
| `adresse` | `strasse`, `plz`, `ort`, `stadtteil` |
| `angebot` | Kauf: `art: "kauf"`, `kaufpreis`, optional `hausgeld`, `provision`. Miete: `art: "miete"`, `kaltmiete`, `nebenkosten`, `heizkosten`, `kaution`, `provision` |
| `eckdaten` | `wohnflaeche`, `zimmer`, `grundstueck`, `baujahr`, `etage`, `bezug`, `heizung`, `energie`, `stellplatz` |
| `ausstattung` | Stichworte |
| `geschosse` | `[{ id, name }]`, eines oder mehrere |
| `raeume[]` | `id`, `name`, `geschoss`, `von`, `halt`, `form` (Polygon `[[x, y], …]` in Metern), `deckenhoehe`, `satz` (in der Tour), `text` (in der Detailansicht), `merkmale`, `fotos[]` (`datei`, `alt`, `quelle`) |
| `nebenraeume` | Räume, die nur im Grundriss erscheinen: `name`, `geschoss`, `form` |
| `lage` | `lat`, `lng`, `radius` (Meter, ungefähre Lage), `text`, `wege[]` (`ziel`, `minuten`, `art`) |
| `makler` | `id` (= `slug` in Supabase), `name`, `firma`, `telefon`, `email`, optional `foto`, `logo`, `website` (Ziel des Knopfs im Abschluss) |
| `termine` | `dauer` einer Besichtigung in Minuten |
| `onoffice` | optional: `id` (Datensatz-ID) oder `objektnr` (externe Objektnummer) des Objekts in onOffice |
| `quellen` | Quellenzeile für Exposé und Seitenende |

Fläche, Maße und Grundriss werden aus `form` berechnet. L-förmige Räume sind einfach Polygone
mit mehr Ecken.

## Gestaltung

Es gibt ein einziges Design. Makler gestalten nicht selbst; sie bringen Logo (`makler.logo`) und
Akzentfarbe (`akzent`) mit. Schrift ist überall Schibsted Grotesk (SIL Open Font License,
Google Fonts). Die Bilder der Startseite und der HomeView-Übersicht sind Standbilder aus dem
Video, gehören also sicher zur selben Wohnung.

Was verboten ist (runde, hinterlegte Info-Blöcke, Verläufe, Emojis, Floskeln und mehr), steht
in `gestaltung/verboten.md`; `npm test` prüft den automatisch prüfbaren Teil.

Die HomeView-Seiten nutzen das Logo aus `components/Logo.tsx` (Bildmarke und Schriftzug). Das
Startvideo `public/start/rundgaenge.mp4` ist ein Zusammenschnitt der vier Beispielvideos. Das
Favicon liegt als `app/icon.svg`.

## Terminverwaltung mit Supabase

Im ersten Schritt ausgeschaltet; alles hier gilt erst mit `HOMEVIEW_TERMINE=an`.

### Einrichten

1. Supabase-Projekt anlegen.
2. Migrationen einspielen: `supabase db push` (Supabase CLI) oder die Dateien aus
   `supabase/migrations/` der Reihe nach im SQL-Editor ausführen.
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
   | `HOMEVIEW_TERMINE` | `an` |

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
| Webhook (`webhook_url`) | POST bei `termin.angefragt`, `termin.bestaetigt`, `termin.abgesagt`; signiert mit HMAC-SHA256 im Header `x-rundgang-signatur: sha256=…`. Passt zu Zapier, Make, n8n und CRM-Systemen mit Webhook-Eingang |
| onOffice (`onoffice_zugang`) | direkt in onOffice: Interessent und Aktivität, siehe unten |
| REST `GET /api/v1/termine?seit=…&status=…` | Termine abrufen, mit `Authorization: Bearer tk_…` |
| REST `PATCH /api/v1/termine/<id>` | Status setzen, Body `{ "status": "bestaetigt" }` |

API-Schlüssel und Feed-Token erzeugt der Makler in der Verwaltung; gespeichert wird nur ein Hash.

### Grenzen

- Die Website verschickt selbst keine E-Mails. Bestätigungen laufen über den Webhook
  (z. B. Zapier → Mail) oder der Makler schreibt selbst.
- Der iCal-Import löst keine Serientermine (RRULE) auf, nur einzelne Termine.
- Der Cron läuft täglich, weil der Vercel-Hobby-Tarif nicht öfter erlaubt.

## onOffice

Die Anbindung an onOffice enterprise liegt in `lib/onoffice/`. Sie ist fertig gebaut, wird aber
erst mit der Terminbuchung aktiv (`HOMEVIEW_TERMINE=an`) und nur für Makler, die einen Zugang
hinterlegt haben. Es gibt dafür bewusst keine Oberfläche.

| Datei | Inhalt |
|---|---|
| `lib/onoffice/client.ts` | Anfragen an `https://api.onoffice.de/api/stable/api.php`, Signatur HMAC-SHA256 Version 2 wie im offiziellen PHP-SDK von onOffice |
| `lib/onoffice/abbildung.ts` | Termin → Adresse und Aktivität, onOffice-Objekt → `objekt.json`; ohne Netz testbar |
| `lib/onoffice/abgleich.ts` | Abgleich bei Anfrage, Bestätigung und Absage; Fehler halten die Buchung nie auf |
| `supabase/migrations/20261222000000_onoffice.sql` | Tabelle `onoffice_zugang`, Spalte `termin.onoffice_adresse_id` |
| `tools/onoffice.ts` | Verbindung prüfen, Objektdaten übernehmen |
| `tests/onoffice.test.ts` | Signatur gegen das Testbeispiel des SDK, Abbildungen, Anfrage gegen einen lokalen Server |

### Was passiert

- **Anfrage** (`termin.angefragt`): Der Interessent wird als Adresse angelegt, mit
  Dublettenprüfung (`checkDuplicate`); eine vorhandene Adresse wird nicht überschrieben
  (`noOverrideByDuplicate`). Ihre ID merkt sich der Termin. Dazu kommt eine Aktivität an Adresse
  und Objekt mit Zeit, Objekt, Kontakt und Nachricht.
- **Bestätigung und Absage**: je eine weitere Aktivität an derselben Adresse.
- Das Objekt in onOffice findet HomeView über `onoffice.id` oder `onoffice.objektnr` in der
  `objekt.json`. Fehlt beides, hängt die Aktivität nur an der Adresse.
- Ergebnis oder Fehlermeldung steht danach in `onoffice_zugang.letzte_meldung`.

### Einrichten für einen Makler

1. In onOffice einen API-Benutzer anlegen (Extras → Einstellungen → API-Benutzer) und Token und
   Secret notieren. Der Benutzer braucht Rechte auf Adressen, Objekte und Aktivitäten.
2. Verbindung prüfen:
   ```
   ONOFFICE_TOKEN=… ONOFFICE_SECRET=… npm run onoffice -- test
   ```
3. Zugang hinterlegen (SQL-Editor von Supabase; die Tabelle ist nur mit dem Secret Key lesbar):
   ```sql
   insert into public.onoffice_zugang (makler_id, token, secret, aktivitaet_art)
   select id, '<token>', '<secret>', 'Besichtigung' from public.makler where slug = '<makler-slug>';
   ```
   `aktivitaet_art` und `aktivitaet_typ` müssen so heißen wie im onOffice-Konto des Maklers,
   sonst leer lassen.
4. In jeder `objekt.json` des Maklers `"onoffice": { "objektnr": "…" }` eintragen.

### Objektdaten aus onOffice übernehmen

```
ONOFFICE_TOKEN=… ONOFFICE_SECRET=… npm run onoffice -- objekt <Objektnummer oder ID> [ordner-id]
```

gibt das Grundgerüst einer `objekt.json` aus: Titel, Adresse, Preise, Wohnfläche, Zimmer,
Baujahr, Beschreibung, Lage, Ausstattung und die Zuordnung `onoffice`. Räume, Fotos, Makler,
Geschosse und englische Texte kommen danach dazu.

### Stand

Aufbau und Signatur der Anfragen sowie die Feldnamen stammen aus dem offiziellen SDK und dem
WordPress-Plugin von onOffice. Gegen ein echtes onOffice-Konto ist die Anbindung noch nicht
getestet; das ist der erste Schritt, sobald ein Testzugang da ist. Termine im Kalender von
onOffice legt sie noch nicht an, nur Adressen und Aktivitäten.

## Medien und Größe

Die vier Beispielobjekte belegen rund 270 MB in `public/objekte`. Für viele Objekte lohnt sich
ein Speicher außerhalb des Repos, etwa ein öffentlicher Supabase-Storage-Bucket mit derselben
Ordnerstruktur. Dann `NEXT_PUBLIC_MEDIEN_BASIS` auf dessen Adresse setzen; `objekt.json` und
`frames.json` bleiben im Repo.
