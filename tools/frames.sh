#!/usr/bin/env bash
# Video -> scharfe Einzelbilder (WebP) in mehreren Varianten.
#
#   tools/frames.sh <video> <wohnungs-ordner> [fps] [start-sek] [ende-sek]
#
# Varianten (die Tour wählt pro Bildschirm die kleinste, die ohne Hochskalieren reicht):
#   2560  quer, für große und Retina-Bildschirme     (nur wenn das Video mind. 2560 px breit ist)
#   1920  quer, für normale Bildschirme
#   hoch  Mittelausschnitt 9:16 in voller Videohöhe, für Handys und Tablets im Hochformat
#
# Bestes Ergebnis mit 4K-Video. MAX_BILDER (Standard 600) begrenzt die Bilder pro Variante;
# bei langen Videos senkt das Skript die fps, die Tour blendet dann weich über.
#
# Beispiel: tools/frames.sh rohvideo.mp4 public/wohnungen/demo-wohnung 15
set -euo pipefail

VIDEO=${1:?Video fehlt}
ZIEL=${2:?Wohnungs-Ordner fehlt}
FPS=${3:-15}
START=${4:-}
ENDE=${5:-}
QUALITAET=${QUALITAET:-80}
MAX_BILDER=${MAX_BILDER:-600}

command -v ffmpeg >/dev/null || { echo "ffmpeg fehlt" >&2; exit 1; }

ZEIT=()
[ -n "$START" ] && ZEIT+=(-ss "$START")
[ -n "$ENDE" ] && ZEIT+=(-to "$ENDE")

DAUER=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VIDEO")
read -r QW QH < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$VIDEO" | tr ',' ' ')
FPS=$(python3 -c "
d=float('$DAUER'); s=float('${START:-0}'); e=float('${ENDE:-0}') or d
print(round(min(float('$FPS'), ($MAX_BILDER - 0.5) / (e - s)), 3))")
echo "Video ${QW}x${QH}, ${DAUER}s, verwende $FPS fps"
[ "$QW" -lt 3000 ] && echo "Hinweis: Für scharfe Bilder auf Retina-Bildschirmen und Handys ein 4K-Video verwenden." >&2

OUT="$ZIEL/frames"
rm -rf "$OUT"
mkdir -p "$OUT"

VARIANTEN=()
[ "$QW" -ge 2560 ] && VARIANTEN+=("2560|scale=2560:-2:flags=lanczos,unsharp=5:5:0.4")
VARIANTEN+=("1920|scale=1920:-2:flags=lanczos,unsharp=5:5:0.4")
VARIANTEN+=("hoch|crop=trunc(ih*9/32)*2:ih,scale=-2:'min(ih,2160)':flags=lanczos,unsharp=5:5:0.3")

json=""
N=0
for V in "${VARIANTEN[@]}"; do
  NAME=${V%%|*}; FILTER=${V#*|}
  mkdir -p "$OUT/$NAME"
  ffmpeg -v error -y "${ZEIT[@]}" -i "$VIDEO" \
    -vf "fps=$FPS,$FILTER" \
    -c:v libwebp -quality "$QUALITAET" -compression_level 5 \
    "$OUT/$NAME/%04d.webp"
  N=$(ls "$OUT/$NAME" | wc -l)
  BYTES=$(cat "$OUT/$NAME"/*.webp | wc -c)
  read -r W H < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$OUT/$NAME/0001.webp" | tr ',' ' ')
  [ -n "$json" ] && json+=","
  json+="\"$NAME\":{\"w\":$W,\"h\":$H,\"bytes\":$BYTES}"
  echo "$NAME: $N Bilder ${W}x${H}, $((BYTES / 1048576)) MB"
done

cat > "$OUT/frames.json" <<JSON
{"fps":$FPS,"count":$N,"sizes":{$json},"stand":"$(date -u +%Y%m%d%H%M%S)"}
JSON
echo "fertig: $OUT/frames.json"
