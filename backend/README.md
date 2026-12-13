# South Rim elevation

The optional Python server uses a dedicated PostGIS Raster database. The standalone builds still use the original online layers, offline TIFF reader and labeled fallbacks.

## Run from the repository root

The configured local Docker container is `hexearth-raster`. Its data persists in `hexearth-raster-data`. Start Docker, then run these commands if the viewer has stopped.

```sh
export HEXEARTH_CONTAINER=hexearth-raster
docker start "$HEXEARTH_CONTAINER"
python3 work/build.py
python3 backend/terrain.py serve --port 8126
```

Open http://127.0.0.1:8126/ and wait for **USGS 3DEP 1 m · PostGIS**. Edits are browser-local and specific to the origin. Restart the server after rebuilding or importing because it caches the page and raster at startup.

## Native USGS elevation

The [USGS 3DEP one-metre DEM](https://data.usgs.gov/datacatalog/data/USGS%3A77ae0551-c61e-4979-aedd-d797abdcde0e) covers the playable area and its full camera square. The server uses ASTER for background elevation and to support the original viewer. The [Docker Compose setup](../README.md#local-docker-deployment) runs without ASTER. For optional ASTER coverage use the import steps below. With the same database selected and the GDAL Python bindings, NumPy, Python 3.11+, raster2pgsql and curl installed, run from the repository root.

```sh
python3 -B backend/lidar.py --download --import-db
python3 work/build.py
python3 -B backend/terrain.py serve --port 8126
```

Run `python3 -B backend/verify-lidar.py 8126` with Node 18+ on PATH in another terminal. It compares the SHA-256 of all native pixels after HTTP delivery with the original mosaic and checks JavaScript samples against GDAL. The six [source TIFFs](../data/3dep.json) are cached under `.terrain/3dep` and ignored by Git. The importer prioritizes AZ_GrandCanyonNP_2019_B19 and uses AZ_NWGrandCanyonNP_D25 for its gaps. It snaps sub-millimetre coordinate noise and copies original Float32 samples without warping or filling holes. It rejects incomplete coverage. Re-import replaces only hexearth.lidar and hexearth.lidar_source.

PostGIS stores the 8,192 × 5,888 grid in 256-pixel blocks in EPSG:26912. The server caches a verified, lossless 184 MiB copy keyed by its SHA-256. The browser loads 23 strips before switching to 3DEP. Hex centres are sampled bilinearly on the native one-metre grid, then terrain rounds to metre blocks. The blend to background data starts outside the union of camera squares. Road details, foundations, bridge decks and local edits still modify the modeled surface. Opening a local ASTER file manually takes priority until reload. Static HTML alone does not include the lidar raster.

## New installation or replacement ASTER tile

Install Python 3, GDAL command line tools and raster2pgsql. For a new isolated Docker instance, run the following once and wait for PostgreSQL to finish initializing.

```sh
export HEXEARTH_CONTAINER=hexearth-raster
docker run -d --name "$HEXEARTH_CONTAINER" --network none \
  -v hexearth-raster-data:/var/lib/postgresql/data \
  -e POSTGRES_DB=hexearth -e POSTGRES_PASSWORD="$(openssl rand -hex 20)" \
  postgis/postgis:16-3.4
```

Alternatively unset HEXEARTH_CONTAINER, install psql and set PGDATABASE and the usual libpq connection variables for a dedicated PostGIS database. The importer needs permission to create the extensions and schema. The server needs access to the GTiff driver through a transaction-local setting.

Use the original [ASTER GDEM V3](https://doi.org/10.5067/ASTER/ASTGTM.003) N36W113 elevation TIFF. The importer accepts compressed GeoTIFFs. The browser's manual file picker still expects uncompressed strips. A successful import replaces both hexearth.elevation and hexearth.source atomically. Keep source files outside Git.

```sh
python3 backend/terrain.py import ~/Downloads/ASTGTMV003_N36W113_dem.tif
python3 backend/terrain.py serve --port 8126
```

In another terminal verify the source SHA-256 and compare all signed samples.

```sh
python3 backend/verify.py ~/Downloads/ASTGTMV003_N36W113_dem.tif 8126
```

The ASTER fallback stores one native WGS84 grid in 225 indexed blocks up to 256 × 256 pixels. GET /api/elevation/ASTGTMV003_N36W113_dem.tif serves the complete mosaic (~25 MiB) with an ETag. Multi-tile streaming is future work. Bilinear interpolation supplies one-metre hex heights from roughly 30 m samples. The viewer blends to AWS or simulated terrain near coverage edges. Distant rock colors and trees are generated. Manual elevation imports take precedence.

## Synthetic integration test

Use a **separate disposable database** since import replaces the current dataset. Set HEXEARTH_CONTAINER or PGDATABASE to that instance. Run these commands, then run `node backend/test-viewer.cjs` in a second terminal using Node 18+.

```sh
tmp=$(mktemp -d)
gdal_create -of GTiff -outsize 3601 3601 -ot Int16 -burn 2164 -a_srs EPSG:4326 \
  -a_ullr -113.000138888889 37.000138888889 -111.999861111111 35.999861111111 "$tmp/fixture.tif"
python3 backend/terrain.py import --fixture "$tmp/fixture.tif"
python3 backend/terrain.py serve
```
