# Splits an OpenStreetMap extract (Geofabrik's brandenburg-latest.osm.pbf, which includes Berlin) into Overpass-style JSON
# blocks for bake.js, keeping the same features as Core.overpassQuery, plus single trees, place names and the outlines of Berlin, its
# districts (Bezirke), the counties (Kreise) and towns (Gemeinden) around it.
#   pip install osmium
#   python osm_split.py brandenburg-latest.osm.pbf grid.json raw/
# Writes raw/osm_<bi>_<bj>.json and raw/osmtrees_<bi>_<bj>.json (one per block of grid.block x grid.block tiles that has
# data; block numbers can be negative, as the grid reaches west and south of its origin), raw/districts.json and raw/places.json.
import json, os, sys
import osmium

pbf, grid_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
G = json.load(open(grid_path))
B = G['block']; BLAT, BLON = G['dlat'] * B, G['dlon'] * B
I0, J0 = G.get('i0', 0), G.get('j0', 0)  # the grid's first tile row and column (negative: south and west of the origin)
BI0, BJ0 = I0 // B, J0 // B; BI1, BJ1 = (I0 + G['ni'] - 1) // B, (J0 + G['nj'] - 1) // B
RECT = (G['s0'] + I0 * G['dlat'], G['w0'] + J0 * G['dlon'], G['s0'] + (I0 + G['ni']) * G['dlat'], G['w0'] + (J0 + G['nj']) * G['dlon'])

ROADS = {'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian', 'footway', 'path',
         'cycleway', 'track', 'primary_link', 'secondary_link', 'tertiary_link'}
LEISURE = {'park', 'garden', 'pitch', 'playground', 'common', 'dog_park'}
LANDUSE = {'grass', 'recreation_ground', 'village_green', 'cemetery', 'meadow', 'reservoir'}

def way_wanted(t):
    return ('building' in t or 'building:part' in t or t.get('highway') in ROADS or t.get('leisure') in LEISURE or
            t.get('landuse') in LANDUSE or t.get('place') == 'square' or t.get('natural') == 'water' or t.get('waterway') == 'riverbank')

ADMIN = {'4', '6', '8', '9'}  # state (Berlin), county or county-level town, town, Berlin district
def rel_kind(t):
    if t.get('boundary') == 'administrative' and t.get('admin_level') in ADMIN: return 'district'
    if 'building' in t or t.get('leisure') == 'park' or t.get('natural') == 'water': return 'feature'
    return None

class Rels(osmium.SimpleHandler):
    def __init__(self):
        super().__init__(); self.rels = []; self.need = set()
    def relation(self, r):
        t = {k: v for k, v in r.tags}; k = rel_kind(t)
        if not k: return
        mem = [(m.ref, m.role) for m in r.members if m.type == 'w']
        if not mem: return
        self.rels.append((k, r.id, t, mem)); self.need.update(ref for ref, _ in mem)

class Ways(osmium.SimpleHandler):
    def __init__(self, need):
        super().__init__(); self.need = need; self.ways = []; self.geo = {}
    def way(self, w):
        want = way_wanted(w.tags); keep = w.id in self.need
        if not (want or keep): return
        pts = [[round(n.lat, 7), round(n.lon, 7)] for n in w.nodes if n.location.valid()]
        if len(pts) < 2: return
        if keep: self.geo[w.id] = pts
        inside = any(RECT[0] <= p[0] <= RECT[2] and RECT[1] <= p[1] <= RECT[3] for p in pts)  # the extract covers all of Brandenburg
        if want and inside: self.ways.append((w.id, {k: v for k, v in w.tags}, pts))

# single trees (natural=tree), as the GeoJSON points the tree register gives, for places outside Berlin's register
# and the names of places (towns, villages, Berlin's neighbourhoods) for the overview map
PLACES = {'town': 1, 'suburb': 1, 'village': 2, 'quarter': 2, 'neighbourhood': 3}
class Trees(osmium.SimpleHandler):
    def __init__(self):
        super().__init__(); self.pts = []; self.places = []
    def node(self, n):
        if not n.location.valid(): return
        la, lo = n.location.lat, n.location.lon
        if not (RECT[0] <= la <= RECT[2] and RECT[1] <= lo <= RECT[3]): return
        pl = PLACES.get(n.tags.get('place')); nm = n.tags.get('name')
        if pl and nm: self.places.append([nm, round(la, 5), round(lo, 5), pl])
        if n.tags.get('natural') != 'tree': return
        num = lambda v: float(v) if v and v.replace('.', '', 1).isdigit() else None
        p = {'baumhoehe': num(n.tags.get('height', '').replace(' m', '')), 'kronedurch': num(n.tags.get('diameter_crown', '').replace(' m', ''))}
        if n.tags.get('leaf_type') == 'needleleaved': p['art_gruppe'] = 'Nadelbäume'
        self.pts.append({'type': 'Feature', 'id': 'n%d' % n.id, 'properties': p, 'geometry': {'type': 'Point', 'coordinates': [round(lo, 7), round(la, 7)]}})

