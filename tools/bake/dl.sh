#!/bin/bash
# Downloads Berlin's building register (ALKIS floor counts) and tree register for every block listed in blocks.txt that
# reaches into Berlin (the ones with a u_<block>.txt). Run after osm_split.py, region.js and urls.js. Skips files that are already there, so it can be re-run after a failure.
cd "$(dirname "$0")/raw" && rm -f ../failed.txt
ok() { [ -s $1 ] && head -c 40 $1 | grep -q FeatureCollection; }
get() { local f=$1 u=$2; ok $f && return; for t in 1 2 3 4; do
  curl -s -m 600 -A "moon-spots-bake/1.0" "$u" -o $f -w "$f %{http_code} %{size_download}\n"; ok $f && return; sleep $((t * 5)); done; echo "FAILED $f"; echo $f >> ../failed.txt; }
for k in $(cat ../blocks.txt); do
  [ -f u_$k.txt ] || continue
  i=0; for u in $(cat u_$k.txt); do i=$((i+1)); n=(x alkis street park); get ${n[$i]}_$k.json "$u" & done; wait
done
[ -s ../failed.txt ] && { echo "$(wc -l < ../failed.txt) downloads failed (listed in tools/bake/failed.txt): run dl.sh again"; exit 1; }
echo ALL DONE
