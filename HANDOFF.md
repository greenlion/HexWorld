# HexEarth conversation handoff

This is a project summary, not a verbatim chat transcript.

## What Justin wants

Build a browser-based, destructible 3D environment based on real Earth data. Justin initially suggested octagons, then chose hexagonal prisms. Center the first map on the South Rim Grand Canyon Visitor Center at approximately 36.0592 N, 112.1093 W. Preserve the 2D editor as a map and prioritize first-person 3D and distant views. Use ASTER DEM and interpolate to 1 m, derive materials from imagery and terrain, place trees from public data and model OpenStreetMap buildings, roads, railways and waterways. The goal includes original game-style partial structural collapse. Justin expected a database for elevation and asked about PostGIS. No database deployment target was selected.

## Current state

Open outputs/South-Rim-LOD-Fixed.html in a WebGL 2 browser. WASD moves, drag looks around, F switches flight and walking, Q/E descend and ascend, Shift boosts, M toggles the map. Aim the crosshair and click to dig or build. Canyon panorama faces north. Browser storage is per origin and can vary for file URLs. Edits from older local files are not bundled. The 2D and 3D edits are separate.

JavaScript and WebGL 2, no package install needed for the viewer. Travel is limited to a central 2 km square. Near terrain uses 1 m hexes and 4 m hexes, then six stitched terrain grids from 8 to 256 m spacing with a haze cutoff around 39 km. Local sparse edits support cavities. Buildings have approximate walls and roofs. There is no structural collapse simulation yet.

The browser attempts AWS Terrarium, USGS NAIP aerial imagery and Overpass vector requests. It accepts a local uncompressed 3601 x 3601 ASTER N36W113 elevation TIFF. Live layers and real ASTER imports were not verified. Synthetic fallbacks are labeled. Forest placement is heuristic. ASTER samples are about 30 m apart. Interpolation cannot recover missing detail. No PostGIS backend exists yet.

## Verification and next work

The earlier South-Rim-LOD.html had a shader compile error from the GLSL reserved identifier patch. This package uses vegetationMix. All three programs linked in ANGLE and the Apple software renderer produced work/render.png using simulated terrain. The optional work/capture.cjs and work/compile.py replay that check using local VS Code ANGLE libraries on the original Mac. Run node work/capture.cjs before python3 work/compile.py outputs/South-Rim-LOD-Fixed.html. Those scripts generate temporary frame files. Browser integration, hardware performance and live data need testing.

Suggested first task is to run the build and tests, serve rim/dist on localhost, verify both viewpoints in a real browser, and report console and live layer errors. The previous session had network, local binding and browser automation restrictions. Check current permissions. Next investigate PostGIS Raster and GDAL ingestion, a tile API and caching, then vegetation and structural physics. Docker Compose, UTM 12N, Rust or C++ WASM and WebGPU were suggestions, not settled requirements. Keep the functioning renderer during that work.
