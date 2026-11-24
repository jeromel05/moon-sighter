# Splits an OpenStreetMap extract (e.g. Geofabrik's berlin-latest.osm.pbf) into Overpass-style JSON blocks
# for bake.js, keeping the same features as Core.overpassQuery, plus the district (Bezirk) outlines.
#   pip install osmium
#   python osm_split.py berlin-latest.osm.pbf grid.json raw/
# Writes raw/osm_<bi>_<bj>.json (one per block of grid.block x grid.block tiles that has data) and raw/districts.json.
import json, os, sys
import osmium

pbf, grid_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
G = json.load(open(grid_path))
B = G['block']; BLAT, BLON = G['dlat'] * B, G['dlon'] * B
NBI, NBJ = -(-G['ni'] // B), -(-G['nj'] // B)

ROADS = {'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian', 'footway', 'path',
         'cycleway', 'track', 'primary_link', 'secondary_link', 'tertiary_link'}
LEISURE = {'park', 'garden', 'pitch', 'playground', 'common', 'dog_park'}
LANDUSE = {'grass', 'recreation_ground', 'village_green', 'cemetery', 'meadow', 'reservoir'}

def way_wanted(t):
    return ('building' in t or 'building:part' in t or t.get('highway') in ROADS or t.get('leisure') in LEISURE or
            t.get('landuse') in LANDUSE or t.get('place') == 'square' or t.get('natural') == 'water' or t.get('waterway') == 'riverbank')

def rel_kind(t):
    if t.get('boundary') == 'administrative' and t.get('admin_level') == '9': return 'district'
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
        if want: self.ways.append((w.id, {k: v for k, v in w.tags}, pts))

rh = Rels(); rh.apply_file(pbf)
wh = Ways(rh.need); wh.apply_file(pbf, locations=True, idx='flex_mem')
print('ways', len(wh.ways), 'relations', len(rh.rels), file=sys.stderr)

blocks = {}
def add(el, pts_lists):
    s = min(p[0] for ps in pts_lists for p in ps); n = max(p[0] for ps in pts_lists for p in ps)
    w = min(p[1] for ps in pts_lists for p in ps); e = max(p[1] for ps in pts_lists for p in ps)
    i0, i1 = int((s - G['s0']) // BLAT), int((n - G['s0']) // BLAT)
    j0, j1 = int((w - G['w0']) // BLON), int((e - G['w0']) // BLON)
    for i in range(max(0, i0), min(NBI - 1, i1) + 1):
        for j in range(max(0, j0), min(NBJ - 1, j1) + 1):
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
        if rings: districts.append({'id': rid, 'name': t.get('name', ''), 'rings': rings})
        continue
    add({'type': 'relation', 'id': rid, 'tags': t, 'members': [{'type': 'way', 'ref': ref, 'role': role, 'geometry': geom(g)} for ref, role, g in ms]}, [g for _, _, g in ms])

os.makedirs(out, exist_ok=True)
for (i, j), els in blocks.items():
    with open(os.path.join(out, 'osm_%d_%d.json' % (i, j)), 'w') as f: json.dump({'elements': els}, f, separators=(',', ':'))
json.dump(districts, open(os.path.join(out, 'districts.json'), 'w'), separators=(',', ':'))
print('blocks', len(blocks), 'districts', len(districts), ', '.join(sorted(d['name'] for d in districts)), file=sys.stderr)
