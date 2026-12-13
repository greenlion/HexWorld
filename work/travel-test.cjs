// Exercise real controls, staging and tile selection with deterministic tile responses.
const assert=require('node:assert/strict'),fs=require('node:fs');
const location={search:'?lat=40.32268&lon=-78.91829'},nodes={},urls=[],localStorage={};
const gl=new Proxy({createProgram:()=>({})},{get:(o,k)=>o[k]||(()=>true)});
const document={body:{classList:{contains:()=>false,toggle(){}}},
 getElementById(id){return nodes[id]??={getContext:()=>gl,style:{},classList:{toggle(){}}}},
 querySelectorAll:()=>[]};
const window={addEventListener(){}},innerWidth=1000,innerHeight=600,devicePixelRatio=1,requestAnimationFrame=()=>{};
const image=new Uint8Array(4*256*256);
for(let k=0;k<image.length;k+=4){image[k]=129;image[k+1]=94}
async function fetch(url){
 urls.push(url);
 return {ok:true,json:async()=>({tiles:['https://tiles.openfreemap.org/{z}/{x}/{y}']}),
 arrayBuffer:async()=>new ArrayBuffer(0)}
}
const code=fs.readFileSync('work/check3.js','utf8').split('window.onresize=resize')[0];
eval(code.replace('render();requestAnimationFrame(frame)',`
return (async()=>{
 pixels=async url=>{urls.push(url);return image};
 // Blend at the same coordinates, without projecting heights along the edge.
 dem=(x,z)=>350+z*.01;regional=(x,z)=>345+z*.01;
 assert.equal(wideHeight(0,1800),368);
 assert.equal(wideHeight(0,1950),367);
 assert.equal(wideHeight(0,2100),366);
 assert.equal(wideHeight(0,2600),371);
 dem=regional=()=>350;refresh();
 previewTerrain=true;Y=415;render();
 assert.match($('coords3').textContent,/Ground 350 m · Camera 415 m/);
 assert.equal(chunks.size,0);
 finishPreview();assert(!previewTerrain&&dirty);
 X=-588;Z=-999;Y=414;yaw=0;
 keys.add('KeyW');move(.1);
 assert(Z< -1000);
 assert.match(coordinates(X,Z),/40.33170/);
 await followPosition(X,Z);
 assert.equal(area.z,-1001);
 assert.equal(Y,414);assert(keys.has('KeyW'));
 assert.equal(wideHeight(X,Z),350);
 const first=urls.length;
 for(let k=0;k<120;k++)move(1);
 await followPosition(X,Z);
 assert(area.z< -3500&&urls.length>first);
 assert.equal(Y,414);assert.equal(yaw,0);
 const [i,j]=addr(X,Z);
 log.push([i,j,345,0,false]);persist(log[0]);
 const saved=localStorage[storageKey('rimVolume2')];
 const stale=followPosition(5000,-5000);
 await followPosition(-40000,42000);await stale;
 assert.equal(area.x,-40000);assert.equal(area.z,42000);
 assert.equal(wideHeight(-40000,42000),350);
 const corner=ringData(256).xyz;
 assert.equal(corner[0],area.x-40960);assert.equal(corner[2],area.z-40960);
 await followPosition(X,Z);
 assert(!sections(i,j).some(([lo,hi])=>lo<=345&&hi>345));
 assert.equal(localStorage[storageKey('rimVolume2')],saved);
 keys.clear();X=999;Z=0;Y=351.72;walk=true;keys.add('KeyD');move(.5);
 assert(X>1000);
 mapToggle();
 drag=[0,0,cx,cy,true];canvas.onpointermove({clientX:-4000,clientY:-3000});
 assert(cx>3000&&cy>2000);drag=null;
 await followPosition(cx,cy);mapToggle();
 assert.equal(X,cx);assert.equal(Z,cy);
 assert.equal(Y,351.72);
 console.log('Johnstown north crossing, successive tile windows, stale loads, altitude, edits, walking and map travel passed')
})()
`)+ ';start3D()').catch(e=>{console.error(e);process.exitCode=1})
