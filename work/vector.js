// Read the Mapbox Vector Tile layers used by HexEarth. Length-delimited
// fields are views into the tile, so unused layers never need decoding.
const utf8=new TextDecoder();
function reader(bytes){
 let pos=0;
 function uint(){
   let value=0;
   for(let i=0;i<10&&pos<bytes.length;i++){
     const byte=bytes[pos++];
     value+=(byte&127)*2**(7*i);
     if(byte<128)return value
   }
   throw Error('Invalid vector tile integer')
 }
 function fields(visit){
   while(pos<bytes.length){
     const tag=uint(),wire=tag&7,id=tag>>3;
     if(!wire){visit(id,uint());continue}
     const size=wire===2?uint():wire===1?8:wire===5?4:-1;
     if(size<0||pos+size>bytes.length)throw Error('Invalid vector tile field');
     const part=bytes.subarray(pos,pos+size);pos+=size;
     visit(id,part)
   }
 }
 return {fields,uint,more:()=>pos<bytes.length}
}
const signed=n=>n%2?-(n+1)/2:n/2;
function tileValue(bytes){
 let answer;
 reader(bytes).fields((id,v)=>{
   if(id===1)answer=utf8.decode(v);
   else if(id===2||id===3){
     const view=new DataView(v.buffer,v.byteOffset,v.length);
     answer=id===2?view.getFloat32(0,true):view.getFloat64(0,true)
   }else answer=id===6?signed(v):v
 });
 return answer
}
function tilePaths(bytes,project){
 const paths=[],r=reader(bytes);
 let x=0,y=0,path;
 while(r.more()){
   const command=r.uint(),op=command%8,count=Math.floor(command/8);
   if(op===7&&path){path.push(path[0]);continue}
   if(op!==1&&op!==2)throw Error('Invalid vector geometry');
   for(let i=0;i<count;i++){
     if(op===1){path=[];paths.push(path)}
     x+=signed(r.uint());y+=signed(r.uint());path.push(project(x,y))
   }
 }
 return paths
}
function vectorItems(bytes,tx,ty,world,points=[],center={x:0,z:0},horizon=false){
 const items=[];
 const east=x=>((tx+x)*360/world-180-lon)*mx;
 const south=y=>(lat-Math.atan(Math.sinh(Math.PI*(1-2*(ty+y)/world)))*180/Math.PI)*my;
 // Each tile owns its interior. Clip the duplicated tile buffers at rasterization.
 const bounds={west:max(center.x-2050,east(0)),east:min(center.x+2050,east(1)),north:max(center.z-2050,south(0)),south:min(center.z+2050,south(1))};
 reader(bytes).fields((id,layer)=>{
   if(id!==3)return;
   let name,extent=4096;
   const keys=[],values=[],records=[];
   reader(layer).fields((key,v)=>{
     if(key===1)name=utf8.decode(v);
     if(key===2)records.push(v);
     if(key===3)keys.push(utf8.decode(v));
     if(key===4)values.push(tileValue(v));
     if(key===5)extent=v
   });
   if(name!=='water'&&name!=='waterway'&&(horizon||!['building','transportation','housenumber'].includes(name)))return;
   for(const record of records){
     let type,shape;
     const attrs=Object.create(null);
     reader(record).fields((key,v)=>{
       if(key===2){
         const r=reader(v);
         while(r.more())attrs[keys[r.uint()]]=values[r.uint()]
       }
       if(key===3)type=v;
       if(key===4)shape=v
     });
     if(!shape||attrs.brunnel==='tunnel'||attrs.indoor)continue;
     if(name==='housenumber'){
       if(type===1&&attrs.housenumber){
         for(const [[x,z]] of tilePaths(shape,(x,y)=>[east(x/extent),south(y/extent)])){
           if(x>=bounds.west&&x<bounds.east&&z>=bounds.north&&z<bounds.south)
             points.push({x,z,number:String(attrs.housenumber)})
         }
       }
       continue
     }
     const tags={},cls=attrs.class;
     let kind;
     if(name==='water'&&type===3){
       if(attrs.intermittent||cls==='swimming_pool')continue;
       kind='water';tags.area='yes';tags.waterway=cls||'water'
     }else if(name==='waterway'&&type===2){
       if(attrs.intermittent||!['river','canal','stream'].includes(cls)||horizon&&cls!=='river')continue;
       kind='water';tags.waterway=cls;
       if(attrs.name)tags.name=attrs.name
     }else if(name==='building'&&type===3){
       kind='building';tags.building='yes';
       tags.height=clamp(Number(attrs.render_height)||7,2,1000)
     }else if(name==='transportation'&&type===2){
       if(cls==='rail'||cls==='transit'){
         if(attrs.subclass==='subway')continue;
         kind='rail';tags.railway=attrs.subclass||'rail'
       }else if(['motorway','trunk','primary','secondary','tertiary','minor','service','track','path','raceway','busway','bus_guideway'].includes(cls)){
         kind=cls==='path'?'path':'road';tags.highway=attrs.subclass||cls
       }else continue;
       if(attrs.brunnel==='bridge')tags.bridge='yes';
       if(attrs.surface)tags.surface=attrs.surface
     }else continue;
     const paths=tilePaths(shape,(x,y)=>[east(x/extent),south(y/extent)]);
     // Separate polygon exteriors so each building gets its own foundation.
     let exterior;
     for(const path of paths){
       if(path.length<(type===3?4:2))continue;
       if(type===3){
         let area=0;
         for(let i=1;i<path.length;i++)area+=path[i-1][0]*path[i][1]-path[i][0]*path[i-1][1];
         if(area<0&&exterior){exterior.rings.push(path);continue}
       }
       exterior={kind,tags,rings:[path],bounds};
       items.push(exterior)
     }
   }
 });
 return items
}

