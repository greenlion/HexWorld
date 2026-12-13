# HexWorld

HexWorld contains the HexEarth browser prototype. Explore the Grand Canyon's South Rim or choose a location anywhere on Earth. The 3D viewer renders a two-kilometre square of editable one-metre hexes around the camera, with coarser terrain out to the horizon.

## Run the viewer

The built viewer is included. From the repository root, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory rim/dist
```

Open [the viewer](http://127.0.0.1:8000/) in a WebGL 2 browser. Press **L** to choose a place, coordinates or an address. Use **WASD** to move, drag to look around, **F** to switch between walking and flying, and **M** to open the 2D map. In **Car view**, choose a start and destination, then select **Plan drive** and **Drive**.

Edits are stored in the browser. Address searches send text to Photon and route planning sends coordinates to OSRM. Both features require a network connection.

## Data and resolution

The one-metre hex size is independent of the elevation source. The standalone viewer uses interpolated online elevations and labeled fallback terrain. The optional [PostGIS Raster backend](backend/README.md) adds ASTER elevation and USGS 3DEP one-metre lidar at the South Rim. Large raster files and local database snapshots are excluded from Git.

The [bundled South Rim map](data/README.md) is derived from © OpenStreetMap contributors under the ODbL. Other locations use OpenFreeMap tiles where available. Building details, trees and some surface colors are generated.

## Build and test

Run from the repository root with Python 3 and Node.js. The tests need no npm packages.

```sh
python3 work/build.py
node work/test-lod.cjs
node work/region-test.cjs
node work/location-test.cjs
node work/vector-test.cjs
node work/travel-test.cjs
node work/driving-test.cjs
node work/canyon-test.cjs
```

Edit the source template in `outputs/South-Rim.html` and the modules in `work/`. The build regenerates `rim/dist/index.html`, `outputs/South-Rim-LOD-Fixed.html` and `work/check3.js`. The Node tests mock WebGL. Check graphics changes in a browser as well.

See [deployment instructions](deploy/README.md) for the read-only Nginx snapshot and [development notes](HANDOFF.md) for project history.
