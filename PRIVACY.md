# Privacy policy: Moon spots

*Effective 25 December 2026* · [Deutsche Fassung](PRIVACY.de.md)

Moon spots shows where in Berlin and Potsdam you can see the moon or the sun from street level, and the moon, the sun and the night sky for any other place on earth. It is built so that it does not need to know anything about you. There is no account, no advertising, no analytics and no tracking, and the developer runs no server that receives data from the app.

## Your location

The app uses your location only when you tap the location button, to move the map to where you are, or, if you turn on **Start at my location** in Settings, each time the app starts. Android, or in the web app your browser, asks for your permission the first time; you can say no and pick a place on the map instead.

The position is used on your phone. It is never saved, and never sent to anyone. What can leave the phone and has to do with where the map is, all of it outside the Berlin area and coarse: if you agree, the cloud forecast is asked for a square of about 55 km around the place on the map; if you agree, the street map is loaded in squares of about 3 km where you look at the map; and the terrain in squares of 5° (see below). Every calculation, which spots see the moon or the sun, the times, the events, happens on the phone.

The **Compass** button on a spot card reads the phone's orientation sensors to turn its arrow towards the moon or sun. The readings are used only on the phone while the compass is on, and are never stored or sent.

## What the app keeps on your phone

- your choice of Moon or Sun mode, the language, and whether red night mode, the cloud and rain forecast, "Start at my location" (only that it is on, never the location) and "Show the raw spots" are on;
- your choice under **Sky at night**, and your answers to the questions about the forecast and the street map outside Berlin;
- the last place you put the pin yourself (by tapping the map, searching or typing coordinates), so the app opens there next time; never a place from your location;
- the latest cloud and rain forecast, for Berlin or for the square of about 55 km the map was on last (replaced every few hours, or when the map moves to another square);
- in the Android app, the last picture you sent with **Share** (in the app's cache, replaced by the next one);
- the terrain (hills and mountains) of each 5° square the app has fetched for a place away from Berlin;
- the street map tiles of the areas you have looked at outside Berlin with the street map on (up to about 80 MB; the least recently used go first);
- the map data of any Berlin district you have downloaded, or of a map data file you loaded under **Settings → Advanced**.

The last place you chose and the forecast kept say where the map was last; nothing else describes you. It stays on the phone: it is not included in phone backups or transfers to a new phone. Uninstalling the app, or clearing its storage in Android's settings, deletes it all. Downloaded districts can also be removed one by one under **Settings**.

**The web app** (the version for iPhone and iPad, added to the home screen from Safari) keeps the same things in the browser's storage for its site, together with a copy of the app and of the map tiles it has used, so that it works offline. It stays on the device in the same way. Removing the app from the home screen and clearing the site's data (on an iPhone: Settings → Apps → Safari → Advanced → Website Data) deletes it all.

## When the app goes online

The app connects only to the services below. None of the requests contains your exact location or an identifier, and only a search you send with **Search online** contains anything you have entered. As with any website, the service receives your phone's IP address and the standard information a web browser sends, such as the Android and browser version and the phone model.

1. **Map data for an area, and the web app itself** (GitHub Pages, operated by GitHub, Inc.): the web app's page and its built-in map data are loaded from there, and checked for updates when it opens online. Map data for an area: a Berlin district, Potsdam, or a county's part of the land around Berlin. Kreuzberg, north Neukölln and Friedrichshain are built into the app. The first time you search in another area, the app asks before downloading that area's map data. The request names the area's file and nothing else. [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) applies.
2. **Cloud and rain forecast** (Open-Meteo, open-meteo.com). Around Berlin (within 60 km of its centre) the app asks for the forecast at the same nine fixed points on every phone, so the request says nothing about where you are. Elsewhere it asks only after you agree, once (the question appears the first time a forecast is needed there; **Settings → Also outside Berlin** changes the answer). Then it asks for nine points spread over a square of about 55 km (half a degree of latitude) around the place on the map, the same nine points for everyone in that square: the request says which square the map is on, and nothing finer. When the map is where you are (after the location button, or with **Start at my location**), that square is roughly where you are. You can turn the forecast off under **Settings**; then no request is made.

   **Approximate location.** In the terms of Google Play's Data safety form, that square is *Approximate location* (an area larger than 3 km²). It is sent only if you agreed, while the forecast is on and the map is outside the Berlin area, so it is optional; it goes only to Open-Meteo, only to get the forecast; it is not shared with anyone else; and neither the app nor the developer keeps it off the phone. Open-Meteo may keep its server logs as its terms describe. [Open-Meteo's terms and privacy policy](https://open-meteo.com/en/terms) apply. The terrain's 5° square (item 3) is approximate location too, only far coarser.
3. **Terrain** (the app's data site on GitHub Pages, the same as item 1). For the hills and mountains on the horizon, the app needs the terrain within 150 km of the place on the map. Around Berlin it is built in. Elsewhere the app fetches it once per 5° square (about 550 × 350 km in Europe) and keeps it on the phone; the request names the square and nothing else, and squares of open sea are never asked for. You can turn it off under **Settings → Hills and mountains on the horizon**; then nothing is fetched. In the terms of Google Play's Data safety form the square is *Approximate location*, and optional; it goes only to GitHub, only to get the terrain, and is not shared with anyone else. [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) applies.
4. **Streets and buildings outside Berlin** (OpenFreeMap, openfreemap.org), only if you agree, once: the question appears the first time you zoom in on the map, or search for spots, where the app has no map data of its own; **Settings → Streets and buildings outside Berlin** changes the answer. The app then loads map tiles (OpenStreetMap data) for the area the map shows, always as whole squares of about 3 × 3 km (about 10 km² in Europe; larger squares in the far north, never under 3 km²), so the requests name the square the map is on and nothing finer. When the map is where you are, that square is roughly where you are. The tiles are kept on the phone, so an area already seen works offline. OpenFreeMap says it uses no cookies, keeps no IP addresses in its access logs, and deletes its logs after 7 days (its error logs may hold the IP address and the requested address for those 7 days). [OpenFreeMap's privacy policy](https://openfreemap.org/privacy/) applies.

   In the terms of Google Play's Data safety form, the square is *Approximate location* (an area of 3 km² or more), and optional; it goes only to OpenFreeMap, only to get the map, and is not shared with anyone else.
5. **Google Maps, Wikipedia and timeanddate.com**, only if you open them. **Google Maps** on a spot opens Google Maps with the coordinates of the spot you chose. Tapping an event (in the **Events** tab) opens a page about it on Wikipedia or timeanddate.com; the address names the event and nothing else. [Google's privacy policy](https://policies.google.com/privacy), [the Wikimedia Foundation's privacy policy](https://foundation.wikimedia.org/wiki/Policy:Privacy_policy) and [timeanddate's privacy policy](https://www.timeanddate.com/information/privacy.html) apply.
6. **Searching online for an address or place** (Nominatim, run by the OpenStreetMap Foundation), only if you tap **Search online** in the search field over the map. The request contains what you typed and the app's language; never your position, the place on the map or the area you are looking at. Searching as you type, without tapping **Search online**, happens on the phone and sends nothing. The Android app identifies itself to the services it uses as "MoonSpots", as Nominatim's rules ask; this names the app, not you. [The OpenStreetMap Foundation's privacy policy](https://osmfoundation.org/wiki/Privacy_Policy) applies.

   **In-app search history.** What you type into **Search online** leaves the phone only at your request. In the terms of Google Play's Data safety form it is *In-app search history*. It is collected only when you tap **Search online**, so it is optional; it is sent only to Nominatim, only to answer that search; it is not shared with anyone else; and neither the app nor the developer keeps it (the app remembers the answers until it is closed, on the phone). The OpenStreetMap Foundation may keep its server logs as its privacy policy describes.

## Sharing and selling

The developer receives no data from the app, so there is nothing to share or sell.

**Share** on a spot card makes a message, a link and a picture that name the spot, the date and the time, for you to send to someone. The app sends them nowhere itself: it opens your phone's share sheet (or copies the link), and only the app you pick there gets them, under that app's own privacy policy. A spot near you says roughly where you are, or where you will be, to whoever you send it to. In the link the place and the time stand after the # sign, a part that web browsers keep to themselves: when someone opens it, the website (GitHub Pages) is asked for the app's page, not for the place. The app that opens a link shows the place and does not store it.

## Children

The app asks no one for personal data, children included. What can leave the phone is a search typed into **Search online**, and, outside Berlin, the coarse squares described above (the forecast's, the street map's and the terrain's).

## Your rights

The developer holds no personal data about you. Your rights under the GDPR (access, deletion and the others) therefore concern the services listed above, which you can contact directly. You can stop all connections by not downloading further districts and turning off the cloud forecast and the hills and mountains.

## Changes

If this policy changes, the new version is published at the same address with a new effective date. Changes will never make the app collect personal data without asking you first.

## Contact

**Jérôme Lüscher**
