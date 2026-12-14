// Overture PMTiles v3. Read just the directories and z14 building tiles
// around the current window. No full archive download or remote scripts.
const buildingArchive='https://tiles.overturemaps.org/2026-11-18.0/buildings.pmtiles';
const buildingRanges=new Map();
async function buildingRange(start,n){
 if(!Number.isSafeInteger(start)||start<0||!(n>0&&n<=4*1024*1024))throw Error('Invalid building byte range');
 const key=start+':'+n;
 if(buildingRanges.has(key))return buildingRanges.get(key);
 const request=(async()=>{
   const r=await fetch(buildingArchive,{headers:{Range:'bytes='+start+'-'+(start+n-1)},signal:AbortSignal.timeout(20000)});
   if(r.status!==206||+r.headers.get('content-length')!==n){
     await r.body?.cancel();throw Error('Incomplete building range')
   }
   return new Uint8Array(await r.arrayBuffer())
 })();
 buildingRanges.set(key,request);
 if(buildingRanges.size>40)buildingRanges.delete(buildingRanges.keys().next().value);
 try{return await request}catch(e){buildingRanges.delete(key);throw e}
}
async function unzipBuilding(bytes){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Uint8Array(await new Response(stream).arrayBuffer())
}
async function buildingDirectory(data){
 const r=reader(await unzipBuilding(data)),n=r.uint(),entries=[];
 let id=0,end=0;
 for(let i=0;i<n;i++){id+=r.uint();entries.push({id})}
 for(const e of entries)e.count=r.uint();
 for(const e of entries)e.length=r.uint();
 for(const e of entries){const offset=r.uint();e.start=offset?offset-1:end;end=e.start+e.length}
 return entries
}
// Hilbert distance within zoom 14 plus the tile counts of lower zooms.
function buildingTileId(x,y){
 let id=(4**14-1)/3;
 for(let s=8192;s;s>>=1){
   const a=x&s?1:0,b=y&s?1:0;
   id+=s*s*((3*a)^b);
   if(!b){if(a){x=s-1-x;y=s-1-y}const t=x;x=y;y=t}
 }
 return id
}
async function buildingIndex(){
 const bytes=await buildingRange(0,16384),view=new DataView(bytes.buffer);
 if(utf8.decode(bytes.subarray(0,7))!=='PMTiles'||bytes[7]!==3||bytes[97]!==2||bytes[98]!==2||bytes[99]!==1||bytes[101]!==14)throw Error('Unknown building archive format');
 const int=k=>Number(view.getBigUint64(k,true));
 const root=await buildingDirectory(bytes.subarray(int(8),int(8)+int(16)));
 return {root,leaves:int(40),data:int(56)}
}
async function buildingTile(index,x,y){
 const id=buildingTileId((x%16384+16384)%16384,y);
 let entries=index.root;
 for(let depth=0;depth<4;depth++){
   let e;
   for(const item of entries){if(item.id>id)break;e=item}
   if(!e)return [];
   if(e.count){
     if(id>=e.id+e.count)return [];
     const bytes=await unzipBuilding(await buildingRange(index.data+e.start,e.length));
     return decodeBuildings(bytes,x,y)
   }
   entries=await buildingDirectory(await buildingRange(index.leaves+e.start,e.length))
 }
 throw Error('Too many PMTiles directories')
}
function decodeBuildings(bytes,tx,ty){
 const result=[];
 reader(bytes).fields((id,layer)=>{
   if(id!==3)return;
   const records=[],keys=[],values=[];
   let extent=4096,name;
   reader(layer).fields((k,v)=>{
     if(k===1)name=utf8.decode(v);
     if(k===2)records.push(v);
     if(k===3)keys.push(utf8.decode(v));
     if(k===4)values.push(v);
     if(k===5)extent=v
   });
   if(name!=='building')return;
   function project(x,y){
     return [((tx+x/extent)*360/16384-180-lon)*mx,(lat-Math.atan(Math.sinh(Math.PI*(1-2*(ty+y/extent)/16384)))*180/Math.PI)*my]
   }
   for(const record of records){
     const t=Object.create(null);
     let shape;
     reader(record).fields((k,v)=>{
       if(k===2){
         const r=reader(v);
         while(r.more()){
           const name=keys[r.uint()],value=values[r.uint()];
           if(['@geometry_source','id','height','num_floors','roof_shape','roof_height','is_underground','min_height'].includes(name))t[name]=tileValue(value)
         }
       }
       if(k===4)shape=v
     });
     if(!shape||t.is_underground||t.min_height>0)continue;
     const rings=tilePaths(shape,project);
     if(!rings.length||rings[0].length<4)continue;
     const tags={building:'yes'};
     if(t.height>2&&t.height<1000)tags.height=t.height;
     if(t.num_floors>0&&t.num_floors<300)tags['building:levels']=t.num_floors;
     if(t.roof_shape)tags['roof:shape']=t.roof_shape;
     if(t.roof_height>0)tags['roof:height']=t.roof_height;
     result.push({kind:'building',id:t.id,origin:t['@geometry_source']||'unknown',tags,rings})
   }
 });
 return result
}
// Cover the full 1 km camera square through the 800 m travel threshold.
const footprintRadius=1850;
async function supplementalFootprints(cx,cz){
 const [global,us]=await Promise.allSettled([
   overtureFootprints(cx,cz),usFootprints(cx,cz,footprintRadius)
 ]);
 return {items:[...(global.value?.items||[]),...(us.value?.items||[])],
   missing:(global.value?.missing??1)+(us.value?.missing??1)}
}
async function overtureFootprints(cx,cz){
 const lat0=lat-cz/my;
 if(typeof DecompressionStream==='undefined'||abs(lat0)>80)return {items:[],missing:1};
 const i=x=>floor((lon+x/mx+180)*16384/360);
 const j=z=>floor((1-Math.asinh(Math.tan((lat-z/my)*Math.PI/180))/Math.PI)*8192);
 const jobs=[],items=[],seen=new Set(),radius=footprintRadius;
 for(let x=i(cx-radius);x<=i(cx+radius);x++)for(let y=j(cz-radius);y<=j(cz+radius);y++)jobs.push([x,y]);
 jobs.sort((a,b)=>Math.hypot(a[0]-i(cx),a[1]-j(cz))-Math.hypot(b[0]-i(cx),b[1]-j(cz)));
 let missing=max(0,jobs.length-16);
 jobs.splice(16);
 const index=await buildingIndex();
 async function worker(){
   while(jobs.length){
     const [x,y]=jobs.shift();
     try{
       for(const f of await buildingTile(index,x,y)){
         if(!f.id||seen.has(f.id))continue;
         const [a,b]=f.rings[0][0];
         if(max(abs(a-cx),abs(b-cz))>radius)continue;
         seen.add(f.id);items.push(f)
       }
     }catch(error){missing++;console.warn('Supplemental building tile',error)}
   }
 }
 await Promise.all([worker(),worker(),worker()]);
 return {items,missing}
}
// Match the map's even-odd clipping at hex centres. Never replace a mapped
// building, road, bridge, railway or body of water with a candidate.
function missingFootprints(base,candidates){
 const occupied=new Set(),accepted=[];
 for(const f of candidates){
   dimensions(f);
   const {west,east,north,south}=f.extent;
   if(east-west>180||south-north>180||!Number.isFinite(east-west+south-north))continue;
   const cells=[];
   let conflict=false,fringe=0;
   for(let j=ceil(north/hexRow);j*hexRow<=south&&!conflict;j++){
     const z=j*hexRow,shift=(j&1)*.5,xs=[];
     for(const ring of f.rings)for(let k=1;k<ring.length;k++){
       const [x,y]=ring[k-1],[u,v]=ring[k];
       if((y>z)!==(v>z))xs.push(x+(z-y)*(u-x)/(v-y))
     }
     xs.sort((a,b)=>a-b);
     for(let k=1;k<xs.length;k+=2)for(let i=ceil(xs[k-1]-shift);i+shift<xs[k];i++){
       const key=j*67108864+i;
       const prior=base?.at(i,j);
       // A driveway or path may touch an eave. Preserve those mapped
       // cells but keep the rest of the footprint if the overlap is small.
       if(occupied.has(key)||base?.decks.has(j*16384+i)){conflict=true;break}
       if(prior){
         if(prior.kind==='path'||prior.kind==='parking'||prior.tags?.highway==='service'){fringe++;continue}
         conflict=true;break
       }
       cells.push(key)
     }
   }
   if(conflict||cells.length<12||fringe>cells.length*.12)continue;
   for(const key of cells)occupied.add(key);
   accepted.push(f)
 }
 return accepted
}
async function roofImagery(cx,cz){
 if(photo&&cx===0&&cz===0)return (x,z)=>max(abs(x),abs(z))<999?photo(x,z):null;
 const latitude=lat-cz/my,longitude=lon+cx/mx;
 if(latitude<24||latitude>50||longitude< -125||longitude> -66)return null;
 const box=[longitude-512/mx,latitude-512/my,longitude+512/mx,latitude+512/my];
 const pixels1m=await pixels('https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox='+box.join(',')+'&bboxSR=4326&imageSR=4326&adjustAspectRatio=false&size=1024,1024&format=jpg&f=image',1024);
 return (x,z)=>{
   const a=floor(x-cx+512),b=floor(z-cz+512);
   if(a<0||b<0||a>=1024||b>=1024)return null;
   const k=(b*1024+a)*4;
   return pixels1m.subarray(k,k+3)
 }
}
// Test a central ridge along both axes of a simple, mostly rectangular
// footprint. Require consistent roof-plane brightness contrast across the
// building. A single orthoimage cannot measure pitch or prove a gable.
function inferGable(f,sample){
 const shape=f.tags['roof:shape'],known=shape==='gabled'||shape==='gable';
 if((shape&&!known)||f.rings.length!==1||['roof','storage_tank'].includes(f.tags.building))return;
 const ring=f.rings[0];
 let length=0,c,s,area=0;
 for(let i=1;i<ring.length;i++){
   const [a,b]=ring[i-1],[x,z]=ring[i],d=Math.hypot(x-a,z-b);
   if(d>length){length=d;c=(x-a)/d;s=(z-b)/d}
   area+=a*z-b*x
 }
 if(length<3)return;
 function frame(c,s){
   let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity;
   for(const [x,z] of ring){
     const u=x*c+z*s,v=z*c-x*s;
     left=min(left,u);right=max(right,u);near=min(near,v);far=max(far,v)
   }
   const a=(left+right)/2,b=(near+far)/2;
   return {c,s,x:a*c-b*s,z:a*s+b*c,length:right-left,width:far-near}
 }
 let axis=frame(c,s);
 if(axis.width>axis.length)axis=frame(-s,c);
 if(axis.width<4||abs(area)<1.56*axis.width*axis.length)return;
 if(!known&&(axis.length>34||axis.width>18||f.height>12))return;
 function signal(g){
   if(!sample||g.width<6)return 0;
   let score=0,direction=0;
   for(let j=-3;j<=3;j++){
     const u=j*g.length*.1;
     function tone(k){
       const v=k*g.width;
       const a=sample(g.x+u*g.c-v*g.s,g.z+u*g.s+v*g.c);
       if(!a||a[1]>max(a[0],a[2])*1.16)return NaN;
       return a[0]*.3+a[1]*.59+a[2]*.11
     }
     const a=tone(-.3),b=tone(-.12),d=tone(.12),e=tone(.3);
     const edge=d-b,noise=abs(a-b)+abs(d-e);
     if(abs(edge)>max(12,noise)){
       direction+=Math.sign(edge);score+=abs(edge)
     }
   }
   return abs(direction)>=5?score:0
 }
 const cross=frame(-axis.s,axis.c),alongScore=signal(axis),crossScore=signal(cross);
 if(crossScore>alongScore||known&&f.tags['roof:orientation']==='across')axis=cross;
 const detected=max(alongScore,crossScore)>0;
 if(!known&&!detected&&(!f.origin||axis.length<axis.width*1.25||axis.width>14||f.height>8))return;
 const rise=clamp(Number(f.tags['roof:height'])||axis.width*.21,.6,4);
 return {...axis,rise,source:known?'mapped shape':detected?'aerial contrast estimate':'generated from footprint'}
}
// The South Rim window can be restored after travel. Keep its original
// map available so the user can always switch supplemental buildings off.
const enhancedMaps=new WeakMap();
let buildingJob;
// Fetch supplemental data alongside map tiles instead of starting only
// after the last water or elevation request has finished.
const pendingOutlines=new WeakMap(),readyOutlines=new WeakMap();
function prepareOutlines(center){
 if(!$('imageryBuildings')?.checked||abs(lat-center.z/my)>80||pendingOutlines.has(center))return;
 const x=center.rim?spawnX:center.x,z=center.rim?spawnZ:center.z;
 const pending=Promise.allSettled([
   supplementalFootprints(x,z),roofImagery(x,z).catch(()=>fallbackRoofTiles(x,z))
 ]);
 pendingOutlines.set(center,pending);
 pending.then(result=>{
   if(pendingOutlines.get(center)===pending)readyOutlines.set(center,result)
 })
}
function imageryBuildingStatus(){
 const state=buildingJob;
 if(!state||state.center!==area)return '';
 return ' '+state.message+' Supplemental footprints are from Overture Maps and US coverage from FEMA/ORNL. USGS/USDA aerial contrast can suggest nearby ridges in the contiguous US. Roof pitch and untagged heights are modeled.'
}
function requestImageryBuildings(previous){
 const control=$('imageryBuildings');
 if(!control||typeof control.checked!=='boolean')return;
 control.onchange=()=>{
   buildingJob=null;update()
 };
 const restored=enhancedMaps.get(osm);
 if(!control.checked){
   if(restored){osm=restored.base;window.layerChange?.()}
   buildingJob=null;return
 }
 if(restored){buildingJob=restored;return}
 if(destination||abs(lat-area.z/my)>80)return;
 if(loading){
   if(!area.rim)prepareOutlines(area);
   return
 }
 if(buildingJob?.center===area&&buildingJob.base===osm)return;
 const center=area,base=osm;
 const job=buildingJob={center,base,message:'Checking supplemental buildings…'};
 const x=center.rim?spawnX:center.x,z=center.rim?spawnZ:center.z;
 prepareOutlines(center);
 const pending=pendingOutlines.get(center);
 pendingOutlines.delete(center);
 const ready=previous&&readyOutlines.get(center);
 readyOutlines.delete(center);
 // Footprints use world coordinates. Copy shared records because features()
 // refits their elevations, and the South Rim map may still reference them.
 const overlap=[];
 if(previous&&(!ready||ready[0].status==='rejected'||ready[0].value.missing)){
   for(const f of previous.items){
     if(!f.origin||!f.height)continue;
     const [a,b]=f.rings[0][0];
     if(max(abs(a-x),abs(b-z))<=footprintRadius)overlap.push({...f})
   }
 }
 let visible=base;
 if(!ready&&overlap.length){
   const retained=missingFootprints(base,overlap);
   if(retained.length){
     features([...(base?.items||[]),...retained],base?.points);
     visible=osm;
     enhancedMaps.set(visible,job)
   }
 }
 function install([tiles,photo]){
   if(job!==buildingJob||area!==center||osm!==visible||!control.checked)return;
   const candidates=tiles.value?.items||[];
   const extra=missingFootprints(base,tiles.value?.missing===0?candidates:[...candidates,...overlap]);
   let count=0,detected=0;
   const list=[...(base?.items||[]),...extra].map(f=>{
     if(!f.height||abs(f.extent.west-x)>footprintRadius||abs(f.extent.north-z)>footprintRadius)return f;
     const gable=inferGable(f,photo.value);
     if(!gable)return f;
     count++;if(gable.source==='aerial contrast estimate')detected++;
     return {...f,gable}
   });
   const us=extra.filter(f=>f.origin==='USA Structures').length;
   job.message=(tiles.status==='rejected'?'Building data unavailable':extra.length+' additional footprints ('+(extra.length-us)+' Overture, '+us+' USA Structures)'+(tiles.value.missing?' · partial coverage':''))+' · '+count+' gables ('+detected+' suggested by aerial imagery).';
   if(count||extra.length){
     features(list,base?.points);
     enhancedMaps.set(osm,job)
   }
   else osm=base;
   if(!ready)update()
 }
 function failed(error){
   if(job!==buildingJob||area!==center)return;
   job.message='Supplemental buildings unavailable.';console.warn(error);
   $('layers').textContent+=' '+job.message
 }
 if(ready){
   try{install(ready)}catch(error){failed(error)}
 }else pending.then(install).catch(failed)
}

function roofOffset(g,x,z){
 return (z-g.z)*g.c-(x-g.x)*g.s
}
function roofRise(g,x,z){
 return g.rise*max(0,1-2*abs(roofOffset(g,x,z))/g.width)
}
