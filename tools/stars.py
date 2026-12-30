# bright-star catalog for the app: positions precessed to mid-2026 (equinox of date), magnitudes; constellation figures
# writes starcat.json: paste it into STAR_DATA in src/app/12-star-data.js, then run tools/faint-stars.js
import ephem, json, math
EPOCH = '2026/7/1'
manual = {  # J2000 RA (h m s), Dec (d m s), V mag for figure stars missing from PyEphem's list
 'Navi': ('0:56:42.5', '60:43:00', 2.47), 'Ruchbah': ('1:25:48.9', '60:14:07', 2.68), 'Segin': ('1:54:23.7', '63:40:12', 3.37),
 'Fawaris': ('19:44:58.5', '45:07:51', 2.87), 'Ras Elased': ('9:45:51.1', '23:46:27', 2.98), 'Chertan': ('11:14:14.4', '15:25:46', 3.33),
 'Mebsuta': ('6:43:55.9', '25:07:52', 2.98), 'Wasat': ('7:20:07.4', '21:58:56', 3.53), 'Mahasim': ('5:59:43.3', '37:12:45', 2.62),
 'Hassaleh': ('4:56:59.6', '33:09:58', 2.69), 'Aludra': ('7:24:05.7', '-29:18:11', 2.45), 'Gomeisa': ('7:27:09.0', '8:17:22', 2.89),
 'Muphrid': ('13:54:41.1', '18:23:52', 2.68), 'Seginus': ('14:32:04.7', '38:18:30', 3.03), 'Pherkad': ('15:20:43.7', '71:50:02', 3.00),
 # southern figures, from the Yale Bright Star Catalogue (BSC5, J2000)
 'Imai': ('12:15:08.7', '-58:44:56', 2.80), 'Beta TrA': ('15:55:08.5', '-63:25:50', 2.85), 'Gamma TrA': ('15:18:54.6', '-68:40:46', 2.89),
 'Dschubba': ('16:00:20.0', '-22:37:18', 2.32), 'Larawag': ('16:50:09.8', '-34:17:36', 2.29), 'Sargas': ('17:37:19.2', '-42:59:52', 1.87), 'Girtab': ('17:42:29.3', '-39:01:48', 2.41),
 'Sheratan': ('1:54:38.4', '20:48:29', 2.64), 'Tianguan': ('5:37:38.7', '21:08:33', 3.03), 'Gamma Per': ('3:04:47.8', '53:30:23', 2.91), 'Delta Per': ('3:42:55.5', '47:47:15', 3.01), 'Zosma': ('11:14:06.5', '20:31:25', 2.56), 'Aljanah': ('20:46:12.7', '33:58:13', 2.48),
}
# name, nickname, lines (pairs of star names); single stars listed in 'extra'
CONST = [
 ('Orion', 'the Hunter', [('Betelgeuse','Bellatrix'),('Betelgeuse','Alnitak'),('Bellatrix','Mintaka'),('Mintaka','Alnilam'),('Alnilam','Alnitak'),('Alnitak','Saiph'),('Mintaka','Rigel')], []),
 ('Big Dipper', 'Ursa Major', [('Dubhe','Merak'),('Merak','Phecda'),('Phecda','Megrez'),('Megrez','Dubhe'),('Megrez','Alioth'),('Alioth','Mizar'),('Mizar','Alkaid')], []),
 ('Cassiopeia', 'the W', [('Caph','Schedar'),('Schedar','Navi'),('Navi','Ruchbah'),('Ruchbah','Segin')], []),
 ('Cygnus', 'the Northern Cross', [('Deneb','Sadr'),('Sadr','Albireo'),('Sadr','Aljanah'),('Sadr','Fawaris')], []),
 ('Lyra', 'with Vega', [('Vega','Sheliak'),('Sheliak','Sulafat'),('Sulafat','Vega')], []),
 ('Aquila', 'the Eagle', [('Tarazed','Altair'),('Altair','Alshain')], []),
 ('Leo', 'the Lion', [('Regulus','Algieba'),('Algieba','Zosma'),('Zosma','Denebola'),('Denebola','Chertan'),('Chertan','Regulus'),('Algieba','Ras Elased')], []),
 ('Gemini', 'the Twins', [('Castor','Pollux'),('Castor','Mebsuta'),('Pollux','Wasat'),('Wasat','Alhena')], []),
 ('Taurus', 'the Bull', [('Aldebaran','Elnath'),('Aldebaran','Tianguan')], ['Alcyone']),
 ('Auriga', 'with Capella', [('Capella','Menkalinan'),('Menkalinan','Mahasim'),('Mahasim','Elnath'),('Elnath','Hassaleh'),('Hassaleh','Capella')], []),
 ('Canis Major', 'with Sirius', [('Sirius','Mirzam'),('Sirius','Wezen'),('Wezen','Adhara'),('Wezen','Aludra')], []),
 ('Canis Minor', 'with Procyon', [('Procyon','Gomeisa')], []),
 ('Boötes', 'with Arcturus', [('Arcturus','Izar'),('Izar','Seginus'),('Arcturus','Muphrid')], []),
 ('Perseus', '', [('Gamma Per','Mirfak'),('Mirfak','Delta Per'),('Mirfak','Algol')], []),
 ('Pegasus', 'the Great Square', [('Markab','Scheat'),('Scheat','Alpheratz'),('Alpheratz','Algenib'),('Algenib','Markab'),('Markab','Enif')], []),
 ('Andromeda', '', [('Alpheratz','Mirach'),('Mirach','Almach')], []),
 ('Little Dipper', 'with Polaris', [('Kochab','Pherkad')], ['Polaris']),
 ('Virgo', 'with Spica', [], ['Spica']),
 ('Scorpius', 'with Antares', [('Dschubba','Antares'),('Antares','Larawag'),('Larawag','Sargas'),('Sargas','Girtab'),('Girtab','Shaula')], []),
 ('Aries', '', [('Hamal','Sheratan')], []),
 # the southern sky
 ('Southern Cross', 'Crux', [('Acrux','Gacrux'),('Mimosa','Imai')], []),
 ('Centaurus', 'the Pointers', [('Rigil Kentaurus','Hadar')], []),
 ('Southern Triangle', 'Triangulum Australe', [('Atria','Beta TrA'),('Beta TrA','Gamma TrA'),('Gamma TrA','Atria')], []),
 ('Carina', 'with Canopus', [], ['Canopus']),
 ('Eridanus', 'with Achernar', [], ['Achernar']),
]
names = sorted({n for c in CONST for p in c[2] for n in p} | {n for c in CONST for n in c[3]})
out = {}
for n in names:
    if n in manual:
        ra, de, mag = manual[n]; b = ephem.FixedBody(); b._ra = ephem.hours(ra); b._dec = ephem.degrees(de); b._epoch = ephem.J2000
    else:
        b = ephem.star(n); b.compute(EPOCH); mag = round(b.mag, 2)
    b.compute(EPOCH, epoch=EPOCH)
    out[n] = [round(math.degrees(b.ra), 3), round(math.degrees(b.dec), 3), mag]
idx = {n: i for i, n in enumerate(names)}
js = {'stars': [[n] + out[n] for n in names], 'const': [[c[0], c[1], [[idx[a], idx[b]] for a, b in c[2]], [idx[x] for x in c[3]]] for c in CONST]}
open('starcat.json', 'w').write(json.dumps(js, ensure_ascii=False, separators=(',', ':')))
print(len(names), 'stars', len(CONST), 'figures', len(json.dumps(js)), 'bytes')
for n in ['Vega', 'Polaris', 'Navi', 'Aljanah', 'Sirius', 'Acrux', 'Imai', 'Canopus']: print(n, out[n])
