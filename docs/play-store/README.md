# Google Play release kit

Everything Play Console asks for, ready to paste or upload. Build the bundle with `android-app/build.sh` and upload `Moon-spots.aab` (the `.apk` next to it is for installing on your own phone).

## Files here

| File | Where it goes in Play Console |
| --- | --- |
| `icon-512.png` | Store listing → App icon (512 × 512) |
| `en/feature-graphic.png`, `de/feature-graphic.png` | Store listing → Feature graphic (1024 × 500), per language |
| `en/1-map.png` … `en/7-sun.png` and the same in `de/` | Store listing → Phone screenshots (1080 × 1920), per language |

The screenshots come from `tests/screens/play-store.js` (the command is at the top of that file): the real app on the full-moon night of 24 Nov 2026 in Kreuzberg. Run it again after a visible change.

## Store listing

**App name** (30 characters at most): `Moon spots` (until December 2026 `Moon spots Berlin`: change it under Store listing with the release that brings the sky everywhere)

**Short description** (80 characters at most)

- English: `Where the moon clears the rooftops in Berlin and Potsdam, street by street`
- German: `Wo in Berlin und Potsdam der Mond über die Dächer schaut, Straße für Straße`

**Full description, English**

```
Is the moon behind the houses again? Moon spots shows where in Berlin and Potsdam you can actually see it.

For every street, path and park, the app measures the skyline of buildings and trees and works out, minute by minute, whether the whole moon clears it. The map lights up where the moon is in view. Tap a spot to see when it sees the moon, its skyline with the moon's path across the night, and a compass that points you the right way.

• Every street and park in Berlin and Potsdam, and the towns within about 10 km of them
• Buildings with their real heights, and trees in leaf from late April to early November
• Any night of the year: drag the timeline, or see the whole night at once
• The best spots and the best nights ahead, with the cloud and rain forecast
• Sun mode: sunny benches, terraces and corners of a park, and sunset down your street
• The sky in 3D: the moon's path tonight and over the coming weeks, with stars and planets
• Sky events: full moons, eclipses, meteor showers, the moon close to planets
• Anywhere on earth: the moon's and the sun's times, the nights ahead, sky events, stars for how dark the sky is, and the cloud forecast, in the place's own time
• Works offline. Central Kreuzberg, Neukölln and Friedrichshain are built in; other areas download once (4 to 14 MB)
• English and German, and a red night mode for dark eyes

Private by design: no account, no ads, no tracking. Everything is calculated on your phone, and your exact location never leaves it.

Map data © OpenStreetMap contributors (ODbL). Building heights and trees: Geoportal Berlin (dl-de/zero-2-0) and © GeoBasis-DE/LGB (dl-de/by-2-0). Weather data by Open-Meteo.com (CC BY 4.0). World map: Natural Earth. Towns: GeoNames (CC BY 4.0).
```

**Full description, German**

```
Ist der Mond schon wieder hinter den Häusern? Moon spots zeigt, wo in Berlin und Potsdam du ihn wirklich sehen kannst.

Für jede Straße, jeden Weg und jeden Park misst die App die Silhouette aus Gebäuden und Bäumen und berechnet Minute für Minute, ob der ganze Mond darüber steht. Die Karte leuchtet dort, wo der Mond zu sehen ist. Tippe auf einen Platz und du siehst, wann er den Mond sieht, seine Silhouette mit dem Weg des Mondes durch die Nacht und einen Kompass, der dir die Richtung zeigt.

• Jede Straße und jeder Park in Berlin und Potsdam und in den Orten bis etwa 10 km darum
• Gebäude mit ihren echten Höhen, belaubte Bäume von Ende April bis Anfang November
• Jede Nacht des Jahres: Zeitleiste verschieben oder die ganze Nacht auf einmal sehen
• Die besten Plätze und die besten kommenden Nächte, mit Wolken- und Regenvorhersage
• Sonnenmodus: sonnige Bänke, Terrassen und Parkecken, und der Sonnenuntergang in deiner Straßenachse
• Der Himmel in 3D: der Weg des Mondes heute Nacht und in den nächsten Wochen, mit Sternen und Planeten
• Himmelsereignisse: Vollmonde, Finsternisse, Sternschnuppen, der Mond nah bei Planeten
• Überall auf der Erde: die Zeiten von Mond und Sonne, die kommenden Nächte, Himmelsereignisse, Sterne je nach Dunkelheit des Himmels und die Wolkenvorhersage, in der Zeit des Ortes
• Funktioniert offline. Kreuzberg, Nord-Neukölln und Friedrichshain sind eingebaut; andere Gebiete lädst du einmal (4 bis 14 MB)
• Deutsch und Englisch, und ein roter Nachtmodus für dunkeladaptierte Augen

Datenschutz von Grund auf: kein Konto, keine Werbung, kein Tracking. Alles wird auf deinem Handy berechnet, und dein genauer Standort verlässt es nie.

Kartendaten © OpenStreetMap-Mitwirkende (ODbL). Gebäudehöhen und Bäume: Geoportal Berlin (dl-de/zero-2-0) und © GeoBasis-DE/LGB (dl-de/by-2-0). Wetterdaten von Open-Meteo.com (CC BY 4.0). Weltkarte: Natural Earth. Orte: GeoNames (CC BY 4.0).
```

