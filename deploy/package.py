"""Build a public, read-only snapshot from the local production viewer."""
import hashlib
import re
import tarfile
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
out = root / '.terrain' / 'hexearth.tar.gz'


def get(path):
    with urlopen('http://127.0.0.1:8126/' + path, timeout=40) as response:
        return response.headers, response.read()


def add(name, data):
    item = tarfile.TarInfo(name)
    item.size = len(data)
    archive.addfile(item, BytesIO(data))


if __name__ == '__main__':
    _, page = get('')
    marker = re.search(rb'<script data-terrain="aster" data-lidar="([a-zA-Z0-9_-]+)">', page)
    if not marker or page.replace(marker[0], b'<script>', 1) != (root / 'rim/dist/index.html').read_bytes():
        raise SystemExit('Restart the PostGIS viewer with the latest build and both terrain layers.')
    version = marker[1].decode()
    tile = 'api/elevation/ASTGTMV003_N36W113_dem.tif'
    headers, tif = get(tile)
    if headers['X-Terrain-Source'] != 'aster' or len(tif) < 3601**2 * 2:
        raise SystemExit('Missing ASTER data')
    page = page.replace(b'<b>Map layers</b>', b'<b>Map layers</b><p>South Rim snapshot exported from PostGIS. ASTER GDEM is a product of METI and NASA. Lidar from USGS 3DEP. <a href="/south-rim-osm.json">Local OSM data (ODbL)</a></p>')
    out.parent.mkdir(exist_ok=True)
    tmp = out.with_suffix('.tmp')
    with tarfile.open(tmp, 'w:gz', compresslevel=3) as archive:
        add('index.html', page)
        add('south-rim-osm.json', (root / 'data/south-rim-osm.json').read_bytes())
        add(tile, tif)
        for i in range(23):
            path = f'api/3dep/{version}/{i}.f32'
            _, data = get(path)
            if len(data) != 8192 * 256 * 4:
                raise SystemExit('Incomplete lidar strip')
            add(path, data)
    tmp.replace(out)
    print(out, out.stat().st_size, hashlib.sha256(out.read_bytes()).hexdigest())
