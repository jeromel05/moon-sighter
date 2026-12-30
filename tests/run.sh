#!/bin/bash
# Runs the browser tests on a test site built from the repo (tests/make-site.js), several at a time.
#   tests/run.sh             quick set (about 30 s): the main flows, scrolling the map, German, downloads, sun mode, events, clouds, the Sky tab, skylines, layout, privacy, map gestures and the keyboard, the events calendar, live "now", finding a street, the bigger map, a bad connection, the skyline chart, the area growing after a search
#   tests/run.sh full        everything (about a minute): adds lists, races, dates, playback, captions, the light on the map and speed
#   tests/run.sh sun events  just these (names of files in tests/browser/)
# Env: JOBS (browsers at once, default 4), OUT (keep logs and screenshots there), FAKE_NOW (the moment the tests run at,
# default 24 Nov 2026 21:00 Berlin time: full moon, dark; the same every run, so results do not depend on the clock).
# Exits 1 if any test fails.
cd "$(dirname "$0")" || exit 2
QUICK="scroll search german packs downloads sun events clouds sky skylines now location direction tabs layout privacy webapp gestures calendar live find place world terrain streets streets-edges mapmax wide network moved elsewhere answer share cafes chart grow"
FULL="$QUICK lists race timeline dates playback captions light perf"
case "${1:-quick}" in quick) LIST=$QUICK;; full) LIST=$FULL;; *) LIST="$*";; esac
JOBS=${JOBS:-4}; OUT=${OUT:-$(mktemp -d)}; mkdir -p "$OUT"; rm -f "$OUT/failed"; start=$(date +%s)

export FAKE_NOW=${FAKE_NOW:-2026-11-24T20:00:00Z}
node ../tools/build.js > /dev/null || exit 1
SITE=$(mktemp -d); NOW=$FAKE_NOW node make-site.js "$SITE" > /dev/null || exit 1
HTTP=$((8800 + RANDOM % 900)); python3 serve.py $HTTP "$SITE" & SRV=$!; disown $SRV
trap 'kill $SRV 2>/dev/null; rm -rf "$SITE"' EXIT
for i in $(seq 50); do curl -s -o /dev/null "http://127.0.0.1:$HTTP/tiles/index.json" && break; sleep 0.2; done
URL="http://127.0.0.1:$HTTP/?cloudapi=http://127.0.0.1:$HTTP/clouds.json&geoapi=http://127.0.0.1:$HTTP/geo.json&terrainapi=http://127.0.0.1:$HTTP/host/terrain/&tilesapi=http://127.0.0.1:$HTTP/host/ofm/"

port=$((9400 + RANDOM % 400))
for t in $LIST; do
  [ -f "browser/$t.js" ] || { echo "no test browser/$t.js"; echo "$t" >> "$OUT/failed"; continue; }
  while [ "$(jobs -rp | wc -l)" -ge "$JOBS" ]; do sleep 0.3; done
  port=$((port + 1))
  ( if PORT=$port timeout 600 node cdp.js "$URL&t=$t" "$OUT/$t" "browser/$t.js" > "$OUT/$t.log" 2>&1; then echo "ok    $t"
    else echo "FAIL  $t   (log: $OUT/$t.log)"; grep -E "^FAIL|RESULT" "$OUT/$t.log" | head -6 | cut -c1-220 | sed 's/^/        /'; echo "$t" >> "$OUT/failed"; fi ) &
done
wait
n=$(echo $LIST | wc -w | tr -d ' '); f=$( [ -f "$OUT/failed" ] && wc -l < "$OUT/failed" | tr -d ' ' || echo 0)
echo "$((n - f)) of $n passed in $(( $(date +%s) - start )) s · logs and screenshots in $OUT"
[ "$f" = 0 ]
