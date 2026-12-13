"""Compare a deployed web root against the packaged read-only terrain files."""
import sys
import ssl
import tarfile
from pathlib import Path
from urllib.request import urlopen
from urllib.error import HTTPError

base = sys.argv[1].rstrip('/') + '/'
context = ssl.create_default_context(cafile=sys.argv[2]) if len(sys.argv) > 2 else None
package = Path(__file__).resolve().parents[1] / '.terrain/hexearth.tar.gz'
with tarfile.open(package, 'r|gz') as tar:
    count = 0
    for item in tar:
        path = '?lat=37.788&lon=-122.412' if item.name == 'index.html' else item.name
        with urlopen(base + path, timeout=60, context=context) as response:
            assert response.url == base + path, 'Unexpected redirect to ' + response.url
            if item.name.endswith('.tif'):
                assert response.headers['X-Terrain-Source'] == 'aster'
            assert response.read() == tar.extractfile(item).read(), item.name
        count += 1
    assert count == 26
try:
    urlopen(base + 'missing-file', timeout=10, context=context)
except HTTPError as error:
    assert error.code == 404
else:
    raise AssertionError('Missing file did not return 404')
print('Verified viewer with coordinates, OSM, ASTER, all 23 lidar strips and 404 response')
