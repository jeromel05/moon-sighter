# Moon spots Berlin

Finds street and park spots in Kreuzberg, north Neukölln and Friedrichshain where the moon is not hidden by buildings or trees, for any night. Also shows the moon's path in 3D, and the planets and bright constellations visible from the city.

The whole app is one file, `index.html`, with no dependencies. The built-in map data lives in `android-app/www/tiles/`; `tiles` at the root links to it.

## Run it

```sh
python3 -m http.server 8767   # then open http://localhost:8767/
```

## Android app

`android-app/` is a Capacitor wrapper. `android-app/build.sh` copies `index.html` into `www/`, syncs, and builds a signed release `Moon-spots.apk` in the project root.

- Needs JDK 21 and the Android SDK; paths are set in `build.sh`.
- Signing reads `~/.android/moonspots-release.properties` and the keystore it names. They are kept outside this repo; updates install over the app only with that same key.

## Tools

| File | What it does |
| --- | --- |
| `tools/bake/dl.sh` | Downloads raw chunks from Overpass (OSM) and Geoportal Berlin into `tools/bake/raw/` |
| `tools/bake.js <outDir>` | Builds `tiles/` from those chunks with the app's own engine |
| `tools/overview.js <tilesDir>` | Bakes `overview.json`, the light base map |
| `tools/stars.py` | Builds the star and constellation catalogue (needs `pip install ephem`); paste it into `SKYCAT` |
| `tools/icon.js <outDir>` | Draws the app icons |

## Tests

`tests/cdp.js` drives headless Chrome over the DevTools protocol (Node 22+, Chrome installed):

```sh
W=360 H=780 DPR=3 node tests/cdp.js "http://localhost:8767/?v=1" /tmp/shot stepsUI.js
```

## Data

© OpenStreetMap contributors (ODbL); Geoportal Berlin / ALKIS buildings and the Baumkataster tree register (dl-de/by-2-0).
