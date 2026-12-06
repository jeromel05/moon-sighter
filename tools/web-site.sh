#!/bin/bash
# Puts together the web app's site (the iPhone version: Safari → Share → Add to Home Screen) in a folder:
#   tools/web-site.sh <outDir>
# The app as built from src/ (index.html), the web app's files (web/: manifest, service worker, icons) and the built-in
# map tiles. Other areas come from the data site, as in the Android app. GitHub Pages serves it from this repo
# (.github/workflows/pages.yml); to try it locally: tools/web-site.sh /tmp/site && python3 tests/serve.py 8767 /tmp/site
# The service worker keeps its copies under two versions stamped here: a new app or new map data replaces them.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd); T=${1:?usage: tools/web-site.sh <outDir>}
node "$ROOT/tools/build.js" --check   # the page must match src/
rm -rf "$T"; mkdir -p "$T"
cp "$ROOT/index.html" "$T/"; cp -R "$ROOT/web/." "$T/"; cp -RL "$ROOT/android-app/www/tiles" "$T/tiles"
touch "$T/.nojekyll"   # served as is
APP_V=$(git -C "$ROOT" rev-parse --short HEAD)$(git -C "$ROOT" diff --quiet HEAD -- index.html web || echo "-$(date +%s)")
TILES_V=$(cat "$T/tiles/index.json" "$T/tiles/terrain/index.json" | (command -v sha256sum >/dev/null && sha256sum || shasum -a 256) | cut -c1-12)   # new map data or new terrain: new copies
sed -i.bak "s/^const APP_V = 'dev', TILES_V = 'dev';/const APP_V = '$APP_V', TILES_V = '$TILES_V';/" "$T/sw.js" && rm "$T/sw.js.bak"
grep -q "APP_V = '$APP_V'" "$T/sw.js" || { echo "could not stamp sw.js"; exit 1; }
echo "Web app site in $T (app $APP_V, tiles $TILES_V)"
