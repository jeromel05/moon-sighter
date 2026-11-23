<p align="center">
  <img src="docs/logo.png" width="128" alt="Moon spots logo: a full moon beside the Berlin TV tower">
</p>

<h1 align="center">Moon spots Berlin</h1>

<p align="center">
  <b>Where in the city can you actually see the moon tonight?</b><br>
  For thousands of spots on the streets and in the parks of Kreuzberg, north Neukölln and Friedrichshain, the app works out whether buildings and trees hide the moon, minute by minute.
</p>

<p align="center">
  Runs on your phone, works offline · one HTML file · Android app included
</p>

---

## How it works

### 1. Pick a place

Tap the map to drop the pin, or use the location button. The dashed circle shows the search area (1 km by default). The small compass in the corner shows which way the moon is at the chosen time. Then tap **Find moon spots here**.

<p align="center">
  <img src="docs/screenshots/1-pick.png" width="300" alt="Map of Kreuzberg with a pin, the search circle and the Find moon spots here button">
</p>

### 2. See where the moon is visible

A spot is placed every 30 m along each street, path and park in the circle. For every spot, the app builds the full 360° skyline of rooftops and treetops as seen from eye height, then checks it against the moon's path.

- **Green**: the moon is in view at the chosen time.
- **Red**: a building or tree is in the way.
- **Whole night** colours each spot by how long it sees the moon over the night instead.

<p align="center">
  <img src="docs/screenshots/2-results.png" width="300" alt="Map covered with green and red dots for visible and blocked spots">
</p>

### 3. Tap a spot

The map zooms in and draws a line towards the moon. The spot card shows:
- when the moon is in view there;
- whether it is visible at the chosen time;
- a link to open the spot in Google Maps.

Below that is the skyline from that spot. The yellow line is the moon's path across the night, with its hours marked. Dark shapes are buildings, and the dashed green outline shows trees (dashed while they have no leaves).

<p align="center">
  <img src="docs/screenshots/3-spot-map.png" width="300" alt="Zoomed map with the selected spot and a line pointing towards the moon">
  &nbsp;
  <img src="docs/screenshots/3-spot-detail.png" width="300" alt="Spot card: moon in view 16:45 to 07:05, and the skyline panorama with the moon's arc">
</p>

### 4. Scrub through the night

The timeline shows the moon's height from 16:00 to 08:00. The green bar marks when the selected spot can see it. Drag it to any time: the map, the skyline and the 3D view all follow.

Below the timeline, **Planets and stars to spot** lists what is bright enough to see through Berlin's light pollution at that time. That means the naked-eye planets and the three most visible constellations, each with a direction and height. The list accounts for:
- twilight;
- the moon's glare;
- haze low down;
- rooftops (it only counts things more than 10° up).

<p align="center">
  <img src="docs/screenshots/4-night.png" width="300" alt="Moon timeline with the time set to 06:00, and a list: Venus, Jupiter, Mars, Big Dipper, Auriga, Gemini">
</p>

### 5. Best spots and coming nights

The three spots with the longest view of the moon tonight, and the best spot for each of the next 14 nights, with the moon's phase. Tap a night to jump to it.

<p align="center">
  <img src="docs/screenshots/5-best.png" width="300" alt="Best spots: the top three with their viewing time">
  &nbsp;
  <img src="docs/screenshots/5-nights.png" width="300" alt="Coming nights: the best viewing time for each of the next two weeks">
</p>

### 6. The moon's path in 3D

**Sky from here** shows the sky dome above the selected spot, with its real skyline around the edge and the moon's arc through the night.

| Control | What it does |
| --- | --- |
| **4 weeks** | Adds the arcs for the coming month, so you can see them climb and sink. |
| **Constellations** | Draws the bright constellations and names the planets. |
| **Play** | Runs time forward at up to three days per second. |
| Drag | Turns the view. |
| Pinch | Zooms. |

