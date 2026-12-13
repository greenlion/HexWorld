"""South Rim USGS 3DEP native-grid import and lossless PostGIS export."""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".terrain" / "3dep"
SOURCES = ROOT / "data" / "3dep.json"
WEST, NORTH, WIDTH, HEIGHT = 394128, 3993472, 8192, 5888
BLOCK = 256
SLAB = WIDTH * BLOCK * 4


def sha(path):
    with path.open("rb") as fp:
        return hashlib.file_digest(fp, "sha256").hexdigest()


def mosaic(download=False):
    from osgeo import gdal
    import numpy as np
    gdal.UseExceptions()
    CACHE.mkdir(parents=True, exist_ok=True)
    grid = np.full((HEIGHT, WIDTH), np.nan, dtype="<f4")
    for source in json.loads(SOURCES.read_text()):
        url = source["url"]
        path = CACHE / url.split("/")[-1]
        if download and not path.exists():
            tmp = path.with_suffix(".part")
            subprocess.run(["curl", "-fsSL", "--retry", "3", url, "-o", str(tmp)], check=True)
            if sha(tmp) != source["sha256"]:
                raise ValueError(f"Unexpected USGS download {url}")
            tmp.replace(path)
        if sha(path) != source["sha256"]:
            raise ValueError(f"Source checksum mismatch: {path}")
        ds = gdal.Open(str(path))
        x, dx, rx, y, ry, dy = ds.GetGeoTransform()
        band = ds.GetRasterBand(1)
        if (ds.GetSpatialRef().GetAuthorityCode(None) != "26912"
                or (dx, rx, ry, dy) != (1, 0, 0, -1)
                or abs(x-round(x)) > .001 or abs(y-round(y)) > .001
                or ds.RasterCount != 1 or band.DataType != gdal.GDT_Float32):
            raise ValueError(f"Expected native one-metre NAD83 UTM 12N float DEM: {path}")
        # Snap sub-millimetre GeoTIFF origin noise. Copy pixel windows only,
        # preserving the primary survey wherever the projects overlap.
        i, j = round(x) - WEST, NORTH - round(y)
        left, top = max(i, 0), max(j, 0)
        view = grid[top:min(j+ds.RasterYSize, HEIGHT), left:min(i+ds.RasterXSize, WIDTH)]
        values = band.ReadAsArray(left-i, top-j, view.shape[1], view.shape[0])
        take = np.isnan(view) & np.isfinite(values) & (values != band.GetNoDataValue())
        view[take] = values[take]
        print(path.name, int(take.sum()), flush=True)
    missing = int(np.isnan(grid).sum())
    if missing or grid.min() < 300 or grid.max() > 3500:
        raise ValueError(f"Invalid South Rim grid, {missing} no-data cells")
    print(grid.shape, grid.min(), grid.max(), hashlib.sha256(grid).hexdigest(), flush=True)
    return grid


