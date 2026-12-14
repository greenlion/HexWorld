// FEMA/ORNL USA Structures. Request public footprint geometry and a stable
// row id only. Use fixed squares so overlapping travel windows share downloads.
const usOutlineService='https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/USA_Structures_View/FeatureServer/0/query';
const outlineCache=new Map();
async function outlineSquare(x,z,size){
 const key=x+','+z;
 if(outlineCache.has(key))return outlineCache.get(key);
 const request=(async()=>{
   const box=[lon+x/mx,lat-(z+size)/my,lon+(x+size)/mx,lat-z/my].map(v=>v.toFixed(7));
   const url=usOutlineService+'?geometry='+box.join(',')+'&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&spatialRel=esriSpatialRelIntersects&returnGeometry=true&outFields=OBJECTID&geometryPrecision=7&f=json';
   const data=await (await get(url,40000)).json();
   if(!Array.isArray(data.features))throw Error('US footprint service unavailable');
   const items=[];
   for(const record of data.features){
     const id=record.attributes?.OBJECTID,paths=record.geometry?.rings;
     if(!Number.isSafeInteger(id)||!paths?.length)continue;
     const rings=paths.map(r=>r.map(([a,b])=>[(a-lon)*mx,(lat-b)*my]));
     if(rings[0].length<4)continue;
     items.push({id:'us/'+id,kind:'building',origin:'USA Structures',tags:{building:'yes'},rings})
   }
   return {items,partial:!!data.exceededTransferLimit}
 })();
 outlineCache.set(key,request);
 if(outlineCache.size>32)outlineCache.delete(outlineCache.keys().next().value);
 try{
   const data=await request;
   if(data.partial)outlineCache.delete(key);
   return data
 }catch(e){outlineCache.delete(key);throw e}
}
async function usFootprints(cx,cz,radius){
 const latitude=lat-cz/my,longitude=lon+cx/mx;
 if(latitude<24||latitude>50||longitude< -125||longitude> -66)return {items:[],missing:0};
 const size=1250,jobs=[],unique=new Map();
 for(let x=floor((cx-radius)/size)*size;x<cx+radius;x+=size)
 for(let z=floor((cz-radius)/size)*size;z<cz+radius;z+=size)jobs.push([x,z]);
 const distance=([x,z])=>Math.hypot(x+size/2-cx,z+size/2-cz);
 jobs.sort((a,b)=>distance(a)-distance(b));
 let missing=0;
 async function worker(){
   while(jobs.length){
     const [x,z]=jobs.shift();
     try{
       const data=await outlineSquare(x,z,size);
       if(data.partial)missing++;
       for(const f of data.items){
         const [a,b]=f.rings[0][0];
         if(max(abs(a-cx),abs(b-cz))<=radius)unique.set(f.id,f)
       }
     }catch(error){missing++;console.warn('US footprint square unavailable',error)}
   }
 }
 await Promise.all([worker(),worker(),worker()]);
 return {items:[...unique.values()],missing}
}
