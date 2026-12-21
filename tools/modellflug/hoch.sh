#!/usr/bin/env bash
# Ersetzt frames/hoch und frames/halt/hoch durch Bilder aus einem eigenen Hochformat-Video.
# tools/frames.sh schneidet das Hochformat sonst aus der Mitte des Querformats; bei einem
# gerenderten Flug gibt es ein echtes Hochformat mit eigenem Blickwinkel.
#
#   tools/modellflug/hoch.sh <hoch.mp4> public/objekte/<id>
#
# Vorher: tools/frames.sh <quer.mp4> public/objekte/<id> <fps> und tools/haltepunkte.py.
set -euo pipefail
VIDEO=${1:?Hochformat-Video fehlt}
ZIEL=${2:?Objekt-Ordner fehlt}
QUALITAET=${QUALITAET:-80}
META="$ZIEL/frames/frames.json"
FPS=$(python3 -c "import json;print(json.load(open('$META'))['fps'])")
rm -rf "$ZIEL/frames/hoch"; mkdir -p "$ZIEL/frames/hoch" "$ZIEL/frames/halt/hoch"
ffmpeg -v error -y -i "$VIDEO" -vf "fps=$FPS,scale=1214:2160:flags=lanczos" -c:v libwebp -quality "$QUALITAET" -compression_level 5 "$ZIEL/frames/hoch/%04d.webp"
python3 - "$VIDEO" "$ZIEL" <<'PY'
import json, subprocess, sys, time
from pathlib import Path
video, ziel = sys.argv[1], Path(sys.argv[2])
meta_pfad = ziel / "frames" / "frames.json"
meta = json.loads(meta_pfad.read_text())
hoch = sorted((ziel / "frames" / "hoch").glob("*.webp"))
assert len(hoch) == meta["count"], f"{len(hoch)} Hochformat-Bilder, erwartet {meta['count']}"
for raum, h in (meta.get("halt") or {}).items():
    t = h["bild"] / meta["fps"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.4f}", "-i", video, "-frames:v", "1",
                    "-vf", "scale=1214:2160:flags=lanczos", "-c:v", "libwebp", "-quality", "84",
                    str(ziel / "frames" / "halt" / "hoch" / f"{raum}.webp")], check=True)
meta["stand"] = time.strftime("%Y%m%d%H%M%S", time.gmtime())  # neue Bilder, neue Adressen
meta["sizes"]["hoch"] = {"w": 1214, "h": 2160, "bytes": sum(p.stat().st_size for p in hoch)}
meta_pfad.write_text(json.dumps(meta, separators=(",", ":")))
print(f"hoch: {len(hoch)} Bilder, Standbilder für {len(meta.get('halt') or {})} Räume")
PY
