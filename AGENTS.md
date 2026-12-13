# HexEarth

Read HANDOFF.md first. Continue the existing South Rim browser prototype. Preserve the 2D map, the 3D default, long views, and the editable one-metre hexagonal terrain. Keep fallback imagery and terrain clearly identified. Distinguish real data, interpolated samples and generated detail.

Build with Python 3 from the repository root.

    python3 work/build.py
    node work/test-lod.cjs
    node work/region-test.cjs

No npm packages are required by these tests. The build reads outputs/South-Rim.html as a source template, work/engine.js and work/wide.js. Keep the template. Edit these sources or work/build.py and regenerate rim/dist/index.html, outputs/South-Rim-LOD-Fixed.html and work/check3.js. The Node tests mock WebGL. Verify shader compilation and actual browser rendering separately after graphics changes. Report the tests actually run and any limitations.
