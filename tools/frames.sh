#!/usr/bin/env bash
# Video -> scharfe Einzelbilder (WebP) in zwei Größen.
#
#   tools/frames.sh <video> <wohnungs-ordner> [fps] [start-sek] [ende-sek]
#
# Beispiel: tools/frames.sh rohvideo.mp4 wohnungen/demo-wohnung 15
# Ergebnis: <ordner>/frames/1920/0001.webp …, <ordner>/frames/1080/…, <ordner>/frames/frames.json
set -euo pipefail

VIDEO=${1:?Video fehlt}
ZIEL=${2:?Wohnungs-Ordner fehlt}
FPS=${3:-15}
START=${4:-}
ENDE=${5:-}
QUALITAET=${QUALITAET:-70}

command -v ffmpeg >/dev/null || { echo "ffmpeg fehlt" >&2; exit 1; }

ZEIT=()
[ -n "$START" ] && ZEIT+=(-ss "$START")
[ -n "$ENDE" ] && ZEIT+=(-to "$ENDE")

OUT="$ZIEL/frames"
rm -rf "$OUT"
mkdir -p "$OUT"

json_sizes=""
for B in 1920 1080; do
  mkdir -p "$OUT/$B"
  # Lanczos-Skalierung + leichtes Nachschärfen, damit Standbilder nicht weich wirken
  SCHAERFE=$([ "$B" = 1920 ] && echo "5:5:0.6" || echo "5:5:0.45")
  ffmpeg -v error -y "${ZEIT[@]}" -i "$VIDEO" \
    -vf "fps=$FPS,scale=$B:-2:flags=lanczos,unsharp=$SCHAERFE" \
    -c:v libwebp -quality "$QUALITAET" -compression_level 5 \
    "$OUT/$B/%04d.webp"
  N=$(ls "$OUT/$B" | wc -l)
  BYTES=$(cat "$OUT/$B"/*.webp | wc -c)
  read -r W H < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$OUT/$B/0001.webp" | tr ',' ' ')
  [ -n "$json_sizes" ] && json_sizes+=","
  json_sizes+="\"$B\":{\"w\":$W,\"h\":$H,\"bytes\":$BYTES}"
  echo "$B: $N Bilder, $((BYTES / 1024)) KB"
done

cat > "$OUT/frames.json" <<JSON
{"fps":$FPS,"count":$N,"sizes":{$json_sizes}}
JSON
echo "fertig: $OUT/frames.json"
