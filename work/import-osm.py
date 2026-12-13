"""Convert an OpenStreetMap /api/0.6/map XML extract to the local metre grid."""
import json
import sys
from pathlib import Path
from xml.etree import ElementTree as ET
from collections import Counter

root = ET.parse(sys.argv[1]).getroot()
points = {n.get('id'): [round((float(n.get('lon'))+112.1093)*90090, 2),
                        round((36.0592-float(n.get('lat')))*110960, 2)]
          for n in root.findall('node')}
ways = {w.get('id'): w for w in root.findall('way')}
fields = set('name ref addr:housenumber addr:street building building:levels height '
             'highway railway waterway bridge gauge surface width layer lanes '
             'intermittent amenity tourism service area'.split())
features = []


def tags(element):
    return {t.get('k'): t.get('v') for t in element.findall('tag')}


def path(way):
    return [points[n.get('ref')] for n in way.findall('nd')]


def include(element, t, rings):
    if t.get('tunnel') in ('yes', 'culvert'):
        return
    if t.get('building') and t['building'] != 'no':
        kind = 'building'
    elif t.get('railway') in ('rail', 'platform'):
        kind = t['railway']
    elif 'highway' in t:
        kind = 'path' if t['highway'] in ('path', 'footway', 'steps', 'cycleway', 'pedestrian') else 'road'
    elif t.get('waterway') == 'stream':
        kind = 'stream'
    elif t.get('amenity') == 'parking':
        kind = 'parking'
    else:
        return
    if kind in ('building', 'parking') or t.get('area') == 'yes':
        if any(r[0] != r[-1] for r in rings):
            raise ValueError(f"Unclosed area {element.get('id')}")
    features.append(dict(id=element.tag+'/'+element.get('id'), kind=kind,
                         tags={k: v for k, v in t.items() if k in fields}, rings=rings))


# These local multipolygons have closed way members. Keep the individual
# named lodge buildings when the surrounding complex also has a building tag.
members = set()
for rel in root.findall('relation'):
    t = tags(rel)
    if t.get('type') != 'multipolygon' or not ('building' in t or t.get('amenity') == 'parking'):
        continue
    refs = [m.get('ref') for m in rel.findall('member') if m.get('type') == 'way']
    if all(tags(ways[r]).get('building') and tags(ways[r]).get('name') for r in refs):
        continue
    include(rel, t, [path(ways[r]) for r in refs])
    members.update(refs)
for key, way in ways.items():
    if key not in members:
        include(way, tags(way), [path(way)])

features.sort(key=lambda f: f['id'])
out = Path('data/south-rim-osm.json')
out.write_text('[\n' + ',\n'.join(json.dumps(f, separators=(',', ':'), ensure_ascii=False)
                                 for f in features) + '\n]\n')
print(Counter(f['kind'] for f in features), 'bridges', sum(f['tags'].get('bridge') == 'yes' for f in features))
