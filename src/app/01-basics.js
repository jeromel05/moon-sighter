// ---------- basics: element lookup, the Android check, language and the page's German texts ----------
const $ = (id) => document.getElementById(id);
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); // inside the Android app
// language: German when chosen under Settings, or on "automatic" when the phone is set to German; English otherwise
const LANGPREF = (() => { try { return localStorage.getItem('moonspots-lang') || 'auto'; } catch (e) { return 'auto'; } })();
const GER = LANGPREF === 'de' || (LANGPREF === 'auto' && /^de\b/i.test(navigator.language || ''));
const TX = (en, de) => (GER ? de : en);
const nf = (x, d) => (GER ? x.toFixed(d).replace('.', ',') : x.toFixed(d)); // decimal comma in German
const LOCALE = GER ? 'de-DE' : 'en-GB';
const PL_DE = { Mercury: 'Merkur', moon: 'Mond', 'the Pleiades': 'den Plejaden' };
const plName = (n) => (GER && PL_DE[n]) || n;
const CON_DE = { Orion: 'Orion', 'Big Dipper': 'Großer Wagen', Cassiopeia: 'Kassiopeia', Cygnus: 'Schwan', Lyra: 'Leier', Aquila: 'Adler', Leo: 'Löwe', Gemini: 'Zwillinge', Taurus: 'Stier', Auriga: 'Fuhrmann', 'Canis Major': 'Großer Hund', 'Canis Minor': 'Kleiner Hund', 'Boötes': 'Bärenhüter', Perseus: 'Perseus', Pegasus: 'Pegasus', Andromeda: 'Andromeda', 'Little Dipper': 'Kleiner Wagen', Virgo: 'Jungfrau', Scorpius: 'Skorpion', Aries: 'Widder',
  'Southern Cross': 'Kreuz des Südens', Centaurus: 'Zentaur', 'Southern Triangle': 'Südliches Dreieck', Carina: 'Kiel des Schiffs', Eridanus: 'Eridanus' };
