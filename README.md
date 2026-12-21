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
npm test           # Gestaltung, Einreichungen, onOffice; ohne Netz
npm run passwort -- "<passwort>"   # Hash für den Admin-Login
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
| `ADMIN_EMAIL`, `ADMIN_PASSWORT_HASH`, `HOMEVIEW_GEHEIMNIS` | Admin-Login und Sitzungen, siehe [Einreichungen](#einreichungen-konten-und-verwaltung) |
| `HOMEVIEW_SPEICHER`, `HOMEVIEW_DATEN`, `HOMEVIEW_BUCKET` | wo Anfragen, Konten, Uploads und Zahlen liegen: Supabase, sobald es eingerichtet ist, sonst Ordner `.daten/`; siehe [Speicher](#speicher) |

## Ablauf des Rundgangs

1. **Startseite des Objekts** auf weißem Grund: Logo des Maklers, Ort, Titel, ein Satz, großes
   Standbild aus dem Video, Preis, Eckdaten, Beschreibung und Ausstattung. Der Knopf „Rundgang
   starten“ zeigt beim Laden den echten Fortschritt und fährt danach sanft in den ersten Raum.
   Weiterscrollen geht, sobald jedes achte Bild oder 35 % der Daten geladen sind; vorher kommt
   kurz ein Hinweis. Danach hängt nichts mehr am Scrollen, auch auf dem Handy nicht.
2. **Übergang**: Sobald das Ende der Startseite in der oberen Bildhälfte steht, blendet das
   Weiß in das Video über.
3. **Rundgang**: Scrollen spielt das Video vor und zurück, ruhig wie langsames Gehen (80 vh
   Scrollweg pro Videosekunde). Beim Betreten eines Raums steigt sein Name groß über dem noch
   laufenden Video auf. Dann hält das Video an, und der Inhalt scrollt in weißer Schrift direkt
   über das Bild: Raum x von y, Fläche und Maße, Satz, Stichworte, Link „Alle Fotos und Plan“.
   Danach folgen die Fotos groß, abwechselnd rechts und links (höchstens vier je Raum).
   Angehalten wird nur, solange sich dabei etwas bewegt: Ist das letzte Foto oben hinaus, läuft
   das Video weiter. Solange Text über dem Bild steht, wird es dunkler, und im Haltepunkt fährt
   es langsam heran und wieder zurück (`ZOOM`, `DUNKEL` in `components/Rundgang.tsx`). Bleibt
   man stehen, rastet das Bild auf ein ganzes Einzelbild ein. Auf dem Handy stehen über dem
   Video nur Raumname und Maße.
4. **Raumleiste** unten: ein Abschnitt je Raum, der sich mit dem Video füllt; Antippen springt
   zum Raum. Auf dem Handy nur der Fortschritt.
5. **Raumansicht**: Der Knopf „Mehr zu diesem Raum“ (Rechner unten rechts, Handy unten mittig)
   öffnet eine Lightbox, die weich auf- und zugeht: Satz, alle Fotos (Antippen öffnet sie groß,
   Pfeile blättern), Text, Stichworte, bemaßter Raumplan und Daten, dazu der Weg zum Raum davor
   und danach. Unten geht es zur **Gesamtansicht** des Objekts (`/de/<id>/expose`): alle Räume
   mit Plan, Text und Fotos, Grundriss, Daten, Lage und Ansprechpartner, auch als PDF.
6. **Abschluss**: Nach dem letzten Raum wird das Bild unscharf, und gleich darauf schiebt sich
   eine Seite wie aus einem normalen Inserat darüber (`components/Inserat.tsx`): Standbild und die ersten Fotos oben (Antippen
   öffnet sie groß, die Pfeile blättern durch alle Fotos des Objekts), Adresse, Titel, Preis,
   Zimmer und Fläche, Kosten, Eckdaten mit Energieausweis, Beschreibung, Ausstattung, Räume im
   Überblick (öffnen die Raumansicht), Grundriss je Geschoss und Lage. Rechts steht der
   Ansprechpartner mit Anrufen, E-Mail und Website und bleibt beim Scrollen stehen; am Handy
   kommt er nach den Angaben.

Oben auf der Startseite jedes Objekts führt ein Link zurück zur HomeView-Startseite.

## Einreichungen, Konten und Verwaltung

So kommen neue Objekte zu HomeView, ohne dass Dateien per Mail hin und her gehen:

1. **Anfrage** (`/de/anfrage`, verlinkt auf der Startseite): Kontaktdaten und ein paar Eckdaten
   zum Objekt, noch keine Dateien.
2. **Annehmen** in der Verwaltung (`/de/admin/anfragen`): legt ein Makler-Konto an (wenn es für die
   E-Mail noch keins gibt) und darin ein Projekt mit den Angaben aus der Anfrage. Das
   Startpasswort steht genau einmal auf dem Bildschirm und muss dem Makler weitergegeben werden,
   solange kein Mail-Dienst angebunden ist. Konten lassen sich auch von Hand anlegen; selbst
   registrieren kann sich niemand.
3. **Projekt ausfüllen** im Konto (`/de/konto`): alle Angaben für die `objekt.json`
   (Texte, Adresse, Preise, Eckdaten, Stockwerke, Räume mit Maßen, Text und Stichworten,
   Nebenräume, Ansprechpartner, Farbe), dazu Video, Fotos je Raum, Logo, Porträt und
   Unterlagen. Speichert von selbst. Dateien gehen in Stücken von 4 MB hoch; bricht die
   Verbindung ab, wählt man dieselbe Datei noch einmal und es geht an der Stelle weiter.
   Mit Konto legt der Makler weitere Projekte direkt an.
4. **Einreichen**: geht erst, wenn das Nötige da ist (Titel, Ort, Preis, Fläche, Zimmer,
   Räume mit Maßen, Video, alle Uploads fertig). Bis der Admin auf „In Arbeit“ stellt, kann
   der Makler noch ändern.
5. **ZIP** in der Verwaltung (`/de/admin/projekte`): wird beim Herunterladen gebaut und enthält `objekt.json`
   (fertig im Format von `lib/objekt.ts`), `ANLEITUNG.md` mit den Schritten zum Fertigmachen
   und den offenen Punkten, Video, Fotos mit festen Namen, Logo, Unterlagen und alle Eingaben
   als `einreichung.json`. Das ZIP an Claude geben und „mach den Rundgang fertig“ sagen reicht.
   Offen bleibt, was nur mit dem Video geht: Einzelbilder, Zeiten der Räume, Lage der Räume im
   Grundriss, Koordinaten, englische Texte.
6. **Online**: Rundgang veröffentlichen, dann in der Verwaltung den Stand „Online“ mit seiner
   ID setzen. Der Makler sieht im Konto den Link und die Zahlen.

Stände für den Makler: Entwurf, Eingereicht, In Arbeit, Online.

**Aufbau der Ansichten.** Verwaltung und Konto haben links eine Seitenleiste (am Handy eine
Leiste oben), jede Seite einen Kopf mit Titel und Hauptaktion, Listen sind Tabellen. Inhalte
stehen in weißen Boxen mit leichter Rundung auf hellgrauem Grund, ohne lose Trennlinien (die
Ausnahme ist in `gestaltung/verboten.md` unter Regel 5 festgehalten).

- Verwaltung: Übersicht (Kennzahlen, was zu erledigen ist, die älteste Sache zuerst, Entwürfe der
  Makler), Anfragen, Projekte, Konten. Ein Klick auf eine Zeile öffnet rechts ein Blatt mit allen
  Angaben und Aktionen; die Adresse bekommt `?id=…`, Links dorthin öffnen das Blatt direkt.
  Kontaktliste als CSV unter Anfragen.
- Konto: Übersicht (Zahlen über alle Rundgänge, offene Projekte mit dem nächsten Schritt),
  Rundgänge mit Zahlen je Rundgang und Verlauf der letzten 30 Tage, Projekte, Zugang. Im
  Projektformular führt links eine Leiste durch die Abschnitte und zeigt, wo noch etwas fehlt.

**Zahlen im Konto**: Aufrufe (gesamt und 30 Tage), wie weit geschaut wird (Anteil je Raum und
bis zum Ende), Klicks auf den Knopf zur Seite des Maklers, Handy oder Rechner. Der Rundgang
meldet das an `/api/statistik`, ohne Cookies und ohne IP-Adressen; jeder Seitenaufruf bekommt
eine zufällige Kennung, die nur für ihn gilt.

### Einrichten

```
npm run passwort -- "<admin-passwort>"
```

gibt `ADMIN_PASSWORT_HASH` und ein frisches `HOMEVIEW_GEHEIMNIS` aus. Beides zusammen mit
`ADMIN_EMAIL` als Umgebungsvariablen setzen (Vercel oder `.env.local`), nie ins Repository.
Ein neues Geheimnis meldet alle ab.

### Speicher

Alles läuft über `lib/speicher/` (Schnittstelle `Speicher`). Zwei Treiber sind eingebaut:

- `supabase`: Daten in drei Tabellen, Dateien als Stücke in einem privaten Bucket. Für Vercel,
  wo die Platte nicht erhalten bleibt.
- `lokal`: Dateien unter `.daten/` (oder `HOMEVIEW_DATEN`). Für die Entwicklung und einen
  eigenen Server.

Ohne `HOMEVIEW_SPEICHER` gilt: `supabase`, sobald `NEXT_PUBLIC_SUPABASE_URL` und
`SUPABASE_SECRET_KEY` gesetzt sind, sonst `lokal`.

Supabase einrichten:

1. Migration `supabase/migrations/20261223000000_einreichungen.sql` ausführen, im SQL-Editor des
   Projekts oder mit `supabase db push`. Sie legt die Tabellen `homeview_dokument`,
   `homeview_teil` und `homeview_zeile` an, die Funktionen dazu und den privaten Bucket
   `homeview` (5 MB je Stück). Zugriff hat nur der Secret Key; `anon` und `authenticated`
   kommen weder an die Tabellen noch an die Funktionen.
2. In Vercel `NEXT_PUBLIC_SUPABASE_URL` und `SUPABASE_SECRET_KEY` setzen (dieselben wie für die
   Termine). Anderer Bucket-Name: `HOMEVIEW_BUCKET`.

Uploads gehen in Stücken von 4 MB, das passt zu Vercels Grenze je Anfrage. Der ZIP-Download
streamt die Dateien aus dem Bucket und darf bis zu 300 Sekunden laufen (`maxDuration`); bei sehr
großen Videos auf einem Tarif mit kürzerer Grenze das Video lieber direkt aus dem Bucket laden.

Der Passwort-Hash trennt seine Teile mit `:`, nicht mit `$`, weil `.env`-Dateien `$` als
Variable lesen.

### Benachrichtigung

`lib/benachrichtigung.ts` meldet neue Anfragen und Einreichungen. Solange kein Mail-Dienst
angebunden ist, steht die Meldung nur im Server-Log.

### Adressen

`/de/anfrage`, `/de/anmelden`, `/de/konto`, `/de/admin`. Rundgänge dürfen deshalb nicht
`anfrage`, `anmelden`, `konto` oder `admin` heißen.

## Neues Objekt

1. Video in 4K drehen, in einem Zug ohne Schnitt: einmal durch die ganze Wohnung gehen, wie bei einer
   Besichtigung, und in jedem Raum 2–3 Sekunden stehen bleiben. Das ganze Video wird zum Rundgang,
   die Räume sind Haltepunkte darin. Bei langen Videos senkt `frames.sh` die Bildrate (höchstens
   600 Bilder), die Tour blendet dann weich über.
   Für scharfe Bilder: bei Tageslicht und mit allen Lampen an, 4K mit 30 Bildern pro Sekunde,
   langsam gehen. Abends wird jedes Bild länger belichtet und verwischt beim Gehen, das Handy
   glättet das Rauschen weg und mit ihm Holzmaserung und Kanten.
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

### Rundgang aus einem 3D-Modell

Statt eines Videos kann der Rundgang ein Flug durch ein 3D-Modell der Wohnung sein
(Beispiel `dachgeschoss-3d`). Das Modell kommt als `.glb` (glTF 2.0, Maße in Metern, Y nach
oben, Licht in die Texturen gebacken), jeder Raum als eigenes Objekt mit der `id` aus der
`objekt.json`, Dach und Decke als eigenes Objekt `dach`.

1. Modell nach `public/objekte/<id>/modell.glb` legen.
2. Kamerapfad als `tools/modellflug/<id>.json` anlegen (Vorlage: `dachgeschoss-3d.json`). Jeder
   Punkt hat eine Zeit `t`, die Kameraposition `p`, das Blickziel `z` und optional `halt`
   (Sekunden Stillstand) und `raum`. Punkte ohne Halt werden durchfahren. `hoch` am letzten
   Punkt setzt die Schlussansicht fürs Hochformat. Nach dem letzten Raum blendet das Dach aus
   und die Kamera steigt in die Draufsicht. `ausblenden` entfernt Teile wie ein geschlossenes
   Türblatt, durch das die Kamera fliegt.
3. Rendern (Chromium mit Software-Grafik, rund 15 Minuten für 45 Sekunden):
   ```
   node tools/modellflug/render.js tools/modellflug/<id>.json /tmp/flug
   ```
   Schreibt `quer.mp4` (3840 × 2160) und `hoch.mp4` (1216 × 2160, eigener Blickwinkel).
4. Weiter wie bei einem Video, mit der fps aus der Pfad-Datei:
   ```
   tools/frames.sh /tmp/flug/quer.mp4 public/objekte/<id> 12
   python3 tools/haltepunkte.py /tmp/flug/quer.mp4 public/objekte/<id>
   tools/modellflug/hoch.sh /tmp/flug/hoch.mp4 public/objekte/<id>
   ```
   `hoch.sh` ersetzt den Mittelausschnitt durch die echten Hochformat-Bilder.
5. In der `objekt.json` je Raum `von` und `halt` auf die Zeiten des Pfads setzen (`halt` in die
   Mitte des Stillstands).

Arbeitet der Makler mit onOffice, lassen sich Titel, Adresse, Preise, Eckdaten und Texte von
dort übernehmen, siehe [onOffice](#onoffice).

## objekt.json

Texte sind immer `{ "de": "…", "en": "…" }`. Längen in Metern.

| Feld | Inhalt |
|---|---|
| `id`, `demo` | Ordnername; `demo: true` blendet „Beispielobjekt, alle Angaben erfunden“ ein |
| `akzent` | Akzentfarbe des Maklers (Knöpfe, Raumplan) |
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
