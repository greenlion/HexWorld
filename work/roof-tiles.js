// The National Map also publishes a cache of USDA/USGS orthoimagery.
// Zoom 16 has coarser samples than the preferred NAIP export. Sample
// on its native Web Mercator grid and leave missing cells unknown.
async function fallbackRoofTiles(cx,cz){
 const latitude=lat-cz/my,longitude=lon+cx/mx;
 if(latitude<24||latitude>50||longitude< -125||longitude> -66)return null;
 const n=65536;
 const u=x=>(lon+x/mx+180)*n/360;
 const v=z=>(1-Math.asinh(Math.tan((lat-z/my)*Math.PI/180))/Math.PI)*n/2;
 const left=floor(u(cx-512)),right=floor(u(cx+512));
 const north=floor(v(cz-512)),south=floor(v(cz+512));
 if((right-left+1)*(south-north+1)>16)return null;
 const jobs=[],tiles=new Map();
 for(let i=left;i<=right;i++)for(let j=north;j<=south;j++)jobs.push([i,j]);
 async function worker(){
   while(jobs.length){
     const [i,j]=jobs.shift();
     const url='https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/16/'+j+'/'+i;
     try{
       const rgba=await cachedTile(url,()=>pixels(url,256,10000));
       tiles.set(i+n*j,rgba)
     }catch(error){console.warn('Roof imagery tile unavailable',i,j,error)}
   }
 }
 await Promise.all([worker(),worker(),worker()]);
 if(!tiles.size)return null;
 return (x,z)=>{
   if(max(abs(x-cx),abs(z-cz))>512)return null;
   const a=u(x),b=v(z),data=tiles.get(floor(a)+n*floor(b));
   if(!data)return null;
   const k=((floor(b*256)&255)*256+(floor(a*256)&255))*4;
   return data[k+3]?data.subarray(k,k+3):null
 }
}
