// Point Stadium, Johnstown. OSM polygons use WGS84. Approximate field
// markings and stand lines use metres east/south of the NAIP image centre.
const stadiumWays=POINT_STADIUM_WAYS;
function inBoundary(path,x,z){
 let inside=false;
 for(let k=1;k<path.length;k++){
   const [a,b]=path[k-1],[u,v]=path[k];
   if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))inside=!inside
 }
 return inside
}
function pointStadium(center){
 const x=(-78.9253-lon)*mx,z=(lat-40.329)*my;
 if(abs(lat-center.z/my-40.329)>.03||max(abs(x-center.x),abs(z-center.z))>2020)return;
 const ring=id=>stadiumWays[id].map(([u,v])=>[(u-lon)*mx,(lat-v)*my]);
 const outline=ring(227726015),field=ring(227726069);
 return {kind:'stadium',id:'way/227726015',tags:{area:'yes',name:'Point Stadium',sport:'baseball'},
   x,z,rings:[outline],field,extent:{west:x-20,east:x+116,north:z-95,south:z+80}}
}
function stadiumSurface(f,x,z){
 if(!inBoundary(f.field,x,z))return [.56,.57,.54];
 const a=x-f.x-33.5,b=z-f.z+53;
 const u=.874*a+.486*b,v=.874*b-.486*a;
 const r=Math.hypot(u,v);
 const dirt=[.68,.32,.21];
 if(r<4.1||Math.hypot(u-13,v-13)<2.8||Math.hypot(u-27.4,v-27.4)<3.3||
    Math.hypot(u-27.4,v)<3||Math.hypot(u,v-27.4)<3)return dirt;
 if(u< -6||v< -6||r>119)return dirt;
 return floor(r/6)%2?[.18,.44,.26]:[.21,.48,.29]
}
// Exact outlines keep small buildings visible when a sampled overview hex
// is wider than a house. Only the unedited plan view uses this overlay.
function planOutlines(sx,sy){
 if(pitch!==1||step===1||ops.length||!osm)return;
 ctx.save();
 function trace(paths,color){
   ctx.beginPath();
   for(const ring of paths){
     for(let k=0;k<ring.length;k++){
       const [x,y]=ring[k];
       if(k===0)ctx.moveTo(sx(x),sy(y,0));else ctx.lineTo(sx(x),sy(y,0))
     }
     ctx.closePath()
   }
   ctx.fillStyle=color;ctx.fill('evenodd');ctx.strokeStyle='#1b3038';ctx.lineWidth=.8;ctx.stroke()
 }
 for(const f of osm.items){
   const b=f.extent;
   if(!b||sx(b.east)<0||sx(b.west)>W||sy(b.south,0)<0||sy(b.north,0)>H)continue;
   if(f.kind==='stadium'){
     trace(f.rings,'#bfbcb1');trace([f.field],'#338853');
     const base=[[33.5,-53],[57.45,-39.7],[44.15,-15.75],[20.2,-29.05]];
     trace([base.map(([x,y])=>[f.x+x,f.z+y])],'#c67753');
     ctx.textAlign='center';ctx.font='bold 12px system-ui';ctx.fillStyle='#102221';
     ctx.fillRect(sx(f.x+43)-49,sy(f.z+10,0)-10,98,20);
     ctx.fillStyle='white';ctx.fillText('Point Stadium',sx(f.x+43),sy(f.z+10,0)+4)
   }else if(f.height)trace(f.rings,'#a1bbc2')
 }
 ctx.restore()
}
