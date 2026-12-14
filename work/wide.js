// World positions and saved hexes stay relative to the original spawn.
// Only the loaded data window moves.
let area={x:0,z:0,rim:atRim};
const tileCache=new Map();
async function cachedTile(url,read){
 if(tileCache.has(url)){
   const value=tileCache.get(url);
   tileCache.delete(url);tileCache.set(url,value);
   return value
 }
 const value=await read();
 if(value.byteLength<=4194304){
   tileCache.set(url,value);
   if(tileCache.size>72)tileCache.delete(tileCache.keys().next().value)
 }
 return value
}
let regional=null;
// The DEM remains on the native EPSG:26912 grid. These local coefficients
// approximate GDAL's WGS84 -> UTM transform for our x/z-to-lon/lat convention.
// backend/verify-lidar.py checks the transform and all four camera extremes.
// A custom origin just beyond the bundled OSM area can still be inside
// the lidar footprint. Project its coordinates back onto the South Rim grid.
const lidarX=x=>atRim?x:east+x*(90090/mx);
const lidarZ=z=>atRim?z:south+z*(110960/my);
function lidarMargin(x,z){return Math.min(x+5680,2000-x,z+2000,3250-z)}
const lidarId=(atRim||lidarMargin(east,south)>=0)&&document.currentScript?.dataset?.lidar;
let lidar=null,manualDEM=false;
function lidarSampler(rows){
 function pixel(i,j){return rows[j>>8][(j&255)*8192+i]}
 function sample(x,z){
   const u=400094.32231274527+x*(.9997294595438635-5.92028512754e-10*x+1.141506889806e-7*z)
     +z*(-.01139311255704+1.26138422666e-9*z)-394128.5;
   const v=3993471.5-(3991083.8447308205+x*(-.01139106135847+5.7028233053e-8*x+1.08166761664e-9*z)
     +z*(-.99965990362013+7.2382600549e-10*z));
   if(u<0||v<0||u>=8191||v>=5887)return NaN;
   const i=floor(u),j=floor(v),a=u-i,b=v-j;
   return mix(mix(pixel(i,j),pixel(i+1,j),a),mix(pixel(i,j+1),pixel(i+1,j+1),a),b)
 }
 return sample
}
async function loadLidar(){
 const rows=new Array(23);
 let next=0;
 async function worker(){
   while(next<rows.length){
     const index=next++;
     const response=await get('/api/3dep/'+lidarId+'/'+index+'.f32');
     const data=await response.arrayBuffer();
     if(data.byteLength!==8192*256*4)throw Error('Incomplete USGS terrain strip');
     rows[index]=new Float32Array(data)
   }
 }
 await Promise.all(Array.from({length:4},worker));
 const sample=lidarSampler(rows);
 if(!(abs(sample(0,0)-2160)<160))throw Error('Invalid USGS Visitor Center sample');
 if(!manualDEM)lidar=sample
}
function wideHeight(x,z){
 if(lidar){
   const u=lidarX(x),v=lidarZ(z),margin=lidarMargin(u,v);
   if(margin<=-192)return backgroundHeight(x,z);
   const h=lidar(u,v);
   if(Number.isFinite(h)){
     // Blend only beyond the union of all possible one-metre block squares.
     if(margin<=0){
       const t=clamp(-margin/192,0,1);
       return mix(h,backgroundHeight(x,z),t*t*(3-2*t))
     }
     return h
   }
 }
 return backgroundHeight(x,z)
}
function backgroundHeight(x,z){
 let d=max(abs(x),abs(z));
 if(!area.rim){
   const dx=x-area.x,dz=z-area.z;
   d=max(abs(dx),abs(dz));
   if(!dem)return (regional||demo)(x,z);
   // Blend only where both DEMs cover the actual sample position. The old
   // transition smeared the 2.1 km edge out over the next 900 metres.
   if(!regional&&d>2100)return dem(area.x+dx*2100/d,area.z+dz*2100/d);
   if(!regional||d<=1800)return dem(x,z);
   if(d>=2100)return regional(x,z);
   const t=(d-1800)/300;
   return mix(dem(x,z),regional(x,z),t*t*(3-2*t))
 }
 if(d<=1000)return height(x,z);
 let far;
 if(regional)far=regional(x,z);
 else{
   let north=-z+1000*sin(x/4300)+420*sin(x/1620);
   let basin=clamp(min((north-340)/5400,(17900-north)/6200),0,1);
   let crags=135*sin(x/890+z/510)+94*cos(z/434-x/340)+68*sin(z/215+x/206)+27*cos(z/83+x/96);
   let plateau=2160+240*sin(north/9300)+88*sin(x/3100+z/2600)+65*sin(z/1080);
   far=plateau-basin*(1340+crags*1.45)+crags*.32;
 }
 if(aster){
   let edge=min((lon+113)*mx+x,(-112-lon)*mx-x,(37-lat)*my+z,(lat-36)*my-z);
   if(edge>0){let a=dem(x,z);if(a>0&&a<5000){if(edge>=600)return a;far=mix(far,a,edge/600)}}
 }
 if(d>=1900)return far;
 let u=(d-1000)/900;return mix(height(x*1000/d,z*1000/d),far,u*u*(3-2*u))
}
// Keep continuous pixel indices across the dateline. Only wrap network URLs.
const mercatorLimit=85.05112878;
function tileZoom(base,center=area){
 return base+min(0,floor(Math.log2(max(.08,2*cos((lat-center.z/my)*Math.PI/180)))))
}
async function elevationTiles(base,radius,center=area){
 if(abs(lat-center.z/my)+radius/my>mercatorLimit)throw Error('Outside Mercator coverage');
 const zoom=tileZoom(base,center),world=2**zoom,n=world*256;
 const tx=x=>(lon+x/mx+180)*n/360-.5;
 const ty=z=>(1-Math.asinh(Math.tan((lat-z/my)*Math.PI/180))/Math.PI)*n/2-.5;
 const left=floor((tx(center.x-radius)-1)/256),right=floor((tx(center.x+radius)+1)/256);
 const top=max(0,floor((ty(center.z-radius)-1)/256)),bottom=min(world-1,floor((ty(center.z+radius)+1)/256));
 const width=right-left+1,tiles=[],jobs=[];
 for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
   const url='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+zoom+'/'+((i%world+world)%world)+'/'+j+'.png';
   jobs.push(cachedTile(url,async()=>{
     try{return await pixels(url,256)}
     catch(error){
       if(error.name!=='TimeoutError'&&error.name!=='AbortError'&&error.name!=='TypeError')throw error;
       return pixels(url,256)
     }
   }).then(data=>tiles[(j-top)*width+i-left]=data))
 }
 await Promise.all(jobs);
 const lookup=grid(width*256,(bottom-top+1)*256,(i,j)=>{
   const data=tiles[(j>>8)*width+(i>>8)],k=4*((j&255)*256+(i&255));
   return data[k]*256+data[k+1]+data[k+2]/256-32768
 });
 const sample=(x,z)=>lookup(tx(x)-left*256,ty(z)-top*256);
 sample.zoom=zoom;
 const h=sample(center.x,center.z);
 if(!(h>=-11000&&h<=9000)||center.rim&&abs(h-2160)>=(base===9?300:160))throw Error('Invalid elevation');
 return sample
}
async function terrain(){
 const sample=await elevationTiles(13,atRim?1010:2110);
 if(!aster)dem=atRim?(x,y)=>sample(clamp(x,-1000,1000),clamp(y,-1000,1000)):sample
}
async function horizonTerrain(center){
 try{return await elevationTiles(9,41200,center)}
 catch(error){
   if(center.rim||abs(lat-center.z/my)+41200/my>mercatorLimit)throw error;
   // A coarser real DEM is preferable to stretching the last near sample.
   return elevationTiles(8,41200,center)
 }
}
async function region(){regional=await horizonTerrain(area)}

