<p align="center">
  <img src="docs/logo.png" width="128" alt="Moon spots logo: a full moon beside the Berlin TV tower">
</p>

<h1 align="center">Moon spots</h1>

<p align="center">
  <b>Where in the city can you actually see the moon tonight? And where is it sunny right now?</b><br>
  For every street, path and park across Berlin and Potsdam, and in the towns around them, the app works out whether buildings and trees hide the moon or the sun, minute by minute. Anywhere else on earth it plans the night sky: the moon's and the sun's times, the nights ahead, sky events, the stars and the cloud forecast, in the place's own time.
</p>

<p align="center">
  Runs on your phone, works offline · all of Berlin and Potsdam, one area at a time · the sky anywhere on earth · English and German · one HTML file · Android app, and a web app for iPhone
</p>

---

## How it works

Four tabs at the bottom keep each part on its own screen: **Map** (the map, the timeline, the chosen spot and the best spots and nights), **Sky** (the 3D view of the sky, with the stars and planets if you want them), **Events** (the coming year in the sky, by month) and **Settings**. The moon or sun switch and the date stay at the top on every tab. Android's back button returns to the map, and tapping the open tab scrolls it back to the top.

### 1. Pick a place

Type a street, neighbourhood or town in the field at the top of the map, or tap the map to drop the pin, or use the location button. As you type, the search runs on the phone, over the street and place names of the app's own map, and sends nothing: "Oranienstraße 25" finds Oranienstraße (house numbers are not in the map data), and of several streets with one name the nearest comes first. For more, **Search online** (the last line of the results, or Enter when nothing matched) asks OpenStreetMap's Nominatim, which also knows parks, house numbers, stations and cafés. Only then does what you typed leave the phone, with the outline of the app's whole area, never your position. **Settings → Start at my location** opens the app where you are (your location stays on the phone). The app always opens at the current date and time. The dashed circle shows the search area (1 km by default). The small compass in the corner shows which way the moon is at the chosen time; the button under it makes the map fill the screen for a closer look (the same button, or back, makes it small again). Then tap **Find moon spots here**.

Kreuzberg, north Neukölln and Friedrichshain are built into the app. Zoom out to see Berlin's twelve districts, Potsdam and the towns within about 10 km of them (Falkensee, Teltow, Bernau, Königs Wusterhausen and the rest of the commuter belt). The first time you search in another area, the app offers to download its map data (4 to 14 MB). After that it works offline there too. Areas that are not on the phone yet are shaded darker. As you zoom in, the map names the neighbourhoods and towns, then the main streets, then the side streets. In Settings, the areas outside Berlin are listed under *Around Berlin*, named after their biggest towns and their county.

Outside Berlin and the land around it, the streets and buildings come from [OpenFreeMap](https://openfreemap.org)'s map tiles (OpenStreetMap data), so the map shows the streets with their names and the spot search works there too. The app asks once before it loads them (each request names a square of about 3 km where the map is looked at), keeps the tiles on the device, and Settings → *Streets and buildings outside Berlin* changes the answer; with it off, the app shows the sky only ("Sky only: the street map is off"). There are no trees in those tiles, and a building without a height counts as the median of those nearby that have one (else 15 m in a dense city, 9 m in a town), and in the open country as nothing. Before a search, *Coming nights* shows how long the moon or sun is up over the hills at the pin, in the open, and the map draws the line toward it from the pin. The rest of the app works for any place. The map shows the world (Natural Earth's land, lakes and borders) with its towns, zooms out to the whole earth, and the search field finds any town of 15,000 people or more by its own, English or German name. The timeline, the nights ahead, the events, the 3D sky (with as many stars as the sky there shows), the cloud forecast and the compass all follow the place. Times and dates are the place's own: when that is not the phone's clock, the date says whose it is ("Sydney time").

<p align="center">
  <img src="docs/screenshots/1-pick.png" width="300" alt="Map of Berlin with the twelve districts named, the pin in Kreuzberg and the Find moon spots here button">
  &nbsp;
  <img src="docs/screenshots/1-download.png" width="300" alt="Map of Steglitz with the question: download the map data for Steglitz-Zehlendorf (12 MB)?">
</p>

### 2. See where the moon is visible

The line above the map gives the answer in a sentence: "Tonight: best now, until 04:20 · clear · 6 min from the pin: Admiralstraße". It names the nearest spot whose longest clear stretch is at least 80% as good as the best one's (more than 2½ hours count as 2½), weighs in the cloud forecast, and when tonight is hopeless says why and when the next good night is. Tap it to see the spot. Where all the map data is on the device, the app searches by itself when it opens (not in the browser's data-saver mode); elsewhere the line says when the moon is up and a tap searches.

