# Wohnungstour-Framework

Scrollgesteuerte Video-Tour für Wohnungen. Die Engine ist für alle Wohnungen gleich;
jede Wohnung besteht nur aus einem Video (als Einzelbilder) und einem Datenblatt.

```
engine/       index.html, tour.css, tour.js   (für alle Wohnungen gleich)
tools/        frames.sh (Video → WebP-Frames), build.sh (Engine + Wohnung → dist/)
wohnungen/
  <name>/     config.json, grundriss.svg, frames/1920, frames/1080, frames/frames.json
```

## Neue Wohnung

1. Ordner `wohnungen/<name>/` anlegen, `config.json` aus `wohnungen/demo-wohnung/` kopieren und anpassen.
2. Frames erzeugen: `tools/frames.sh <video.mp4> wohnungen/<name> 15 [start] [ende]`
   (höchstens 250 Bilder pro Größe, weil ein Artefakt maximal 512 Dateien hat; bei langen
   Videos senkt das Skript die fps, die Engine blendet dann weich zwischen den Bildern über)
3. Raumwechsel (`von`/`bis` in Sekunden) in `config.json` eintragen.
4. Grundriss als `grundriss.svg` zeichnen; `viewBox` in `config.json` angeben, je Raum
   `flaeche` (x, y, Breite, Höhe) und `weg` (Punkte, die der Marker in diesem Raum abläuft).
5. `tools/build.sh <name>` → fertige Seite in `dist/<name>/`.

Lokal ansehen: `cd dist/<name> && python3 -m http.server`.

## config.json

| Feld | Bedeutung |
|---|---|
| `titel`, `adresse`, `preis`, `preisArt` | Eckdaten im Kopf |
| `flaeche`, `zimmer`, `etage` | Fläche in m², Zimmerzahl, Etage |
| `akzent` | einzige Akzentfarbe (Preis, Marker, Button) |
| `demo` | `true` blendet „Beispielwohnung · alle Angaben frei erfunden“ ein |
| `videoQuelle` | Quellenzeile am Seitenende |
| `vhProSekunde` | Scrolllänge pro Videosekunde (Standard 70) |
| `grundriss` | `datei` und `viewBox` des Grundrisses |
| `raeume[]` | `name`, `qm`, `von`, `bis`, `flaeche`, `weg` |
| `makler` | `name`, `firma`, `foto` (Datei im Wohnungsordner, leer = Initialen), `telefon`, `email` |

## Was die Engine macht

- Scrollen spielt das Video vor und zurück (Canvas, Retina-Auflösung, weiches Nachziehen).
- Beim Raumwechsel blendet sie Raumname und m² ein und markiert den Raum im Grundriss.
- Ein Punkt in der Grundriss-Minimap läuft mit.
- Wählt 1920er-Frames für große Bildschirme, 1080er für Handys und bei Datensparmodus.
- Lädt grob nach fein (jedes 16., 8., 4. … Bild) mit echtem Fortschritt in MB und Bildern;
  die Tour startet, sobald ein Viertel geladen ist, der Rest lädt sichtbar nach.

Demo: `wohnungen/demo-wohnung` mit Pexels-Video Nr. 7578547 und frei erfundenen Daten.