rh = Rels(); rh.apply_file(pbf)
th = Trees(); th.apply_file(pbf)
wh = Ways(rh.need); wh.apply_file(pbf, locations=True, idx='flex_mem')
print('ways', len(wh.ways), 'relations', len(rh.rels), file=sys.stderr)

blocks = {}
def add(el, pts_lists):
    s = min(p[0] for ps in pts_lists for p in ps); n = max(p[0] for ps in pts_lists for p in ps)
    w = min(p[1] for ps in pts_lists for p in ps); e = max(p[1] for ps in pts_lists for p in ps)
    i0, i1 = int((s - G['s0']) // BLAT), int((n - G['s0']) // BLAT)
    j0, j1 = int((w - G['w0']) // BLON), int((e - G['w0']) // BLON)
    for i in range(max(BI0, i0), min(BI1, i1) + 1):
        for j in range(max(BJ0, j0), min(BJ1, j1) + 1):
            blocks.setdefault((i, j), []).append(el)

geom = lambda pts: [{'lat': a, 'lon': b} for a, b in pts]
for wid, t, pts in wh.ways:
    add({'type': 'way', 'id': wid, 'tags': t, 'geometry': geom(pts)}, [pts])

def stitch(ways):  # join open member ways into closed rings
    rings, open_ = [], [list(w) for w in ways]
    while open_:
        cur = open_.pop()
        while cur[0] != cur[-1]:
            for k, o in enumerate(open_):
                if o[0] == cur[-1]: cur += o[1:]; break
                if o[-1] == cur[-1]: cur += o[::-1][1:]; break
            else: break
            open_.pop(k)
        if len(cur) >= 4 and cur[0] == cur[-1]: rings.append(cur)
    return rings

districts = []
for kind, rid, t, mem in rh.rels:
    ms = [(ref, role, wh.geo[ref]) for ref, role in mem if ref in wh.geo]
    if not ms: continue
    if kind == 'district':
        rings = stitch([g for _, role, g in ms if role in ('outer', '')])
        near = any(RECT[0] - 0.3 <= p[0] <= RECT[2] + 0.3 and RECT[1] - 0.5 <= p[1] <= RECT[3] + 0.5 for r in rings for p in r[::25])
        if rings and near: districts.append({'id': rid, 'name': t.get('name', ''), 'level': int(t['admin_level']), 'rings': rings})
        continue
    add({'type': 'relation', 'id': rid, 'tags': t, 'members': [{'type': 'way', 'ref': ref, 'role': role, 'geometry': geom(g)} for ref, role, g in ms]}, [g for _, _, g in ms])

tblocks = {}
for f in th.pts:
    lo, la = f['geometry']['coordinates']
    tblocks.setdefault((int((la - G['s0']) // BLAT), int((lo - G['w0']) // BLON)), []).append(f)

os.makedirs(out, exist_ok=True)
for (i, j), fs in tblocks.items():
    with open(os.path.join(out, 'osmtrees_%d_%d.json' % (i, j)), 'w') as f: json.dump({'type': 'FeatureCollection', 'features': fs}, f, separators=(',', ':'))
for (i, j), els in blocks.items():
    with open(os.path.join(out, 'osm_%d_%d.json' % (i, j)), 'w') as f: json.dump({'elements': els}, f, separators=(',', ':'))
json.dump(districts, open(os.path.join(out, 'districts.json'), 'w'), separators=(',', ':'))
json.dump(th.places, open(os.path.join(out, 'places.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('blocks', len(blocks), 'trees', len(th.pts), 'places', len(th.places), 'outlines', len(districts), ', '.join(sorted(d['name'] for d in districts if d['level'] <= 6)), file=sys.stderr)