A spot is placed every 30 m along each street, path and park in the circle. For every spot, the app builds the full 360° skyline of rooftops and treetops as seen from eye height, then checks it against the moon's path.

Once the result is there, the lit area grows on its own by up to 500 m beyond the circle, ring by ring. It never asks to download a district, and outside Berlin it uses only map tiles already on the device; the web app may load a few more of its built-in tiles from its own site, once (not in the browser's data-saver mode). It pauses whenever you touch the app. The answer and the lists stay with the circle, unless no spot in it will do.

The results are drawn as light: the streets, paths and parks where the moon is in view at the chosen time glow teal, the app's colour for "the moon is seen" (its curve on the timeline, its path in 3D, "visible" and the compass use it too; the sun's is amber). Where a building or tree is in the way, the map stays dark. **Whole night** lights each place by how long it sees the moon over the night instead; it and **At this time** sit under the timeline, so the map and the night's chart fit on one screen together. When the forecast says overcast, the light dims and the legend on the map says so in night blue ("☁ 100% overcast"): the spots keep their line of sight, but clouds will most likely hide the moon.

<p align="center">
  <img src="docs/screenshots/2-results.png" width="300" alt="Map with the streets where the moon is visible glowing teal">
</p>

### 3. Tap a spot

The map zooms in and draws the line of sight towards the moon, out to the edge of the map, so you can follow it along the streets. The spot card shows:
- when the moon is in view there;
- whether it is visible at the chosen time. When it only just clears the skyline, the card says so; when it is hidden, it says behind what and from when it is in view;
- three buttons: **Compass**, **Share** and **Google Maps** to open the spot there. The compass is a dial that turns with the phone, with the moon on its rim, an arc showing which way to turn and an arrow in the middle ("Turn right", then "✓ Facing the moon" and how many fists up). Beside it, a quarter circle shows how high the moon stands; held up like a camera, the phone's own tilt shows there too, with "Tilt up a little" or "Right on it". Phone compasses are often off in a city, so a line suggests a figure 8 to calibrate.

**Share** makes a message, a link and a picture of the spot (the moon or sun over its skyline, with the time and where to look) and hands them to the phone's share sheet. If the moon is hidden at the chosen time, the next time it is in view goes out. Whoever opens the link sees the meeting point on the map, at that date and time, with a **Route** button. The place stands after the `#` of the link, so no server sees it, and the friend's own remembered place stays as it was. Links open the web app, also on Android.

Below that is the skyline from that spot, as you would see it looking towards the moon, drawn like the picture that **Share** sends. The dots are the moon's path, with its hours marked; the view turns with the moon as you drag the time. Where buildings hide the moon, its path is red and the moon itself a red ring. Dark shapes are buildings; while the trees are in leaf (late April to early November, or as set in Settings), their crowns show as leaves that let some of the light through.

<p align="center">
  <img src="docs/screenshots/3-spot-map.png" width="300" alt="Zoomed map with the selected spot and a line pointing towards the moon">
  &nbsp;
  <img src="docs/screenshots/3-spot-detail.png" width="300" alt="Spot card: moon in view 16:45 to 07:10, visible at the chosen time, and the moon glowing over the skyline with the hours of its path">
</p>

### 4. Scrub through the night

The timeline shows the moon's height from 16:00 to 08:00, in the same teal as its light on the map. The teal bar along the bottom marks when the selected spot can see it. On the nights around a meteor shower's peak, a pale violet band above it shows when meteors are expected (brighter where there are more), with a small shooting star at the best hour; the line under the chart says how many an hour at the chosen time ("☄ Geminids ~16/h"). Drag it to any time: the map, the skyline and the 3D view all follow. While it shows the current time it moves on with the clock, and in the morning goes on to the coming night. Once you move it, it stays put: a small **Now** button then appears beside the time and takes you back to tonight at the time it is now, following the clock again.

