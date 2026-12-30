# Using Moon spots

Every part of the app, with pictures. For how the results are worked out, see [How it works](how-it-works.md).

Four tabs at the bottom keep each part on its own screen: **Map** (the map, the timeline, the chosen spot and the best spots and nights), **Sky** (the 3D view of the sky, with the stars and planets if you want them), **Events** (the coming year in the sky, by month) and **Settings**. The moon or sun switch and the date stay at the top on every tab. Android's back button returns to the map, and tapping the open tab scrolls it back to the top.

## 1. Pick a place

Type a street, neighbourhood or town in the field at the top of the map, or tap the map to drop the pin, or use the location button. As you type, the search runs on the phone, over the street and place names of the app's own map, and sends nothing: "Oranienstraße 25" finds Oranienstraße (house numbers are not in the map data), and of several streets with one name the nearest comes first. For more, **Search online** (the last line of the results, or Enter when nothing matched) asks OpenStreetMap's Nominatim, which also knows parks, house numbers, stations and cafés. Only then does what you typed leave the phone, with the app's language and nothing else, never your position. **Settings → Start at my location** opens the app where you are (your location stays on the phone). The app always opens at the current date and time. The dashed circle shows the search area (1 km by default). The small compass in the corner shows which way the moon is at the chosen time; the button under it makes the map fill the screen for a closer look (the same button, or back, makes it small again). Then tap **Find moon spots here**.

Kreuzberg, north Neukölln and Friedrichshain are built into the app. Zoom out to see Berlin's twelve districts, Potsdam and the towns within about 10 km of them (Falkensee, Teltow, Bernau, Königs Wusterhausen and the rest of the commuter belt). The first time you search in another area, the app offers to download its map data (4 to 14 MB). After that it works offline there too. Areas that are not on the phone yet are shaded darker. As you zoom in, the map names the neighbourhoods and towns, then the main streets, then the side streets. In Settings, the areas outside Berlin are listed under *Around Berlin*, named after their biggest towns and their county.

Outside Berlin and the land around it, the streets and buildings come from [OpenFreeMap](https://openfreemap.org)'s map tiles (OpenStreetMap data), so the map shows the streets with their names and the spot search works there too. The app asks once before it loads them (each request names a square of about 3 km where the map is looked at), keeps the tiles on the device, and Settings → *Streets and buildings outside Berlin* changes the answer; with it off, the app shows the sky only ("Sky only: the street map is off"). There are no trees in those tiles, and a building without a height counts as the median of those nearby that have one (else 15 m in a dense city, 9 m in a town), and in the open country as nothing. Before a search, *Coming nights* shows how long the moon or sun is up over the hills at the pin, in the open, and the map draws the line toward it from the pin. The rest of the app works for any place. The map shows the world (Natural Earth's land, lakes and borders) with its towns, zooms out to the whole earth, and the search field finds any town of 15,000 people or more by its own, English or German name. The timeline, the nights ahead, the events, the 3D sky (with as many stars as the sky there shows), the cloud forecast and the compass all follow the place. Times and dates are the place's own: when that is not the phone's clock, the date says whose it is ("Sydney time").

<p align="center">
  <img src="screenshots/1-pick.png" width="300" alt="Map of Berlin with the twelve districts named, the pin in Kreuzberg and the Find moon spots here button">
  &nbsp;
  <img src="screenshots/1-download.png" width="300" alt="Map of Steglitz with the question: download the map data for Steglitz-Zehlendorf (12 MB)?">
</p>

## 2. See where the moon is visible

The line above the map gives the answer in a sentence: "Tonight: best now, until 04:20 · clear · 6 min from the pin: Admiralstraße". It names the nearest spot whose longest clear stretch is at least 80% as good as the best one's (more than 2½ hours count as 2½), weighs in the cloud forecast, and when tonight is hopeless says why and when the next good night is. Tap it to see the spot. Where all the map data is on the device, the app searches by itself when it opens (not in the browser's data-saver mode); elsewhere the line says when the moon is up and a tap searches.

A spot is placed every 30 m along each street, path and park in the circle. For every spot, the app builds the full 360° skyline of rooftops and treetops as seen from eye height, then checks it against the moon's path.

Once the result is there, the lit area grows on its own by up to 500 m beyond the circle, ring by ring. It never asks to download a district, and outside Berlin it uses only map tiles already on the device; the web app may load a few more of its built-in tiles from its own site, once (not in the browser's data-saver mode). It pauses whenever you touch the app. The answer and the lists stay with the circle, unless no spot in it will do.

The results are drawn as light: the streets, paths and parks where the moon is in view at the chosen time glow teal, the app's colour for "the moon is seen" (its curve on the timeline, its path in 3D, "visible" and the compass use it too; the sun's is amber). Where a building or tree is in the way, the map stays dark. **Whole night** lights each place by how long it sees the moon over the night instead; it and **At this time** sit under the timeline, so the map and the night's chart fit on one screen together. When the forecast says overcast, the light dims and the legend on the map says so in night blue ("☁ 100% overcast"): the spots keep their line of sight, but clouds will most likely hide the moon.

<p align="center">
  <img src="screenshots/2-results.png" width="300" alt="Map with the streets where the moon is visible glowing teal">
</p>

## 3. Tap a spot

