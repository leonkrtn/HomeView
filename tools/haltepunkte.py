#!/usr/bin/env python3
"""Sucht pro Raum das schärfste Bild rund um den Haltepunkt und speichert es als Standbild.

    python3 tools/haltepunkte.py <video> public/objekte/<id>

Liest objekt.json (Räume mit "halt" in Sekunden) und frames/frames.json (fps, Anzahl).
Prüft alle Einzelbilder im Fenster halt ± 0,6 s auf Schärfe (Kantenvarianz) und
schreibt das beste als hochauflösendes Standbild aus dem Originalvideo:

    frames/halt/quer/<raum>.webp   2880 px breit, für Bildschirme im Querformat
    frames/halt/hoch/<raum>.webp   Mittelausschnitt 9:16 in voller Videohöhe

Der gewählte Bildindex landet in frames.json unter "halt", damit die Tour im Stand
genau dieses Bild zeigt.
"""
import json
import subprocess
import sys
import time
from pathlib import Path

from PIL import Image, ImageFilter, ImageStat

FENSTER = 0.6
QUALITAET = 84


def schaerfe(pfad: Path) -> float:
    with Image.open(pfad) as img:
        g = img.convert("L")
        g.thumbnail((960, 960))
        kanten = g.filter(ImageFilter.FIND_EDGES)
        return ImageStat.Stat(kanten).var[0]


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    video, ordner = Path(sys.argv[1]), Path(sys.argv[2])
    objekt = json.loads((ordner / "objekt.json").read_text())
    meta_pfad = ordner / "frames" / "frames.json"
    meta = json.loads(meta_pfad.read_text())
    fps, anzahl = meta["fps"], meta["count"]
    quelle = "1920" if (ordner / "frames" / "1920").exists() else next(iter(meta["sizes"]))

    ziel = ordner / "frames" / "halt"
    for v in ("quer", "hoch"):
        (ziel / v).mkdir(parents=True, exist_ok=True)

    halt = {}
    for raum in objekt["raeume"]:
        mitte = round(raum["halt"] * fps)
        von = max(0, round((raum["halt"] - FENSTER) * fps))
        bis = min(anzahl - 1, round((raum["halt"] + FENSTER) * fps))
        kandidaten = []
        for i in range(von, bis + 1):
            p = ordner / "frames" / quelle / f"{i + 1:04d}.webp"
            if p.exists():
                # Leichter Bonus für Bilder nah am gewünschten Haltepunkt
                kandidaten.append((schaerfe(p) * (1 - 0.04 * abs(i - mitte)), i))
        if not kandidaten:
            print(f"{raum['id']}: keine Bilder gefunden", file=sys.stderr)
            continue
        _, bild = max(kandidaten)
        sekunde = bild / fps
        filter_quer = "scale=2880:-2:flags=lanczos,unsharp=5:5:0.35"
        filter_hoch = "crop=trunc(ih*9/32)*2:ih,unsharp=5:5:0.3"
        for name, vf in (("quer", filter_quer), ("hoch", filter_hoch)):
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-ss", f"{sekunde:.3f}", "-i", str(video),
                 "-frames:v", "1", "-vf", vf, "-c:v", "libwebp", "-quality", str(QUALITAET),
                 str(ziel / name / f"{raum['id']}.webp")],
                check=True,
            )
        halt[raum["id"]] = {"bild": bild, "varianten": ["quer", "hoch"]}
        print(f"{raum['id']}: Bild {bild} ({sekunde:.2f} s) statt {mitte}")

    meta["halt"] = halt
    meta["stand"] = time.strftime("%Y%m%d%H%M%S", time.gmtime())  # neue Standbilder, neue Adressen
    meta_pfad.write_text(json.dumps(meta, separators=(",", ":")))


if __name__ == "__main__":
    main()
