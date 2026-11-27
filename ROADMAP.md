# Roadmap: ideas and improvements

Collected on 24 November 2026. Done since: German, red night mode, automatic version numbers, pack fingerprints, a faster parallel test runner, the German privacy policy, `src/` modules with a build step, real checks in every browser test, tests on GitHub, sharing a spot, sun along the street, dark new-moon nights, fog and haze, sunshine hours, thin and thick cloud on the timeline, the "newer map data" offer, start at my location, "where to look" on the spot card with the line of sight on the map, a compass, rain and showers, spots on both pavements of a street, building heights calibrated on measured Berlin buildings, and skylines twice as fast. Effort is a rough guess: **S** = an afternoon, **M** = a few days, **L** = a week or more.

## Before the Play Store

| What | Why | Effort |
| --- | --- | --- |
| Publish the district packs (`tools/publish-data.sh`) | Districts outside the built-in area can't be downloaded until the data site exists | S |
| Fill in the contact line in `PRIVACY.md` | GDPR and Play require a name and a way to reach you | S |
| Build an Android App Bundle (`bundleRelease`) and set up Play App Signing with the existing key | Play only accepts bundles; keeping the key lets sideloaded copies update from Play | S |
| Store listing: 512 px icon, 1024 × 500 feature graphic, screenshots, short and long description (English and German), content rating | Required for the listing | M |
| Data safety form: "no data collected", with the three services from `PRIVACY.md` named | Required; the policy already has the answers | S |
| Closed test with 12 testers for 14 days | Required for new personal developer accounts | the 14 days |
| Check Open-Meteo's terms for a free app, or switch to DWD data (e.g. via Bright Sky) | Open-Meteo's free tier is for non-commercial use | S |

## New features

### For people using the app
- **Saved spots and reminders.** Star a spot; get a local notification for a good night there ("your spot sees the full moon tonight from 18:10, clear sky forecast"). Local notifications need no server. *M*
- **Landmark alignments for photographers.** "Stand here at 17:42 to see the moon rise next to the TV tower." The ephemeris and skylines already do the hard part; needs a small list of landmarks with heights. *M*
- **Camera view.** The compass arrow is done; next, overlay the moon's or sun's path and the skyline on the camera view. *M–L*
- **Share a spot as a picture** of its card, not just as text and a link. *S*
- **Home-screen widget.** Tonight's moon, clouds and the best nearby spot at a glance. *M*
- **Shade planner for summer.** In sun mode, the reverse question: where is it shady at 15:00 in July? *S*

### Sky events
- **ISS and bright satellite passes.** Needs orbital elements (TLEs) from the network and an SGP4 propagator; a privacy-friendly version fetches one shared file for everyone. *M*
- **Occultations in detail.** The moon passing in front of the Pleiades, Regulus or a planet, with exact disappearance and reappearance times for Berlin. *M*
- **Comets and novae** when one is bright enough, from a small list kept with the app data. *S per event*
- **Aurora alerts** from the NOAA Kp forecast, which occasionally reach Berlin. *S–M*
- **Events per spot.** Check each event against the selected spot's skyline ("from Görlitzer Park the eclipse is visible until 06:05"). *M*

## Better results

- **Buildings just over the city boundary.** Spots near the Brandenburg border miss the buildings across it. Add a strip of the Brandenburg extract and its building heights (LoD2 data). *M*
- **Roof shapes and terrain.** Use Berlin's 3D building models (LoD2) for real roof heights, and the terrain model for hills such as the Teufelsberg and Kreuzberg. *L*
- **Tree crowns that let light through.** Count bare deciduous trees as partly transparent instead of solid, and use leaf-out dates by species. *M*
- **Event positions for the selected spot, not central Berlin.** Under a minute of difference in times, but cleaner. *S*
- **ΔT and planet light-time.** ΔT is fixed at 69 s, which is fine until about 2030; planet positions skip light-time (under 0.01°). *S*
- **Meteor rates.** Calibrate the city estimate against real counts, for example from IMO observations in urban areas. *S*

## Engineering

- **Smaller tiles.** Delta-encode coordinates like the overview map; tiles and packs would shrink by about half on the phone. *M*
- **Check the data site for newer packs** without an app update (one small file with the pack list). The app already offers an update when a new app version brings newer data. *S*
- **Low-memory phones.** Measure the largest search (1.5 km radius in a dense district) on an older phone and limit the radius if needed. *S*
- **Storage that Android might clear.** Ask for persistent storage at the first download (already done) and handle a district that has disappeared by offering to download it again (already done); test both on a real phone. *S*
- **The hosted claude.ai page** still has the old map format; republish it with the new tiles or retire it. *S*
- **iOS.** Capacitor can build an iOS app from the same code; needs a Mac with Xcode and an Apple developer account. *M*

## Other cities

The pipeline works for any area with OpenStreetMap buildings. Most German states now publish building heights openly (LoD2), so Hamburg, Munich or Cologne would need a new grid, a data source for heights and trees, and district packs. *L per city*
