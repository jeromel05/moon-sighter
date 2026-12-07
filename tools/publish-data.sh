#!/bin/bash
# Publishes the district packs as a static site on GitHub Pages:  tools/publish-data.sh <outDir>   (after packs.js)
# The site is a public repo (REPO, default jeromel05/moon-spots-data) with one commit, force-pushed each time, so it never
# grows with old data. The terrain (terrain/, from publish-terrain.sh) is kept as it is. Packs from the previous build stay online for copies of the app that have not been updated yet.
#   tools/publish-data.sh --privacy   only updates the privacy policy pages, as a small commit on top (the packs stay as they are)
set -e
. "$(dirname "$0")/git-identity.sh"   # commit as this repo's noreply address, never the global email
OUT=$1; REPO=${REPO:-jeromel05/moon-spots-data}; W=$(mktemp -d)
L='s/(PRIVACY\.de\.md)/(privacy-de)/; s/(PRIVACY\.md)/(privacy)/'   # the privacy policy at <site>/privacy and <site>/privacy-de
if [ "$OUT" = --privacy ]; then
  git clone -q --depth 1 --filter=blob:none --sparse "https://github.com/$REPO.git" "$W" && git -C "$W" sparse-checkout set --no-cone /privacy.md /privacy-de.md   # just these two, not the packs
  sed "$L" "$(dirname "$0")/../PRIVACY.md" > "$W/privacy.md"; sed "$L" "$(dirname "$0")/../PRIVACY.de.md" > "$W/privacy-de.md"
  cd "$W"; if git diff --quiet; then echo "The privacy pages are already up to date"; exit 0; fi
  git add privacy.md privacy-de.md && git commit -q -m "Privacy policy update" && git push -q origin main
  echo "Updated https://${REPO%%/*}.github.io/${REPO#*/}/privacy and …/privacy-de (GitHub Pages takes a minute or two)"; exit 0
fi
[ -f "$OUT/host/packs.json" ] || { echo "no $OUT/host/packs.json: run packs.js first"; exit 1; }
# an existing site must be cloned (it holds the terrain and the previous packs, which the force-push would otherwise drop)
if gh repo view "$REPO" >/dev/null 2>&1; then git clone -q --depth 1 "https://github.com/$REPO.git" "$W" || { echo "could not clone $REPO: nothing published"; exit 1; }
else gh repo create "$REPO" --public --description "Map data packs and terrain for the Moon spots app (OSM ODbL, Geoportal Berlin dl-de/zero-2-0, GeoBasis-DE/LGB dl-de/by-2-0, Terrain Tiles)"; fi
mkdir -p "$W/packs"
NEW=$(ls "$OUT/host/packs" | sed -E 's/.*-([0-9]{8})\.ndjson\.gz/\1/' | sort -u | tail -1)
PREV=$(ls "$W/packs" 2>/dev/null | sed -E 's/.*-([0-9]{8})\.ndjson\.gz/\1/' | grep -v "$NEW" | sort -u | tail -1 || true)
for f in "$W"/packs/*.ndjson.gz; do [ -e "$f" ] || continue; case "$f" in *"-$NEW.ndjson.gz"|*"-$PREV.ndjson.gz") ;; *) rm "$f";; esac; done
cp "$OUT"/host/packs/*.ndjson.gz "$W/packs/"; cp "$OUT/host/README.md" "$OUT/host/packs.json" "$W/"
sed "$L" "$(dirname "$0")/../PRIVACY.md" > "$W/privacy.md"; sed "$L" "$(dirname "$0")/../PRIVACY.de.md" > "$W/privacy-de.md"
cd "$W" && rm -rf .git && git init -q -b main && git add -A && git commit -q -m "District packs $NEW" && git remote add origin "https://github.com/$REPO.git" && git push -q -f origin main
gh api "repos/$REPO/pages" >/dev/null 2>&1 || gh api -X POST "repos/$REPO/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null
echo "Published $NEW (kept ${PREV:-nothing older}) to https://${REPO%%/*}.github.io/${REPO#*/}/"