<p align="center">
  <img src="docs/screenshots/4-night.png" width="300" alt="Moon timeline with the time set to 06:00">
</p>

### 5. Best spots and coming nights

The three spots with the longest view of the moon tonight, and the best spot for each of the next 14 nights, with the moon's phase and how much of it is lit, clouds and rain, how long the best spot sees the moon and the best time to go: when the moon stands highest while that spot sees it, in a dark sky (the sun at least 12° below the horizon) and with no overcast forecast at that hour. A night with no such moment shows no best time. The next three show at first; **Show all 14 nights** opens the rest. Tap a night to jump to it.

<p align="center">
  <img src="docs/screenshots/5-best.png" width="300" alt="Best spots: the top three with their viewing time">
  &nbsp;
  <img src="docs/screenshots/5-nights.png" width="300" alt="Coming nights: the best viewing time for each of the next two weeks">
</p>

### 6. The moon's path in 3D

**Sky from here** shows the sky dome above the selected spot, with its real skyline around the edge and the moon's arc through the night.

| Control | What it does |
| --- | --- |
| **Stars** | Draws the bright constellations and names the planets, as they stand at the time shown. |
| **Play** | Runs time forward at up to three days per second. |
| Drag | Turns and tilts the view (the Sky tab fits the screen and does not scroll, so a finger on the view always moves it). |
| Pinch | Zooms. |

**Earth & orbit** explains why: the moon's tilted orbit carries it north and south of the equator every 27.3 days. When it is north, Berlin sees high, long arcs; when it is south, low, short ones.

<p align="center">
  <img src="docs/screenshots/6-sky-3d.png" width="300" alt="3D sky dome with the skyline, the moon's arc, Saturn and labelled constellations">
  &nbsp;
  <img src="docs/screenshots/7-orbit.png" width="300" alt="3D view of Earth with the moon's tilted orbit and the direction of sunlight">
</p>

### 7. Or find the sun

Switch the top bar from **Moon** to **Sun** and the same skylines answer a daytime question: which benches, terraces and corners of a park get direct sun, and when. Everything above works the same way, for the day instead of the night:
- the map shows spots in the sun and in shade;
- **Whole day** colours each spot by its hours of sun;
- the spot card lists when the sun reaches it;
- the 3D view shows the sun's arc, and, in the fainter arcs, how it climbs or sinks over the coming weeks.
- **Sunset** shows the spots that keep the low evening sun (under 6°) longest, where you can watch it go down. The timeline jumps to the low-sun moment most spots share, and picking a spot moves it to that spot's last sun.
- **Cafés** answers "which terrace has sun at 17:00?": cafés, restaurants, bars, beer gardens and ice cream shops with outdoor seating in OpenStreetMap, on the map and in a list, those with an hour of sun left first, nearest first, with the time their sun ends. With none in the sun at that time (in the evening, say), the list shows those with the longest sun of the day, and a tap goes to when it begins. The terrace is taken to be on the pavement in front of the house. Around Berlin the list comes with the app (`tools/cafes.py`); elsewhere from the map tiles of the search, which do not say whether there are tables outside. The button shows only where there is data.

The sun's colour follows its height, as it looks: amber when high, orange as it gets low, red at the horizon, at sunset and at sunrise. Its paths (the timeline, the 3D view) run from amber into red near the horizon, and everything about the chosen time (the light on the map, the compass, the buttons) takes the colour of the sun at that time.

Trees in leaf count as shade from late April to early November. With the forecast on, the spot card also gives the hours of real sunshine expected. For a spot on a street, one line says when the sun next lines up with it, low over the skyline, so it shines straight down the street ("Sun straight down the street around 13 Mar (07:57)").

<p align="center">
  <img src="docs/screenshots/8-sun.png" width="300" alt="Sun mode at 13:00 on 21 June: the sunny streets and parks glow amber">
  &nbsp;
  <img src="docs/screenshots/8-sun-spot.png" width="300" alt="A path near Carl-Herz-Ufer in sun mode: in the sun 05:20 to 20:35, and the sun high over the houses and the trees in leaf">
</p>

### 8. Sky events and clouds

