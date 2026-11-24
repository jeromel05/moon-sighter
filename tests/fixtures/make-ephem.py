# Writes tests/fixtures/ephem.json: reference positions from PyEphem for the engine tests (tests/engine.test.js).
#   pip install ephem && python tests/fixtures/make-ephem.py
# Moon and sun: topocentric altitude/azimuth for central Berlin without refraction (pressure 0), and the moon's lit
# fraction. Planets: geocentric apparent right ascension/declination. Times spread over 2025-2035, day and night.
import ephem, json, math, os
D = 180 / math.pi
obs = ephem.Observer(); obs.lat, obs.lon, obs.elevation, obs.pressure = '52.52', '13.405', 0, 0
out = {'site': [52.52, 13.405], 'moon': [], 'sun': [], 'planets': []}
times = []
for k in range(40):  # every 97.3 days plus 7.7 h: covers all seasons, phases and hours
    times.append(ephem.Date('2025/1/3 00:00') + k * 97.3 + k * 7.7 / 24)
for t in times:
    obs.date = t; ms = (ephem.Date(t) - ephem.Date('1970/1/1')) * 86400000
    m = ephem.Moon(obs); s = ephem.Sun(obs)
    out['moon'].append([round(ms), round(m.alt * D, 4), round(m.az * D, 4), round(m.phase / 100, 4)])
    out['sun'].append([round(ms), round(s.alt * D, 4), round(s.az * D, 4)])
    for P, n in [(ephem.Mercury, 'Mercury'), (ephem.Venus, 'Venus'), (ephem.Mars, 'Mars'), (ephem.Jupiter, 'Jupiter'), (ephem.Saturn, 'Saturn')]:
        p = P(); p.compute(ephem.Date(t), epoch=ephem.Date(t))
        out['planets'].append([round(ms), n, round(p.g_ra * D, 4), round(p.g_dec * D, 4)])
json.dump(out, open(os.path.join(os.path.dirname(__file__), 'ephem.json'), 'w'), separators=(',', ':'))
print(len(times), 'times')
