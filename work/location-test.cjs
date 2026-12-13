const assert=require('node:assert/strict'),fs=require('node:fs');
const code=fs.readFileSync('work/check3.js','utf8').split('function schedule(')[0];
function viewer(search,simulate){
 const location={search},document={currentScript:{dataset:{terrain:'aster',lidar:'grid'}},getElementById:()=>({getContext(){}})};
 const localStorage={southRimHex1:'[[1]]'},urls=[];
 async function pixels(url){
   urls.push(url);
   simulate?.(url);
   const [zoom,i,j]=url.replace('.png','').split('/').slice(-3).map(Number);
   assert(i>=0&&j>=0&&i<2**zoom&&j<2**zoom);
   const a=new Uint8Array(256*256*4);
   for(let k=0;k<a.length;k+=4){a[k]=127;a[k+1]=i===0?216:236}
   return a
 }
 return eval(code+'\n({requested,atRim,coordinates,spawnX,spawnZ,ops,storageKey,lidarId,backendSource,terrain,region,wideHeight,urls,canGrow})')
}
(async()=>{
 for(const bad of ['lat=&lon=1','lat=1','lat=91&lon=0','lat=0&lon=-181','lat=NaN&lon=12'])
   assert.equal(viewer('?'+bad).requested,null);
 const rim=viewer('?lat=36.058&lon=-112.13');
 assert(rim.atRim&&rim.spawnX<0&&rim.spawnZ>0);
 assert.equal(rim.lidarId,'grid');assert.equal(rim.ops.length,1);
 assert.equal(rim.coordinates(rim.spawnX,rim.spawnZ),'36.05800° N  112.13000° W');
 // One delayed local tile should not discard its successful neighbors.
 const siteQuery='?lat=43.006115&lon=-74.3759167';
 let first=true;
 const delayed=viewer(siteQuery,url=>{
   if(first){first=false;throw Object.assign(new Error('delayed'),{name:'TimeoutError'})}
 });
 await delayed.terrain();
 assert.equal(delayed.urls.length,new Set(delayed.urls).size+1);
 assert.equal(delayed.wideHeight(0,0),-20);
 const coarse=viewer(siteQuery,url=>{
   if(url.includes('/terrarium/9/'))throw Error('regional tile missing')
 });
 await coarse.region();
 assert(coarse.urls.some(url=>url.includes('/terrarium/8/')));
 assert.equal(coarse.wideHeight(0,-32000),-20);
 const v=viewer('?lat=0&lon=180');
 assert(!v.atRim&&!v.lidarId&&!v.backendSource&&!v.ops.length);
 assert.equal(v.storageKey('x'),viewer('?lat=0&lon=-180').storageKey('x'));
 assert.notEqual(v.storageKey('x'),viewer('?lat=0&lon=0').storageKey('x'));
 await v.region();await v.terrain();
 assert.equal(v.wideHeight(0,0),-30);
 assert.equal(v.wideHeight(-100,0),-20);assert.equal(v.wideHeight(100,0),-40);
 assert.match(v.coordinates(100,100),/S .*W$/);
 for(const latitude of [-84,84,-90,90]){
   const site=viewer('?lat='+latitude+'&lon=15');
   if(Math.abs(latitude)===90){
     await assert.rejects(site.terrain());assert.equal(site.urls.length,0);
     assert(Number.isFinite(site.wideHeight(0,0)))
   }else{
     await site.region();await site.terrain();
     assert(site.urls.length<60);assert.equal(site.wideHeight(40000,40000),-20)
   }
 }
 console.log('Location validation, local layers, edits, dateline, negative heights and polar fallback passed')
})().catch(e=>{console.error(e);process.exitCode=1})
