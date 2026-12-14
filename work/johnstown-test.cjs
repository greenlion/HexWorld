const assert=require('node:assert/strict'),fs=require('node:fs');
const location={search:'?lat=40.3278&lon=-78.92475'},localStorage={},nodes={};
const innerWidth=900,innerHeight=600,devicePixelRatio=1,requestAnimationFrame=()=>{};
const gl=new Proxy({createProgram:()=>({})},{get:(o,k)=>o[k]||(()=>true)});
const document={getElementById:id=>nodes[id]??={style:{},getContext:()=>gl,classList:{toggle(){}}},
  body:{classList:{contains:()=>false,toggle(){}}},querySelectorAll:()=>[]};
const window={addEventListener(){}};
const code=fs.readFileSync('work/check3.js','utf8').split('window.onresize=resize')[0];
eval(code.replace('render();requestAnimationFrame(frame)',`
return (async()=>{
 features([]);
 const venue=osm.items.find(f=>f.kind==='stadium');
 assert.equal(mappedAt(venue.x+40,venue.z-20),venue);
 assert.equal(pointStadium({x:5000,z:0}),undefined);
 updateModels();
 assert(models.get(venue).parts.length>100);
 features([...osm.items]);
 assert.equal(osm.items.filter(f=>f.kind==='stadium').length,1);
 let requests=0;
 const rings=[[[0,0],[15,0],[15,10],[0,10],[0,0]].map(([x,z])=>[lon+x/mx,lat-z/my])];
 get=async url=>{
   requests++;
   assert(url.includes('outFields=OBJECTID'));
   return {json:async()=>({features:[{attributes:{OBJECTID:7},geometry:{rings}}]})}
 };
 const result=await usFootprints(0,0,100);
 assert.equal(result.missing,0);
 assert.equal(result.items.length,1);
 assert.equal(result.items[0].id,'us/7');
 await usFootprints(0,0,100);
 assert.equal(requests,4);
 const edge=kind=>({decks:new Map(),at:i=>i===0?{kind}:undefined});
 assert.equal(missingFootprints(edge('path'),result.items).length,1);
 assert.equal(missingFootprints(edge('road'),result.items).length,0);
 console.log('Point Stadium, US outline deduplication, cache and path overlap passed')
})()
`)+ ';start3D()').catch(e=>{console.error(e);process.exitCode=1})
