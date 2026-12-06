# Known limitations

What the app does not do, or does only roughly, and why. Kept up to date with each change; the plan for the world is in
[global-plan.md](global-plan.md). Last updated 6 December 2026 (phase 2, terrain, and its follow-ups).

Each entry says what is wrong, how much it matters, and what would fix it. "Backlog" means a fix is planned but not
scheduled; "by design" means it follows from the decisions (no budget, privacy first) and stays unless they change.

## Hills and mountains (terrain)

| Limitation | How much it matters | Fix |
| --- | --- | --- |
| The terrain is a 30″ grid (about 0.9 km), resampled from zoom 8 of the Terrain Tiles. Peaks come out 100–300 m low; cliffs and narrow ridges are smoothed away. | A ridge 10 km away can stand up to about 1° too low. | A finer grid where it matters (the Alps, say), within the 1 GB the data site allows. |
| Terrain closer than 2 km is ignored (too coarse there). | From a valley floor right under a steep slope, the horizon is underestimated, sometimes by several degrees. | Needs a finer grid near the pin; not possible at 0.9 km. |
| The horizon is worked out at the pin, not for each spot. | Within the 1 km search circle, small: only terrain beyond 2 km counts. | Per-spot horizons, if a search area ever grows. |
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
| Outside Berlin and the land around it there is no spot search: the app is a moon and sun planner there. | The main feature works only in the Berlin area. | Buildings beyond Berlin. Backlog, needs hosting beyond GitHub Pages. |
| The forecast outside Berlin asks once; with "No thanks" there is no cloud forecast there. | By design (privacy). | Settings → Also outside Berlin. |

## Spots and buildings (Berlin and the land around it)

| Limitation | How much it matters | Fix |
| --- | --- | --- |
| The skyline of buildings and trees reaches 600 m from each spot. | A tall tower 1–3 km away is ignored (a 300 m tower 3 km away stands 6° high). | A "tall buildings within 5 km" layer. Backlog. |
| Buildings without a known height get 18 m, set from Berlin's housing blocks. | About 3% of Berlin's buildings, more in Brandenburg (LoD2 heights match about 85% of OSM buildings). | Better height sources. |
| Trees are in leaf on fixed dates (20 April to 10 November in the north). | Early or late springs. | None planned. |
| Tree heights and crowns come from Berlin's register; outside Berlin only OpenStreetMap's single trees. | Woods and parks in Brandenburg count less. | Canopy height maps. Backlog. |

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
