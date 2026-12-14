# South Rim map extract

[south-rim-osm.json](south-rim-osm.json) contains a local derivative of © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The [original XML map request](https://api.openstreetmap.org/api/0.6/map?bbox=-112.164,36.029,-112.086,36.079) covers the Visitor Center, village, South Entrance Road and railway. The extract is a snapshot from December 13, 2026. Some ways extend beyond the request bounds.

Each entry retains the OSM object ID, selected source tags, feature class and geometry in metres east and south of 36.0592° N, 112.1093° W. The projection matches the prototype. The converter keeps independently named buildings in a complex and preserves closed inner rings. It skips tunnels, culverts and abandoned tracks. This importer targets this local extract with closed multipolygon members. Review geometry and tests before applying it elsewhere.

To refresh, save the XML response outside the repository and run from the repository root.

```sh
python3 work/import-osm.py /path/to/south-rim.osm
python3 work/build.py
node work/test-lod.cjs
node work/region-test.cjs
```

The viewer rasterizes the geometry at one-metre hex centres. Widths use numeric width tags, lane counts or class defaults. Building heights use the height tag, then 3.3 metres per mapped storey, then a type-based estimate. Floors use the median sampled outline elevation. Windows, roofs, rail ties, bridge clearance, parapets and surface treatments are generated. Bridge endpoints follow the DEM. Each railway way in this extract has a 1,435 mm gauge tag. Intermittent streams appear as dry washes. The Data panel and Explore inspector explain the estimates and link to the source.

## Point Stadium, Johnstown, Pennsylvania

`point-stadium.json` contains WGS84 longitude/latitude rings from the
[venue](https://www.openstreetmap.org/way/227726015) and
[playing field](https://www.openstreetmap.org/way/227726069).
© OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
The stand layout and field markings are generated approximations informed
by USGS/USDA NAIP aerial imagery.
