#!/usr/bin/env bash
# Baut eine veröffentlichbare Seite: Engine + eine Wohnung -> dist/<name>/
#
#   tools/build.sh <name>
set -euo pipefail
NAME=${1:?Name der Wohnung fehlt (Ordner unter wohnungen/)}
ROOT=$(cd "$(dirname "$0")/.." && pwd)
SRC="$ROOT/wohnungen/$NAME"
DIST="$ROOT/dist/$NAME"
[ -f "$SRC/config.json" ] || { echo "$SRC/config.json fehlt" >&2; exit 1; }
[ -f "$SRC/frames/frames.json" ] || { echo "Frames fehlen: tools/frames.sh ausführen" >&2; exit 1; }
rm -rf "$DIST"
mkdir -p "$DIST/wohnung"
cp "$ROOT/engine/tour.css" "$ROOT/engine/tour.js" "$DIST/"
sed 's#<body>#<body data-base="wohnung/">#' "$ROOT/engine/index.html" > "$DIST/index.html"
cp -r "$SRC/." "$DIST/wohnung/"
# <title> aus config.json übernehmen
python3 - "$DIST/index.html" "$SRC/config.json" <<'PY'
import html, json, sys
p, c = sys.argv[1], json.load(open(sys.argv[2], encoding="utf-8"))
s = open(p, encoding="utf-8").read().replace("<title>Wohnungstour</title>", "<title>%s</title>" % html.escape(c["titel"]))
open(p, "w", encoding="utf-8").write(s)
PY
echo "gebaut: $DIST ($(find "$DIST" -type f | wc -l) Dateien)"
