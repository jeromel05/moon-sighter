# Known limitations

What the app does not do, or does only roughly, and why. Kept up to date with each change; the plan for the world is in
[global-plan.md](global-plan.md). Last updated 25 December 2026 (the answer on top, sharing, cafés).

Each entry says what is wrong, how much it matters, and what would fix it. "Backlog" means a fix is planned but not
scheduled; "by design" means it follows from the decisions (no budget, privacy first) and stays unless they change.

## Hills and mountains (terrain)

| Limitation | How much it matters | Fix |
| --- | --- | --- |
| The terrain is a 30″ grid (about 0.9 km), resampled from zoom 8 of the Terrain Tiles. Peaks come out 100–300 m low; cliffs and narrow ridges are smoothed away. | A ridge 10 km away can stand up to about 1° too low. | A finer grid where it matters (the Alps, say), within the 1 GB the data site allows. |
| Terrain closer than 2 km is ignored (too coarse there). | From a valley floor right under a steep slope, the horizon is underestimated, sometimes by several degrees. | Needs a finer grid near the pin; not possible at 0.9 km. |
| The horizon is worked out at the pin, not for each spot. | Within the 1 km search circle and the 500 m it grows by, small: only terrain beyond 2 km counts. | Per-spot horizons, if a search area ever grows much further. |
| The events use the horizon at the place, not at the pin: central Berlin's anywhere within 60 km of it, elsewhere the spot where the place last moved (up to 25 km from the pin). | Around Berlin, nil (flat). In the mountains, an eclipse low over a ridge can be judged by the next valley's horizon. | Work the events out again for each pin; a year of events takes about half a second on a desktop and more on a phone, so not on every move. |
| The solstices' "over the hills from … to …" gives the first and the last moment the sun is over them. | A peak that hides the sun for a while around midday is not mentioned. | List each stretch. |
| Showers and oppositions ignore the terrain (the meteor rate counts the moon as up from its rise, even behind a ridge). | Small: the radiant must be 10° up anyway. | None planned. |
| No ground height under each spot: buildings on a slope are measured from flat ground. | Nil around Berlin and Potsdam (flat); would matter for buildings elsewhere. | A 1–25 m elevation model baked into the map tiles. Backlog. |
| No terrain for Antarctica or north of 85°N. | Few users. | Add the squares if ever needed. |
| A square that cannot be fetched for want of a connection leaves the horizon flat until the phone is back online, the app comes back to the screen (at most once a minute), or the pin moves. A square missing from the site (HTTP 404) is not tried again until the pin moves. | The app says so in Settings; times are then as without terrain. | None needed. |
| Fetching terrain does not ask first, unlike the forecast. | The request names a 5° square (about 550 × 350 km) and goes to the app's own data site; it can be turned off in Settings. By design. | Add a question if the owner wants one. |
| The horizon takes about 30–50 ms on a desktop, more on a phone. It runs in a worker; only where workers are missing (or fail) does the page do it. | A short stall on those phones only. | None needed. |

## The sky everywhere (phase 1)

| Limitation | How much it matters | Fix |
| --- | --- | --- |
| The offline time zone lookup (tz-lookup) gives the wrong clock at 0.71% of GeoNames towns, nearly all within a few km of a border. A town picked from the list uses its own zone. | Times an hour off for a pin just across a border. | A finer zone map (larger file). |
| Zones newer than an old phone's browser fall back to an older name with the same clock, or to the hour from the longitude. | Rare; possibly wrong summer time on very old phones. | None needed. |
| The sky's brightness is a model (Walker's law from town sizes), not a measurement. | A town with heavy industry or a dark park in a city is misjudged. The class can be set by hand in Settings. | The World Atlas of sky brightness is CC BY-NC and 2.9 GB: not usable. By design. |
| The world map is coarse (Natural Earth 1:50m). | Coasts and borders are a few km off when zoomed in away from Berlin. | 1:10m data, about 5× larger. |
| The world looks squashed when zoomed far out at high latitudes (one flat projection per place). | Looks only. | A world projection when zoomed out. |
| GeoNames lists some districts as towns (the Paris arrondissements). | A place can be named after a district. | A filter on GeoNames feature codes. |
| Places are named after towns of 15,000 people or more: the one that dominates within 25 km (the largest for its distance) on the same clock. | A village is named after a bigger town nearby; with none within 25 km the app says "local time there" and "here". | A larger town list (bigger file). |
| The forecast outside Berlin asks once; with "No thanks" there is no cloud forecast there. | By design (privacy). | Settings → Also outside Berlin. |

## Streets and buildings outside Berlin (OpenFreeMap)

