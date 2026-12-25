# Taking Moon spots to the whole world

Written 5 December 2026. Today the app covers Berlin, Potsdam and the towns within 10 km of them. This plan takes it to every location on earth, in steps that each leave a working app.

## Status

**Phase 0 is done** (branch `global-phase0`). The sky calculations no longer assume Berlin; Berlin's results are unchanged, and the browser test `place` checks them away from Berlin through a test-only `?place=lat,lon,zone`. What was built, and the choices made on the way:

- **Time zone.** `Core.setZone`, `localParts`, `localToUTC`. A clock time shown twice (clocks going back) gives the earlier instant; a skipped one (clocks going forward) moves past the switch, so a day whose midnight is skipped starts at its first moment.
- **The place.** `PLACE` (latitude, longitude, time zone, name); `south()` for the hemisphere. It is Berlin until phase 1 lets the pin go anywhere.
- **Nights and days.** The night starts at 16:00 or at the hour before dusk, ends at 08:00 or the hour after dawn, never past noon. The time line says "not dark yet", "light again" or "no dark sky tonight". The sun mode's day is the whole day under the midnight sun.
- **Events** at the place, with "from here"; seasons the other way round in the south; no sunrise or sunset times where there are none.
- **Hemisphere.** Phase glyphs mirrored in the south; leaves six months later in the south, all year in the tropics. The spot chart faces the side where the moon or sun culminates (from its declination: always south from Berlin); the 3D sky looks toward the equator.
- **Southern sky.** 94 stars and 25 figures; the stars PyEphem lacks come from the Yale Bright Star Catalogue.
- **Compass.** `src/engine/magnetic.js`, the World Magnetic Model 2025, checked against NOAA's 100 test values.
- **Clouds.** Berlin keeps its fixed grid; elsewhere a 3 × 3 grid on a half-degree cell, wrapping across the 180° meridian.

Left for phase 1, as planned: looking up the time zone of any place, the map projection centred on the place, the world map, light pollution, and the privacy policy for the forecast cell.

**Phase 1 is done** (same branch). The pin goes anywhere on earth; away from the map data the app is a moon and sun planner for that place. The browser test `world` follows the pin from Berlin to Sydney, Auckland, a zone border in Iberia, Tokyo, Fiji and Uluru and back. Choices made on the way:

- **The place** stays Berlin within 60 km of its centre, so nothing changes there; elsewhere it moves after 25 km or across a zone border. It is named after the town that dominates it (the biggest for its distance) in the same time zone: Elvas is not "Badajoz time".
- **The date** says whose clock it shows ("Sydney time", with the UTC offset in its tooltip) whenever that is not the phone's.
- **The map's projection** is Berlin's within 150 km of Berlin and otherwise moves with the pin every 100 km. The scene and the spots are drawn only in the projection they were built in. Berlin's grey "no data" veil now covers only the data's grid, not the world.
- **The sky's class** is the place's: Berlin is a city sky everywhere within 60 km (Potsdam alone would be a town sky; Settings can say so).
- **The forecast cell** is sent only outside the Berlin area. The privacy policy and the Play release kit (Data safety: approximate location, optional, not shared) say so, dated 6 December 2026; they must be published with the release.

