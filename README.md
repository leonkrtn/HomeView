# Wohnungstour

Next.js-Website mit scrollgesteuerten Video-Rundgängen durch Wohnungen. Jede Wohnung ist nur
ein Ordner mit Einzelbildern aus dem Video und einem Datenblatt; Seiten entstehen automatisch.

```
app/
  page.tsx              Übersicht aller Wohnungen  (/)
  [wohnung]/page.tsx    Tour einer Wohnung         (/<name>, statisch erzeugt)
  globals.css           Look: weiß, Serifen-Überschriften, eine Akzentfarbe
components/Tour.tsx     Tour-Engine (Canvas, Scroll, Raumanzeige, Minimap, Laden)
lib/                    Typen und Einlesen der Wohnungsordner
tools/frames.sh         Video → scharfe WebP-Einzelbilder in drei Varianten
public/wohnungen/
  <name>/               config.json, grundriss.svg, frames/{2560,1920,hoch}, frames/frames.json
```

## Entwickeln

```
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## Neue Wohnung

1. Ordner `public/wohnungen/<name>/` anlegen, `config.json` aus `demo-wohnung` kopieren und anpassen.
   Der Ordnername wird zur Adresse: `/<name>`.
2. Frames erzeugen: `tools/frames.sh <video.mp4> public/wohnungen/<name> 15 [start] [ende]`
   **Am besten mit 4K-Video**, sonst wird es auf Retina-Bildschirmen und Handys unscharf.
   (höchstens 600 Bilder pro Größe; bei langen Videos senkt das Skript die fps, die Tour blendet
   dann weich zwischen den Bildern über).
3. Raumwechsel (`von`/`bis` in Sekunden) in `config.json` eintragen.
4. Grundriss als `grundriss.svg` zeichnen (dunkle Linien, **transparenter Hintergrund**; die Tour
   zeigt ihn invertiert als weiße Linien auf dem Video); `viewBox` in `config.json` angeben, je Raum
   `flaeche` (x, y, Breite, Höhe) und `weg` (Punkte, die der Marker in diesem Raum abläuft).
5. `npm run build`: Übersicht und Tour-Seite sind automatisch dabei.

## config.json

| Feld | Bedeutung |
|---|---|
| `titel`, `adresse`, `preis`, `preisArt` | Eckdaten im Kopf |
| `kurz` | ein Satz für Übersicht und Exposé |
| `preisWert` | Preis als Zahl in Euro, ergibt „Preis pro m²“ |
| `beschreibung` | Fließtext im Exposé |
| `details` | weitere Eckdaten als `[["Baujahr", "2019"], …]` |
| `ausstattung` | Liste von Stichworten |
| `flaeche`, `zimmer`, `etage` | Fläche in m², Zimmerzahl, Etage |
| `akzent` | einzige Akzentfarbe (Preis, Marker, Button) |
| `demo` | `true` blendet „Beispielwohnung · alle Angaben frei erfunden“ ein |
| `videoQuelle` | Quellenzeile am Seitenende |
| `vhProSekunde` | Scrolllänge pro Videosekunde (Standard 70) |
| `titelbild` | Bildnummer für die Vorschau auf der Übersicht (Standard: bei 30 %) |
| `grundriss` | `datei` und `viewBox` des Grundrisses |
| `raeume[]` | `name`, `qm`, `von`, `bis`, `flaeche`, `weg`, optional `info` (ein Satz) und `merkmale` (Stichworte) |
| `makler` | `name`, `firma`, `foto` (Datei im Wohnungsordner, leer = Initialen), `telefon`, `email` |

## Was die Tour macht

- Titel, Preis und Eckdaten liegen kompakt oben direkt auf dem Video, Raum und Grundriss unten,
  jeweils über einem dezenten dunklen Verlauf statt auf Karten.
- Eine Raumleiste unten zeigt den Fortschritt je Raum; Antippen springt zum Raum.
- „Exposé“ öffnet ein Panel mit allen Angaben (Eckdaten, Preis pro m², Beschreibung,
  Räume mit m², Ausstattung, Makler). Dieselben Angaben stehen am Ende der Seite.

- Scrollen spielt das Video vor und zurück (Canvas, Retina-Auflösung, weiches Nachziehen und Überblenden).
- Beim Raumwechsel blendet sie Raumname und m² ein und markiert den Raum im Grundriss.
- Ein Punkt in der Grundriss-Minimap läuft mit.
- Wählt pro Bildschirm die kleinste Bildvariante, die ohne Hochskalieren reicht:
  `2560` (Retina-Laptops, große Monitore), `1920` (normale Bildschirme),
  `hoch` (9:16-Ausschnitt in voller Videohöhe für Handys und Tablets im Hochformat).
  Bei Datensparmodus die kleinste Variante.
- Im Stillstand zeigt sie immer ein einzelnes, scharfes Bild; überblendet wird nur beim Scrollen.
- Lädt grob nach fein mit echtem Fortschritt in MB und Bildern; die Tour startet, sobald ein
  Viertel geladen ist, der Rest lädt sichtbar nach.

Demo: `public/wohnungen/demo-wohnung` mit Pexels-Video Nr. 7578547 und frei erfundenen Daten.
