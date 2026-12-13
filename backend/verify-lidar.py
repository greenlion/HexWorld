"""Validate source elevations through HTTP and the actual JS hex sampler."""
import hashlib
import json
import subprocess
import sys
from osgeo import osr
import numpy as np
from lidar import mosaic, WEST, NORTH, HEIGHT, WIDTH, ROOT

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8126
grid = mosaic()
geo, utm = osr.SpatialReference(), osr.SpatialReference()
geo.ImportFromEPSG(4326)
geo.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
utm.ImportFromEPSG(26912)
project = osr.CoordinateTransformation(geo, utm)
points = [(0, 0), (-2466, 267), (-3280, 317), (-1032, 1880)]
points.extend((x, z) for x in np.linspace(-5680, 2000, 41) for z in np.linspace(-2000, 3250, 41))
world = [(-112.1093 + x / 90090, 36.0592 - z / 110960) for x, z in points]
uv = np.array(project.TransformPoints(world))
u, v = uv[:, 0] - WEST - .5, NORTH - uv[:, 1] - .5
assert u.min() >= 0 and u.max() < WIDTH-1 and v.min() >= 0 and v.max() < HEIGHT-1
i, j = u.astype(int), v.astype(int)
a, b = u-i, v-j
expected = ((grid[j, i]*(1-a)+grid[j, i+1]*a)*(1-b)
            + (grid[j+1, i]*(1-a)+grid[j+1, i+1]*a)*b)

test = r"""
const fs=require('node:fs'), assert=require('node:assert/strict'),crypto=require('node:crypto');
const {base,points}=JSON.parse(fs.readFileSync(0,'utf8'));
const localStorage={};
async function get(path){
 const response=await fetch(base+path);
 assert.equal(response.status,200);
 return response
}
(async()=>{
 const page=await (await get('/')).text();
 const id=page.match(/data-lidar="([a-f0-9]{64})"/)[1];
 const document={getElementById:()=>({getContext(){}}),currentScript:{dataset:{lidar:id}}};
 const code=fs.readFileSync('work/check3.js','utf8').split('function schedule(')[0];
 assert(page.includes(code),'Served page and local sampler differ');
 // Capture the exact row buffers before the sampler closes over them.
 let checksum=crypto.createHash('sha256');
 await eval(code.replace('function lidarSampler(rows){',
 'function lidarSampler(rows){for(let row of rows)checksum.update(row);')+`
 (async()=>{
   await loadLidar();
   assert(lidar);
   const digest=checksum.digest('hex');
   assert.equal(digest,lidarId);
   const values=points.map(([x,z])=>wideHeight(x,z));
   assert.equal(wideHeight(8000,0),backgroundHeight(8000,0));
   assert.equal(wideHeight(-5900,0),backgroundHeight(-5900,0));
   console.log(JSON.stringify({values,digest}));
 })()`);
})().catch(e=>{console.error(e);process.exitCode=1});
"""
payload = json.dumps(dict(base=f'http://127.0.0.1:{port}', points=points))
result = json.loads(subprocess.check_output(['node', '-e', test], cwd=ROOT, text=True, input=payload))
assert result['digest'] == hashlib.sha256(grid).hexdigest()
error = np.abs(expected-result['values'])
print(f"All {grid.size:,} source samples matched over HTTP. {len(points)} GDAL controls, "
      f"max difference {error.max():.6f} m. Visitor Center {expected[0]:.3f} m.")
assert error.max() < .01