// On slow GPUs the first few million hex faces can stall image decoding
// past the download deadline. Draw the inexpensive rings while loading.
let previewTerrain=false;
function finishPreview(){
 if(!previewTerrain)return;
 previewTerrain=false;
 window.redrawLabels?.()
}
function beginLoads(jobs){
 const tasks=jobs.map(job=>job().catch(e=>console.warn(job.name,e)).finally(()=>{
   loading--;update();if(!loading)followPosition(focusX,focusZ)
 }));
 if(previewTerrain){
   const timeout=setTimeout(finishPreview,6000);
   Promise.allSettled([...tasks.filter((_,i)=>jobs[i]===terrain||jobs[i]===region),pendingOutlines.get(area)]).then(()=>{
     clearTimeout(timeout);finishPreview()
   })
 }
}

// Only the Python viewer sets this attribute. Static and file builds stay offline-capable.
const backendSource=atRim&&document.currentScript?.dataset?.terrain;
async function postgisTerrain(){
 const response=await get('/api/elevation/ASTGTMV003_N36W113_dem.tif');
 if(response.headers.get('X-Terrain-Source')!==backendSource)throw Error('Elevation source changed. Reload the viewer.');
 const sample=readDEM(await response.arrayBuffer());
 if(aster)return; // A manually selected file takes precedence even during a request.
 dem=sample;
 aster=backendSource==='fixture'?'Synthetic PostGIS test':'ASTER GDEM V3 · PostGIS';
}
