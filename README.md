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

<p align="center">
  <img src="docs/screenshots/2-results.png" width="260" alt="Map with the streets where the moon is visible glowing teal">
  &nbsp;
  <img src="docs/screenshots/3-spot-detail.png" width="260" alt="Spot card: moon in view 16:45 to 07:10, visible at the chosen time, and the moon glowing over the skyline with the hours of its path">
  &nbsp;
  <img src="docs/screenshots/6-sky-3d.png" width="260" alt="3D sky dome with the skyline, the moon's arc, Saturn and labelled constellations">
</p>

## What it does

- **Map:** pick a place, and the streets, paths and parks that see the moon light up, for any time of the night. Tap one for its skyline, a compass and a link to share.
- **Best spots and nights:** the nearest good spot in one sentence, the top three, and the next 14 nights with moon phase and clouds.
- **Sun mode:** the same for sunny benches, café terraces and sunsets.
- **Sky and events:** the moon's path in 3D with stars and planets, and a year of eclipses, meteor showers and close pairs.

The [guide](docs/guide.md) goes through all of it, with pictures.

**Privacy:** everything is calculated on your device; there is no account and no tracking, and your exact location is never sent or stored. See [what the app requests](docs/how-it-works.md#privacy) and the full policy ([English](PRIVACY.md), [Deutsch](PRIVACY.de.md)).

## Get it

- **iPhone and iPad:** open [jeromel05.github.io/moon-sighter](https://jeromel05.github.io/moon-sighter/) in Safari, tap **Share**, then **Add to Home Screen**. It then opens like an app, works offline and updates itself. It needs iOS 16.4 or newer.
- **Android:** open the same address in Chrome and tap **Install**, or [build the app](docs/development.md#building-the-android-app), copy `Moon-spots.apk` to the phone and open it (allow installing from your file manager when Android asks).
- **On a computer:** open the same address, or run it from this folder:

  ```sh
  python3 tests/serve.py 8767   # then open http://localhost:8767/
  ```

## Changing it

`index.html` is built from `src/`, so edit there:

```sh
node tools/build.js          # index.html from src/
tests/run.sh                 # check it
```

## Documentation

| | |
| --- | --- |
| [Guide](docs/guide.md) | Using every part of the app |
| [How it works](docs/how-it-works.md) | The astronomy, buildings, trees, terrain and clouds behind the results, and every network request |
| [Known limitations](docs/limitations.md) | What is missing or only rough, and what would fix it |
| [Development](docs/development.md) | Project layout, tests, publishing, the Android app |
| [Map data](docs/map-data.md) | Rebuilding and publishing the map data |
| [Global plan](docs/global-plan.md), [roadmap](ROADMAP.md) | Where the app is going |

## Data and credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL. Outside Berlin through [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/); the test tiles in `tests/fixtures/ofm` are theirs too.
- Building heights and trees in Berlin: Geoportal Berlin, ALKIS and Baumbestand, [Datenlizenz Deutschland – Zero – 2.0](https://www.govdata.de/dl-de/zero-2-0).
- Building outlines and heights in Brandenburg: © GeoBasis-DE/LGB, 3D-Gebäudemodelle LoD2, [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0) (data changed: reduced to each building's ground outline and measured height).
- Weather data by [Open-Meteo.com](https://open-meteo.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- The built-in map tiles (`android-app/www/tiles/`) and the packs are a derived database of OpenStreetMap and are available under the ODbL: the built-in ones in this repository, the packs at [the data site](docs/map-data.md#the-data-site).
- Astronomy: Jean Meeus, *Astronomical Algorithms*; JPL *Approximate Positions of the Planets*; star positions from [PyEphem](https://rhodesmill.org/pyephem/).

## Licence

The code is under the [MIT licence](LICENSE). The map data keeps its own licences (see above).
