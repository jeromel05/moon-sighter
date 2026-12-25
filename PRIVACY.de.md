# Datenschutzerklärung: Moon spots

*Gültig ab 25. Dezember 2026* · [English version](PRIVACY.md)

Moon spots zeigt, wo in Berlin und Potsdam man den Mond oder die Sonne von der Straße aus sehen kann, und den Mond, die Sonne und den Nachthimmel für jeden anderen Ort der Erde. Die App ist so gebaut, dass sie nichts über dich wissen muss. Es gibt kein Konto, keine Werbung, keine Analyse und kein Tracking, und der Entwickler betreibt keinen Server, der Daten von der App empfängt.

## Dein Standort

Die App verwendet deinen Standort nur, wenn du auf die Standort-Taste tippst, um die Karte dorthin zu bewegen, wo du bist, oder, wenn du in den Einstellungen **Beim Start an meinem Standort** einschaltest, bei jedem Start der App. Android, in der Web-App dein Browser, fragt beim ersten Mal nach deiner Erlaubnis; du kannst ablehnen und stattdessen einen Ort auf der Karte wählen.

Der Standort wird auf deinem Handy verwendet. Er wird nie gespeichert und nie an jemanden gesendet. Was das Handy verlassen kann und damit zu tun hat, wo die Karte ist, alles außerhalb des Berliner Gebiets und grob: Wenn du zustimmst, wird die Wolkenvorhersage für ein Quadrat von etwa 55 km um den Ort auf der Karte abgefragt; wenn du zustimmst, wird die Straßenkarte in Quadraten von etwa 3 km dort geladen, wo du auf die Karte schaust; und das Gelände in Quadraten von 5° (siehe unten). Alle Berechnungen, also welche Plätze den Mond oder die Sonne sehen, die Zeiten, die Ereignisse, finden auf dem Handy statt.

Die Taste **Kompass** auf der Karte eines Platzes liest die Lagesensoren des Handys, um den Pfeil zum Mond oder zur Sonne zu drehen. Die Werte werden nur auf dem Handy verwendet, solange der Kompass an ist, und nie gespeichert oder gesendet.

## Was die App auf deinem Handy speichert

- ob du den Mond- oder den Sonnenmodus gewählt hast, welche Sprache, ob der rote Nachtmodus, die Wolken- und Regenvorhersage, „Beim Start an meinem Standort“ (nur dass es eingeschaltet ist, nie der Standort) und „Rohe Messpunkte zeigen“ eingeschaltet sind;
- deine Wahl unter **Himmel bei Nacht** und deine Antworten auf die Fragen zur Vorhersage und zur Straßenkarte außerhalb Berlins;
- der letzte Ort, an den du die Markierung selbst gesetzt hast (durch Tippen auf die Karte, Suchen oder Koordinaten), damit die App beim nächsten Mal dort öffnet; nie ein Ort aus deinem Standort;
- die letzte Wolken- und Regenvorhersage, für Berlin oder für das Quadrat von etwa 55 km, auf dem die Karte zuletzt war (sie wird alle paar Stunden ersetzt, oder wenn die Karte in ein anderes Quadrat wechselt);
- in der Android-App das letzte Bild, das du mit **Teilen** gesendet hast (im Cache der App, vom nächsten ersetzt);
- das Gelände (Hügel und Berge) jedes 5°-Quadrats, das die App für einen Ort abseits von Berlin geladen hat;
- die Kacheln der Straßenkarte der Gebiete, die du dir außerhalb Berlins mit eingeschalteter Straßenkarte angesehen hast (bis etwa 80 MB; die am längsten nicht genutzten zuerst entfernt);
- die Kartendaten der Berliner Bezirke, die du geladen hast, oder einer Kartendatei, die du unter **Einstellungen → Erweitert** geöffnet hast.

Der zuletzt gewählte Ort und die gespeicherte Vorhersage sagen, wo die Karte zuletzt war; sonst beschreibt nichts davon dich. Es bleibt auf dem Handy: Es ist weder in Handy-Backups noch in Übertragungen auf ein neues Handy enthalten. Wenn du die App deinstallierst oder ihren Speicher in den Android-Einstellungen löschst, ist alles weg. Geladene Bezirke kannst du außerdem einzeln unter **Einstellungen** entfernen.

**Die Web-App** (die Version für iPhone und iPad, aus Safari zum Home-Bildschirm hinzugefügt) speichert dasselbe im Browser-Speicher ihrer Website, dazu eine Kopie der App und der Kartenkacheln, die sie verwendet hat, damit sie offline funktioniert. Es bleibt genauso auf dem Gerät. Wenn du die App vom Home-Bildschirm entfernst und die Website-Daten löschst (auf dem iPhone: Einstellungen → Apps → Safari → Erweitert → Websitedaten), ist alles weg.

## Wann die App online geht