Decided by the owner on 6 December 2026: the app is called **Moon spots**; it asks once before the first forecast outside Berlin (Settings → Also outside Berlin changes the answer); it remembers the last place put by hand (never one from the phone's location) for the next start; the privacy policy says so.

**Phase 2 is built** (same branch): hills and mountains on the horizon, everywhere, from terrain on the app's data site. The browser test `terrain` covers Berlin (built in, flat), Kitzbühel among the Alps, a square that cannot be fetched, and the setting. Choices made on the way:

- **Self-hosted, coarse terrain rather than the phone asking AWS.** The Terrain Tiles allow fetching from a browser, but every request would name a small area to a new party. Built once into 5° squares on the app's own kind of static site, a request names only a square of about 550 × 350 km, and the app's owner hosts it for free. The cost: 30″ (about 0.9 km) is as fine as the free hosting allows, so peaks come out 100–300 m low and nothing within 2 km counts.
- **On the data site**, under `terrain/` (171 MB in 1,067 squares), next to the map packs and the privacy policy, so the app has one data site (decided by the owner on 6 December 2026; a separate repo was considered first). With two generations of packs the site holds about 460 MB of the 1 GB GitHub Pages allows. `tools/publish-terrain.sh` replaces only `terrain/`; `tools/publish-data.sh` keeps it.
- **No question before fetching terrain**, unlike the forecast: the square is ten times coarser than the forecast's and goes to the same kind of host as the app itself. It can be turned off in Settings, and the privacy policy says so.
- **Among hills (0.5° or more)** the 3D caption gives when the moon or sun clears them instead of its rise and set; around Berlin (at most 0.4°) it keeps rise and set.

Follow-ups (6 December 2026), each tested in the browser test `terrain`:

- **The events see the terrain.** They use the horizon at the place (worked out once per place, not per pin move, as a year of events takes about half a second on a desktop, more on a phone): an eclipse, a planet at elongation or a close pair hidden by the hills is not listed or says so ("The moon clears the hills during it", "The sun goes behind the hills while still eclipsed"), the full moon's time is when it clears them, and the solstices and equinoxes add "Over the hills from 08:50 to 14:00" where that is 5 minutes or more from sunrise or sunset. Around Berlin (at most 0.4°) nothing changes in the texts.
- **The horizon in a worker**, so the page does not stall; the page does it only without workers or if the worker fails.
- **Tried again** after a failed download: when the phone is back online or the app comes back to the screen.

Known limits of phase 2, and of the earlier phases: see [limitations.md](limitations.md).

**Streets and buildings outside Berlin** (6 December 2026, same branch), asked for by the owner after trying phase 2: away from the app's own map data, the map shows streets, parks, water and buildings, and the spot search works, from [OpenFreeMap](https://openfreemap.org)'s vector tiles (OpenMapTiles schema, OpenStreetMap data; free, no key, no cookies, no IP addresses in its access logs, logs deleted after 7 days). Decided by the owner: ask once first (requests name squares finer than the 25–50 km so far), and a full spot search anywhere; buildings without a height count as the average of the city, and as nothing in the countryside. Choices made on the way:

- **Whole squares only.** A zoom-14 tile (buildings) is under 3 km² north of about 45°, which Google Play counts as precise location, so the four building tiles of a zoom-13 square (about 3 × 3 km, 10 km² at 50°) are always fetched together, and beyond 66° (79°) those of a zoom-12 (11) square, so a square is never under 3 km². The requests say no more than the square.
- **The tile reader** (`src/engine/mvt.js`) clips every feature to its own tile (no doubled streets or parks at tile edges), maps OpenMapTiles' classes onto the app's (minor → residential, path → footway, service and motorways drawn but not walked), and names each street from the name layer (whose lines the map also writes the names along, joined across tiles). Tested on real Kitzbühel tiles (`tests/fixtures/ofm`, 1.2 MB).
- **Heights.** "The city's average" became the median of the tagged buildings around the pin (8 m in Kitzbühel or a Munich suburb, 15 m in central Lisbon, 22 m in Paris, 10 m in Shinjuku), with 15 m (dense) or 9 m when fewer than 25 have one. "The countryside" is where buildings cover under 3% of the ground. The first idea, the sky's class, made Kitzbühel's centre countryside (it only knows towns of 15,000 or more).
- **Coming nights before a search**, everywhere: how long the moon or sun is up over the hills at the pin, in the open. **The line toward the moon** is drawn from the pin when no spot is chosen.
- Tiles are kept on the device (80 MB, two months), so an area seen at home works offline.
- **Read in a worker.** The tiles are read in a worker and handed back packed in typed arrays (moved, not copied); the map draws from those, and a search unpacks only what lies under its circle. For a search in central Paris the page's share fell from about 620 ms to 35 ms on a desktop.

## Decisions

| Question | Decision |
| --- | --- |
| Scope | **The sky everywhere first**: moon and sun times, the timeline, nights, events, stars, clouds and the compass work at any place on earth. Building skylines outside Berlin and Brandenburg go to the backlog. |
| Budget | **None for now.** Everything must run on the phone or come from a static site (GitHub Pages) or a free public service. No server of our own, no paid API. |
| Privacy | Sending a **coarse area** (a cell of about 25–50 km) to a public service is acceptable, for example for clouds outside Berlin. The privacy policy and Play's Data safety form must say so before that ships. |
| Time zone | Times are shown in **the place's own time zone**, not the phone's. |
| Languages | English and German, as now. |

## What does not scale today

Hardcoded to Berlin:

- **Time zone.** `Europe/Berlin` is fixed in the engine (`berlinParts`, `berlinToUTC`, `fmtHM` in `src/engine/core.js`) and in the event month headers. Every time on screen goes through it. The offset cache assumes offsets change on whole UTC hours, which is false for some zones (Lord Howe changes at 15:30 UTC).
- **Night window.** Fixed from 16:00 to 08:00 local time (`nightWindow`). That is wrong where darkness starts before 16:00 (polar night, northern Scandinavia in winter).
- **Day window.** Assumes the sun rises and sets. Midnight sun and polar night need their own handling.
- **Events.** Computed for one point in central Berlin (`BER` in `14-events.js`): eclipse visibility, close pairs, meteor rates, sunrise times on solstices, and "None seen from Berlin in the past N years".
- **Seasons.** "Spring equinox" and "Longest day" in March and June are northern; in the south they are autumn and the shortest day. The leaf calendar (trees in leaf from 20 April to 10 November, `Core.inLeaf`) is backwards in the south and meaningless in the tropics.
- **Moon phase glyphs.** 🌒 shows a waxing crescent lit on the right, as seen from the north. From the southern hemisphere it is lit on the left.
- **Star catalogue.** 75 stars, none south of −40°: no Southern Cross, Canopus, Alpha Centauri or Achernar. The constellation figures are northern ones.
- **Compass.** Magnetic declination is a constant 5° (`DECL`). It varies from about −20° to +20° across inhabited places, and more near the poles.
- **Clouds.** A fixed 3×3 grid of points around Berlin.
- **Map projection.** One flat projection centred at 52.5°N 13.4°E (`MP`). Far from Berlin it distorts distances, and it breaks across the 180° meridian.
- **Tile grid.** Fixed steps of 0.009° × 0.0145°, about 1 km square only at Berlin's latitude.
- **Light pollution.** The star visibility model and the meteor rates assume a city centre (faintest star about magnitude 3). Rural places would be undersold.
- **Online search.** Limited to Germany and to the region's box (`countrycodes=de`, `bounded=1`).
- **Texts.** "Berlin" in the About text, the 3D scene labels, the out-of-area messages and the presets.

Missing from the engine:

- **Terrain.** The ground is flat and the skyline reaches only 600 m. Mountains 50 km away decide moonrise in Innsbruck, Lisbon or Vancouver.
- **Tall buildings far away.** A 300 m tower 3 km away stands 6° above the horizon and is ignored.
- **Default building height.** One value (18 m), calibrated on Berlin's housing blocks.

Data and infrastructure:

- **Building data volume.** Berlin, Potsdam and surroundings are 3,274 tiles and 182 MB compressed. The whole world would be roughly 200–500 GB, far beyond GitHub Pages (1 GB per site, about 100 GB of traffic a month).
- **Building heights and trees** come from Berlin's and Brandenburg's cadastres, which most places do not have.
- **The bake pipeline** runs on a laptop from regional extracts.
- **Nominatim** allows at most 1 request per second for the whole app. Fine at the current scale; it would not hold for a large user base.
- **Open-Meteo's** free tier is for non-commercial use and up to 10,000 calls a day.

## Free and static sources for the world

| Need | Source | Notes |
| --- | --- | --- |
| Time zone of a place | tz-lookup data (CC0, about 70 KB), or timezone-boundary-builder (ODbL) baked to a small grid | In the app or as a file on the static site |
| Magnetic declination | World Magnetic Model 2025 (public domain, NOAA/BGS) | A few KB of coefficients, computed on the phone |
| Stars | Bright-star catalogue from PyEphem / Hipparcos | Already used for the northern sky; extend to the whole sky |
| World base map | Natural Earth coastlines and countries (public domain) | A few MB, on the static site |
| Finding a city offline | GeoNames `cities15000` (CC BY 4.0) | About 25,000 cities, about 1–2 MB compressed |
| Clouds | Open-Meteo, queried for a coarse cell around the place | Same request for everyone in the cell |
| Terrain | AWS Terrain Tiles (`elevation-tiles-prod`, Terrarium PNG, public bucket, built from SRTM and others) | Fetched by the phone per area; check terms and CORS before relying on it |
| Light pollution | World Atlas of artificial sky brightness (Falchi et al. 2016), or VIIRS night lights | Check the licence; bake to a coarse grid on the static site |
| Buildings (backlog) | Overture Maps buildings (ODbL), GHSL GHS-BUILT-H heights (CC BY 4.0), national 3D models | Needs hosting beyond GitHub Pages for anything past a few cities |

## Phases

### Phase 0: make the code location-independent

No new data, no change for Berlin users. Every Berlin result stays the same; the work is to stop assuming Berlin.

1. **Time zone in the engine.** `Core.setZone(tz)`; `localParts` and `localToUTC` replace `berlinParts` and `berlinToUTC`. The offset cache works in 15-minute steps, so half-hour and 45-minute zones and their switches are exact. Tests: Berlin unchanged; Sydney, Adelaide (+9:30/+10:30), Kathmandu (+5:45), Lord Howe (30-minute daylight saving), Chatham (+12:45/+13:45), and round trips through every switch.
2. **The place.** One `PLACE` object (latitude, longitude, time zone, hemisphere) that every sky calculation reads, set from the region's data. A test-only `?place=lat,lon,zone` (on localhost, like `?cloudapi=`) puts the observer anywhere for tests.
3. **Night and day windows.** The night runs from 16:00, or from dusk if that comes earlier (not before noon), to 08:00, or to dawn if that comes later (not after noon). Berlin's windows stay 16:00–08:00. Polar night and midnight sun handled. Tests at Tromsø in December and June.
4. **Events for the place.** Computed for `PLACE` and recomputed when it moves; "from Berlin" becomes "from here". Equinox and solstice names follow the hemisphere.
5. **Hemisphere.** Phase glyphs mirrored in the south. Leaf calendar: shifted six months in the south, always in leaf in the tropics.
6. **Southern sky.** The star catalogue covers the whole sky (down to the same magnitude), with southern figures: the Southern Cross, Centaurus' pointers, Scorpius' tail, and others.
7. **Compass.** Declination from the World Magnetic Model for the place and date, checked against NOAA's published test values.
8. **Clouds.** The grid follows the place: Berlin keeps its grid; elsewhere a 3×3 grid on a coarse cell. Only reachable through the test override until Phase 1, so the privacy policy changes with Phase 1.
9. **Tests.** Engine tests and browser tests at Sydney, Singapore, Tromsø, Fiji (next to the 180° meridian) and Adelaide.

### Phase 1: the sky everywhere

Built in these steps, each tested before the next:

1. **Time zone of any place**, offline: `src/engine/tz.js`, the [tz-lookup](https://github.com/photostructure/tz-lookup) data (CC0, about 72 KB, built from timezone-boundary-builder). Against GeoNames' own zone for each of its 172,000 towns it gives a different UTC offset at 0.71% of them, nearly all within a few km of a border (using the nearest listed town instead does not do better: 0.68–0.77%). A town picked from the list uses its GeoNames zone. Zones newer than an old phone's browser fall back to an older name with the same clock, or else to the hour from the longitude.
2. **World data file**, `tiles/world.json`, made by `tools/world.js`: Natural Earth 1:50m land, lakes and borders (public domain, about 100,000 points), and the GeoNames towns of 15,000 people or more (CC BY 4.0, about 33,000): name, country, region, population, time zone, and the Latin-script names of the larger ones (München for Munich). It ships with the app and the site, like the Berlin overview, and the web app keeps it offline.
3. **The place follows the pin.** Within 60 km of central Berlin the place stays Berlin (nothing changes there). Elsewhere it is the pin, moved again when the pin goes more than 25 km away or into another time zone. A new place brings its time zone, tonight's date, events, forecast cell, compass declination, hemisphere and name (the nearest listed town within 25 km). When the place's clock is not the phone's, the app says whose time it shows. Outside the map data there is no spot search: the app is a moon and sun planner there.
4. **The map anywhere.** The projection is Berlin's while the pin is within 150 km of Berlin; elsewhere it is centred on the place and re-centred when the pin moves 100 km, with longitudes wrapped across the 180° meridian. The world map lies under Berlin's detail, the map zooms out to the whole earth, and towns are named.
5. **Search the world.** The towns are in the offline search. The online search (Nominatim, only on a tap) asks without a country or area limit.
6. **Light pollution.** The sky's brightness is estimated on the phone from the towns around (Walker's law, each town's glow capped at what a town centre of its size measures), in four classes from city to dark sky, and can be set by hand in Settings. The faintest star shown and the meteor rates follow it, and the star catalogue goes down to magnitude 5 so a dark sky looks it. The World Atlas of sky brightness (Falchi et al.) is not used: it is CC BY-NC, 2.9 GB, and given out on request.
7. **Texts, privacy policy and store listing** no longer say only Berlin; the policy names the forecast cell.

What each step covers:

- The pin can go anywhere on earth. Where there is no building data, the app works as a moon and sun planner: timeline, nights, events, stars, clouds, compass. Spot search stays for areas with data.
- Time zone looked up offline for any place.
- A map projection centred on the place (re-centred when it moves far), with longitudes wrapped across the 180° meridian.
- A world base map (Natural Earth) and offline city search (GeoNames) on the static site.
- Online search worldwide (Nominatim without the country limit, still only on an explicit tap).
- Light pollution class per place, so stars and meteor rates fit dark places too.
- Privacy policy and Data safety form: clouds outside Berlin send a coarse cell.
- Store listing and texts no longer say only Berlin.

### Phase 2: terrain

Built in these steps (December 2026), each tested before the next:

1. **Terrain data.** `tools/terrain.js` turns the Terrain Tiles (Terrarium PNGs on AWS's open data bucket, built from SRTM, GMTED2010, ETOPO1 and national models; free, no account) into a 30″ grid (about 0.9 km) in 5° squares, gzipped, 0.16 MB on average (up to 0.4 MB in the mountains). The sea is at least sea level (outside Natural Earth's land); land keeps its height, also below sea level (the Dead Sea). From 60°S to 85°N; Antarctica is left out. Berlin's square ships with the app; the others go on the app's data site, under `terrain/`, 171 MB for the world (1,067 squares with land).
2. **The horizon from the terrain**, in the engine: from the place, 720 directions out to 150 km, with the earth's curvature and normal refraction (k = 0.13), ignoring the first 2 km (too coarse there). Tested against walls and seas worked out by hand.
3. **In the app.** The terrain around the place is fetched once (the request names the 5° square, about 550 × 350 km at 50°, and nothing finer) and kept on the phone. The horizon feeds the timeline and its summary (when the moon or sun clears the mountains), the 3D sky (the ridges drawn round the dome) and the spot search (each spot's skyline is at least the terrain's). Settings can turn it off.
4. **Texts, privacy policy, credits** for the terrain's sources, and tests.

Not in phase 2, and why:

- **Ground height of each spot.** The 30″ grid cannot resolve the slope of a street, and the only area with buildings (Berlin and Potsdam) is nearly flat. It needs a 1–25 m elevation model of the region (Berlin's and Brandenburg's are open data), baked into the map tiles: backlog.
- **Terrain closer than 2 km**, and anything the 0.9 km grid smooths away (cliffs, narrow ridges; peaks come out 100–300 m low). From a valley floor next to a steep slope the horizon is underestimated.

- Skyline of hills and mountains from free elevation tiles, out to about 100 km, with the earth's curvature and refraction, computed on the phone for the place.
- Ground height of each spot, so buildings on slopes are measured correctly.
- Works everywhere, with or without building data.

### Backlog: buildings beyond Berlin

Partly done without a budget: streets and OpenStreetMap's buildings come from OpenFreeMap (above). What is left needs data or hosting:

- A tile grid in latitude bands, so tiles stay about 1 km wide everywhere, keeping Berlin's keys.
- A bake pipeline from Overture buildings, GHSL heights and canopy height maps, run per region.
- Delta-encoded tiles (about half the size).
- A "tall buildings within 5 km" layer.
- Hosting beyond GitHub Pages, which caps out after a few cities. Needs a budget decision.
- National 3D building models where they exist (the rest of Germany first).
