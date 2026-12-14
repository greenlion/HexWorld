# HexEarth conversation handoff

This is a project summary, not a verbatim chat transcript.

See [the Afterlight handover](HANDOVER.md) for the fictional strategy game, launch options, rules and tests.

## What Justin wants

Build a browser-based, destructible 3D environment based on real Earth data. Justin initially suggested octagons, then chose hexagonal prisms. Center the first map on the South Rim Grand Canyon Visitor Center at approximately 36.0592 N, 112.1093 W. Preserve the 2D editor as a map and prioritize first-person 3D and distant views. Use ASTER DEM and interpolate to 1 m, derive materials from imagery and terrain, place trees from public data and model OpenStreetMap buildings, roads, railways and waterways. The goal includes original game-style partial structural collapse. Justin expected a database for elevation and asked about PostGIS. No database deployment target was selected.

## Current state

Open outputs/South-Rim-LOD-Fixed.html in a WebGL 2 browser. WASD moves, drag looks around, F switches flight and walking, Q/E descend and ascend, Shift boosts, M toggles the map. Aim the crosshair and click to dig or build. Canyon panorama faces north. Browser storage is per origin and can vary for file URLs. Edits from older local files are not bundled. The 2D and 3D edits are separate.

JavaScript and WebGL 2, no package install needed for the viewer. Travel is limited to a central 2 km square. A camera-centered 2 km × 2 km square uses 1 m hexes, then six stitched terrain grids from 8 to 256 m spacing with a haze cutoff around 39 km. Local sparse edits support cavities. Buildings have approximate walls and roofs. There is no structural collapse simulation yet.

The browser attempts AWS Terrarium, USGS NAIP aerial imagery and Overpass vector requests. It accepts a local uncompressed 3601 x 3601 ASTER N36W113 elevation TIFF. Live layers and real ASTER imports were not verified. Synthetic fallbacks are labeled. Forest placement is heuristic. ASTER samples are about 30 m apart. Interpolation cannot recover missing detail. No PostGIS backend exists yet.

## Verification and next work

The earlier South-Rim-LOD.html had a shader compile error from the GLSL reserved identifier patch. This package uses vegetationMix. All three programs linked in ANGLE and the Apple software renderer produced work/render.png using simulated terrain. The optional work/capture.cjs and work/compile.py replay that check using local VS Code ANGLE libraries on the original Mac. Run node work/capture.cjs before python3 work/compile.py outputs/South-Rim-LOD-Fixed.html. Those scripts generate temporary frame files. Browser integration, hardware performance and live data need testing.

Suggested first task is to run the build and tests, serve rim/dist on localhost, verify both viewpoints in a real browser, and report console and live layer errors. The previous session had network, local binding and browser automation restrictions. Check current permissions. Next investigate PostGIS Raster and GDAL ingestion, a tile API and caching, then vegetation and structural physics. Docker Compose, UTM 12N, Rust or C++ WASM and WebGPU were suggestions, not settled requirements. Keep the functioning renderer during that work.

## December 2026 update

The original notes above describe the pre-backend prototype. See [backend/README.md](backend/README.md) for the optional PostGIS Raster viewer on port 8126. The isolated hexearth-raster container holds the shared ASTGTMV003_N36W113_dem.tif. All 12,967,201 native samples matched the exported TIFF. Safari rendered Visitor Center and Canyon panorama with ASTER, USGS NAIP, the AWS horizon and illustrative roads/buildings. M now switches both ways. The database currently stores a single elevation tile. Edits remain client-side.


## Camera-centered block terrain

The one-metre grid extends 1,000 m in each horizontal direction from the camera, including at travel limits. The travel boundary and the imagery and feature footprint remain fixed. Outside the imagery footprint, block colors are generated. The renderer stores exposed tops and walls in 12-byte instances and keeps closed geometry for edits and structures. Chunks outside the view are built on demand. The distant mesh overlaps the blocks by four metres outside the square. The Node tests check coverage and wall directions. The ANGLE replay uses the packed and full geometry formats. Safari showed the expanded block field at the Visitor Center with PostGIS and NAIP. Frame rate has not been benchmarked.

