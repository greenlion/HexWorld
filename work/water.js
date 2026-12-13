// Project river cells onto nearby mapped centerlines. Keep cross-sections
// level and smooth the longitudinal profile over several DEM samples.
function riverProfile(items){
 const index=new Map(),reach=128;
 for(const f of items){
   if(f.area||f.tags.waterway!=='river')continue;
   const path=f.rings[0];
   for(let k=1;k<path.length;k++){
     const [x,z]=path[k-1],[u,v]=path[k],dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
     if(!len)continue;
     const n=ceil(len/16),levels=[];
     for(let l=0;l<=n;l++){
       const a=x+dx*l/n,b=z+dz*l/n;
       let sum=0;
       for(let m=-2;m<=2;m++)sum+=wideHeight(a+m*12*dx/len,b+m*12*dz/len);
       levels.push(sum/5)
     }
     const segment={x,z,dx,dz,len2:len*len,levels,n};
     for(let j=floor(min(z,v)/reach)-1;j<=floor(max(z,v)/reach)+1;j++)
     for(let i=floor(min(x,u)/reach)-1;i<=floor(max(x,u)/reach)+1;i++){
       const key=j*65536+i;
       if(!index.has(key))index.set(key,[]);
       index.get(key).push(segment)
     }
   }
 }
 return (x,z)=>{
   const list=index.get(floor(z/reach)*65536+floor(x/reach));
   if(!list)return;
   let best=reach*reach,level;
   for(const s of list){
     const a=x-s.x,b=z-s.z,t=clamp((a*s.dx+b*s.dz)/s.len2,0,1);
     const d=(a-t*s.dx)**2+(b-t*s.dz)**2;
     if(d>=best)continue;
     best=d;
     const k=min(s.n-1,floor(t*s.n));
     level=mix(s.levels[k],s.levels[k+1],t*s.n-k)
   }
   return level
 }
}
// Only mapped water is wet. Low inland land and dry washes stay exposed.
// A low envelope of nearby DEM samples reduces bank spill into river cells.
function waterLevel(f,x,z){
 if(f.ocean)return 0;
 if(f.tags.waterway==='river'){
   const level=osm?.riverLevel?.(x,z);
   if(level!==undefined)return round(level)
 }
 const h=wideHeight(x,z);
 if(f.tags.waterway==='stream')return round(h)-1;
 if(abs(h)<.5)return 0;
 return round(min(h,wideHeight(x-8,z),wideHeight(x+8,z),wideHeight(x,z-8),wideHeight(x,z+8)))
}

// A 20 m mask lets narrow channels cross the coarser horizon triangles.
// Preserve holes, including islands, with the same even-odd rule as near water.
const waterSize=4096,waterStep=20;
function waterMask(items,center){
 const mask=new Uint8Array(waterSize*waterSize);
 const project=([x,z])=>[(x-center.x)/waterStep+waterSize/2,(z-center.z)/waterStep+waterSize/2];
 for(const f of items){
   const rings=f.rings.map(r=>r.map(project));
   if(f.tags.area!=='yes'){
     const path=rings[0];
     for(let k=1;k<path.length;k++){
       const [x,y]=path[k-1],[u,v]=path[k],n=max(1,ceil(Math.hypot(u-x,v-y)*2));
       for(let j=0;j<=n;j++){
         const a=floor(mix(x,u,j/n)),b=floor(mix(y,v,j/n));
         if(a>=0&&b>=0&&a<waterSize&&b<waterSize)mask[b*waterSize+a]=160
       }
     }
     continue
   }
   const rows=new Map();
   for(const ring of rings)for(let k=1;k<ring.length;k++){
     const [x,y]=ring[k-1],[u,v]=ring[k];
     for(let j=max(0,ceil(min(y,v)-.5));j<min(waterSize,max(y,v)-.5);j++){
       if(!rows.has(j))rows.set(j,[]);
       rows.get(j).push(x+(u-x)*(j+.5-y)/(v-y))
     }
   }
   for(const [j,xs] of rows){
     xs.sort((a,b)=>a-b);
     for(let i=0;i+1<xs.length;i+=2){
       const a=max(0,ceil(xs[i]-.5)),b=min(waterSize,ceil(xs[i+1]-.5));
       if(b>a)mask.fill(f.tags.waterway==='ocean'?255:160,j*waterSize+a,j*waterSize+b)
     }
   }
 }
 return mask
}
async function horizonWater(center){
 const result=await fetchFeatures(center,true);
 if(!result.outside&&result.items.length)center.water=waterMask(result.items,center);
 center.waterReady=!result.failures
}

async function loadWater(){await horizonWater(area)}
function landscapeHeight(x,z){
 if(area.water){
   const i=floor((x-area.x)/waterStep)+waterSize/2,j=floor((z-area.z)/waterStep)+waterSize/2;
   if(area.water[clamp(j,0,waterSize-1)*waterSize+clamp(i,0,waterSize-1)]===255)return 0
 }
 return wideHeight(x,z)
}