const conName = (n) => (GER && CON_DE[n]) || n;
const PHASE_DE = { 'New moon': 'Neumond', 'Waxing crescent': 'Zunehmende Sichel', 'First quarter': 'Erstes Viertel', 'Waxing gibbous': 'Zunehmender Mond', 'Full moon': 'Vollmond', 'Waning gibbous': 'Abnehmender Mond', 'Last quarter': 'Letztes Viertel', 'Waning crescent': 'Abnehmende Sichel' };
// the phase's name and glyph; the glyphs show the moon as seen from the north (a waxing crescent lit on the right), so in
// the southern hemisphere, where it is lit on the left, the mirrored glyph is shown (🌒 becomes 🌘)
const GLYPHS = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
const phaseNm = (p) => { const n = Astro.phaseName(p), i = GLYPHS.indexOf(n.glyph), glyph = south() && i > 0 ? GLYPHS[8 - i] : n.glyph; return { glyph, name: GER ? PHASE_DE[n.name] || n.name : n.name }; };
const bodyName = () => (S.body === 'sun' ? TX('sun', 'Sonne') : TX('moon', 'Mond'));
// the page's fixed texts in German: [selector, text]; for a label with a checkbox only its text changes
// small line icons for the weather (and sunshine), in the text's own colour: emoji look different on every phone
const ICO = {
  cloud: 'M7 18h10a3.5 3.5 0 0 0 .5-6.97 5.5 5.5 0 0 0-10.5 1.2A2.9 2.9 0 0 0 7 18z',
  rain: 'M7 14.5h10a3.5 3.5 0 0 0 .5-6.97 5.5 5.5 0 0 0-10.5 1.2A2.9 2.9 0 0 0 7 14.5zM9.5 17.5l-1 3M12.8 17.5l-1 3M16.1 17.5l-1 3',
  fog: 'M7 13.5h10a3.5 3.5 0 0 0 .5-6.97 5.5 5.5 0 0 0-10.5 1.2A2.9 2.9 0 0 0 7 13.5zM5 17h14M7.5 20.5h9',
  meteor: 'M3 3l9.5 9.5M7.5 3l7 7M3 7.5l7 7M19 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13zM15.5 15.5l5 5',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4'
};
const ico = (k) => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICO[k] + '"/></svg>';
// the sky events' symbols, drawn (the lists hold the plain signs, e.icon): full moon, eclipse, new moon, a close pair, a planet,
// shooting stars, a day of the sun, a solar eclipse
const EV_ICO = {
  '🌕': '<circle cx="12" cy="12" r="8" fill="#f6e3a8"/><g fill="#d9bf7c"><circle cx="9.3" cy="9.6" r="2"/><circle cx="14.6" cy="13.4" r="2.5"/><circle cx="9.8" cy="15.2" r="1.2"/><circle cx="14.4" cy="8" r="1"/></g>',
  '🌑': '<circle cx="12" cy="12" r="8" fill="#b4573f"/><path d="M12 4a8 8 0 0 1 0 16 11 11 0 0 0 0-16z" fill="#5b2a26"/>',
  '✧': '<circle cx="12" cy="12" r="7.4" fill="#141b33" stroke="#8f9abd" stroke-width="1.5"/>',
  '✦': '<path d="M15.2 15.8A6.8 6.8 0 0 1 8 6.6a7 7 0 1 0 8.8 9 6.9 6.9 0 0 1-1.6.2z" fill="#f6e3a8"/><path d="M17.5 3.5l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4L13 8l3.4-1.1z" fill="#fff"/>',
  '🪐': '<circle cx="12" cy="12" r="5.2" fill="#e2b98a"/><ellipse cx="12" cy="12" rx="10.3" ry="3.3" transform="rotate(-22 12 12)" fill="none" stroke="#f1dcc0" stroke-width="1.5"/><path d="M7 10.6a5.2 5.2 0 0 1 9.3-1.5l-9 3.8z" fill="#e2b98a"/>',
  '☄': '<g stroke="#c9b8ff" stroke-width="1.8" stroke-linecap="round"><path d="M4 5l9.5 9.5M10 4.5l5.5 5.5M4.5 11l5 5"/></g><circle cx="16.6" cy="16.8" r="3" fill="#f3eeff"/>',
  '☀': '<circle cx="12" cy="12" r="4.8" fill="#ffbd5c"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5" stroke="#ffbd5c" stroke-width="1.8" stroke-linecap="round"/>',
  '◐': '<circle cx="12" cy="12" r="8" fill="#ffbd5c"/><circle cx="9" cy="10" r="7" fill="#141b33"/>'
};
const evIcon = (k) => (EV_ICO[k] ? '<svg class="evs" viewBox="0 0 24 24" data-e="' + k + '" aria-hidden="true">' + EV_ICO[k] + '</svg>' : k);
const TEAL = [90, 214, 230]; // the moon's "seen" colour, a light teal (BODY.moon.seen; not green, which is trees and parks); --ok in style.css matches it
const DE_TEXT = [
  ['#bodySeg [data-b=moon] span', 'Mond'], ['#bodySeg [data-b=sun] span', 'Sonne'], ['#mapHint', 'Tippe auf die Karte, um einen Ort zu wählen'],
  ['#packYes', 'Laden'], ['#installYes', 'Installieren'], ['#packNo', 'Jetzt nicht'], ['#updYes', 'Aktualisieren'], ['#updNo', 'Später'], ['[data-mode=now]', 'Zu dieser Zeit'], ['#nowBtn', 'Jetzt'],
  ['#eventsCard h2', 'Demnächst am Himmel'], ['[data-v=sky]', 'Himmel'], ['#chipOrbit', 'Erde & Bahn'],
  ['#v3play span:last-child', 'Start'],
  ['#v3speed option[value="24"]', '1 Tag/s'], ['#v3speed option[value="72"]', '3 Tage/s'],
  ['#settingsH', 'Einstellungen'], ['#evHint', 'Die nächsten zwölf Monate. Tippe auf eines, um mehr darüber zu lesen.'], ['label[for=radius]', 'Suchradius'], ['label[for=spacing]', 'Abstand der Plätze'], ['label[for=leaf]', 'Bäume'],
  ['label[for=skydark]', 'Himmel bei Nacht'], ['#skydark option[value=auto]', 'Automatisch'], ['#skydark option[value=city]', 'Stadt: die hellsten Sterne'], ['#skydark option[value=town]', 'Kleinstadt oder Vorort'], ['#skydark option[value=rural]', 'Auf dem Land'], ['#skydark option[value=dark]', 'Dunkler Himmel, fern von Orten'],
  ['#leaf option[value=auto]', 'Nach Jahreszeit'], ['#leaf option[value=leaf]', 'Immer belaubt'], ['#leaf option[value=bare]', 'Immer kahl'],
  ['@dark', 'Mond: erst nach der Abenddämmerung zählen'], ['@terrOn', 'Hügel und Berge am Horizont'], ['@mapFar', 'Straßen und Gebäude außerhalb Berlins'], ['#mapMsg', 'Straßen und Gebäude für diese Gegend? Die App würde Kartenkacheln von OpenFreeMap laden (Daten von OpenStreetMap). Die Anfragen nennen Quadrate von etwa 3 km dort, wo du auf die Karte schaust, und sonst nichts. Das wird einmal gefragt; in den Einstellungen lässt es sich ändern.'], ['#mapYes', 'Straßen laden'], ['#mapNo', 'Nein danke'], ['@cloudOn', 'Wolken- und Regenvorhersage'], ['@cloudFar', 'Auch außerhalb Berlins'], ['#cloudFarInfo', 'Sendet Open-Meteo ein Quadrat von etwa 55 km um den Ort auf der Karte, für alle darin gleich.'],
  ['#farMsg', 'Wolkenvorhersage für diese Gegend? Die App würde Open-Meteo nach einem Quadrat von etwa 55 km um den Ort auf der Karte fragen, für alle darin gleich, und nach nichts Genauerem. Das wird einmal gefragt; in den Einstellungen lässt es sich ändern.'], ['#farYes', 'Vorhersage holen'], ['#farNo', 'Nein danke'],
  ['#cmpHint', 'Kompass ungenau? Schwenk das Handy in einer Acht.'],
  ['#tb-map span', 'Karte'], ['#tb-sky span', 'Himmel'], ['#tb-events span', 'Ereignisse'], ['#tb-settings span', 'Einstellungen'],
  ['@startHere', 'Beim Start an meinem Standort'], ['#startInfo', 'Fragt nach Standortzugriff. Der Standort wird nur auf diesem Gerät verwendet und nie gespeichert.'],
  ['@redOn', 'Roter Nachtmodus'], ['#redInfo', 'Gedimmter roter Bildschirm, damit sich die Augen an die Dunkelheit gewöhnen.'],
  ['label[for=lang]', 'Sprache'], ['#lang option[value=auto]', 'Automatisch (Sprache des Handys)'],
  ['label[for=preset]', 'Springe zu'], ['label[for=latlon]', 'Koordinaten'], ['label[for=defh]', 'Höhe, falls unbekannt'], ['#dataH', 'Kartendaten'], ['#advanced > summary', 'Erweitert'], ['#chipSunset', 'Abendsonne'], ['#shareLink', 'Link senden'], ['#sharePic', 'Bild senden'], ['#shareCopy', 'Kopieren'], ['@rawPts', 'Rohe Messpunkte zeigen (ohne Glättung)'],
  ['#btnFile', 'Datei laden …'], ['#btnDemo', 'Demo-Stadt'], ['#btnSave', 'Datendatei speichern'], ['#about > summary', 'Über die App']
];
const DE_ARIA = [['#prev', 'Vorheriger Tag'], ['#next', 'Nächster Tag'], ['#date', 'Datum wählen'], ['#loc', 'Meinen Standort verwenden'], ['#redBtn', 'Roter Nachtmodus'], ['#mapBig', 'Karte vergrößern'], ['#bodySeg', 'Suchen nach'],
  ['#v3reset', 'Ansicht zurücksetzen'], ['#v3speed', 'Abspielgeschwindigkeit'], ['#v3slider', 'Zeit in den gezeigten 30 Tagen'], ['#cmpStop', 'Kompass schließen'], ['#ansX', 'Treffpunkt schließen'], ['#shareX', 'Teilen schließen'], ['#shareCv', 'Bild zum Senden: die Silhouette mit Uhrzeit und Richtung'], ['#tabs', 'Bereiche'],
  ['#pano', 'Die Silhouette um diesen Platz mit der Bahn des Mondes'], ['#map', 'Karte. Tippe, um die Markierung zu versetzen, oder auf eine helle Straße, um einen Platz zu wählen.'], ['#tl', 'Uhrzeit in der Nacht']];
