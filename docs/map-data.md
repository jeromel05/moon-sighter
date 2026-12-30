# Map data

How the built-in tiles and the district downloads are made and published. What is in them is under [How it works](how-it-works.md#the-calculations).

## Rebuilding the map data

```sh
cd tools/bake
curl -LO https://download.geofabrik.de/europe/germany/brandenburg-latest.osm.pbf   # OpenStreetMap with Berlin, 300 MB
python osm_split.py brandenburg-latest.osm.pbf grid.json raw   # pip install osmium; 4 × 4 km blocks, trees, outlines (5 min)
node region.js                                            # the tiles within 10 km of Berlin and Potsdam
node urls.js && ./dl.sh                                   # Berlin's building and tree registers for each block (about 1 GB)
node lod2.js                                              # Brandenburg's 3D building model around them (2,577 squares)
cd .. && OUT=/tmp/moonspots
node bake.js $OUT && node overview.js $OUT && node packs.js $OUT
cp $OUT/app/tiles/* ../android-app/www/tiles/            # built-in tiles, index and base map
python cafes.py bake/brandenburg-latest.osm.pbf           # cafés with outdoor seating, for sun mode (after packs.js: it adds to index.json)
tools/publish-data.sh $OUT                                # the packs to the data site
```

Commit the new built-in tiles and push: the web app is republished with them once the tests pass.

## The data site

The packs are static files, so any web host that allows cross-origin requests will do. They live in the public repo `jeromel05/moon-spots-data`, served by GitHub Pages at `https://jeromel05.github.io/moon-spots-data/`. That is free and keeps the OpenStreetMap-derived data publicly available, as its licence (ODbL) requires. `packs.js` writes that address into `index.json`; set `HOST=...` to use another host. Each build's file names carry the date, and the publish script keeps the previous build's packs online for copies of the app that have not been updated yet. It also publishes the privacy policy at `…/moon-spots-data/privacy` and the German one at `…/privacy-de`, the addresses to give the Play Store. After a change to `PRIVACY.md` or `PRIVACY.de.md` alone, `tools/publish-data.sh --privacy` updates just those two pages.
