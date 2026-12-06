#!/bin/bash
# Publishes the terrain (tools/terrain/out, made by tools/terrain.js) as a static site on GitHub Pages, in a public repo of
# its own (REPO, default jeromel05/moon-spots-terrain), so the map packs keep the room on theirs. One commit, force-pushed
# each time, so the repo never grows with old data. The app fetches <site>/<square>.bin.gz (16-terrain.js, TERR.host).
#   tools/publish-terrain.sh
set -e
OUT=$(cd "$(dirname "$0")" && pwd)/terrain/out; REPO=${REPO:-jeromel05/moon-spots-terrain}; W=$(mktemp -d)
[ -f "$OUT/index.json" ] || { echo "no $OUT/index.json: run node tools/terrain.js first"; exit 1; }
n=$(ls "$OUT"/*.bin.gz | wc -l | tr -d ' '); [ "$n" -gt 800 ] || { echo "only $n squares in $OUT: build the whole world first (node tools/terrain.js)"; exit 1; }
gh repo view "$REPO" >/dev/null 2>&1 || gh repo create "$REPO" --public --description "Terrain for the Moon spots app: 30-arc-second heights in 5° squares, from the Terrain Tiles (SRTM, GMTED2010, ETOPO1 and national models)"
cp "$OUT"/*.bin.gz "$OUT/index.json" "$W/"
node -e '
const ix = require(process.argv[1]);
require("fs").writeFileSync(process.argv[2], `# Terrain for Moon spots

Heights in metres on a 30″ grid (about 0.9 km), in 5° squares named by their south-west corner (N50E010 is 50–55°N,
10–15°E), from 60°S to 85°N; a square that is not here is open sea. Each file is 600 × 600 cell centres, north row
first, each row as differences from the cell before (the first from 0) in zigzag varints, gzipped. Made by
tools/terrain.js in https://github.com/jeromel05/moon-sighter, which reads it in src/engine/terrain.js.

The sea is set to at least sea level; the land keeps its height. The data was resampled (bilinear) from zoom 8 of the
Terrain Tiles, so peaks come out lower than they are and anything finer than about 1 km is smoothed away.

## Sources

${ix.sources}

The Terrain Tiles: https://registry.opendata.aws/terrain-tiles/ (attribution: https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
Neither the U.S. Geological Survey nor any other source has approved or endorsed these changes.
`);' "$OUT/index.json" "$W/README.md"
touch "$W/.nojekyll"
cd "$W" && git init -q -b main && git add -A && git commit -q -m "Terrain, $n squares" && git remote add origin "https://github.com/$REPO.git" && git push -q -f origin main
gh api "repos/$REPO/pages" >/dev/null 2>&1 || gh api -X POST "repos/$REPO/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null
echo "Published $n squares to https://${REPO%%/*}.github.io/${REPO#*/}/"