The **Events** tab lists the year ahead for the place (Berlin, or wherever the map is), by month, each under the day it happens (a moment in the small hours under both days of its night: "Sun 13 – Mon 14 Dec"); a dot on the tab marks a rare one (see below) within the next week. Tap an event to read more about it: its Wikipedia article, or for an eclipse its page on timeanddate.com, with the times and an animation for Berlin. The icon on the left is not part of the link: a meteor shower's (☄) plays its shooting stars over the whole app: the screen dims and meteors stream from the shower's radiant, now and then a fireball, with a card saying when and how many to expect, a link to its article and **Close**. The first time you open the tab each day in the three days before a peak, a short burst plays with a note ("☄ Geminids in 2 nights").
- full moons and supermoons, and the dark nights around each new moon;
- lunar eclipses, and solar eclipses as seen from there, with how much of the sun is covered;
- the moon passing close to a planet or a bright star, planets meeting each other, and a planet by a bright star (Mars near Regulus) or among the Pleiades;
- oppositions of Mars, Jupiter and Saturn, and the best evenings or mornings for Mercury and Venus;
- meteor showers, with an honest estimate of how many you might catch from a city park, given the moon;
- in sun mode: solstices, equinoxes and solar eclipses.

The rarer ones carry a line on how often they happen and when the last one was, worked out from the past 20 years (eclipses as seen from the place): "About every 3 years from here · last one 3 years ago". Those that come about every 1½ years or less often (eclipses, Mars at opposition, two planets passing very close) are highlighted and marked **Rare**; supermoons come about twice a year, so they only get the line.