| Limitation | How much it matters | Fix |
| --- | --- | --- |
| No trees: OpenMapTiles has woods and parks as areas, not single trees. | Spots under street trees or in a park count as open; summer visibility is overstated (in Berlin trees in leaf cut it by more than half). | Canopy height maps. Backlog. |
| Most buildings have no height in OpenStreetMap (86% in Kitzbühel, 37% in Paris). They count as the median of the tagged ones nearby (25 or more), else 15 m (dense) or 9 m. | A town of tall old houses next to a tagged row of bungalows gets the wrong default. Tagged buildings are often the taller ones. | Better height sources where they exist (national 3D models). |
| In the open country (buildings cover under 3% of the search area) untagged buildings count as nothing, as decided. | A farmhouse next to a spot does not block the moon. | Count them as 6–8 m if that turns out to matter. |
| A building really tagged 5 m high counts as untagged: OpenMapTiles gives untagged buildings 5 m too. | Rare. | None. |
| The streets and buildings depend on OpenFreeMap, a free service with no guarantee: it "may discontinue at any time". | Streets and search outside Berlin would stop; areas already on the device keep working. | Another OpenMapTiles host (the tile reader stays). |
| Privacy: each request names a square of about 3 × 3 km where the map is looked at (four building tiles at a time). Looking at your own position names roughly where you are. OpenFreeMap's error logs may keep the IP address and the address asked for, for 7 days. | Asked once before the first request; Settings turns it off. | None without a server. |
| Tiles of dense cities are large (up to about 1 MB each, mostly shops and places the app does not use); a search fetches up to 16 building tiles. | Central Paris: 11.5 MB on mobile data for one search; a town, far less. | None (OpenFreeMap serves whole tiles). |
| Street names: the zoom 13 tiles name only the longer streets, and the short ones come with the building tiles (zoomed in to about 1 km across, or after a search). Names of neighbourhoods are not taken from the tiles. | Fewer names than in Berlin, above all in small towns on a phone. | The tiles' place names. |
| On a very wide view (more than 96 street tiles: beyond a 2560 pixel wide map in Central Europe, less further north) no streets are drawn until the map is zoomed in a little. | Large desktop screens only. | Coarser tiles for wide views. |
| Turning the street map off stops all requests but keeps the tiles already on the device. | They stay until replaced or the app's storage is cleared. | Delete them when it is turned off. |
| Tiles are kept on the device up to 80 MB and for two months (then fetched again, the old copy used if offline). | An area not looked at before does not work offline. | Look at it once at home. |
| The coming nights before a search are for open ground at the pin: hills count, buildings do not. | In a city they overstate how long the moon is in sight; the list says "in the open here". | Search for spots, which gives the best spot's nights. |
| The sky's class (light pollution) still comes from towns of 15,000 people or more, so a small town such as Kitzbühel counts as countryside for the stars. | Faint stars and meteor rates a little optimistic in small towns. | Use the buildings' cover too. |

## Spots and buildings (Berlin and the land around it)

| Limitation | How much it matters | Fix |
| --- | --- | --- |
| The skyline of buildings and trees reaches 600 m from each spot. | A tall tower 1–3 km away is ignored (a 300 m tower 3 km away stands 6° high). | A "tall buildings within 5 km" layer. Backlog. |
| Buildings without a known height get 18 m, set from Berlin's housing blocks. | About 3% of Berlin's buildings, more in Brandenburg (LoD2 heights match about 85% of OSM buildings). | Better height sources. |
| Trees are in leaf on fixed dates (20 April to 10 November in the north). | Early or late springs. | None planned. |
| Tree heights and crowns come from Berlin's register; outside Berlin only OpenStreetMap's single trees. | Woods and parks in Brandenburg count less. | Canopy height maps. Backlog. |

## The answer, sharing and cafés

| Limitation | How much it matters | Fix |
| --- | --- | --- |
| Where a café's tables stand is not in the map data. The app takes the pavement 2.5 m in front of the house, on the side nearest a street. | Tables in a courtyard, round the corner or across the pavement get other sun, at worst for hours. The card says "sun on the pavement in front". | Outlines of terraces, where OpenStreetMap has them. Backlog. |
| Awnings, parasols and opening hours are not known. Cafés whose entry lacks "outdoor seating" are missing. | A place in the sun may be closed. Many terraces are not marked in OpenStreetMap. | Opening hours from OpenStreetMap. Backlog. |
| Outside Berlin the map tiles do not say which places have tables outside. | All cafés and restaurants are listed there, and the card says it is not known. | None with these tiles. |
| Walking times are the straight line times 1.33 at 80 m a minute. | A canal or a railway in between makes it longer. | Routing on the phone. Not planned. |
| Shared links open the web app, not the Android app. | The friend needs no app, but an Android user with the app sees the web version. | Android app links need a file at the root of the domain, which the GitHub Pages address does not give the app. |
| A sender's outside-Berlin spot needs the receiver's own yes to the street map. | Until then the friend sees the place and the sky, not the buildings. | By design (privacy). |

## Services, hosting and cost

| Limitation | How much it matters | Fix |
| --- | --- | --- |
| GitHub Pages: 1 GB per site and about 100 GB of traffic a month. The data site holds about 460 MB (two generations of map packs and the terrain). | About 540 MB left. A map pack is about 5–15 MB, so the traffic allows very roughly 10,000 pack downloads a month. | Hosting with a budget. By design for now. |
| Open-Meteo's free tier is for non-commercial use, up to 10,000 calls a day. | Fine while the app is free; check the terms before anything commercial. | A paid plan. |
| Nominatim allows 1 request per second for the whole app, and only on an explicit tap. | Fine at the current scale. | Self-hosted geocoding. |
| Every service the app calls sees the phone's IP address and the usual browser details. | The privacy policy says so. By design. | None without a proxy (a server). |

## To do before a release

- Republish the privacy pages with the release: `tools/publish-data.sh --privacy`.
- Play Console: the app name is now "Moon spots"; the Data safety form must declare *Approximate location* (optional, not shared), as in [play-store/README.md](play-store/README.md).