def ingest(grid, command):
    from osgeo import gdal, osr
    digest = hashlib.sha256(grid).hexdigest()
    with tempfile.TemporaryDirectory() as folder, tempfile.TemporaryFile() as script:
        path = str(Path(folder) / "south-rim.tif")
        ds = gdal.GetDriverByName("GTiff").Create(path, WIDTH, HEIGHT, 1, gdal.GDT_Float32)
        crs = osr.SpatialReference()
        crs.ImportFromEPSG(26912)
        ds.SetSpatialRef(crs)
        ds.SetGeoTransform((WEST, 1, 0, NORTH, 0, -1))
        ds.GetRasterBand(1).WriteArray(grid)
        ds = None
        script.write(b"""
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS postgis_raster;
CREATE SCHEMA IF NOT EXISTS hexearth;
CREATE TABLE IF NOT EXISTS hexearth.lidar (rast raster NOT NULL);
CREATE INDEX IF NOT EXISTS lidar_extent ON hexearth.lidar USING gist (ST_ConvexHull(rast));
CREATE TABLE IF NOT EXISTS hexearth.lidar_source (sha256 text, sources jsonb);
TRUNCATE hexearth.lidar, hexearth.lidar_source;
""")
        script.flush()
        subprocess.run(["raster2pgsql", "-s", "26912", "-t", f"{BLOCK}x{BLOCK}",
                        "-e", "-a", "-Y", path, "hexearth.lidar"], stdout=script, check=True)
        sources = SOURCES.read_text().replace("'", "''")
        script.write(f"""
INSERT INTO hexearth.lidar_source VALUES ('{digest}', '{sources}');
DO $$
BEGIN
 IF (SELECT sum(ST_Count(rast)) FROM hexearth.lidar) IS DISTINCT FROM {WIDTH*HEIGHT}
 OR EXISTS (SELECT FROM hexearth.lidar WHERE ST_SRID(rast) <> 26912
   OR ST_ScaleX(rast) <> 1 OR ST_ScaleY(rast) <> -1 OR ST_BandPixelType(rast) <> '32BF')
 THEN RAISE EXCEPTION 'Invalid lidar import';
 END IF;
END $$;
ANALYZE hexearth.lidar;
COMMIT;
""".encode())
        script.seek(0)
        subprocess.run(command, stdin=script, check=True)


def snapshot(sql, command):
    if sql(b"SELECT to_regclass('hexearth.lidar_source');").strip() != b'hexearth.lidar_source':
        return None
    digest = sql(b"SELECT sha256 FROM hexearth.lidar_source;").strip().decode()
    if len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest):
        raise ValueError("Invalid lidar digest")
    CACHE.mkdir(parents=True, exist_ok=True)
    cache = CACHE / (digest + ".f32")
    if cache.exists() and sha(cache) == digest:
        return cache
    # Stream one tile row at a time from PostGIS and reassemble in scanline
    # order. Inline single-band Float32 raster WKB has a 66-byte header.
    query = """SELECT encode(ST_AsBinary(rast),'hex') FROM hexearth.lidar
               ORDER BY ST_UpperLeftY(rast) DESC, ST_UpperLeftX(rast);"""
    with tempfile.NamedTemporaryFile(dir=CACHE, delete=False) as fp:
        temp = Path(fp.name)
        try:
            with subprocess.Popen([*command, "-c", query], stdout=subprocess.PIPE) as proc:
                try:
                    for y in range(0, HEIGHT, BLOCK):
                        slab = bytearray(SLAB)
                        for x in range(0, WIDTH, BLOCK):
                            tile = bytes.fromhex(proc.stdout.readline().decode())
                            header = struct.unpack_from('<BHH6diHHB', tile)
                            if (header[:-1] != (1, 0, 1, 1, -1, WEST+x, NORTH-y, 0, 0, 26912, BLOCK, BLOCK)
                                    or header[-1] & 143 != 10 or len(tile) != 66+BLOCK*BLOCK*4):
                                raise ValueError(f"Unexpected PostGIS tile at {x}, {y}")
                            for j in range(BLOCK):
                                src = 66 + j*BLOCK*4
                                dst = (j*WIDTH+x)*4
                                slab[dst:dst+BLOCK*4] = tile[src:src+BLOCK*4]
                        fp.write(slab)
                    if proc.stdout.readline() or proc.wait():
                        raise ValueError("Unexpected PostGIS tile count or export failure")
                except BaseException:
                    proc.kill()
                    raise
            fp.flush()
            if sha(temp) != digest:
                raise ValueError("PostGIS export does not match native samples")
            temp.replace(cache)
        finally:
            temp.unlink(missing_ok=True)
    return cache


if __name__ == "__main__":
    import argparse
    import terrain
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--import-db", action="store_true")
    args = parser.parse_args()
    raster = mosaic(args.download)
    if args.import_db:
        ingest(raster, terrain.psql())
        print("Verified", snapshot(terrain.sql, terrain.psql()))