**Category:** Maps & Navigation. **Tags:** astronomy, maps, outdoors.
**Privacy policy URL:** `https://jeromel05.github.io/moon-spots-data/privacy` (German: `…/privacy-de`).
**Contact email:** required by Play, and shown publicly on the listing.

## App content (Policy → App content)

| Form | Answer |
| --- | --- |
| Privacy policy | the URL above |
| Ads | No, the app contains no ads |
| App access | All functionality is available without special access (no login) |
| Content rating (IARC questionnaire) | Category "Reference, News, or Educational" (or "Utility"); answer No to every question (no violence, no user content, no purchases; on sharing location with other users: the app itself does not, but **Share** hands a chosen spot to an app the user picks, so read the question's wording again before answering No). Expected rating: Everyone / USK 0 / PEGI 3 |
| Target audience | 13 and over (not designed for children, so the Families policy does not apply) |
| News app | No |
| Data safety | see below |
| Government app, financial features, health | No / none |

**Data safety.** The app collects two kinds of user data, both optional, and shares none: what someone types into **Search online** (*App activity → In-app search history*), and, outside the Berlin area with the cloud forecast on, the square of about 55 km around the place on the map that the forecast is asked for, and the squares of about 3 km the street map is loaded in where the map is looked at (*Location → Approximate location*). This changed with the worldwide sky (December 2026): update the form before that release goes out.

- *Does your app collect or share any of the required user data types?* **Yes.** Play counts data as "collected" when it leaves the device. The exact location does not: it is used on the phone only, to move the map, and is never sent anywhere.
- **Location → Approximate location:** *Collected*, **yes**: the forecast's square (about 3,000 km²) and the street map's squares outside Berlin (whole zoom-13 squares of 4 tiles, about 10 km² at 50°, coarser beyond 66°, so never under 3 km²), each roughly where the user is when the map is at their location. *Shared*, **no** (they go only to Open-Meteo and OpenFreeMap, which provide the forecast and the map to the app). *Processed ephemerally*, **no** (both may keep server logs; OpenFreeMap's access logs have no IP addresses and are deleted after 7 days). *Required or optional*: **optional**: the app asks once before each (the first forecast, the first zoom or search outside Berlin), and Settings changes the answers; around Berlin the forecast request is a fixed grid and the map is the app's own. *Purpose*: **App functionality**.
- **App activity → In-app search history:** *Collected*, **yes**. *Shared*, **no** (it goes, at the user's request, to the service they asked to search). *Processed ephemerally*, **no** (Nominatim keeps server logs). *Required or optional*: **optional**, users choose to tap **Search online**. *Purpose*: **App functionality**.
- The terrain requests (the data site on GitHub Pages, under terrain/) name a 5° square (about 550 × 350 km) of the place on the map, away from Berlin: approximate location too, far coarser, under the same answers; optional (Settings → Hills and mountains).
- The map data requests (GitHub Pages) contain no user data: fixed files, the same for everyone.
- *Is all user data encrypted in transit?* All requests use HTTPS.
- *Can users request deletion?* Nothing is stored off the phone by the app or the developer. Uninstalling, or clearing the app's storage, removes everything on the phone.

**Permissions:** location (precise and approximate), used only in the foreground when you tap the location button, or at start-up if you turn that on. No background location, so no extra declaration is needed.

## Release steps

1. **Account.** A Google Play developer account (one-time fee). New personal accounts must run a **closed test with at least 12 testers for 14 days in a row** before they can publish to production, so start the closed test early.
2. **Create the app** in Play Console: name "Moon spots", default language English (United States), add German (Germany) as a translation; free; app (not game).
3. **App signing.** Accept Play App Signing. Play keeps the signing key; the bundle you upload is signed with the release key in `~/.android/moonspots-release.jks`, which becomes the upload key. Keep that file and its password safe and backed up: without them you cannot ship updates.
4. **Build.** Commit first: the version code is the number of commits, and every upload needs a higher one. Then run `android-app/build.sh`.
5. **Upload** `Moon-spots.aab` to Internal testing, try it on your phone, then promote it to Closed testing (the 12 testers), and after 14 days apply for production access.
6. Fill in the store listing and App content as above, and send the release for review.

## Before each release

- `tests/run.sh full` and `node --test tests/*.test.js` pass.
- If the map data changed: rebuild it, copy `app/tiles` into `android-app/www/tiles`, and publish the packs (`tools/publish-data.sh`) **before** the release goes out, as the app downloads exactly the files its index names.
- Open-Meteo's free API is for non-commercial use: fine while the app is free and has no ads.
