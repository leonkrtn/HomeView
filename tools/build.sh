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
echo "gebaut: $DIST ($(find "$DIST" -type f | wc -l) Dateien)"
