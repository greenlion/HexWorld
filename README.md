# HexWorld

HexWorld contains the HexEarth browser prototype. Explore the Grand Canyon's South Rim or choose a location anywhere on Earth. The 3D viewer renders a two-kilometre square of editable one-metre hexes around the camera, with coarser terrain out to the horizon.

## Local Docker deployment

From the repository root with Docker Engine and Compose installed, run

```sh
mkdir -p .terrain/3dep
(umask 077 && (test -s .terrain/db-password || openssl rand -hex 32 > .terrain/db-password))
python3 work/build.py
sudo docker compose up -d --build
sudo docker compose ps
```

Open [HexEarth on localhost](http://127.0.0.1:8126/) once the web service is healthy.
First startup downloads and checks six USGS files, imports the one-metre grid
into PostGIS and verifies the export. Follow progress with
`sudo docker compose logs -f web`. The browser downloads 184 MiB of lidar.
This setup uses online or labeled fallback elevation beyond lidar coverage.
The original ASTER file is optional. See [backend instructions](backend/README.md).

PostgreSQL is private to Docker. Keep the ignored password file with the
database volume. Both containers restart automatically unless stopped.
Use `sudo docker compose stop` and `sudo docker compose start` to pause and resume.
After source changes, repeat the build and Compose up commands above.

### Optional LAN access

Run `sudo docker compose --profile lan up -d` to start the Nginx proxy at
[192.168.0.164:8126](http://192.168.0.164:8126/). It accepts HTTP requests from
192.168.0.0/24 without a login. Localhost remains available and uses separate
browser storage. PostgreSQL has no published port.

Use `sudo docker compose --profile lan stop lan` to disable LAN access.
Include `--profile lan` when stopping or starting the whole stack with the proxy.
If the host address changes, update the listen address in
`deploy/lan-nginx.conf` and run `sudo docker compose --profile lan restart lan`.

## Run the viewer

The built viewer is included. From the repository root, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory rim/dist
```

Open [the viewer](http://127.0.0.1:8000/) in a WebGL 2 browser. Press **L** to choose a place, coordinates or an address. Use **WASD** to move, drag to look around, **F** to switch between walking and flying, and **M** to open the 2D map. In **Car view**, choose a start and destination, then select **Plan drive** and **Drive**.

Edits are stored in the browser. Address searches send text to Photon and route planning sends coordinates to OSRM. Both features require a network connection.

## Third-person walking and structures

Choose **Plaza · on foot** for the over-the-shoulder view, or press **F** to
switch between flight and walking. Use WASD, drag to look, and press Space
to jump. The camera pulls forward around walls and ceilings. Open entrances
have a projecting canopy. Walk up the steps where there is room for a stairwell.

Nearby buildings use mapped outlines and estimated interiors. Mapped floor
counts take priority when compatible with the building height. Otherwise the
viewer estimates the count from height. The detailed models load within about
135 m and remain until about 160 m. Large or dense scenes use a geometry
budget. Distant structures, tanks and oversized models retain simplified geometry.

The **Dig** and **Undo** controls in 3D update a simplified support model.
Each floor panel transfers a game load through posts or neighboring panels.
Overloaded panels fall and leave rubble. Undo and reload recompute the result
from the 3D edit history. Post locations, capacities, load transfer, stairways,
glass and rubble are generated for gameplay. The model does not predict real
structural behavior. Falling pieces have no collision response against the
player. Settled debris participates in walking and picking.

Press **M** and select **▥** to inspect a mapped building. Pan its footprint
under the amber dot to see the floor count and last simulated support state.
The map has distance rings every 200 m up to 1 km. The 2D editor still has
its own edit history.

## Supplemental buildings

**Data → Use imagery-derived buildings** is on by default. Disable it to
return to the original map. Select a building in Explore to see its source
and any roof estimate. The Data panel reports how many footprints were added
and how many ridge estimates use imagery.

The browser requests nearby [Overture building tiles](https://docs.overturemaps.org/examples/overture-tiles/)
including footprints extracted from imagery by Microsoft. It fills additional
gaps in the contiguous US with [FEMA/ORNL USA Structures](https://gis-fema.hub.arcgis.com/pages/usa-structures).
Small overlaps with paths, parking and service roads are allowed while preserving
the mapped cells. Coverage, imagery dates and accuracy vary. Partial downloads
are flagged in Data. The unedited overhead map draws individual outlines at
coarse zoom levels.

Select **Point Stadium** for a view of the Johnstown ballpark. The venue and
field boundaries come from OpenStreetMap. The stands, lighting, walls and
field markings are approximations.
The viewer does not run a satellite segmentation model in the browser.

In the contiguous US the viewer also requests [NAIP aerial imagery](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer)
near the loaded centre. If that export fails, it tries cached
[USGS orthoimagery](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer).
For suitable buildings it compares brightness on either side of possible
ridges. Shadows, tree cover, roof material and imagery dates can all affect
the estimate. Without a mapped shape or convincing contrast, some elongated
supplemental footprints receive generated gables. Roof pitch is approximate.
Imagery and tile requests reveal the requested map area to their providers.

## Data and resolution

**Ground** is the sampled terrain elevation before edits or structures.
**Camera** is the viewing elevation. Both are shown in metres. While global
elevation tiles load, a simplified preview can appear briefly. Check the
footer for the actual elevation sources and any simulated fallback.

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
node work/structure-test.cjs
node work/imagery-test.cjs
node work/johnstown-test.cjs
```

Edit the source template in `outputs/South-Rim.html` and the modules in `work/`. The build regenerates `rim/dist/index.html`, `outputs/South-Rim-LOD-Fixed.html` and `work/check3.js`. The Node tests mock WebGL. Check graphics changes in a browser as well.

The build injects `work/structures.js` and `work/architecture.js` into the 3D
engine and `work/survey.js` into the map. To check shader compilation and
linking with Linux EGL or the original Mac ANGLE setup, run
`python3 work/compile.py rim/dist/index.html --shaders-only`. The optional
capture replay covers terrain only. Check detailed structures in a WebGL 2
browser.

See [deployment instructions](deploy/README.md) for the read-only Nginx snapshot and [development notes](HANDOFF.md) for project history.

## Afterlight

Open `outputs/Afterlight.html` offline, choose **Afterlight** in the 3D viewer,
or add `?game=afterlight` to the viewer URL. The game uses its own fictional
world. No terrain, geographic targets or physical damage calculations enter a match.
Drag the globe to rotate it. Switch to the 2D map to see all districts.
The district menu also supports keyboard selection.

Place four base tokens, then guard or contest one district per round. Each
token has the same one-use shield. The computer randomly places its bases
and secretly chooses between two announced districts each round. Three
successful guards end the match in a ceasefire. Otherwise the lower loss
total wins after eight rounds. Reloading starts a new match.

Run `node work/afterlight-test.cjs` to test the rules. The Python build
generates both the standalone and integrated versions from `work/afterlight*`.