const DE_ABOUT = `<li>Für jeden Platz misst die App die Silhouette der Umgebung in alle Richtungen und prüft, ob der ganze Mond darüber steht. Die Mondposition ist auf besser als 0,01° genau.</li>
<li>Der Sonnenmodus zeigt mit denselben Silhouetten, wohin die Sonne auf Straßenhöhe scheint: sonnige Bänke, Terrassen und Ecken im Park. Er zeigt nur direkte Sonne, keine Wolken.</li>
<li>Cafés (im Sonnenmodus): Lokale mit Plätzen draußen laut OpenStreetMap; außerhalb Berlins alle Cafés und Restaurants dort, weil die Kartenkacheln nicht sagen, welche Tische draußen haben. Wo die Tische stehen, sagt die Karte nicht: Die App nimmt den Gehweg vor dem Haus, 2,5 m von der Wand. Markisen und Schirme kennt sie nicht.</li>
<li>Die Zeile ganz oben nennt den nächsten Platz, der fast so gut ist wie der beste. Beim Öffnen sucht die App nur dort von selbst, wo alle Kartendaten schon auf dem Gerät sind.</li>
<li>Teilen: Nichts wird gesendet, bis du im Teilen-Menü deines Handys eine App wählst. Der Link enthält den geteilten Ort und die Zeit hinter dem #-Zeichen, einem Teil, den Browser nicht an die Website senden.</li>
<li>Die Platzsuche deckt Berlin, Potsdam und die Orte bis etwa 10 km darum ab. Gebäude stammen aus OpenStreetMap, ihre Höhen aus dem Berliner Gebäudekataster (ALKIS) und dem 3D-Gebäudemodell Brandenburgs; Bäume aus dem Berliner Baumkataster und außerhalb Berlins aus OpenStreetMap. Belaubte Bäume verdecken nur von Ende April bis Anfang November.</li>
<li>Überall sonst auf der Erde zeigt die App den Himmel: die Zeiten von Mond und Sonne, die Nächte, Ereignisse, Sterne und Wolken, in der Zeitzone des Ortes. Wie dunkel der Himmel dort ist (Einstellungen → Himmel bei Nacht), wird aus den Orten ringsum geschätzt.</li>
<li>Hügel und Berge zählen auch, bis 150 km weit, aus einem Geländeraster von etwa 0,9 km (Einstellungen → Hügel und Berge): Mond oder Sonne sind oben, sobald sie darüber stehen, und die Ereignisse berücksichtigen sie.</li>
<li>Außerhalb Berlins kommen Straßen und Gebäude von OpenStreetMap (Einstellungen → Straßen und Gebäude außerhalb Berlins). Ein Gebäude ohne Höhe zählt dort als Median der Gebäude in der Nähe mit Höhe (sonst 15 m in einer dichten Stadt, 9 m in einem Ort), auf dem offenen Land gar nicht. Bäume gibt es dort keine.</li>
<li>Nicht enthalten: private Bäume, Dachformen, Gebäude weiter als 600 m, und das Gelände näher als 2 km oder feiner als das Raster (Gipfel fallen etwas zu niedrig aus). Nimm die Ergebnisse als starken Hinweis und prüfe Zugang und Sicherheit selbst.</li>
<li>Datenschutz: kein Konto, keine Werbung, keine Analyse, kein Tracking. Alles wird auf deinem Gerät berechnet; dein Standort wird nur verwendet, wenn du auf die Standort-Taste tippst (oder beim Start, wenn du das in den Einstellungen einschaltest), und nie gespeichert oder gesendet. Die App merkt sich den letzten Ort, den du selbst auf der Karte gewählt hast, nur auf deinem Gerät.</li>
<li>Die App geht nur hierfür online, und keine der Anfragen enthält deinen genauen Standort: einmalig die Kartendaten eines Gebiets von <span id="hostName">der Datenseite der App</span> (Kreuzberg, Nord-Neukölln und Friedrichshain sind eingebaut); die Wolken- und Regenvorhersage von Open-Meteo, rund um Berlin auf jedem Handy für dieselben neun festen Punkte, anderswo, erst wenn du zustimmst, für neun Punkte in einem Quadrat von etwa 55 km um den Ort auf der Karte, gleich für alle darin (beides in den Einstellungen änderbar); das Gelände eines 5°-Quadrats (etwa 550 km breit) abseits von Berlin, einmalig, von der Datenseite der App (abschaltbar unter Einstellungen); außerhalb Berlins, erst wenn du zustimmst, Straßen und Gebäude von OpenFreeMap, in Quadraten von etwa 3 km dort, wo du auf die Karte schaust, auf dem Gerät gespeichert (in den Einstellungen änderbar); Google Maps, nur wenn du bei einem Platz auf <i>Google Maps</i> tippst; Wikipedia oder timeanddate.com, nur wenn du auf ein Ereignis tippst; und Nominatim von OpenStreetMap, nur wenn du im Suchfeld auf <i>Online suchen</i> tippst, mit dem, was du eingegeben hast (nie dein Standort oder der Kartenausschnitt). Die Suche nach einer Straße oder einem Ort beim Tippen läuft auf deinem Gerät. Wie jede Website sehen diese Dienste deine IP-Adresse und die üblichen Browser-Angaben.</li>
<li>Himmelsereignisse (Finsternisse, enge Begegnungen, Sternschnuppen und mehr) werden auf deinem Gerät für den Ort auf der Karte berechnet (für Berlin überall bis 60 km darum).</li>
<li>Auf iPhone oder iPad: Öffne <a href="https://jeromel05.github.io/moon-sighter/" target="_blank" rel="noopener">jeromel05.github.io/moon-sighter</a> in Safari und tippe auf Teilen → Zum Home-Bildschirm. Dann öffnet sie sich wie eine App und funktioniert offline.</li>
<li>Daten: © OpenStreetMap-Mitwirkende (ODbL), außerhalb Berlins über OpenFreeMap, © OpenMapTiles; Geoportal Berlin, ALKIS-Gebäude und Baumkataster (Datenlizenz Deutschland – Zero 2.0); © GeoBasis-DE/LGB, 3D-Gebäudemodell LoD2 (dl-de/by-2-0, Daten geändert); Wetterdaten von Open-Meteo.com (CC BY 4.0); Weltkarte von Natural Earth; Orte von GeoNames (CC BY 4.0); Zeitzonen von tz-lookup und timezone-boundary-builder (ODbL); Missweisung nach dem World Magnetic Model (NOAA und BGS); Sterne aus dem Yale Bright Star Catalogue; Gelände aus den Terrain Tiles (SRTM, GMTED2010 und 3DEP mit freundlicher Genehmigung des U.S. Geological Survey; ETOPO1, NOAA; EU-DEM, erstellt mit Copernicus-Daten und -Informationen, finanziert von der Europäischen Union; und nationale Modelle, genannt auf der Datenseite der App), neu gerastert.</li>`;
if (GER) {
  document.documentElement.lang = 'de';
  for (const [sel, t] of DE_TEXT) { const el = sel[0] === '@' ? $(sel.slice(1)).closest('label') : document.querySelector(sel); if (!el) continue; /* '@id': the label around that checkbox */ const tn = el.querySelector('input') ? [...el.childNodes].reverse().find((x) => x.nodeType === 3 && x.data.trim()) : null; if (tn) tn.data = ' ' + t; else el.textContent = t; }
  for (const [sel, t] of DE_ARIA) { const el = document.querySelector(sel); if (el) el.setAttribute('aria-label', t); }
  const ab = document.querySelector('#about ul'); if (ab) ab.innerHTML = DE_ABOUT;
}
$('lang').value = LANGPREF;
$('lang').onchange = () => { try { localStorage.setItem('moonspots-lang', $('lang').value); } catch (e) { /* this session only */ } location.reload(); };
