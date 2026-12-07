#!/bin/bash
# Publishes the terrain (tools/terrain/out, made by tools/terrain.js) to the app's data site on GitHub Pages
# (REPO, default jeromel05/moon-spots-data, the same site as the map packs and the privacy policy), under terrain/.
# The rest of the site (packs, privacy pages) is kept as it is. Like publish-data.sh, the site is one commit, force-pushed
# each time, so the repo never grows with old data. publish-data.sh keeps terrain/ in turn. The app fetches
# <site>/terrain/<square>.bin.gz (16-terrain.js, TERR.host). No .nojekyll: GitHub Pages must keep rendering privacy.md as <site>/privacy.
#   tools/publish-terrain.sh
set -e
. "$(dirname "$0")/git-identity.sh"   # commit as this repo's noreply address, never the global email
OUT=$(cd "$(dirname "$0")" && pwd)/terrain/out; REPO=${REPO:-jeromel05/moon-spots-data}; W=$(mktemp -d)
[ -f "$OUT/index.json" ] || { echo "no $OUT/index.json: run node tools/terrain.js first"; exit 1; }
n=$(ls "$OUT"/*.bin.gz | wc -l | tr -d ' '); [ "$n" -gt 800 ] || { echo "only $n squares in $OUT: build the whole world first (node tools/terrain.js)"; exit 1; }
gh repo view "$REPO" >/dev/null 2>&1 || { echo "$REPO does not exist: publish the map packs first (tools/publish-data.sh)"; exit 1; }
git clone -q --depth 1 "https://github.com/$REPO.git" "$W"
[ -f "$W/packs.json" ] || { echo "$REPO has no packs.json: is it the data site?"; exit 1; }
rm -rf "$W/terrain"; mkdir "$W/terrain"
cp "$OUT"/*.bin.gz "$OUT/index.json" "$W/terrain/"
node -e '
const ix = require(process.argv[1]);
require("fs").writeFileSync(process.argv[2], `# Terrain for Moon spots

Heights in metres on a 30″ grid (about 0.9 km), in 5° squares named by their south-west corner (N50E010 is 50–55°N,
10–15°E), from 60°S to 85°N; a square that is not here is open sea. Each file is 600 × 600 cell centres, north row
first, each row as differences from the cell before (the first from 0) in zigzag varints, gzipped. Made by
tools/terrain.js in the Moon spots repository, and read by its src/engine/terrain.js.

The sea is set to at least sea level; the land keeps its height. The data was resampled (bilinear) from zoom 8 of the
Terrain Tiles, so peaks come out lower than they are and anything finer than about 1 km is smoothed away.

## Sources

${ix.sources}

The Terrain Tiles: https://registry.opendata.aws/terrain-tiles/ (attribution: https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
Neither the U.S. Geological Survey nor any other source has approved or endorsed these changes.
`);' "$OUT/index.json" "$W/terrain/README.md"
# the site's README (written by packs.js) points to the terrain; older ones get the pointer added
grep -q '^## Terrain' "$W/README.md" || printf '\n## Terrain\n\nHeights for the hills and mountains on the horizon, in 5° squares: [terrain/](terrain/README.md), with their sources.\n' >> "$W/README.md"
cd "$W" && rm -rf .git && git init -q -b main && git add -A && git commit -q -m "Map packs, terrain ($n squares), privacy policy" && git remote add origin "https://github.com/$REPO.git" && git push -q -f origin main
gh repo edit "$REPO" --description "Map data packs and terrain for the Moon spots app (OSM ODbL, Geoportal Berlin dl-de/zero-2-0, GeoBasis-DE/LGB dl-de/by-2-0, Terrain Tiles)" >/dev/null
gh api "repos/$REPO/pages" >/dev/null 2>&1 || gh api -X POST "repos/$REPO/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null
echo "Published $n squares to https://${REPO%%/*}.github.io/${REPO#*/}/terrain/ (GitHub Pages takes a minute or two)"