## OpenStreetMap features

The generated viewer now embeds [a local OSM extract](data/README.md) in place of the earlier Overpass request and illustrative features. Run the normal build after editing work/features.js. The PostGIS server caches the page at startup. Travel now extends 4,680 m west and 2,250 m south of the original centre. The one-metre block square follows the camera, while live NAIP still covers the central 2 km square. Extra viewpoints show the depot, railway bridge, South Entrance Road bridge and village. Click in Explore to inspect the crosshair or tap a map hex. Building heights and transport profiles have estimates. See data/README.md for data scope and refresh steps.

## Native one-metre South Rim elevation

The PostGIS viewer on port 8126 now uses USGS 3DEP one-metre bare-earth lidar by default. Six [USGS GeoTIFFs](data/3dep.json) supply 48,234,496 Float32 elevations with complete coverage for every camera-centred block square. ASTER remains the background and fallback. The static HTML alone does not include the lidar payload. The first local load fetches 184 MiB in 23 strips. Wait for USGS 3DEP 1 m in the footer. See [backend/README.md](backend/README.md) for import and verification. The browser samples the native grid at hex centres, rounds soil to whole metres, then models structures and edits. Safari rendered the Visitor Center with 3DEP and retained the layer when switching to the map and back.

## Coordinate spawns

Open Location in either view or press L. The selector loads a fresh 3D session with decimal degrees in the URL, for example `/?lat=35.3606&lon=138.7274`. Without coordinates the original Visitor Center view remains the default. Inside the South Rim travel limits, spawns share the existing grid, layers and edit keys. Each other coordinate pair has independent 2D and 3D edit histories. Travel can continue beyond the original square. The 2 km block square still follows the camera.

The global viewer fetches Terrarium near and regional tiles directly from AWS. Grid spacing varies by latitude and zoom. One-metre hex heights are interpolated. Colors and vegetation are generated. Missing coverage falls back to regional tiles or simulated terrain, including at the poles. Global imagery remains unavailable. Online buildings and transport are described below. Edit work/locations.js, work/locations.html and work/locations.css alongside the existing sources. After building, also run `node work/location-test.cjs` and restart the caching Python viewer.

## Global mapped features