Die App verbindet sich nur mit den folgenden Diensten. Keine der Anfragen enthält deinen genauen Standort oder eine Kennung, und nur eine Suche, die du mit **Online suchen** abschickst, enthält etwas, das du eingegeben hast. Wie bei jeder Website erhält der Dienst die IP-Adresse deines Handys und die üblichen Angaben, die ein Browser mitsendet, etwa die Android- und Browserversion und das Handymodell.

1. **Kartendaten eines Gebiets und die Web-App selbst** (GitHub Pages, betrieben von GitHub, Inc.): Die Seite der Web-App und ihre eingebauten Kartendaten werden von dort geladen und beim Öffnen mit Internet auf Updates geprüft. Kartendaten eines Gebiets: ein Berliner Bezirk, Potsdam oder der Teil eines Landkreises rund um Berlin. Kreuzberg, Nord-Neukölln und Friedrichshain sind in der App enthalten. Wenn du zum ersten Mal in einem anderen Gebiet suchst, fragt die App, bevor sie dessen Kartendaten lädt. Die Anfrage nennt nur die Datei des Gebiets und sonst nichts. Es gilt die [Datenschutzerklärung von GitHub](https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement).
2. **Wolken- und Regenvorhersage** (Open-Meteo, open-meteo.com). Rund um Berlin (bis 60 km vom Zentrum) fragt die App auf jedem Handy die Vorhersage für dieselben neun festen Punkte ab, daher verrät die Anfrage nichts darüber, wo du bist. Anderswo fragt sie nur, nachdem du einmal zugestimmt hast (die Frage erscheint, wenn dort zum ersten Mal eine Vorhersage gebraucht wird; **Einstellungen → Auch außerhalb Berlins** ändert die Antwort). Dann fragt sie neun Punkte ab, verteilt über ein Quadrat von etwa 55 km (ein halber Breitengrad) um den Ort auf der Karte, für alle in diesem Quadrat dieselben neun Punkte: Die Anfrage verrät, auf welchem Quadrat die Karte ist, und nichts Genaueres. Wenn die Karte dort ist, wo du bist (nach der Standort-Taste oder mit **Beim Start an meinem Standort**), ist dieses Quadrat ungefähr dort, wo du bist. Du kannst die Vorhersage unter **Einstellungen** ausschalten; dann wird nichts abgefragt.

   **Ungefährer Standort.** In den Begriffen des Datensicherheits-Formulars von Google Play ist dieses Quadrat der *ungefähre Standort* (Approximate location, ein Gebiet größer als 3 km²). Es wird nur gesendet, wenn du zugestimmt hast, solange die Vorhersage eingeschaltet ist und die Karte außerhalb des Berliner Gebiets liegt; es ist also freiwillig; es geht nur an Open-Meteo, nur um die Vorhersage zu bekommen; es wird an niemanden sonst weitergegeben; und weder die App noch der Entwickler speichern es außerhalb des Handys. Open-Meteo kann seine Server-Protokolle so aufbewahren, wie es seine Bedingungen beschreiben. Es gelten die [Nutzungsbedingungen und die Datenschutzerklärung von Open-Meteo](https://open-meteo.com/en/terms). Das 5°-Quadrat des Geländes (Punkt 3) ist ebenfalls ein ungefährer Standort, nur viel gröber.
3. **Gelände** (die Datenseite der App auf GitHub Pages, dieselbe wie in Punkt 1). Für die Hügel und Berge am Horizont braucht die App das Gelände bis 150 km um den Ort auf der Karte. Rund um Berlin ist es eingebaut. Anderswo lädt die App es einmal je 5°-Quadrat (in Europa etwa 550 × 350 km) und behält es auf dem Handy; die Anfrage nennt das Quadrat und sonst nichts, und Quadrate auf offener See werden nie abgefragt. Du kannst es unter **Einstellungen → Hügel und Berge am Horizont** ausschalten; dann wird nichts geladen. In den Begriffen des Datensicherheits-Formulars von Google Play ist das Quadrat ein *ungefährer Standort* und freiwillig; es geht nur an GitHub, nur um das Gelände zu bekommen, und wird an niemanden sonst weitergegeben. Es gilt die [Datenschutzerklärung von GitHub](https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement).
4. **Straßen und Gebäude außerhalb Berlins** (OpenFreeMap, openfreemap.org), nur wenn du zustimmst, einmal: Die Frage erscheint, wenn du zum ersten Mal dort in die Karte zoomst oder nach Plätzen suchst, wo die App keine eigenen Kartendaten hat; **Einstellungen → Straßen und Gebäude außerhalb Berlins** ändert die Antwort. Die App lädt dann Kartenkacheln (Daten von OpenStreetMap) für das Gebiet, das die Karte zeigt, immer als ganze Quadrate von etwa 3 × 3 km (in Europa etwa 10 km²; im hohen Norden größere Quadrate, nie unter 3 km²), sodass die Anfragen das Quadrat nennen, auf dem die Karte ist, und nichts Genaueres. Wenn die Karte dort ist, wo du bist, ist dieses Quadrat ungefähr dort, wo du bist. Die Kacheln bleiben auf dem Handy, sodass ein schon angesehenes Gebiet offline funktioniert. OpenFreeMap gibt an, keine Cookies zu verwenden, keine IP-Adressen in seinen Zugriffsprotokollen zu speichern und seine Protokolle nach 7 Tagen zu löschen (seine Fehlerprotokolle können für diese 7 Tage die IP-Adresse und die abgerufene Adresse enthalten). Es gilt die [Datenschutzerklärung von OpenFreeMap](https://openfreemap.org/privacy/).

   In den Begriffen des Datensicherheits-Formulars von Google Play ist das Quadrat ein *ungefährer Standort* (ein Gebiet von 3 km² oder mehr) und freiwillig; es geht nur an OpenFreeMap, nur um die Karte zu bekommen, und wird an niemanden sonst weitergegeben.
5. **Google Maps, Wikipedia und timeanddate.com**, nur wenn du sie öffnest. **Google Maps** bei einem Platz öffnet Google Maps mit den Koordinaten des gewählten Platzes. Ein Tipp auf ein Ereignis (im Tab **Ereignisse**) öffnet eine Seite darüber bei Wikipedia oder timeanddate.com; die Adresse nennt das Ereignis und sonst nichts. Es gelten die [Datenschutzerklärung von Google](https://policies.google.com/privacy?hl=de), die [Datenschutzrichtlinie der Wikimedia Foundation](https://foundation.wikimedia.org/wiki/Policy:Privacy_policy/de) und die [Datenschutzerklärung von timeanddate](https://www.timeanddate.com/information/privacy.html).
6. **Online nach einer Adresse oder einem Ort suchen** (Nominatim, betrieben von der OpenStreetMap Foundation), nur wenn du im Suchfeld über der Karte auf **Online suchen** tippst. Die Anfrage enthält, was du eingegeben hast, und die Sprache der App; nie deinen Standort, den Ort auf der Karte oder das Gebiet, das du dir ansiehst. Die Suche beim Tippen, ohne **Online suchen**, läuft auf dem Handy und sendet nichts. Die Android-App weist sich bei den Diensten, die sie nutzt, als "MoonSpots" aus, wie es die Regeln von Nominatim verlangen; das nennt die App, nicht dich. Es gilt die [Datenschutzerklärung der OpenStreetMap Foundation](https://osmfoundation.org/wiki/Privacy_Policy).

   **Suchverlauf in der App.** Was du bei **Online suchen** eingibst, verlässt das Handy nur auf deinen Wunsch. In den Begriffen des Datensicherheits-Formulars von Google Play ist das der *Suchverlauf in der App* (In-app search history). Er wird nur erhoben, wenn du auf **Online suchen** tippst, ist also freiwillig; er geht nur an Nominatim, nur um diese Suche zu beantworten; er wird an niemanden sonst weitergegeben; und weder die App noch der Entwickler speichern ihn (die App merkt sich die Antworten, bis sie geschlossen wird, auf dem Handy). Die OpenStreetMap Foundation kann ihre Server-Protokolle so aufbewahren, wie es ihre Datenschutzerklärung beschreibt.

## Weitergabe und Verkauf

Der Entwickler erhält keine Daten von der App, daher gibt es nichts weiterzugeben oder zu verkaufen.

**Teilen** auf der Karte eines Platzes erstellt eine Nachricht, einen Link und ein Bild mit Platz, Datum und Uhrzeit, die du jemandem schicken kannst. Die App selbst sendet sie nirgendwohin: Sie öffnet das Teilen-Menü deines Handys (oder kopiert den Link), und nur die App, die du dort wählst, bekommt sie; für sie gilt deren eigene Datenschutzerklärung. Ein Platz in deiner Nähe sagt dem Empfänger ungefähr, wo du bist oder sein wirst. Im Link stehen Ort und Zeit hinter dem #-Zeichen, einem Teil, den Browser für sich behalten: Wenn jemand ihn öffnet, wird bei der Website (GitHub Pages) die Seite der App abgerufen, nicht der Ort. Die App, die einen Link öffnet, zeigt den Ort und speichert ihn nicht.

## Kinder

Die App fragt niemanden nach personenbezogenen Daten, auch keine Kinder. Was das Handy verlassen kann, ist eine Suche bei **Online suchen** und, außerhalb Berlins, die oben beschriebenen groben Quadrate (das der Vorhersage, die der Straßenkarte und die des Geländes).

## Deine Rechte

Der Entwickler speichert keine personenbezogenen Daten über dich. Deine Rechte nach der DSGVO (Auskunft, Löschung und die übrigen) betreffen daher die oben genannten Dienste, an die du dich direkt wenden kannst. Alle Verbindungen kannst du vermeiden, indem du keine weiteren Bezirke lädst und die Wolkenvorhersage sowie Hügel und Berge ausschaltest.

## Änderungen

Wenn sich diese Erklärung ändert, wird die neue Fassung unter derselben Adresse mit neuem Datum veröffentlicht. Änderungen werden nie dazu führen, dass die App ohne deine Zustimmung personenbezogene Daten erhebt.

## Kontakt

**Jérôme Lüscher**
