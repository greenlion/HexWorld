"""Compare every native sample served on localhost with the input ASTER tile."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.request import urlopen

source = Path(sys.argv[1])
port = int(sys.argv[2]) if len(sys.argv) > 2 else 8125
with TemporaryDirectory() as tmp:
    served = Path(tmp) / "served.tif"
    with urlopen(f"http://127.0.0.1:{port}/api/elevation/ASTGTMV003_N36W113_dem.tif", timeout=30) as r:
        assert r.headers["X-Terrain-Source"] == "aster"
        assert r.headers["X-Source-SHA256"] == sha256(source.read_bytes()).hexdigest()
        served.write_bytes(r.read())
    def samples(path):
        raw = Path(tmp) / (path.stem + ".bin")
        subprocess.run(["gdal_translate", "-q", "-of", "ENVI", str(path), str(raw)], check=True)
        return raw.read_bytes()

    original = samples(source)
    assert len(original) == 3601 * 3601 * 2 and original == samples(served)
    print("All 12,967,201 signed elevation samples match the input tile.")
