# Development

Changing, testing and publishing the app. The map data has [its own page](map-data.md).

## Project layout

| Path | What it is |
| --- | --- |
| `index.html` | The whole app in one file, with no dependencies. It is built from `src/`: edit there, then run `node tools/build.js` |
| `src/page.html`, `src/style.css` | The page and its styles |
| `src/engine/` | `astro.js` (moon, sun and planet positions), `core.js` (map data, skylines, visibility, the clock in the place's time zone), `magnetic.js` (the World Magnetic Model, for the compass), `tz.js` (the time zone of any place, from tz-lookup), `terrain.js` (the horizon of hills and mountains) and `mvt.js` (OpenFreeMap's vector map tiles into the app's map data, read in a worker); also used by the Node tools |
| `src/app/` | The interface, in numbered parts joined in order: language, state, controls, map data and downloads, search, timeline, map, lists, 3D view, stars, events, clouds, the answer on top, cafés, sharing, start-up, the web app |
| `android-app/www/tiles/` | Built-in map data: 81 tiles of about 1 km plus `overview.json`, the light base map, and `world.json`, the world map and its towns. `tiles` at the root links here. |
| `android-app/` | Capacitor wrapper for Android |
| `web/` | The web app's files (iPhone version): `manifest.webmanifest`, the icons, and `sw.js`, the service worker that keeps the app and the tiles it used for offline use |
| `tools/bake/` | The data pipeline: `grid.json` (the tile grid, the region and the built-in area), `osm_split.py`, `region.js`, `urls.js`, `dl.sh`, `lod2.js` (with `utm.js`), `areas.js` (the packs and the outlines on the map) |
| `tools/bake.js`, `overview.js`, `packs.js` | Build the tiles, the light base map and the packs |
| `tools/cafes.py` | Lists the cafés and restaurants with outdoor seating (`tiles/cafes.json`), from the same OpenStreetMap extract |
| `tools/publish-data.sh` | Publishes the packs to the data site |
| `tools/web-site.sh <outDir>` | Puts together the web app's site (the iPhone version); GitHub Pages publishes it from `.github/workflows/pages.yml` |
| `tools/stars.py` | Builds the star and constellation catalogue (`pip install ephem`); paste the output into `STAR_DATA` in `src/app/12-star-data.js` |
| `tools/faint-stars.js` | Adds the fainter stars (to magnitude 5) from the Yale Bright Star Catalogue to `src/app/12-star-data.js` |
| `tools/terrain.js`, `publish-terrain.sh` | Build the terrain (5° squares at 30″ from the Terrain Tiles; the downloads stay in `tools/terrain/raw`) and publish it to the data site, under `terrain/` |
| `tools/world.js` | Builds `tiles/world.json` (Natural Earth, GeoNames) and `src/engine/tz.js` (tz-lookup); the downloads stay in `tools/world/raw` |
| `docs/` | The guide to the app, how it works, development, the map data, the Play Store texts |
| `docs/global-plan.md` | The plan for taking the app to the whole world, and how far it has got |
| `docs/limitations.md` | What the app does not do, or only roughly, and what would fix it |
| `tools/icon.js <outDir>` | Draws the app icons |
| `tools/build.js` | Joins `src/` into `index.html`; `--check` tells whether `index.html` is up to date |
| `tests/` | Engine tests, browser tests and their test site (see [Tests](#tests)) |
| `.github/workflows/tests.yml` | Runs the tests on GitHub for every push |
| `.github/workflows/pages.yml` | Publishes the web app on GitHub Pages after the tests pass on `main` |

## Working on the app

The app's code lives in `src/`; `index.html` is generated from it. The parts in `src/app/` are plain scripts joined in order into one scope, so a function in one part can use a constant from another, as long as it runs after both are loaded. After a change:

```sh
node tools/build.js          # index.html from src/ (android-app/build.sh does this too)
tests/run.sh                 # check it
```

To see the raw spots without smoothing, turn on **Settings → Advanced → Show the raw spots**, or open the page with `?points` (`index.html?points`); either is remembered. Only the spots that see the moon (or sun) are drawn, in its colour; the others are left out. The switch is `DEV.points` in `src/app/09-map.js`.

Settings has the everyday options at the top; spot spacing, the height used for buildings without one, coordinates, loading a data file and the demo city sit under **Advanced**.

## Tests

**Engine** (`node --test tests/*.test.js`, a few seconds): moon, sun and planet positions against PyEphem reference values (`tests/fixtures/ephem.json`, made by `tests/fixtures/make-ephem.py`), Berlin time across the clock changes, 14 other time zones around every switch (half-hour and 45-minute zones, switches at midnight, Lord Howe's half-hour summer time), the leaf season in both hemispheres, the World Magnetic Model against NOAA's 100 test values, the time zone of any place against 500 GeoNames towns, skylines and visibility (also against the plain sums, wall by wall and tree by tree), the days the sun shines down a street in both hemispheres; and the service worker (`tests/sw.test.js`) with stand-ins for the browser's caches and network.

**Browser** (`tests/run.sh`): each test drives headless Chrome over the DevTools protocol (`tests/cdp.js`), emulating a Galaxy S25 with touch, and checks what the page shows. The tests run on a test site built from the repo (`tests/make-site.js`): the built-in tiles, two small test districts made from the east edge of the built-in area, and a generated cloud forecast. So they never touch the data site or Open-Meteo, and give the same results anywhere. They need Node 22+, Python 3 and Chrome.

```sh
tests/run.sh               # quick set, about 35 s: search, scrolling the map, German, downloads, sun mode, events and clouds, opening time, location, direction, tabs, layout, privacy, the web app, places away from Berlin, the world, the terrain, a bad connection
tests/run.sh full          # everything, about a minute: adds lists, races, awkward dates, playback, captions, the light on the map, speed
tests/run.sh sun events    # just these tests (files in tests/browser/)
```

| Test | Checks |
| --- | --- |
| `search` | first screen, moving the pin with a tap, a search, the results and a spot's card |
| `german` | the whole page in German with no English left, and red night mode |
| `packs`, `downloads` | asking before a download, the download, Settings, reloads, removal; the pin moving during the question, a missing district, a download that fails its fingerprint |
| `sun` | sun mode: the clock time kept from date to date, midsummer and midwinter shares of sunny spots, Tempelhofer Feld in sun all day, the 3D sun path |
| `events` | eclipses against published times, the coming year's list, jumping to an event, clouds everywhere they appear |
| `webapp` | the web app: manifest and icons, the service worker keeping the app and the tiles it used, a search offline, the install note on an iPhone |
| `direction` | where to look on the spot card, pavement names, the compass, the coming nights list, rain |
| `tabs` | switching tabs, the back button, each tab keeping its scroll position, playback pausing behind a hidden tab |
| `calendar` | the Events tab: each row a link to a page about the event, a planet by a bright star, the dot only for a rare event within a week, shooting stars for a meteor shower (with reduced motion too) |
| `live` | the timeline following the clock until moved, "Now", the next night in the morning; the coming nights' lit share and best time |
| `find` | finding a street or place by name: abbreviations, umlauts, house numbers, the nearest of several streets of one name, the keyboard, no request while typing; online when asked (a stand-in for Nominatim): parks and addresses, one request with what was typed and nothing else (no area, never the pin), places anywhere; the towns of the world by their own, English and German names, picking one making it the place in its own zone |
| `scroll` | fast swipes on a slowed CPU: the map, its light and its names reach beyond the screen and are drawn ahead, so no empty strip comes in at the edge; at rest the map is as a fresh drawing gives it |
| `gestures` | pinch and wheel zoom about the fingers and pointer, a two-finger tap, a touch ending a glide of the map or the 3D view, the timeline and the lists from the keyboard |
| `layout` | nothing sticks out sideways, tap targets at least 38 px, no wrapped buttons; English, German, phone and desktop; a small phone (320 × 568) and a browser toolbar hiding |
| `privacy` | every request goes to the app's own site, the forecast asks only for the fixed grid, the position is never sent or stored |
| `place` | places away from Berlin (a test-only `?place=lat,lon,zone`): Sydney, Adelaide, Singapore, Tromsø and Fiji in their own time zones; nights from dusk in the polar night and under the midnight sun; seasons, phase glyphs, the spot chart and the 3D sky the southern way round; the Southern Cross; the compass's declination; the forecast cell; Berlin unchanged |
| `world` | the place following the pin: Sydney, the Blue Mountains, Auckland across the date line, Badajoz and Elvas across a zone border, and back to Berlin; its zone, name, tonight, events and forecast cell; the old spots cleared and no search where there is no data; the map's projection following, the world map zoomed out, a tap on Tokyo, Fiji across 180°; nothing sent or stored holding the pin; how dark the sky is, the faint stars and meteors under it, and the setting |
| `terrain` | hills and mountains: Berlin's terrain built in (nothing fetched, flat), the spots' skylines raised to it; Kitzbühel among the Alps (one square fetched, named by its corner, kept on the device), the moon rising later over the mountains, "behind the hills", the timeline and the 3D sky; a square that cannot be fetched (a flat horizon, said plainly); Settings off and on |
| `mapmax` | the bigger map: the whole screen above the tab bar with the legend still in view, drawn at its size, in red night mode too; back, forward, Escape and the button; the page under it out of reach; opened as the map tab comes back |
| `wide` | the bigger map on a wide screen: every street tile of the view read once and kept while it is shown |
| `network` | a bad connection: the app's index arriving late, street tiles that fail, a log-in page in place of the terrain, storage that never answers, a lost connection to it, the app in the background meanwhile, a district download that goes quiet |
| `moved` | the pin and the results in step: moved during a search, moved a little and searched again, places that do not exist |
| `elsewhere` | texts by place: the orbit view by hemisphere and by name, total, annular and partial solar eclipses |
| `answer` | the answer at the top, before and after a search (checked against a slow calculation), clouds, new moon, the search on opening |
| `share` | the message, link and picture of a spot, the share sheet and its fallbacks, Android's own way; opening a link: place, date and time, nothing remembered, nothing in a request; broken links |
| `cafes` | terraces in the sun at a time, checked against the sun itself; back to the spots; outside Berlin from the tiles already loaded |
| `chart` | the skyline on the spot card: centred on the moon or sun, a red ring when buildings hide it; the legend on the map |
| `grow` | the area growing after a search: the outer rings' skylines equal to those of a wider search, the answer, lists and light inside the circle unchanged; it waits under a finger, ends with a new search or place, and fetches nothing |
| `light` | the light on the map: each step of the timeline, drawn with what was kept from the step before, looks the same as one drawn from scratch; the map's rim as bright as the rest |
| `lists`, `race`, `timeline`, `dates`, `playback`, `captions`, `perf` | the full set: lists and Settings, taps, and changes to the settings, the pin and the data during calculations, scrubbing, clock-change nights and leap days, the 3D view, captions around new moon, speed on a CPU slowed 4× |

**On GitHub**, `.github/workflows/tests.yml` checks that `index.html` matches `src/`, runs the engine tests and the quick browser set on every push and pull request, and the full set every Monday and on demand. A failed run keeps its logs and screenshots for a week.

**The screenshots** in the README and the [guide](guide.md) come from the scripts in `tests/screens/`, run against the real app (the command is at the top of each).

## Publishing the web app

There is no App Store version (that needs a paid Apple developer account): on an iPhone the app is a web app, added to the Home Screen from Safari. It keeps itself and the map data it has used on the phone, so it works offline. The page shows iPhone visitors how to install it, once.

It is published from this repo by GitHub Pages at `https://jeromel05.github.io/moon-sighter/`: after the tests pass on `main`, `.github/workflows/pages.yml` runs `tools/web-site.sh`, which puts together the app as built from `src/`, the web app's files in `web/` (the manifest, the icons and `sw.js`, the service worker that keeps the offline copy) and the built-in map tiles. So every push updates it, and phones pick up the new version the next time the app opens online. A saved HTML file is not enough on an iPhone: Safari can only install, and keep offline, a page it opened from a web address.

## Building the Android app

`android-app/build.sh` builds a signed `Moon-spots.apk` in the project root, and `Moon-spots.aab`, the bundle for Google Play. Everything for the Play Store (listing texts in English and German, screenshots, feature graphic, the answers for Play Console's forms and the release steps) is in [play-store](play-store/README.md).

You need JDK 21 and the Android SDK; their paths are set in `build.sh`. `./build.sh --install` also installs the new build on your phone, keeping its settings and downloaded districts. For that, enable Developer options on the phone (tap *Build number* seven times in *About phone*) and either:
- **USB:** turn on *USB debugging* and plug the phone in; or
- **Wi-Fi:** turn on *Wireless debugging*, choose *Pair device with pairing code*, and run `adb pair <ip:port> <code>` once, then `adb connect <ip:port>` (the address shown under *Wireless debugging*) whenever the phone has been restarted. Phone and Mac must be on the same network.

`adb` is in `~/Library/Android/sdk/platform-tools/`. Release signing reads `~/.android/moonspots-release.properties` and the keystore it points to. Both are kept outside this repo. Updates only install over an existing copy of the app when they're signed with the same key.