The cloud and rain forecast for the next 16 days appears in several places:
- as a band along the top of the timeline: thin high cloud (which the moon usually shines through) pale on top, thick low and mid cloud below, paler or stronger with the amount. Overcast and fog, which hide the moon, turn the band solid night blue, like a sky without a moon (never yellow, which is the sun's). Rain shows as short blue streaks below it (the likelier, the stronger);
- under the timeline, on a second line of its own for the chosen time ("90% overcast · 60% rain (0.8 mm)"), and in short in the map's legend;
- next to each coming night (a rain icon when rain is likely);
- on each spot card, in one short line: cloud while the moon is in view there, the highest chance of rain, and in sun mode the real sunshine expected;
- next to each event.

Cloud, rain, fog and sunshine are marked with the same small line icons everywhere, in the colour of the text around them.

<p align="center">
  <img src="docs/screenshots/9-clouds.png" width="300" alt="Timeline with the cloud band, from a sample forecast">
  &nbsp;
  <img src="docs/screenshots/9-events.png" width="300" alt="Coming up in the sky, by month: the Geminids, the moon near the Pleiades, a supermoon, the moon near Jupiter">
</p>

(The clouds in these two pictures are a sample forecast.)

### 9. German, and a red screen for the dark

The app follows the phone's language: German on a German phone, English otherwise. **Settings → Language** overrides it.

The eye button on the map (also under **Settings**) switches to **red night mode**. The whole screen turns dim red, which keeps your eyes adapted to the dark while you look for the moon or stars. Spots where the moon is visible stay bright and blocked ones go dark, so the map stays readable.

---

## What's under the hood

| | |
| --- | --- |
| **Moon and sun** | Positions from Meeus's lunar theory (*Astronomical Algorithms*), corrected for parallax and refraction. Matches PyEphem to within 0.01°. |
| **Planets** | Mercury to Saturn from JPL's Keplerian elements, with brightness after Meeus. Checked against PyEphem to within 0.07°. |
| **Stars** | 94 bright stars over the whole sky and 25 well-known figures, northern and southern (the Southern Cross, the Pointers), positions from PyEphem and the Yale Bright Star Catalogue for this epoch; and the catalogue's 1,528 other stars to magnitude 5 (`tools/faint-stars.js`), shown only where the sky is dark enough for them. |
| **Buildings** | Shapes from OpenStreetMap (Geofabrik's Brandenburg extract, which includes Berlin). In Berlin, heights mostly come from a floor count (OpenStreetMap's, or Berlin's ALKIS building register where OpenStreetMap has none), which covers about 97 % of buildings. A floor count becomes a height using the median of the 1,654 Berlin buildings that have both a floor count and a measured height: an old five-storey block is 21 m, while six to ten floors (mostly post-war) are about 3.2 m each. Around Berlin, heights are measured ones from Brandenburg's 3D building model (LoD2), which covers 80 to 90 % of OpenStreetMap's buildings there and takes precedence over OpenStreetMap's tags. A building with no height anywhere is guessed: sheds, garages and anything under 40 m² 3 to 3.5 m, a house 8.5 m, anything else the default height in Settings (18 m). Further away the buildings come from OpenFreeMap's zoom-14 tiles (OpenStreetMap's height or floor count, as OpenMapTiles' `render_height`); one without a height counts as the median of the buildings within the search area that have one (if 25 or more do: 8 m in Kitzbühel or a Munich suburb, 15 m in central Lisbon, 22 m in Paris), else 15 m where buildings cover a quarter of the ground and 9 m elsewhere, and as nothing where they cover under 3 % (open country). Roof shapes are not modelled. |
| **Trees** | In Berlin, height and crown width of every street and park tree from Berlin's tree register. Outside Berlin, OpenStreetMap's single trees (far fewer; forests are not modelled anywhere). Deciduous trees count as in leaf from 20 April to 10 November (six months later in the southern hemisphere, all year in the tropics); conifers count all year. |
| **Spots** | Along streets, on both pavements: 3 m in front of the buildings (at most 12 m from the middle of the street; 7 m where there are no buildings), so the sunny and the shaded side of a street show separately. Along paths and bridges, in the middle; in parks and squares, on a grid. On the map the results are drawn as one field of light. Along a street or path, each point takes the value of its nearest spot, in an even band about a pavement wide, so a stretch with the same result is one uniform band and the two sides of a street stay apart. In a park, the grid points are blended, the nearest counting most, so a lit area stays lit until a dark point says otherwise. Buildings stay dark and shade is the plain map. |
| **Skylines** | From each spot, the highest obstacle in each of 720 directions (every 0.5°) out to 600 m, measured from 1.6 m eye height. A spot sees the moon when its whole disc clears that skyline, and is in the sun when the sun's centre does. |
| **Events** | Worked out on the phone. Eclipse shadow sizes and contact times follow Meeus; the totality times for 7 Sep 2025 match the published ones to the minute. Meteor rates follow how dark the sky is: a limiting magnitude of about 4.2 in a dark corner of a city park, up to 6.5 under a dark sky, less with the moon up. |
| **Places** | The time zone of any place from tz-lookup (CC0, built from timezone-boundary-builder): the same clock as GeoNames at 499 of 500 sample towns. A town picked in the search keeps its GeoNames zone. Towns: GeoNames' 31,800 places of 15,000 people or more; the world map: Natural Earth 1:50m (`tools/world.js` builds both into `tiles/world.json`, 0.7 MB compressed). |
| **Terrain** | Hills and mountains out to 150 km from a 30″ grid (about 0.9 km), with the earth's curvature and refraction (k = 0.13), from 2 km out; the moon or sun is up once it clears them, and every spot's skyline is at least the terrain's. The grid comes from the Terrain Tiles (AWS open data: SRTM, GMTED2010, ETOPO1 and national models), resampled by `tools/terrain.js` into 5° squares (1,067 with land, 171 MB; 0.16 MB each on average); Berlin's two are built in, the rest come from a static site of their own, once per square. Peaks come out 100–300 m low; nothing nearer than 2 km counts. |
| **Sky brightness** | Estimated from the towns within 300 km (Walker's law, each town's glow capped at what a town centre of its size measures): central Berlin, Sydney and Munich are city skies (stars to about magnitude 3), Potsdam, Princeton and Tromsø town skies, the Black Forest countryside, the outback and the Scottish Highlands dark skies. Settings → Sky at night sets it by hand. |
| **Clouds** | Hourly total, low, mid and high cloud, visibility and sunshine from [Open-Meteo](https://open-meteo.com) (which uses DWD's ICON models over Germany), for a fixed 3 × 3 grid over Berlin, and elsewhere a 3 × 3 grid over a square of half a degree (about 55 km) around the place, the same for everyone in it; the nearest point is used. Refreshed at most every two hours. |
| **Map data** | 3,274 tiles of about 1 km covering Berlin, Potsdam and everything within 10 km of them, grouped into 21 packs: one per Berlin district, one for Potsdam and one for each county's part of the region (4 to 14 MB compressed, 182 MB in all). Spots near the outer edge of the region are marked as such, as buildings beyond it are not in the data. |

**Privacy.** Everything is calculated on your device, and your exact location is never sent or stored. The full policy for app users is in [PRIVACY.md](PRIVACY.md) ([Deutsch](PRIVACY.de.md)). The app makes these requests:
- **The web app itself** (the iPhone version): the page and its built-in map data from GitHub Pages, checked for a newer version when it opens online.
- **Map data packs:** a fixed file per area on a static site. The request names the area and nothing else.
- **Cloud and rain forecast:** around Berlin for the same nine fixed points on every phone; elsewhere, only after the user agrees once, for nine points over a square of about 55 km around the place on the map, the same for everyone in it (Play's Data safety form calls that approximate location). It can be turned off in Settings, and then the built-in districts need no network at all.
- **Search online** (Nominatim), only on a tap: what was typed and the app's language, nothing else.
- **Terrain** away from Berlin: one 5° square (about 550 × 350 km) at a time from the data site, kept on the device. It can be turned off in Settings.
- **Streets and buildings** outside Berlin (OpenFreeMap), only after the user agrees once: map tiles where the map is looked at, always as whole squares of about 3 × 3 km (four building tiles together), kept on the device (up to 80 MB).
- **Google Maps:** opened only when you tap *Google Maps* on a spot, with that spot's coordinates.

Like any website, these services see the phone's IP address and the browser's standard information (Android and browser version, phone model).

---

## Get it

**Android.** `android-app/build.sh` builds a signed `Moon-spots.apk` in the project root, and `Moon-spots.aab`, the bundle for Google Play. Copy the `.apk` to the phone and open it to install. Allow installing from your file manager when Android asks. Everything for the Play Store (listing texts in English and German, screenshots, feature graphic, the answers for Play Console's forms and the release steps) is in [docs/play-store](docs/play-store/README.md).

**iPhone and iPad.** There is no App Store version (that needs a paid Apple developer account). Instead the app is published as a web app on GitHub Pages: open its address in Safari, tap **Share**, then **Add to Home Screen**. It gets its own icon and opens full screen like an app. It keeps itself and the map data it has used on the phone, so it works offline, and it updates itself the next time it opens online. The page shows iPhone visitors how to install it, once. It needs iOS 16.4 or newer. On Android, Chrome offers an **Install** button for the same web app.

It is published from this repo by GitHub Pages at `https://jeromel05.github.io/moon-sighter/`: after the tests pass on `main`, `.github/workflows/pages.yml` runs `tools/web-site.sh`, which puts together the app as built from `src/`, the web app's files in `web/` (the manifest, the icons and `sw.js`, the service worker that keeps the offline copy) and the built-in map tiles. So every push updates it, and phones pick up the new version the next time the app opens online. A saved HTML file is not enough on an iPhone: Safari can only install, and keep offline, a page it opened from a web address.

**Browser.** Serve the folder and open it:

```sh
python3 tests/serve.py 8767   # then open http://localhost:8767/
```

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
| `tools/stars.py` | Builds the star and constellation catalogue (`pip install ephem`); paste the output into `SKYCAT` |
| `tools/faint-stars.js` | Adds the fainter stars (to magnitude 5) from the Yale Bright Star Catalogue to `12-stars.js` |
| `tools/terrain.js`, `publish-terrain.sh` | Build the terrain (5° squares at 30″ from the Terrain Tiles; the downloads stay in `tools/terrain/raw`) and publish it to the data site, under `terrain/` |
| `tools/world.js` | Builds `tiles/world.json` (Natural Earth, GeoNames) and `src/engine/tz.js` (tz-lookup); the downloads stay in `tools/world/raw` |
| `docs/global-plan.md` | The plan for taking the app to the whole world, and how far it has got |
| `docs/limitations.md` | What the app does not do, or only roughly, and what would fix it |
| `tools/icon.js <outDir>` | Draws the app icons |
| `tools/build.js` | Joins `src/` into `index.html`; `--check` tells whether `index.html` is up to date |
| `tests/` | Engine tests, browser tests and their test site (see below) |
| `.github/workflows/tests.yml` | Runs the tests on GitHub for every push |
| `.github/workflows/pages.yml` | Publishes the web app on GitHub Pages after the tests pass on `main` |

### Rebuilding the map data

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

### The data site

The packs are static files, so any web host that allows cross-origin requests will do. They live in the public repo `jeromel05/moon-spots-data`, served by GitHub Pages at `https://jeromel05.github.io/moon-spots-data/`. That is free and keeps the OpenStreetMap-derived data publicly available, as its licence (ODbL) requires. `packs.js` writes that address into `index.json`; set `HOST=...` to use another host. Each build's file names carry the date, and the publish script keeps the previous build's packs online for copies of the app that have not been updated yet. It also publishes the privacy policy at `…/moon-spots-data/privacy` and the German one at `…/privacy-de`, the addresses to give the Play Store. After a change to `PRIVACY.md` or `PRIVACY.de.md` alone, `tools/publish-data.sh --privacy` updates just those two pages.

### Building the Android app

You need JDK 21 and the Android SDK; their paths are set in `build.sh`. `./build.sh --install` also installs the new build on your phone, keeping its settings and downloaded districts. For that, enable Developer options on the phone (tap *Build number* seven times in *About phone*) and either:
- **USB:** turn on *USB debugging* and plug the phone in; or
- **Wi-Fi:** turn on *Wireless debugging*, choose *Pair device with pairing code*, and run `adb pair <ip:port> <code>` once, then `adb connect <ip:port>` (the address shown under *Wireless debugging*) whenever the phone has been restarted. Phone and Mac must be on the same network.

`adb` is in `~/Library/Android/sdk/platform-tools/`. Release signing reads `~/.android/moonspots-release.properties` and the keystore it points to. Both are kept outside this repo. Updates only install over an existing copy of the app when they're signed with the same key.

### Working on the app

The app's code lives in `src/`; `index.html` is generated from it. The parts in `src/app/` are plain scripts joined in order into one scope, so a function in one part can use a constant from another, as long as it runs after both are loaded. After a change:

```sh
node tools/build.js          # index.html from src/ (android-app/build.sh does this too)
tests/run.sh                 # check it
```

To see the raw spots without smoothing, turn on **Settings → Advanced → Show the raw spots**, or open the page with `?points` (`index.html?points`); either is remembered. Only the spots that see the moon (or sun) are drawn, in its colour; the others are left out. The switch is `DEV.points` in `src/app/09-map.js`.

Settings has the everyday options at the top; spot spacing, the height used for buildings without one, coordinates, loading a data file and the demo city sit under **Advanced**.

### Tests

**Engine** (`node --test tests/*.test.js`, a few seconds): moon, sun and planet positions against PyEphem reference values (`tests/fixtures/ephem.json`, made by `tests/fixtures/make-ephem.py`), Berlin time across the clock changes, 14 other time zones around every switch (half-hour and 45-minute zones, switches at midnight, Lord Howe's half-hour summer time), the leaf season in both hemispheres, the World Magnetic Model against NOAA's 100 test values, the time zone of any place against 500 GeoNames towns, skylines and visibility (also against the plain sums, wall by wall and tree by tree), the days the sun shines down a street in both hemispheres; and the service worker (`tests/sw.test.js`) with stand-ins for the browser's caches and network.

**Browser** (`tests/run.sh`): each test drives headless Chrome over the DevTools protocol (`tests/cdp.js`), emulating a Galaxy S25 with touch, and checks what the page shows. The tests run on a test site built from the repo (`tests/make-site.js`): the built-in tiles, two small test districts made from the east edge of the built-in area, and a generated cloud forecast. So they never touch the data site or Open-Meteo, and give the same results anywhere. They need Node 22+, Python 3 and Chrome.

```sh
tests/run.sh               # quick set, about 35 s: search, German, downloads, sun mode, events and clouds, opening time, location, direction, tabs, layout, privacy, the web app, places away from Berlin, the world, the terrain, a bad connection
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
| `gestures` | pinch and wheel zoom about the fingers and pointer, a two-finger tap, the timeline and the lists from the keyboard |
| `layout` | nothing sticks out sideways, tap targets at least 38 px, no wrapped buttons; English, German, phone and desktop; a small phone (320 × 568) and a browser toolbar hiding |
| `privacy` | every request goes to the app's own site, the forecast asks only for the fixed grid, the position is never sent or stored |
| `place` | places away from Berlin (a test-only `?place=lat,lon,zone`): Sydney, Adelaide, Singapore, Tromsø and Fiji in their own time zones; nights from dusk in the polar night and under the midnight sun; seasons, phase glyphs, the spot chart and the 3D sky the southern way round; the Southern Cross; the compass's declination; the forecast cell; Berlin unchanged |
| `world` | the place following the pin: Sydney, the Blue Mountains, Auckland across the date line, Badajoz and Elvas across a zone border, and back to Berlin; its zone, name, tonight, events and forecast cell; the old spots cleared and no search where there is no data; the map's projection following, the world map zoomed out, a tap on Tokyo, Fiji across 180°; nothing sent or stored holding the pin; how dark the sky is, the faint stars and meteors under it, and the setting |
| `terrain` | hills and mountains: Berlin's terrain built in (nothing fetched, flat), the spots' skylines raised to it; Kitzbühel among the Alps (one square fetched, named by its corner, kept on the device), the moon rising later over the mountains, "behind the hills", the timeline and the 3D sky; a square that cannot be fetched (a flat horizon, said plainly); Settings off and on |
| `mapmax` | the bigger map: the whole screen above the tab bar with the legend still in view, drawn at its size, in red night mode too; back, forward, Escape and the button; the page under it out of reach; opened as the map tab comes back |
| `wide` | the bigger map on a wide screen: every street tile of the view read once and kept while it is shown |
| `network` | a bad connection: the app's index arriving late, street tiles that fail, a log-in page in place of the terrain, a district download that goes quiet |
| `moved` | the pin and the results in step: moved during a search, moved a little and searched again, places that do not exist |
| `elsewhere` | texts by place: the orbit view by hemisphere and by name, total, annular and partial solar eclipses |
| `answer` | the answer at the top, before and after a search (checked against a slow calculation), clouds, new moon, the search on opening |
| `share` | the message, link and picture of a spot, the share sheet and its fallbacks, Android's own way; opening a link: place, date and time, nothing remembered, nothing in a request; broken links |
| `cafes` | terraces in the sun at a time, checked against the sun itself; back to the spots; outside Berlin from the tiles already loaded |
| `chart` | the skyline on the spot card: centred on the moon or sun, a red ring when buildings hide it; the legend on the map |
| `grow` | the area growing after a search: the outer rings' skylines equal to those of a wider search, the answer, lists and light inside the circle unchanged; it waits under a finger, ends with a new search or place, and fetches nothing |
| `light` | the light on the map: each step of the timeline, drawn with what was kept from the step before, looks the same as one drawn from scratch; the map's rim as bright as the rest |
| `lists`, `race`, `timeline`, `dates`, `playback`, `captions`, `perf` | the full set: lists and Settings, taps during calculations, scrubbing, clock-change nights and leap days, the 3D view, captions around new moon, speed on a CPU slowed 4× |

**On GitHub**, `.github/workflows/tests.yml` checks that `index.html` matches `src/`, runs the engine tests and the quick browser set on every push and pull request, and the full set every Monday and on demand. A failed run keeps its logs and screenshots for a week.

**README screenshots** come from the scripts in `tests/screens/`, run against the real app (the command is at the top of each).

## Data and credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL. Outside Berlin through [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/); the test tiles in `tests/fixtures/ofm` are theirs too.
- Building heights and trees in Berlin: Geoportal Berlin, ALKIS and Baumbestand, [Datenlizenz Deutschland – Zero – 2.0](https://www.govdata.de/dl-de/zero-2-0).
- Building outlines and heights in Brandenburg: © GeoBasis-DE/LGB, 3D-Gebäudemodelle LoD2, [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0) (data changed: reduced to each building's ground outline and measured height).
- Weather data by [Open-Meteo.com](https://open-meteo.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- The built-in map tiles (`android-app/www/tiles/`) and the packs are a derived database of OpenStreetMap and are available under the ODbL: the built-in ones in this repository, the packs at the data site above.
- Astronomy: Jean Meeus, *Astronomical Algorithms*; JPL *Approximate Positions of the Planets*; star positions from [PyEphem](https://rhodesmill.org/pyephem/).

## Licence

The code is under the [MIT licence](LICENSE). The map data keeps its own licences (see above).
