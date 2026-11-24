#!/bin/bash
# Runs the headless-Chrome tests against a served copy of the app, several at a time.
#   tests/run.sh [quick|full] [url]      default: quick, http://127.0.0.1:8767/
# quick (about a minute): the main flows in English and German, district packs, sun mode, events and clouds.
# full (a few minutes): everything, including the race, playback and edge-case scripts. Run it before a release.
cd "$(dirname "$0")"
SET=${1:-quick}; URL=${2:-http://127.0.0.1:8767/}; JOBS=${JOBS:-4}
QUICK="stepsUI stepsGerman stepsPacks stepsSun stepsEvents stepsReview"
FULL="$QUICK stepsUI2 stepsRace stepsPlan stepsStars stepsEdge stepsPlay stepsCap"
[ "$SET" = full ] && LIST=$FULL || LIST=$QUICK
OUT=$(mktemp -d); port=9400; start=$(date +%s)
for t in $LIST; do
  while [ "$(jobs -rp | wc -l)" -ge "$JOBS" ]; do sleep 0.5; done
  port=$((port + 1))
  ( PORT=$port W=360 H=780 DPR=3 timeout 600 node cdp.js "$URL?t=$t" "$OUT/$t" $t.js > "$OUT/$t.log" 2>&1
    bad=$(grep -E "TIMEOUT|^> .*=> \"EXC|^EXC" "$OUT/$t.log" | grep -v "^> lunarEclipse" | head -3)
    err=$(grep "error box" "$OUT/$t.log" | grep -v "no errors shown")
    if [ -z "$bad$err" ] && grep -q "error box" "$OUT/$t.log"; then echo "ok    $t"; else echo "FAIL  $t  (log: $OUT/$t.log)"; echo "$bad$err" | sed 's/^/      /' | cut -c1-200; fi ) &
done
wait
echo "done in $(( $(date +%s) - start )) s"
