#!/bin/bash
# Publishes the web app, the iPhone version (there is no App Store version), on GitHub Pages:
#   tools/publish-web.sh
# The site holds the app as built from src/ (index.html), the web app's files (web/: manifest, service worker, icons) and
# the built-in map tiles (android-app/www/tiles). Other areas come from the data site, as in the Android app.
# On an iPhone or iPad: open the address in Safari, Share → Add to Home Screen.
# Env: REPO (default jeromel05/moon-spots, a public repo made if missing) and DIR (the folder in it, default the root;
# e.g. REPO=jeromel05/moon-spots-data DIR=app puts it next to the packs). Like the data site, the repo keeps one commit,
# force-pushed each time; with DIR, everything else in the repo is left as it is.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd); REPO=${REPO:-jeromel05/moon-spots}; DIR=${DIR:-.}; W=$(mktemp -d)
node "$ROOT/tools/build.js" --check   # the page must match src/
gh repo view "$REPO" >/dev/null 2>&1 || gh repo create "$REPO" --public --description "Moon spots Berlin as a web app: where the moon clears the rooftops, street by street"
git clone -q --depth 1 "https://github.com/$REPO.git" "$W" 2>/dev/null || true
T="$W/$DIR"; if [ "$DIR" = . ]; then find "$W" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +; else rm -rf "$T"; fi; mkdir -p "$T"
cp "$ROOT/index.html" "$T/"; cp -R "$ROOT/web/." "$T/"; cp -RL "$ROOT/android-app/www/tiles" "$T/tiles"
# the versions the service worker keeps its copies under: a new app or new map data replaces the old copies on the phones
APP_V=$(git -C "$ROOT" rev-parse --short HEAD)$(git -C "$ROOT" diff --quiet HEAD -- index.html web || echo "-$(date +%s)")
TILES_V=$(shasum -a 256 "$T/tiles/index.json" | cut -c1-12)
sed -i.bak "s/^const APP_V = 'dev', TILES_V = 'dev';/const APP_V = '$APP_V', TILES_V = '$TILES_V';/" "$T/sw.js" && rm "$T/sw.js.bak"
grep -q "APP_V = '$APP_V'" "$T/sw.js" || { echo "could not stamp sw.js"; exit 1; }
[ "$DIR" = . ] && touch "$W/.nojekyll"   # served as is
cd "$W" && rm -rf .git && git init -q -b main && git add -A && git commit -q -m "Web app $APP_V" && git remote add origin "https://github.com/$REPO.git" && git push -q -f origin main
gh api "repos/$REPO/pages" >/dev/null 2>&1 || gh api -X POST "repos/$REPO/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null
U="https://${REPO%%/*}.github.io/${REPO#*/}/"; [ "$DIR" != . ] && U="$U$DIR/"
echo "Published the web app ($APP_V, tiles $TILES_V) to $U (GitHub Pages takes a minute or two)"