**Earth and orbit** explains why: the moon's tilted orbit carries it north and south of the equator every 27.3 days. When it is north, Berlin sees high, long arcs; when it is south, low, short ones.

<p align="center">
  <img src="docs/screenshots/6-sky-3d.png" width="300" alt="3D sky dome with the skyline, the moon's arc, Saturn and labelled constellations">
  &nbsp;
  <img src="docs/screenshots/7-orbit.png" width="300" alt="3D view of Earth with the moon's tilted orbit and the direction of sunlight">
</p>

---

## What's under the hood

| | |
| --- | --- |
| **Moon and sun** | Positions from Meeus's lunar theory (*Astronomical Algorithms*), corrected for parallax and refraction. Matches PyEphem to within 0.01°. |
| **Planets** | Mercury to Saturn from JPL's Keplerian elements, with brightness after Meeus. Checked against PyEphem to within 0.07°. |
| **Stars** | 79 bright stars and 20 well-known figures, positions from PyEphem for this epoch. |
| **Buildings** | Shapes from OpenStreetMap. Heights from Berlin's ALKIS building register (number of floors × 3.2 m plus the roof), which covers about 97 % of buildings. |
| **Trees** | Height and crown width of every street and park tree from Berlin's tree register. Deciduous trees count as in leaf from 20 April to 10 November; conifers count all year. |
| **Skylines** | From each spot, the highest obstacle in each of 720 directions (every 0.5°) out to 600 m, measured from 1.6 m eye height. A spot sees the moon when its whole disc clears that skyline. |

**Privacy.** Everything is calculated on your device. Inside the built-in districts the app makes no network requests at all. If you search somewhere else in Berlin, it downloads map data for that area. The area is rounded to a coarse grid, so the request never reveals your exact position. Your location is never sent or stored.

---

## Get it

**Android.** `android-app/build.sh` builds a signed `Moon-spots.apk` in the project root. Copy it to the phone and open it to install. Allow installing from your file manager when Android asks.

**Browser.** Serve the folder and open it:

```sh
python3 -m http.server 8767   # then open http://localhost:8767/
```

## Project layout

| Path | What it is |
| --- | --- |
| `index.html` | The whole app: ephemeris, horizon engine and interface, with no dependencies |
| `android-app/www/tiles/` | Built-in map data: 81 tiles of about 1 km plus `overview.json`, the light base map. `tiles` at the root links here. |
| `android-app/` | Capacitor wrapper for Android |
| `tools/bake/dl.sh` | Downloads raw chunks from Overpass (OpenStreetMap) and Geoportal Berlin into `tools/bake/raw/` |
| `tools/bake.js <outDir>` | Builds `tiles/` from those chunks using the app's own engine |
| `tools/overview.js <tilesDir>` | Bakes `overview.json` |
| `tools/stars.py` | Builds the star and constellation catalogue (`pip install ephem`); paste the output into `SKYCAT` |
| `tools/icon.js <outDir>` | Draws the app icons |
| `tests/` | Headless-Chrome test scripts |

### Building the Android app

You need JDK 21 and the Android SDK; their paths are set in `build.sh`. Release signing reads `~/.android/moonspots-release.properties` and the keystore it points to. Both are kept outside this repo. Updates only install over an existing copy of the app when they're signed with the same key.

### Tests

`tests/cdp.js` drives headless Chrome over the DevTools protocol. It needs Node 22+ and Chrome installed, and emulates a Samsung Galaxy S25 with touch:

```sh
W=360 H=780 DPR=3 node tests/cdp.js "http://localhost:8767/?v=1" /tmp/shot stepsUI.js
```

## Data and credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL.
- Building heights and trees: Geoportal Berlin, ALKIS and Baumbestand, [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0).
- Astronomy: Jean Meeus, *Astronomical Algorithms*; JPL *Approximate Positions of the Planets*; star positions from [PyEphem](https://rhodesmill.org/pyephem/).
