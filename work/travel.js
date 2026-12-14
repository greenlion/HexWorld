// Keep the current scene live while the next DEM, horizon and vector window
// load. A new request supersedes a stale one after a long pan or a teleport.
let destination=null,rimLayers=null,focusX=spawnX,focusZ=spawnZ;
function distanceTo(center,x,z){return max(abs(x-center.x),abs(z-center.z))}
function followPosition(x,z,force=false){
 focusX=x;focusZ=z;
 if(loading)return;
 const home=atRim&&x>=rimLimits.west&&x<=rimLimits.east&&z>=rimLimits.north&&z<=rimLimits.south;
 if(home){
   if(destination){destination=null;update()}
   if(!area.rim){
     ({area,dem,regional,osm}=rimLayers);
     rimLayers=null;
     update()
   }
   return
 }
 const distance=distanceTo(area,x,z);
 if(!force&&!area.rim&&distance<800){
   if(destination&&distanceTo(destination,x,z)>distance){destination=null;update()}
   return
 }
 if(!force&&destination&&distanceTo(destination,x,z)<800)return;
 const next={x:round(x),z:round(z),rim:false};
 // Wait for pointer release during a map drag, which can cover kilometres
 // in one gesture. Flight and walking start requests immediately.
 if(drag)return;
 destination=next;
 update();
 return loadArea(next)
}
async function loadArea(next){
 prepareOutlines(next);
 const [near,far,roads]=await Promise.allSettled([
   elevationTiles(13,2110,next),horizonTerrain(next),fetchFeatures(next),horizonWater(next)
 ]);
 if(destination!==next)return;
 destination=null;
 if(area.rim)rimLayers={area,dem,regional,osm};
 const previous=osm;
 area=next;
 dem=near.value;
 regional=far.value;
 osm=null;
 applyMap(roads.value||{items:[],failures:1});
 // Stage the overlap before update() exposes the new map to either renderer.
 requestImageryBuildings(previous);
 update()
}