The map zooms in and draws the line of sight towards the moon, out to the edge of the map, so you can follow it along the streets. The spot card shows:
- when the moon is in view there;
- whether it is visible at the chosen time. When it only just clears the skyline, the card says so; when it is hidden, it says behind what and from when it is in view;
- three buttons: **Compass**, **Share** and **Google Maps** to open the spot there. The compass is a dial that turns with the phone, with the moon on its rim, an arc showing which way to turn and an arrow in the middle ("Turn right", then "✓ Facing the moon" and how many fists up). Beside it, a quarter circle shows how high the moon stands; held up like a camera, the phone's own tilt shows there too, with "Tilt up a little" or "Right on it". Phone compasses are often off in a city, so a line suggests a figure 8 to calibrate.

**Share** makes a message, a link and a picture of the spot (the moon or sun over its skyline, with the time and where to look) and hands them to the phone's share sheet. If the moon is hidden at the chosen time, the next time it is in view goes out. Whoever opens the link sees the meeting point on the map, at that date and time, with a **Route** button. The place stands after the `#` of the link, so no server sees it, and the friend's own remembered place stays as it was. Links open the web app, also on Android.

Below that is the skyline from that spot, as you would see it looking towards the moon, drawn like the picture that **Share** sends. The dots are the moon's path, with its hours marked; the view turns with the moon as you drag the time. Where buildings hide the moon, its path is red and the moon itself a red ring. Dark shapes are buildings; while the trees are in leaf (late April to early November, or as set in Settings), their crowns show as leaves that let some of the light through.

<p align="center">
  <img src="screenshots/3-spot-map.png" width="300" alt="Zoomed map with the selected spot and a line pointing towards the moon">
  &nbsp;
  <img src="screenshots/3-spot-detail.png" width="300" alt="Spot card: moon in view 16:45 to 07:10, visible at the chosen time, and the moon glowing over the skyline with the hours of its path">
</p>

## 4. Scrub through the night

The timeline shows the moon's height from 16:00 to 08:00, in the same teal as its light on the map. The teal bar along the bottom marks when the selected spot can see it. On the nights around a meteor shower's peak, a pale violet band above it shows when meteors are expected (brighter where there are more), with a small shooting star at the best hour; the line under the chart says how many an hour at the chosen time ("☄ Geminids ~16/h"). Drag it to any time: the map, the skyline and the 3D view all follow. While it shows the current time it moves on with the clock, and in the morning goes on to the coming night. Once you move it, it stays put: a small **Now** button then appears beside the time and takes you back to tonight at the time it is now, following the clock again.

<p align="center">
  <img src="screenshots/4-night.png" width="300" alt="Moon timeline with the time set to 06:00">
</p>

## 5. Best spots and coming nights

The three spots with the longest view of the moon tonight, and the best spot for each of the next 14 nights, with the moon's phase and how much of it is lit, clouds and rain, how long the best spot sees the moon and the best time to go: when the moon stands highest while that spot sees it, in a dark sky (the sun at least 12° below the horizon) and with no overcast forecast at that hour. A night with no such moment shows no best time. The next three show at first; **Show all 14 nights** opens the rest. Tap a night to jump to it.

<p align="center">
  <img src="screenshots/5-best.png" width="300" alt="Best spots: the top three with their viewing time">
  &nbsp;
  <img src="screenshots/5-nights.png" width="300" alt="Coming nights: the best viewing time for each of the next two weeks">
</p>

## 6. The moon's path in 3D

**Sky from here** shows the sky dome above the selected spot, with its real skyline around the edge and the moon's arc through the night.

| Control | What it does |
| --- | --- |
| **Stars** | Draws the bright constellations and names the planets, as they stand at the time shown. |
| **Play** | Runs time forward at up to three days per second. |
| Drag | Turns and tilts the view (the Sky tab fits the screen and does not scroll, so a finger on the view always moves it). |
| Pinch | Zooms. |

**Earth & orbit** explains why: the moon's tilted orbit carries it north and south of the equator every 27.3 days. When it is north, Berlin sees high, long arcs; when it is south, low, short ones.

<p align="center">
  <img src="screenshots/6-sky-3d.png" width="300" alt="3D sky dome with the skyline, the moon's arc, Saturn and labelled constellations">
  &nbsp;
  <img src="screenshots/7-orbit.png" width="300" alt="3D view of Earth with the moon's tilted orbit and the direction of sunlight">
</p>

## 7. Or find the sun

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
  <img src="screenshots/8-sun.png" width="300" alt="Sun mode at 13:00 on 21 June: the sunny streets and parks glow amber">
  &nbsp;
  <img src="screenshots/8-sun-spot.png" width="300" alt="A path near Carl-Herz-Ufer in sun mode: in the sun 05:20 to 20:35, and the sun high over the houses and the trees in leaf">
</p>

## 8. Sky events and clouds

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
  <img src="screenshots/9-clouds.png" width="300" alt="Timeline with the cloud band, from a sample forecast">
  &nbsp;
  <img src="screenshots/9-events.png" width="300" alt="Coming up in the sky, by month: the Geminids, the moon near the Pleiades, a supermoon, the moon near Jupiter">
</p>

(The clouds in these two pictures are a sample forecast.)

## 9. German, and a red screen for the dark

The app follows the phone's language: German on a German phone, English otherwise. **Settings → Language** overrides it.

The eye button on the map (also under **Settings**) switches to **red night mode**. The whole screen turns dim red, which keeps your eyes adapted to the dark while you look for the moon or stars. Spots where the moon is visible stay bright and blocked ones go dark, so the map stays readable.
