// Reproduce the northbound material change without relying on network tiles.
const assert=require('node:assert/strict'),fs=require('node:fs');
const code=fs.readFileSync('work/check3.js','utf8').split('window.onresize=resize')[0];
const target='?lat=36.06931&lon=-112.10743';
function viewer(search){
 const location={search},nodes={},localStorage={},window={addEventListener(){}};
 const innerWidth=1000,innerHeight=600,devicePixelRatio=1,requestAnimationFrame=()=>{};
 const gl=new Proxy({createProgram:()=>({})},{get:(o,k)=>o[k]||(()=>true)});
 const document={currentScript:{dataset:{lidar:'grid'}},body:{classList:{toggle(){},contains:()=>false}},
   getElementById(id){return nodes[id]??={getContext:()=>gl,style:{},classList:{toggle(){}}}},querySelectorAll:()=>[]};
 return eval(code.replace('render();requestAnimationFrame(frame)',`
 return (async()=>{
   const x=(-112.10743-lon)*mx,z=(lat-36.06931)*my;
   // The visitor center is high above this point. A moving reference
   // incorrectly classifies the same slope as plateau after a reload.
   const sample=(u,v)=>v>z+700?2164:1980;
   dem=regional=sample;refresh();
   elevationTiles=async()=>sample;
   fetchFeatures=async()=>({items:[],failures:0});
   horizonWater=async()=>{};
   const [i,j]=addr(x,z);
   const layers=()=>sections(i,j,1980);
   if(atRim){
     const before=layers();
     await followPosition(x,z);
     assert(!area.rim);
     assert.deepEqual(layers(),before,'Northbound crossing repainted rock');
     await followPosition(x,z-3500);
     assert.deepEqual(layers(),before);
     await followPosition(0,0);
     assert(area.rim);
     assert.deepEqual(layers(),before)
   }
   if(search===target||atRim){
     assert.equal(lidarId,'grid');
     lidar=(u,v)=>Math.abs(u-168.47)<.1&&Math.abs(v+1121.81)<.1?1517.8:NaN;
     assert.equal(wideHeight(x,z),1517.8);
     assert.equal(wideHeight(x,z-4000),1980);
     assert.equal(canyonCover(x,z-15000),1);
     assert.equal(canyonCover(x,z-50000),0);
     assert(layers()[0][2][0]>layers()[0][2][1]);
     for(let q=-128;q<128;q++)assert.equal(sections(i+q,j,1980).length,1);
   }else{
     assert(!lidarId);
     const rgb=sections(0,0,1980)[0][2];
     assert(rgb[1]>rgb[0],'Global vegetation should remain outside the canyon')
   }
 })()
 `)+ ';start3D()')
}
(async()=>{
 await viewer('');await viewer(target);await viewer('?lat=40.33169&lon=-78.92521');
 console.log('Northbound canyon crossing, return, direct spawn and non-canyon vegetation passed')
})().catch(e=>{console.error(e);process.exitCode=1})