let mapStatus='Loading map features',mapComplete=false;
async function globalFeatures(){
 mapStatus='Loading map features';
 try{applyMap(await fetchFeatures(area))}catch(error){
   mapStatus=osm?'OpenStreetMap · partial coverage':'Map features unavailable';
   throw error
 }
}
let vectorTemplate,templateExpires=0;
async function fetchFeatures(center,horizon=false){
 const latitude=lat-center.z/my;
 if(abs(latitude)>mercatorLimit)return {items:[],outside:true};
 if(Date.now()>=templateExpires){
   const metadata=await (await get('https://tiles.openfreemap.org/planet')).json();
   if(!metadata.tiles[0].startsWith('https://tiles.openfreemap.org/'))throw Error('Unexpected map provider');
   vectorTemplate=metadata.tiles[0];templateExpires=Date.now()+3600000
 }
 const template=vectorTemplate;
 const zoom=horizon?tileZoom(9,center):abs(latitude)>73?13:14,world=2**zoom;
 const radius=horizon?40960:2050;
 const tileX=x=>floor((lon+180+x/mx)*world/360);
 const tileY=y=>clamp(floor((1-Math.asinh(Math.tan((lat-y/my)*Math.PI/180))/Math.PI)*world/2),0,world-1);
 const jobs=[],items=[],points=[];
 for(let i=tileX(center.x-radius);i<=tileX(center.x+radius);i++)
 for(let j=tileY(center.z-radius);j<=tileY(center.z+radius);j++)jobs.push([i,j]);
 if(jobs.length>144)throw Error('Map window exceeds local projection');
 let failures=0;
 async function worker(){
   while(jobs.length){
     const [i,j]=jobs.shift();
     const url=template.replace('{z}',zoom).replace('{x}',(i%world+world)%world).replace('{y}',j);
     try{
       const bytes=await cachedTile(url,async()=>new Uint8Array(await (await get(url)).arrayBuffer()));
       for(const item of vectorItems(bytes,i,j,world,points,center,horizon))items.push(item)
     }catch(error){failures++;console.warn('Map tile',i,j,error)}
   }
 }
 await Promise.all(Array.from({length:4},worker));
 return {items,points,failures}
}
function applyMap({items,points,failures,outside}){
 if(outside){mapStatus='Outside map coverage';mapComplete=true;return}
 if(items.length||pointStadium(area)){
   features(items,points);
   mapStatus=failures?'OpenStreetMap · partial coverage':'OpenStreetMap'
 }else mapStatus=failures?(osm?'OpenStreetMap · partial coverage':'Map features unavailable'):'No mapped features nearby';
 mapComplete=!failures
}