Outside the South Rim grid, work/vector.js loads the [OpenFreeMap](https://openfreemap.org/quick_start/) planet TileJSON and reads OpenMapTiles building and transportation layers for the union of the camera block squares. Roads, paths, railways, bridges and building polygons use the same rasterizer as the South Rim extract. The global layers depend on network and mapping coverage. Tile heights may be estimated. Widths, bridge profiles and facades are modeled. Tunnels are omitted. Check the footer for incomplete coverage and use Data → Retry online after a failed load. Run `node work/vector-test.cjs` after building. Safari showed roads, rail and buildings in both views near Johnstown, Pennsylvania.

## Floating roof labels

Labels default to on in 3D and 2D. Use Data → Show building addresses to toggle them. The South Rim extract supplies full addresses where tagged. The global OpenMapTiles housenumber layer supplies numbers only at zoom 14. The viewer uses zoom 13 beyond 73° latitude, so those views currently lack numbers. Only points matching building hexes receive a label. No street names are guessed. work/addresses.js projects and prioritizes the nearest labels, suppresses overlaps and checks intervening heights in 3D. The label anchors follow the mapped roof, including when terrain updates. They do not track manual changes to the roof.

## Travel beyond the spawn area

Walking, flight and map panning now continue beyond the former travel limits. work/travel.js requests new near and regional elevations and OpenFreeMap features when either axis moves 800 m from the loaded center. Map drags request on release. The old scene remains active during loading. Work on obsolete destinations is ignored when it finishes. Recent tiles are cached in memory. World positions and edit keys stay relative to the initial spawn, while the GPU stores packed hex offsets relative to the loaded area. The South Rim limits now select the local dataset and the original layers return when the camera re-enters from a South Rim spawn.

Run `node work/travel-test.cjs` alongside the other four suites. Safari crossed the original Johnstown stop at 40.33169° N, 78.92521° W in flight and continued to 40.33199° N with live layers. Expect a possible pause rebuilding geometry when areas change. The local planar projection remains tied to the spawn, so scale accuracy decreases over very long trips. Reloading opens the initial spawn.

## Rivers and oceans

work/vector.js reads OpenFreeMap water polygons and waterway centerlines. work/features.js stores wet spans between banks and preserves islands and bridge decks. work/water.js estimates inland heights using nearby DEM samples and smoothed river profiles. Ocean surfaces use 0 m. Intermittent channels stay dry. The near surface uses the existing editable hex geometry, with static ripple shading. It behaves as solid terrain for movement. A separate 20 m mask from lower zoom tiles colors the distant mesh. Tile availability and generalization can affect coverage. The local South Rim scene retains the bundled stream data and now requests distant water online.

Run the five Node suites including work/vector-test.cjs for water coverage. Safari displayed the railway over the river at 40.33199, -78.92521 and the Pacific at the new Ocean Beach preset. The Johnstown 2D map identified a Stonycreek River hex.

## Address search and car view

Open Location (L) in either view. Select a Photon match for a 3D camera spawn, or pick Car view, select both stops and press Plan drive. A preset, coordinates or Use current position can replace the first search. Explicit searches send the query to photon.komoot.io. Route planning sends both coordinates to router.project-osrm.org. Both public services require connectivity and may be rate limited. The viewer rejects routes with a snap distance over 1 km at either end. The snapped start is the new URL origin. The destination label and step geometry transfer once via sessionStorage and disappear from storage when 3D starts. Reloading opens the ordinary camera.

Drive or Space follows the OSRM polyline automatically. Change the speed, pause to look around, press M for the remaining route and return to resume, or use Escape to exit to flight. Replay starts again after arrival. This is a simulation. Camera height uses terrain and mapped road decks. Lanes, stacked roads, tunnels, road closures and mismatches between the router and vector tiles can cause discrepancies. Distance uses the scene's local metre projection and is approximate over long trips.

work/driving.js handles search, route geometry and the map. work/build.py injects work/car.js into start3D in work/engine.js. Add node work/driving-test.cjs to the five existing suites. For live testing use 476 5th Ave New York to 350 5th Ave New York, selecting the Manhattan library and Empire State Building.

## Sloped roads

Roads and road bridge decks use fractional heights. In work/engine.js each road vertex averages the adjacent road samples, including across chunk boundaries. Detail instance codes 6–9 carry six corner heights for asphalt, gravel and their deck variants. Walking and work/car.js sample the same four triangles as WebGL. Block terrain and explicit voxel edits keep their existing geometry. Grades follow interpolated DEM and deck estimates. Coverage gaps, crossings and manually edited cells can still interrupt the slope. work/driving-test.cjs checks a 7% grade through a bridge and two chunk boundaries. Safari verified the uphill view on Taylor Street in San Francisco.

## Grand Canyon northbound crossing

At 36.06931, -112.10743 the viewer has left the bundled OSM window. The material functions in work/locations.js and the shaders in work/engine.js now use a geographic fade around the central canyon and the 2,165 m Visitor Center elevation for generated strata. The 2D map uses the same classification. The active tile center still determines flight limits and elevation streaming. Rock colors and tree placement are estimates.

When a custom spawn is inside the South Rim 3DEP footprint, work/wide.js transforms the local coordinates back to the lidar grid and keeps its separate edit keys. At the reported location the lidar elevation is approximately 1,518 m. Run node work/canyon-test.cjs to check the northbound crossing, successive windows, return to the rim, direct spawn and vegetation elsewhere.
