// Offline fixture. Exercise compiled source, including browser fallback and
// turning imagery off after the original map has been restored from travel.
const assert=require('node:assert/strict'),fs=require('node:fs');
const location={search:'?lat=43.006115&lon=-74.3759167'},localStorage={},nodes={};
const innerWidth=900,innerHeight=600,devicePixelRatio=1,requestAnimationFrame=()=>{};
const gl=new Proxy({createProgram:()=>({})},{get:(o,k)=>o[k]||(()=>true)});
const document={getElementById:id=>nodes[id]??={style:{},getContext:()=>gl,classList:{toggle(){}}},
  body:{classList:{contains:()=>false,toggle(){}}},querySelectorAll:()=>[]};
const window={addEventListener(){}};
const code=fs.readFileSync('work/check3.js','utf8').split('window.onresize=resize')[0];
eval(code.replace('render();requestAnimationFrame(frame)',`
return (async()=>{
 const plane=(x,z)=>z<4?[90,90,90]:[170,170,170];
 const house=x=>({kind:'building',rings:[[[x,0],[x+16,0],[x+16,8],[x,8],[x,0]]],tags:{building:'yes'}});
 const original=house(0),candidate={...house(20),origin:'Microsoft ML Buildings',id:'test'};
 features([original],[{x:3,z:2,number:'9'}]);
 const base=osm,center=area;
 assert.equal(inferGable(original,()=>[90,90,90]),undefined);
 assert.equal(inferGable({...original,tags:{'roof:shape':'flat'}},plane),undefined);
 const extra=missingFootprints(base,[house(1),candidate,house(22)]);
 assert.deepEqual(extra,[candidate]);
 assert.equal(inferGable(candidate,null).source,'generated from footprint');
 assert.equal(buildingTileId(0,0),(4**14-1)/3);
 assert.equal(buildingTileId(16383,0),(4**14-1)/3+4**14-1);
 let reads=0;
 supplementalFootprints=async()=>({items:[candidate,house(1)],missing:0});
 roofImagery=async()=>{throw Error('NAIP unavailable')};
 fallbackRoofTiles=async()=>{reads++;return plane};
 const control=$('imageryBuildings');
 control.checked=true;
 requestImageryBuildings();
 await new Promise(r=>setImmediate(r));
 assert.equal(reads,1);
 assert.equal(osm.items.length,2);
 assert.equal(osm.labels.length,1);
 const f=mappedAt(5,2);
 assert.equal(f.origin,undefined);
 assert.equal(f.gable.source,'aerial contrast estimate');
 assert.equal(mappedAt(25,2).origin,candidate.origin);
 const enhanced=osm;
 updateModels();
 const eave=f.floor+f.height;
 assert(Math.abs(ground(7,4)-eave-f.gable.rise)<.001);
 assert(ground(7,1)<ground(7,4));
 assert(contact(7,4,eave+.4,eave+.5));
 assert(!contact(7,4,eave+4,eave+4.1));
 const panels=models.get(f).parts.filter(p=>p.gable);
 assert(panels.length>=2);
 for(const panel of panels){
   const offsets=panel.p.map(v=>roofOffset(panel.gable,...v));
   assert(min(...offsets)>=-.001||max(...offsets)<=.001);
 }
 const [vertices]=mesh(panels);
 assert(vertices.every(Number.isFinite));
 assert(vertices.some((value,i)=>i%7===1&&value>eave+1));
 area={x:1200,z:0,rim:false};osm=undefined;
 requestImageryBuildings();
 area=center;osm=enhanced;
 requestImageryBuildings();
 control.checked=false;control.onchange();
 await new Promise(r=>setImmediate(r));
 assert.equal(osm,base);
 assert.equal(mappedAt(25,2),undefined);
 assert(!mappedAt(5,2).gable);
 console.log('Footprint overlap, original map restoration, aerial ridge inference, roof clipping and collision passed')
})()
`)+ ';start3D()').catch(e=>{console.error(e);process.exitCode=1})
