"""Local South Rim PostGIS Raster importer and read-only viewer."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parents[1]
TILE = "ASTGTMV003_N36W113_dem.tif"
URL = "/api/elevation/" + TILE


def psql():
    container = os.getenv("HEXEARTH_CONTAINER")
    cmd = ["psql", "-XqAt", "-v", "ON_ERROR_STOP=1"]
    if container:
        cmd = ["docker", "exec", "-i", container, *cmd, "-U", "postgres", "-d", "hexearth"]
    elif not os.getenv("PGDATABASE"):
        raise SystemExit("Set PGDATABASE or HEXEARTH_CONTAINER to a dedicated database.")
    return cmd


def sql(script):
    return subprocess.check_output(psql(), input=script)


def ingest(path, fixture=False):
    name = "fixture.tif" if fixture else TILE
    if path.name != name:
        raise ValueError(f"Expected {name}")
    info = json.loads(subprocess.check_output(["gdalinfo", "-json", str(path)]))
    step = 1 / 3600
    expected = [-113-step/2, step, 0, 37+step/2, 0, -step]
    transform = info.get("geoTransform", [])
    if (info["driverShortName"] != "GTiff" or info["size"] != [3601, 3601]
            or len(info["bands"]) != 1 or info["bands"][0]["type"] != "Int16"
            or len(transform) != 6
            or not all(math.isclose(a, b, abs_tol=1e-9, rel_tol=0)
                       for a, b in zip(transform, expected))
            or subprocess.check_output(["gdalsrsinfo", "-o", "epsg", str(path)]).strip() != b"EPSG:4326"):
        raise ValueError("Expected the original one arc-second WGS84 N36W113 Int16 DEM")
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    # Generate the entire load before opening a transaction. A failed loader
    # or a failed SQL check leaves the previous dataset intact.
    rows = subprocess.check_output([
        "raster2pgsql", "-s", "4326", "-t", "256x256", "-e", "-a", "-Y",
        str(path), "hexearth.elevation"])
    sql(b"""
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS postgis_raster;
CREATE SCHEMA IF NOT EXISTS hexearth;
CREATE TABLE IF NOT EXISTS hexearth.elevation (rast raster NOT NULL);
CREATE INDEX IF NOT EXISTS elevation_extent ON hexearth.elevation USING gist (ST_ConvexHull(rast));
CREATE TABLE IF NOT EXISTS hexearth.source (filename text, sha256 text);
TRUNCATE hexearth.elevation, hexearth.source;
""" + rows + f"""
INSERT INTO hexearth.source VALUES ('{name}', '{digest}');
DO $$
BEGIN
 IF (SELECT coalesce(sum(ST_Count(rast)),0) FROM hexearth.elevation) <> 3601*3601
 OR NOT EXISTS (SELECT FROM hexearth.elevation WHERE
   ST_ConvexHull(rast) && ST_SetSRID(ST_Point(-112.1093,36.0592),4326) AND
   ST_Value(rast, ST_SetSRID(ST_Point(-112.1093,36.0592),4326)) BETWEEN 2000 AND 2320)
 THEN RAISE EXCEPTION 'Missing samples or invalid Visitor Center elevation';
 END IF;
END $$;
ANALYZE hexearth.elevation;
COMMIT;
""".encode())
    print(name, digest)


def export():
    # Snapshot metadata and pixels together. Keep the strip layout expected
    # by the existing offline TIFF reader. No resampling or reprojection.
    data = sql(b"""
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL postgis.gdal_enabled_drivers = 'GTiff';
SELECT filename, sha256 FROM hexearth.source;
SELECT encode(ST_AsGDALRaster(ST_Union(rast), 'GTiff',
 ARRAY['COMPRESS=NONE','TILED=NO','BLOCKYSIZE=16']), 'hex')
 FROM hexearth.elevation;
COMMIT;
""")
    source, pixels = data.splitlines()
    name, digest = source.decode().split("|")
    if name not in (TILE, "fixture.tif"):
        raise ValueError("Unknown elevation source")
    return name, digest, bytes.fromhex(pixels.decode())


def serve(port):
    name, digest, pixels = "lidar only", "", b""
    source = None
    if sql(b"SELECT to_regclass('hexearth.source');").strip():
        name, digest, pixels = export()
        source = "fixture" if name == "fixture.tif" else "aster"
    import lidar
    native = lidar.snapshot(sql, psql()) if source != "fixture" else None
    if not source and not native:
        raise RuntimeError("Import USGS lidar or ASTER before serving")
    native_attr = ""
    slabs = {}
    if native:
        native_attr = f' data-lidar="{native.stem}"'
        slabs = {f"/api/3dep/{native.stem}/{i}.f32": i for i in range(lidar.HEIGHT // lidar.BLOCK)}
    page = (ROOT / "rim/dist/index.html").read_bytes()
    terrain_attr = f' data-terrain="{source}"' if source else ""
    page = page.replace(b"<script>", f'<script{terrain_attr}{native_attr}>'.encode(), 1)
    etag = '"' + hashlib.sha256(pixels).hexdigest() + '"'

    class Viewer(BaseHTTPRequestHandler):
        def do_GET(self):
            path = self.path.split("?")[0]
            if path in slabs:
                self.send_response(200)
                self.send_header("Content-Type", "application/octet-stream")
                self.send_header("Cache-Control", "private, max-age=31536000, immutable")
                self.send_header("Content-Length", str(lidar.SLAB))
                self.end_headers()
                with native.open("rb") as fp:
                    fp.seek(slabs[path]*lidar.SLAB)
                    self.wfile.write(fp.read(lidar.SLAB))
                return
            if path in ("/", "/index.html"):
                body, mime = page, "text/html; charset=utf-8"
            elif path == URL and source:
                body, mime = pixels, "image/tiff"
            else:
                return self.send_error(404)
            cached = path == URL and self.headers.get("If-None-Match") == etag
            self.send_response(304 if cached else 200)
            self.send_header("Cache-Control", "no-cache")
            if path == URL:
                self.send_header("ETag", etag)
                self.send_header("X-Terrain-Source", source)
                self.send_header("X-Source-SHA256", digest)
            if not cached:
                self.send_header("Content-Type", mime)
                self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if not cached:
                self.wfile.write(body)

    with ThreadingHTTPServer((os.getenv("HEXEARTH_BIND", "127.0.0.1"), port), Viewer) as server:
        print(f"http://127.0.0.1:{port}/", name, digest, flush=True)
        server.serve_forever()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True, dest="command")
    load = commands.add_parser("import")
    load.add_argument("file", type=Path)
    load.add_argument("--fixture", action="store_true")
    commands.add_parser("serve").add_argument("--port", type=int, default=8125)
    args = parser.parse_args()
    if args.command == "import":
        ingest(args.file.resolve(), args.fixture)
    else:
        serve(args.port)
