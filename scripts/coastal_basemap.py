"""Build St. Petersburg's display-only vector map. Python 3.12, pyshp 2.3.1,
Shapely 2.1.2, NumPy 2.3.5. Usage: coastal_basemap.py INPUT_DIR NEW_JSON.
Download the seven listed archives from BASE/{AREAWATER,ROADS,STATE}/.
The app never uses these generalized shapes for station or risk analysis.
"""
import hashlib
import json
import math
from pathlib import Path
import sys

import shapefile
import shapely as geo
from shapely.geometry import shape, Polygon

BASE = 'https://www2.census.gov/geo/tiger/TIGER2025/'
CHECKS = {
    'tl_2025_12057_areawater.zip': 'a50cadc6fb5da65bae11948c94fba11d5e971730d5de8d82140279471a71e028',
    'tl_2025_12057_roads.zip': '64f9ee3549057646414008167e7e839deb6530a4aa8421ed463646123e80f285',
    'tl_2025_12081_areawater.zip': 'd57014b3b8351af74cb448f4f3061536d85bf92279edfcd40bd11aeee38bd433',
    'tl_2025_12081_roads.zip': '9b16e9e1b1c5ec7cb45ea2d509fa2f9c567e1aadd902d2d437e77172aad800c6',
    'tl_2025_12103_areawater.zip': 'd534e520862ca2cd9ea5d67ca150fde9894110af4131d05ad60b49653eb8c47f',
    'tl_2025_12103_roads.zip': '0101507ff77371600da7ee29bb807fc1ee42872f1c35de477b14b0ddcfc5801b',
    'tl_2025_us_state.zip': '59a220888a8d9be8117c4fcd38f542bd02d81abf0d198c78113595ad540dd957',
}
BOUNDS = (-83.05, 27.48, -82.36, 28.14)
EXTENT = geo.box(*BOUNDS)
CITY = geo.box(-82.86, 27.59, -82.54, 27.95)
COUNTIES = ('12103', '12057', '12081')


def records(folder, name):
    path = folder / ('tl_2025_' + name + '.zip')
    if hashlib.sha256(path.read_bytes()).hexdigest() != CHECKS[path.name]:
        raise ValueError('Unexpected archive ' + path.name)
    with shapefile.Reader(str(path)) as src:
        yield from src.iterShapeRecords(bbox=BOUNDS)


def polygons(folder):
    florida, = (shape(r.shape.__geo_interface__) for r in records(folder, 'us_state')
                if r.record.STUSPS == 'FL')
    water = []
    for county in COUNTIES:
        for r in records(folder, county + '_areawater'):
            geom = shape(r.shape.__geo_interface__)
            if not geom.is_valid:
                geom = geo.make_valid(geom)
            water.append(geom.intersection(EXTENT))
    land = florida.intersection(EXTENT).difference(geo.union_all(water))
    # Keep the coastal islands, channels and lakes. Suppress tiny ponds and slivers.
    parts = []
    for poly in geo.get_parts(land):
        if poly.area < 0.00000035:
            continue
        p = Polygon(poly.exterior, [ring for ring in poly.interiors if Polygon(ring).area > 0.000001])
        parts.append(p.simplify(0.00010 if p.intersects(CITY) else 0.00023))
    return geo.union_all(parts)


def roads(folder):
    tiers = {'local': [], 'arterial': [], 'highway': []}
    for county in COUNTIES:
        for r in records(folder, county + '_roads'):
            tier = {'S1100': 'highway', 'S1200': 'arterial', 'S1630': 'arterial',
                    'S1400': 'local'}.get(r.record.MTFCC)
            if not tier or (tier == 'local' and county != '12103'):
                continue
            road = shape(r.shape.__geo_interface__).intersection(CITY if tier == 'local' else EXTENT)
            if road.length > (0.00065 if tier == 'local' else 0.00012):
                tiers[tier].append(road)
    for tier, lines in tiers.items():
        net = geo.line_merge(geo.union_all(lines)).simplify(0.00012, preserve_topology=False)
        yield tier, [list(line.coords) for line in geo.get_parts(net) if line.geom_type == 'LineString']


def project(latitude):
    return math.degrees(math.asinh(math.tan(math.radians(latitude))))


def encode(points, closed=False):
    # Relative line deltas on a 1/40000 degree Web Mercator grid.
    pairs = [(round((x-BOUNDS[0])*40000), round((project(BOUNDS[3])-project(y))*40000))
             for x, y in points]
    x0, y0 = pairs[0]
    deltas = []
    for x, y in pairs[1:-1] if closed else pairs[1:]:
        if x != x0 or y != y0:
            deltas.append(str(x-x0)+' '+str(y-y0))
            x0, y0 = x, y
    if len(deltas) < (2 if closed else 1):
        return ''
    return 'M%d %dl' % pairs[0] + ' '.join(deltas) + ('Z' if closed else '')


def main(inputs, output):
    if output.exists():
        raise FileExistsError(output)
    land = polygons(inputs)
    # Downtown, St Pete Beach, Tampa Bay, Boca Ciega Bay and Lake Maggiore.
    for lon, lat, expected in [(-82.64,27.772,True), (-82.75027,27.740193,True), (-82.744,27.74,False),
                               (-82.55,27.76,False), (-82.731,27.73,False),
                               (-82.655,27.735,False)]:
        if bool(land.contains(geo.Point(lon, lat))) != expected:
            raise ValueError(('Land control failed', lon, lat))
    polygon_paths = []
    for poly in geo.get_parts(land):
        polygon_paths.append(encode(poly.exterior.coords, True))
        polygon_paths.extend(encode(ring.coords, True) for ring in poly.interiors)
    paths = {'land': ''.join(polygon_paths)}
    for tier, lines in roads(inputs):
        paths[tier] = ''.join(map(encode, lines))
    print('Display path bytes', {name: len(data) for name, data in paths.items()})
    result = {'source': 'U.S. Census Bureau, 2025 TIGER/Line, Florida, Pinellas, Hillsborough and Manatee',
              'url': BASE, 'bounds': BOUNDS, 'unitsPerWorld': 360*40000, 'paths': paths}
    with output.open('x') as sink:
        json.dump(result, sink, separators=(',', ':'))
        sink.write('\n')


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
