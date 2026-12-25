# Makes the list of café terraces for sun mode (src/app/15-cafes.js) from the same OpenStreetMap extract the map data comes
# from (Geofabrik's brandenburg-latest.osm.pbf, which includes Berlin):
#   pip install osmium
#   python tools/cafes.py brandenburg-latest.osm.pbf        (run in the repo; about 2 minutes)
# Any other extract in OpenStreetMap's .pbf or .osm format that covers the app's area will do.
# (The first list, of 21 December 2026, was cut with osmium from the whole planet's file on Amazon's open data, 97 GB.)
# Writes android-app/www/tiles/cafes.json, and notes it in tiles/index.json ("cafes": its date and count), which is how the
# app knows it is there. Run it after packs.js, which writes a new index.json.
# A place is taken when it is a café, restaurant, bar, pub, beer garden or ice cream shop with outdoor seating
# (outdoor_seating=yes, or where: terrace, sidewalk, garden …; a beer garden always), inside the app's map data.
# File: { format, built, q, s, w, kinds, p: [lat, lon, kind, name, …] }, positions as whole steps of 1/q degree from s, w,
# from south to north.
import datetime, json, os, sys
import osmium

KINDS = ['cafe', 'restaurant', 'bar', 'pub', 'biergarten', 'ice_cream']
NO = {'', 'no', 'none', 'closed', 'disused'}
Q = 100000  # about 1 m

def wanted(t):
    k = t.get('amenity')
    if k not in KINDS and t.get('shop') == 'ice_cream': k = 'ice_cream'
    if k not in KINDS or 'disused' in t or 'abandoned' in t or t.get('opening_hours') == 'closed': return None
    return k if k == 'biergarten' or t.get('outdoor_seating', '').strip().lower() not in NO else None

class Cafes(osmium.SimpleHandler):
    def __init__(self, tiles, have):
        super().__init__(); self.t = tiles; self.have = have; self.out = {}
    def add(self, key, tags, la, lo):
        k = wanted(tags)
        if not k: return
        T = self.t
        if '%d_%d' % ((la - T['s0']) // T['dlat'], (lo - T['w0']) // T['dlon']) not in self.have: return
        name = ' '.join((tags.get('name') or '').split())[:60]
        self.out[key] = (la, lo, KINDS.index(k), name)
    def node(self, n):
        if n.location.valid() and ('amenity' in n.tags or 'shop' in n.tags): self.add('n%d' % n.id, n.tags, n.location.lat, n.location.lon)
    def way(self, w):  # a whole building or a beer garden's outline: its middle
        if not ('amenity' in w.tags or 'shop' in w.tags) or not wanted(w.tags): return
        p = [(n.lat, n.lon) for n in w.nodes if n.location.valid()]
        if p: self.add('w%d' % w.id, w.tags, (min(a for a, _ in p) + max(a for a, _ in p)) / 2, (min(b for _, b in p) + max(b for _, b in p)) / 2)

def main(pbf, tiles):
    index = os.path.join(tiles, 'index.json'); idx = json.load(open(index, encoding='utf8'))
    h = Cafes(idx['tile'], set(idx['have'])); h.apply_file(pbf, locations=True, idx='flex_mem')
    # the same place twice (a point inside a building or garden that carries the same name): once
    at, rows = {}, []
    for la, lo, k, name in sorted(h.out.values()):
        near = at.setdefault(name.lower(), []) if name else []
        if any(abs(la - a) < 0.0003 and abs(lo - b) < 0.0005 for a, b in near): continue  # within about 35 m
        near.append((la, lo)); rows.append((la, lo, k, name))
    s = min(r[0] for r in rows); w = min(r[1] for r in rows); s, w = int(s * 10) / 10, int(w * 10) / 10
    built = datetime.datetime.fromtimestamp(os.path.getmtime(pbf), datetime.timezone.utc).strftime('%-d %b %Y')
    p = []
    for la, lo, k, name in rows: p += [round((la - s) * Q), round((lo - w) * Q), k, name]
    out = {'format': 'moonspots-cafes/1', 'built': built, 'q': Q, 's': s, 'w': w, 'kinds': KINDS, 'p': p}
    with open(os.path.join(tiles, 'cafes.json'), 'w', encoding='utf8') as f: json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    idx['cafes'] = {'built': built, 'n': len(rows)}
    with open(index, 'w', encoding='utf8') as f: json.dump(idx, f, ensure_ascii=False, separators=(',', ':'))
    print(len(rows), 'terraces,', os.path.getsize(os.path.join(tiles, 'cafes.json')) // 1000, 'kB;', ', '.join('%s %d' % (KINDS[k], sum(r[2] == k for r in rows)) for k in range(len(KINDS))))

if __name__ == '__main__': main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'android-app', 'www', 'tiles'))
