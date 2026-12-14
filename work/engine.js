function start3D(){
const screen=$('world'),gl=screen.getContext('webgl2',{antialias:true,alpha:false});
if(!gl)throw Error('WebGL 2 unavailable');
function program(vertex,fragment){
 const p=gl.createProgram();
 for(let [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
 let sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+src);gl.compileShader(sh);
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p
}
const sky=program(`
out vec2 uv;
void main(){uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(uv,1.,1.);}`,`
in vec2 uv;out vec4 color;uniform mat3 basis;uniform float aspect;
void main(){vec3 d=normalize(basis*vec3(uv.x*aspect,uv.y,1.52));float v=clamp(d.y,0.,1.);
vec3 c=mix(vec3(1.,.867,.718),vec3(.23,.56,.805),pow(v,.49));
float s=max(dot(d,normalize(vec3(-.55,.39,-1.))),0.);
color=vec4(c+vec3(1.,.85,.55)*(.26*pow(s,18.)+.55*pow(s,460.)+smoothstep(.9995,.9997,s)),1.);}`);
// Keep full hexagons through the entire camera square. A small collar covers
// the jagged perimeter where the distant surface takes over.
const halfSpan=1000,chunkSize=64;
const land=program(`
layout(location=0) in vec4 columnData;
layout(location=1) in vec4 pigment;
layout(location=2) in vec2 shape;
uniform mat3 basis;uniform vec3 eye;uniform float aspect;
uniform bool surface;uniform vec2 gridOrigin;
out vec3 world;out vec3 tint;out float dist;flat out float side;flat out float kind;out vec2 local;
void main(){
 // Packed surface instances use a six vertex strip for either a top
 // or one exposed wall. Complex volumes retain their closed geometry.
 int id=gl_VertexID,face=id/6,k=id%6;
 bool wall,high;
 int n;
 vec2 origin=columnData.xy;
 float width=1.;
 if(surface){
   origin+=gridOrigin;
   int code=int(pigment.w);
   face=code/4-1;
   wall=face>=0;
   high=!wall||(id%2==1);
   n=wall?face+min(id/2,1):int[6](0,1,5,2,4,3)[id];
   origin+=vec2(float(int(origin.y)&1)*.5,origin.y*(.86602540378-1.));
   kind=code%4==3?5.:float(code%4);
 }else{
   wall=face<6;
   high=wall?(k==1||k==2||k==4):id<48;
   n=wall?(face+((k==2||k==4||k==5)?1:0)):int[12](0,1,2,0,2,3,0,3,4,0,4,5)[id%12];
   width=high?shape.y:shape.x;
   kind=pigment.w;
 }
 const vec2 corners[6]=vec2[6](vec2(.5,.288675135),vec2(0.,.577350269),vec2(-.5,.288675135),
   vec2(-.5,-.288675135),vec2(0.,-.577350269),vec2(.5,-.288675135));
 local=corners[n%6];
 // Road instances reuse the detail layout for six shared elevations.
 // Codes 6/7 are asphalt/gravel and 8/9 are their bridge equivalents.
 float elevation=high?columnData.w:columnData.z;
 vec3 rgb=pigment.rgb;
 if(!surface&&kind>=6.){
   width=1.;
   float top=float[6](columnData.w,pigment.x,pigment.y,pigment.z,shape.x,shape.y)[n%6];
   elevation=high?top:(kind>=8.?top-1.:columnData.z);
   rgb=mod(kind,2.)==0.?vec3(.31,.32,.33):vec3(.55,.48,.38);
   kind=2.;
 }
 vec2 h=origin+local*width;
 world=vec3(h.x,elevation,h.y);
 vec3 rel=world-eye;vec3 v=rel*basis;dist=length(rel);
 gl_Position=vec4(v.x*1.52/aspect,v.y*1.52,v.z*1.0000022-.14,v.z);
 side=wall?1.:0.;
 float light=wall?.68+.31*cos(float(face)*1.04719755+2.65):(high?1.:.47);
 tint=kind==2.5?rgb:rgb*(surface?light/255.:light);
}`,`
in vec3 world;in vec3 tint;in float dist;flat in float side;flat in float kind;in vec2 local;
uniform vec3 eye;uniform vec2 center;uniform float span;uniform float datum;uniform vec2 canyonOrigin,canyonScale;out vec4 color;
float grain(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec2 sep=abs(world.xz-center);
 float extent=max(sep.x,sep.y);
 if(extent>span+4.)discard;
 vec3 c=tint;
 // Track geometry follows the OSM segment tangent. The two steel
 // strips and cross ties are generated detail at the mapped gauge.
 if(kind==2.5){
   vec2 axis=vec2(cos(tint.x),sin(tint.x));
   float crossTrack=tint.y+dot(local,vec2(-axis.y,axis.x));
   float along=tint.z+dot(local,axis);
   c=vec3(.33,.30,.27);
   if(side<.5){
     if(abs(crossTrack)<1.28&&fract(along/.8)<.32)c=vec3(.22,.155,.105);
     float rail=abs(abs(crossTrack)-.7175);
     c=mix(c,vec3(.74,.75,.74),1.-smoothstep(.045,.065+fwidth(rail)*.45,rail));
   }
 }
 if(kind==0.&&side>.5){
 float t=datum-world.y;
 c=mix(vec3(.74,.353,.217),vec3(.97,.70,.44),.5+.5*sin(t*.215+sin(t*.53)))*(.56+.55*tint.r);
 vec2 offset=(world.xz-canyonOrigin)*canyonScale;
 c=mix(c,tint*.82,smoothstep(.49,1.,dot(offset,offset)));
 c*=.92+.08*cos(t*3.14159);}
 if(kind==1.&&side>.5&&mod(world.y,4.)>1.8&&mod(world.x+world.z,4.)<2.7)c=vec3(.16,.285,.325);
 if(kind<3.){
 float edge=max(abs(local.x),abs(local.y)*.8660254+abs(local.x)*.5);
 if(side<.5)c*=1.-.16*smoothstep(.466,.5,edge)*(1.-smoothstep(13.,60.,dist));
 c*=.945+.11*grain(floor(world*9.));
 }
 // View-dependent glints on the water surface. Keep still frames idle.
 if(kind==5.){
   vec2 p=world.xz;
   float ripple=sin(2.9*p.y+1.1*sin(p.x*1.7)+sin(p.y*.6))*.55+
                sin(p.x*1.5-p.y*4.1+sin(p.x*.54))*.45;
   float grazing=1.-clamp(abs(world.y-eye.y)/max(dist,.1),0.,1.);
   c=mix(tint,vec3(.39,.73,.81),.42*grazing);
   c+=vec3(.42,.49,.51)*smoothstep(.8,1.,ripple)*(1.-smoothstep(40.,310.,dist));
   c*=.97+.03*sin(p.x*.18+p.y*.36);
   if(side>.5)c*=.73;
 }
 float fog=1.-exp(-dist*.000036);
 color=vec4(mix(c,vec3(.99,.848,.725),fog),1.);
}`);
// Stationary, concentric grids. Odd vertices along a fine outer edge lie
// exactly on the next coarser edge; camera movement never resamples the DEM.
const levels=[8,16,32,64,128,256],radius=160;
const landscape=program(`
layout(location=0) in vec3 pos;
uniform mat3 basis;uniform vec3 eye;uniform float aspect;
out vec3 loc;
void main(){
 loc=pos;
 vec3 v=(pos-eye)*basis;
 gl_Position=vec4(v.x*1.52/aspect,v.y*1.52,v.z*1.0000022-.14,v.z);
}`,`
in vec3 loc;
uniform sampler2D waterMap;
uniform vec2 mapCenter;
uniform float datum;uniform vec2 canyonOrigin,canyonScale;uniform vec3 eye;uniform vec2 center;uniform float span;out vec4 color;
void main(){
 vec2 sep=abs(loc.xz-center);
 if(max(sep.x,sep.y)<span)discard;
 vec3 N=normalize(cross(dFdx(loc),dFdy(loc)));
 if(N.y<0.)N=-N;
 float d=length(loc-eye),depth=datum-loc.y;
 float layers=.5+.5*sin(depth*.041+.7*sin(depth*.019));
 vec3 rock=mix(vec3(.63,.296,.197),vec3(.94,.64,.426),layers);
 float cover=smoothstep(.8,.995,N.y)*(1.-smoothstep(18.,170.,depth));
 float vegetationMix=.5+.25*sin(loc.x*.012+loc.z*.017)+.25*cos(loc.z*.021);
 vec3 base=mix(rock,mix(vec3(.36,.405,.239),vec3(.72,.59,.389),vegetationMix),cover);
 vec2 offset=(loc.xz-canyonOrigin)*canyonScale;
 float outside=smoothstep(.49,1.,dot(offset,offset));
 if(outside>0.){
   float green=smoothstep(.65,.99,N.y)*(1.-smoothstep(1800.,3200.,loc.y));
   base=mix(base,mix(vec3(.47,.46,.44),vec3(.29,.41,.23),green)*(.9+.2*vegetationMix),outside);
 }
 float lit=.46+.63*max(0.,dot(N,normalize(vec3(-.6,.78,-.43))));
 vec3 c=base*lit;
 float wet=texture(waterMap,(loc.xz-mapCenter)/81920.+.5).r;
 vec3 waterColor=mix(vec3(.12,.51,.63),vec3(.16,.45,.59),smoothstep(.7,.95,wet));
 c=mix(c,waterColor,smoothstep(.16,.54,wet));
 float haze=1.-exp(-d*.000036);
 c=mix(c,vec3(.84,.783,.75),haze);
 c=mix(c,vec3(1.,.867,.718),smoothstep(30000.,39000.,d));
 color=vec4(c,1.);
}`);
const waterTexture=gl.createTexture();
let lastMask=null;
function bindWater(){
 gl.bindTexture(gl.TEXTURE_2D,waterTexture);
 if(lastMask===area.water)return;
 lastMask=area.water;
 const n=lastMask?waterSize:1;
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,n,n,0,gl.RED,gl.UNSIGNED_BYTE,lastMask||new Uint8Array(1));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
}
let rings=[];
function ringData(step){
 let n=radius*2+1,xyz=new Float32Array(n*n*3),indices=new Uint32Array(24*radius*radius),count=0;
 for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
   let m=max(abs(i),abs(j)),idx=(j+radius)*n+i+radius,x=area.x+i*step,z=area.z+j*step;
   if(step>8&&m<radius/2)continue;
   let y;
   if(abs(i)===radius&&(j&1))y=(landscapeHeight(x,z-step)+landscapeHeight(x,z+step))*.5;
   else if(abs(j)===radius&&(i&1))y=(landscapeHeight(x-step,z)+landscapeHeight(x+step,z))*.5;
   else y=landscapeHeight(x,z);
   xyz[idx*3]=x;xyz[idx*3+1]=y;xyz[idx*3+2]=z;
   if(i===radius||j===radius||step>8&&max(abs(i+.5),abs(j+.5))<radius/2)continue;
   indices[count++]=idx;indices[count++]=idx+n;indices[count++]=idx+1;
   indices[count++]=idx+1;indices[count++]=idx+n;indices[count++]=idx+n+1
 }
 return {xyz,indices:indices.subarray(0,count)}
}
function clearRings(){
 for(let {vao,v,e} of rings){gl.deleteVertexArray(vao);gl.deleteBuffer(v);gl.deleteBuffer(e)}
 rings=[]
}
function buildRings(){
 for(let step of levels){
   let {xyz,indices}=ringData(step),vao=gl.createVertexArray(),v=gl.createBuffer(),e=gl.createBuffer();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,xyz,gl.STATIC_DRAW);
   gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);gl.enableVertexAttribArray(0);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
   rings.push({vao,v,e,count:indices.length,step})
 }
}

gl.enable(gl.DEPTH_TEST);
const row=Math.sqrt(.75),keys=new Set(),chunks=new Map(),edits=new Map(),unit=1;
let X,Y,Z,yaw,tilt,walk=false,vy=0,anchorX,anchorZ,tool=0,log=[],last=0,lastFrame=0,active=true,dirty=true;
try{log=JSON.parse(localStorage[storageKey('rimVolume2')]||'[]')}catch{}
function rebuildEdits(){
 edits.clear();
 for(let edit of log){let [i,j,b,r]=edit;
 for(let m=-ceil(r/row);m<=ceil(r/row);m++)for(let n=-r-1;n<=r+1;n++){
 let dx=n+((j+m)&1)*.5-(j&1)*.5,dd=r*r-dx*dx-.75*m*m;if(dd<0)continue;
 let key=(j+m)*67108864+i+n;if(!edits.has(key))edits.set(key,[]);
 let d=floor(sqrt(dd));edits.get(key).push([b-d,b+d+1,edit[4]])
 }}
 $('back3').disabled=!log.length
}
function addr(x,z){
 let j=round(z/row),best=99,a;
 for(let k=j-1;k<=j+1;k++){let u=x-(k&1)*.5,i=round(u),d=(u-i)**2+(z-k*row)**2;if(d<best){best=d;a=[i,k]}}
 return a
}
// BUILDINGS
function sections(i,j,h=soil(i,j)){
 let x=i+(j&1)*.5,z=j*row,key=j*16384+i;
 const f=osm?.at(i,j),deck=osm?.decks.get(key);
 let a=hash(round(x*2),round(z*2)),canyon=canyonCell(x,z),cliff=canyon&&h<rimElevation-32;
 let rgb=photo&&max(abs(x),abs(z))<=1000&&photo(x,z),forest=rgb?rgb[1]>rgb[0]*.94&&rgb[1]>rgb[2]*1.05&&rgb[0]<135:!cliff&&sin(x/78)+sin(z/71)+a>-.2;
 let base=rgb?rgb.map(c=>.12+.85*c/255):forest?[.59,.55,.33]:[.86,.685,.455];
 if(!canyon){
   forest=canGrow(h)&&sin(x/78)+sin(z/71)+a>-.2;
   base=canGrow(h)?(forest?[.34,.46,.26]:[.55,.56,.35]):[.49,.48,.46]
 }else if(cliff)base=[[.69,.32,.22],[.84,.48,.31],[.93,.68,.47],[.71,.38,.26]][floor(abs(h-rimElevation)/29)%4];
 if(f)base=f.kind==='stadium'?stadiumSurface(f,x,z):f.rgb;
 let list=[[-16000,h,base.map(c=>c*(.91+a*.15)),f?.wet?5:f?2:0]];
 if(deck){
   const top=deckTop(deck);
   list.push([top-1,top,deck.f.rgb,2]);
   if(deck.edge&&deck.f.kind!=='rail')list.push([top,top+1,[.68,.65,.59],2,.45,.45])
 }
 if((deck?.f||f)?.kind==='rail'){
   const track=osm.tracks.get(key),top=deck?deckTop(deck):track.grade;
   list.push([deck?top:h,top+.12,track.detail,2.5])
 }
 if(f?.height&&!models.has(f)&&!f.damage){
   const odd=j&1,roof=f.tags.building==='roof',tank=f.tags.building==='storage_tank';
   const wall=osm.at(i-1,j)!==f||osm.at(i+1,j)!==f||
     osm.at(i+odd,j-1)!==f||osm.at(i+odd-1,j-1)!==f||
     osm.at(i+odd,j+1)!==f||osm.at(i+odd-1,j+1)!==f;
   if(wall&&(!roof||(i+j)%5===0))list.push([h,h+f.height-1,tank?[.61,.61,.56]:[.85,.68,.48],tank?2:1]);
   list.push([h+f.height-1,h+f.height,tank?[.73,.72,.68]:[.29,.405,.411],2]);
 }else if(!deck&&!f&&forest&&a<.016&&!cliff){
 let t=4+floor(hash(i+5,j)*5);
 list.push([h,h+2,[.37,.235,.144],3,.43,.35],[h+1,h+t*.78,[.165,.32,.21],4,3.7,.25],[h+t*.42,h+t,[.24,.405,.259],4,2.8,.06])
 }
 for(let [lo,hi,add] of edits.get(j*67108864+i)||[]){
 let next=[];for(let seg of list){let [l,u,...mat]=seg;if(l>=hi||u<=lo)next.push(seg);else{
 if(l<lo)next.push([l,lo,...mat]);if(u>hi)next.push([hi,u,...mat])}}
 if(add)next.push([lo,hi,[.82,.51,.338],2]);list=next
 }
 return list
}
let datum=round(wideHeight(area.x,area.z));
// The halo includes adjacent chunks so each wall is emitted once, even
// when the lower neighbour is outside the current view.
const stride=chunkSize+2,heights=new Int16Array(stride*stride);
const packed=new ArrayBuffer(chunkSize*chunkSize*7*12);
const coords=new Int16Array(packed),colors=new Uint8ClampedArray(packed);
const offsets=[[stride,stride-1,-1,-1-stride,-stride,1],
               [stride+1,stride,-1,-stride,1-stride,1]];
// Each corner belongs to three cells. Average only road samples, so the
// adjacent block terrain cannot pull the pavement back to integer heights.
const grades=new Float64Array(stride*stride);
function roadGrade(i,j,h){
 const deck=osm?.decks.get(j*16384+i);
 if(deck)return deck.f.kind==='road'?deckTop(deck):NaN;
 return osm?.at(i,j)?.kind==='road'?(h??soil(i,j)):NaN
}
function roadCorners(i,j,k,grade){
 const sides=offsets[j&1],values=[];
 for(const off of sides){
   const dj=round(off/stride);
   values.push(k===null?roadGrade(i+off-dj*stride,j+dj):grades[k+off])
 }
 return values.map((a,n)=>{
   const b=values[(n+5)%6];
   return (grade+(isNaN(a)?0:a)+(isNaN(b)?0:b))/(1+Number(!isNaN(a))+Number(!isNaN(b)))
 })
}
const roadVertices=[[.5,row/3],[0,2*row/3],[-.5,row/3],[-.5,-row/3],[0,-2*row/3],[.5,-row/3]];
// Match the four top triangles emitted by the land vertex shader.
function pavement(x,z,i,j){
 const grade=roadGrade(i,j);
 if(!Number.isFinite(grade)||edits.has(j*67108864+i))return;
 const heights=roadCorners(i,j,null,grade),[a,b]=roadVertices[0];
 const dx=x-i-(j&1)*.5-a,dz=z-j*row-b;
 for(let n=1;n<5;n++){
   const [u,v]=roadVertices[n],[p,q]=roadVertices[n+1];
   const det=(u-a)*(q-b)-(v-b)*(p-a);
   const s=(dx*(q-b)-dz*(p-a))/det,t=((u-a)*dz-(v-b)*dx)/det;
   if(s>=-1e-7&&t>=-1e-7&&s+t<=1.0000001)return heights[0]*(1-s-t)+heights[n]*s+heights[n+1]*t
 }
 return grade
}
function upload(data,surface){
 const vao=gl.createVertexArray(),b=gl.createBuffer();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 const bytes=surface?12:40;
 for(let k=0;k<(surface?2:3);k++){
   gl.enableVertexAttribArray(k);
   gl.vertexAttribPointer(k,k===2?2:4,surface?(k?gl.UNSIGNED_BYTE:gl.SHORT):gl.FLOAT,false,bytes,k*(surface?8:16));
   gl.vertexAttribDivisor(k,1)
 }
 return {vao,b,surface,count:data.byteLength/bytes}
}
function make(chunk){
 const {i0,j0}=chunk,detail=[];
 let count=0,low=Infinity,high=-Infinity;
 for(let j=j0-1,k=0;j<=j0+chunkSize;j++)
 for(let i=i0-1;i<=i0+chunkSize;i++,k++){
   const h=soil(i,j);
   grades[k]=roadGrade(i,j,h);
   // Extend exposed terrain walls below the sloping edge.
   heights[k]=Number.isFinite(grades[k])&&!osm.decks.has(j*16384+i)?floor(h)-1:h
 }
 function face(i,j,l,u,c,code){
   let p=count++*6;
   coords[p]=i-area.x;coords[p+1]=j-round(area.z/row);coords[p+2]=l;coords[p+3]=u;
   p=p*2+8;
   colors[p]=c[0]*255;colors[p+1]=c[1]*255;colors[p+2]=c[2]*255;colors[p+3]=code
 }
 for(let j=j0;j<j0+chunkSize;j++)for(let i=i0;i<i0+chunkSize;i++){
   const k=(j-j0+1)*stride+i-i0+1,h=heights[k],key=j*67108864+i;
   const road=Number.isFinite(grades[k]),bridge=road&&osm.decks.has(j*16384+i);
   const list=sections(i,j,road&&!bridge?grades[k]:h);
   let bottom=h,complex=edits.has(key);
   for(let off of offsets[j&1]){
     bottom=min(bottom,heights[k+off]);
     if(edits.size){
       let dj=round(off/stride),di=off-dj*stride;
       for(let op of edits.get(key+dj*67108864+di)||[]){bottom=min(bottom,op[0]);complex=true}
     }
   }
   for(let [l,u,c,t,w=1,v=1] of list){
     if(road&&!edits.has(key)&&t===2&&(bridge?u===grades[k]&&l===u-1:l===-16000)){
       const corners=roadCorners(i,j,k,grades[k]);
       const base=bridge?min(...corners)-1:min(bottom,...corners)-1;
       const code=(bridge?8:6)+(mappedAt(i+.5*(j&1),j*row).paint==='gravel'?1:0);
       low=min(low,base);high=max(high,...corners);
       detail.push(i+(j&1)*.5,j*row,base,corners[0],corners[1],corners[2],corners[3],code,corners[4],corners[5]);
       continue
     }
     if(l===-16000){
       if(!complex){
         const packedKind=t===5?3:t;
         face(i,j,h,h,c,packedKind);
         if(bottom<h)for(let f=0;f<6;f++){
           let neighbour=heights[k+offsets[j&1][f]];
           if(neighbour<h)face(i,j,neighbour,h,c,packedKind+4*(f+1))
         }
         low=min(low,bottom);high=max(high,h);continue
       }
       l=min(u,bottom)-1
     }
     low=min(low,l);high=max(high,u);
     detail.push(i+(j&1)*.5,j*row,l,u,...c,t,w,v)
   }
 }
 chunk.low=low;chunk.high=high;
 chunk.parts=[upload(new Uint8Array(packed,0,count*12),true)];
 if(detail.length)chunk.parts.push(upload(new Float32Array(detail),false))
}
function remove(id){
 for(let {vao,b} of chunks.get(id).parts||[]){gl.deleteBuffer(b);gl.deleteVertexArray(vao)}
 chunks.delete(id)
}
function refresh(edit){
 if(!edit)clearRings();
 for(let [id,{i0,j0}] of chunks){
   // Changes can expose a face in the adjacent chunk.
   if(edit){
     let [i,j,,r]=edit,pad=ceil(r/row)+2;
     if(i+pad<i0||j+pad<j0||i-pad>=i0+chunkSize||j-pad>=j0+chunkSize)continue
   }
   remove(id)
 }
 anchorX=Infinity;datum=round(wideHeight(area.x,area.z));dirty=true
}
function stream(){
 if(!rings.length)buildRings();
 if(abs(X-anchorX)<8&&abs(Z-anchorZ)<8)return;
 anchorX=X;anchorZ=Z;
 const r=halfSpan+16,w=chunkSize,h=w*row;
 const left=floor((X-r)/w),right=floor((X+r)/w),north=floor((Z-r)/h),south=floor((Z+r)/h);
 for(let [id,{a,b}] of chunks)if(a<left||a>right||b<north||b>south)remove(id);
 for(let a=left;a<=right;a++)for(let b=north;b<=south;b++){
   const id=a+','+b;
   if(!chunks.has(id))chunks.set(id,{a,b,i0:a*w,j0:b*w,x:(a+.5)*w,z:(b+.5)*h})
 }
}
// A chunk outside a frustum plane cannot contribute any pixels. Before
// the first upload use only planes independent of unknown height.
function visible(chunk,planes){
 const dx=chunk.x-X,dz=chunk.z-Z,pad=chunkSize/2+3;
 if(max(abs(dx),abs(dz))>halfSpan+4+pad)return false;
 for(let [x,y,z] of planes){
   if(!chunk.parts&&abs(y)>1e-9)continue;
   let dy=chunk.parts?(y>0?chunk.high:chunk.low)-Y:0;
   if(x*dx+y*dy+z*dz+pad*(abs(x)+abs(z))<0)return false
 }
 return true
}
function drawBlocks(basis,aspect){
 let planes=[];
 for(let axis of [0,3])for(let sign of [-1,1]){
   planes.push([0,1,2].map(k=>basis[6+k]*(axis?1:aspect)+sign*1.52*basis[axis+k]))
 }
 // Horizontal wedge also works when looking slightly up or down.
 const forward=1.52*cos(tilt)-abs(sin(tilt));
 if(forward>0)for(let sign of [-1,1])planes.push([aspect*sin(yaw)+sign*forward*cos(yaw),0,-aspect*cos(yaw)+sign*forward*sin(yaw)]);
 const batches=[[],[]];
 for(let chunk of chunks.values()){
   if(!visible(chunk,planes))continue;
   if(!chunk.parts)make(chunk);
   if(visible(chunk,planes))for(let part of chunk.parts)batches[+part.surface].push(part)
 }
 for(let surface of [1,0]){
   gl.uniform1i(gl.getUniformLocation(land,'surface'),surface);
   for(let part of batches[surface]){
     gl.bindVertexArray(part.vao);
     gl.drawArraysInstanced(surface?gl.TRIANGLE_STRIP:gl.TRIANGLES,0,surface?6:60,part.count)
   }
 }
}
function ground(x,z,limit=Infinity,terrainLimit=limit){
 let [i,j]=addr(x,z),h=-Infinity;
 const paved=pavement(x,z,i,j);
 if(paved!==undefined&&paved<=terrainLimit)return paved;
 for(const [f,m] of models)if(closeTo(f,x,z,1))
   for(const p of m.parts)if(p.y<=limit&&containsPart(p,x,z)){
     const top=partTop(p,x,z);
     if(top<=limit)h=max(h,top)
   }
 for(let [l,u,c,t] of sections(i,j))if((t<3||t===5)&&u<=terrainLimit)h=max(h,u);return h
}
function hit(range=74){
 let prev;
 const [ex,ey,ez]=viewpoint();
 for(let t=.18;t<range;t+=.085){
 let x=ex+t*sin(yaw)*cos(tilt),y=ey+t*sin(tilt),z=ez-t*cos(yaw)*cos(tilt),[i,j]=addr(x,z);
 let target=[i,j,floor(y)];const part=contact(x,z,y,y+.001);
 if(part){
   if(tool===1&&part.pick)target=[...addr(...part.pick),floor(part.gable?part.y:y)];
   return [target,prev]
 }
 if(sections(i,j).some(([l,u])=>y>=l&&y<u))return [target,prev];prev=target
 }
}
function persist(edit){
 try{localStorage[storageKey('rimVolume2')]=JSON.stringify(log)}catch{$('note3').textContent='Session only'}
 rebuildEdits();refresh(edit);rebuildModels(edit===log.at(-1))
}
function edit(){
 let ray=hit(),p=ray?.[tool===2?1:0];
 if(!p){$('note3').textContent='Move within 74 m and aim at a surface';return}
 let r=+$('size3').value;
 if(tool===2&&Math.hypot(p[0]+.5*(p[1]&1)-X,p[1]*row-Z,p[2]-Y)<r+1.8){$('note3').textContent='Step back to build';return}
 log.push([...p,r,tool===2]);persist(log.at(-1));$('note3').textContent=log.length+' edits · Saved locally'
}
// Keep a selected viewpoint at its intended height above the local surface
// while terrain loads. Once the user moves, preserve free flight.
let presetAltitude=null;
const stadiumView=placeName==='Point Stadium';
function place(x,z,alt,angle,pitch){
 presetAltitude=alt;
 X=x;Z=z;updateModels();Y=ground(X,Z)+alt;yaw=angle;tilt=pitch;vy=0;walk=alt<2;dirty=true;sync()
}
function sync(){$('fly3').textContent=walk?'Walk':'Fly';$('fly3').title=walk?'Switch to flight':'Switch to walking';$('note3').textContent=walk?'Third person · WASD move · Space jump · Drag to look':'WASD fly · Q / E down / up · Shift boost · Click to inspect'}
function toggle(){presetAltitude=null;walk=!walk;if(walk)Y=ground(X,Z)+1.72;vy=0;sync();dirty=true}
function move(dt){
 let k=a=>+keys.has(a),f=k('KeyW')-k('KeyS'),r=k('KeyD')-k('KeyA'),v=k('KeyE')-k('KeyQ'),speed=dt*(walk?5:22)*(k('ShiftLeft')||k('ShiftRight')?3:1);
 if(walkingNow&&(!walk||!f&&!r)){walkingNow=false;dirty=true}
 if(!f&&!r&&!v&&(!walk||(!vy&&!k('Space')&&abs(Y-ground(X,Z,Y-1.38,Y-.66)-1.72)<.001)))return;
 presetAltitude=null;
 let nx=X+speed*(f*sin(yaw)+r*cos(yaw)),nz=Z+speed*(-f*cos(yaw)+r*sin(yaw));
 if(walk){
 let blocked=sections(...addr(nx,nz)).some(([lo,hi,,t])=>(t<3||t===5)&&lo<Y+.08&&hi>Y-.66);
 if(!blocked){
   const steps=max(1,ceil(Math.hypot(nx-X,nz-Z)/.11)),dx=(nx-X)/steps,dz=(nz-Z)/steps;
   for(let i=0;i<steps;i++){
     if(contact(X+dx,Z+dz,Y-1.38,Y+.04,.12))break;
     X+=dx;Z+=dz;walkingNow=true;stridePhase+=Math.hypot(dx,dz)*2.8;
     const foot=ground(X,Z,Y-1.38,Y-.66);
     if(foot>Y-1.72)Y=foot+1.72
   }
 }
 let g=ground(X,Z,Y-1.38,Y-.66)+1.72;if(k('Space')&&Y<=g+.01)vy=6;
 vy-=17*dt;if(vy>0&&contact(X,Z,Y+.03,Y+.08+vy*dt))vy=0;Y=max(g,Y+vy*dt);if(Y===g)vy=0
 }else{X=nx;Z=nz;Y=clamp(Y+v*speed,datum-810,datum+3200)}
 dirty=true
}
function render(){
 followPosition(X,Z);
 updateModels();const eye=viewpoint(),[ex,ey,ez]=eye;
 if(previewTerrain){if(!rings.length)buildRings()}else stream();
 let a=sin(yaw),b=cos(yaw),c=cos(tilt),d=sin(tilt),basis=[b,0,a,-a*d,c,b*d,a*c,d,-b*c];
 gl.viewport(0,0,screen.width,screen.height);gl.clear(gl.DEPTH_BUFFER_BIT);
 for(let p of [sky,land,landscape]){
 let u=name=>gl.getUniformLocation(p,name);gl.useProgram(p);gl.uniformMatrix3fv(u('basis'),false,basis);gl.uniform1f(u('aspect'),screen.width/screen.height);
 if(p===sky){gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLES,0,3);continue}
 gl.enable(gl.DEPTH_TEST);gl.uniform3f(u('eye'),...eye);gl.uniform2f(u('center'),X,Z);gl.uniform1f(u('span'),previewTerrain?0:halfSpan);gl.uniform1f(u('datum'),rimElevation);
 gl.uniform2f(u('canyonOrigin'),canyonX,canyonZ);gl.uniform2f(u('canyonScale'),canyonScaleX,canyonScaleZ);
 if(p===landscape){
   bindWater();gl.uniform2f(u('mapCenter'),area.x,area.z);
   for(let ring of rings){gl.bindVertexArray(ring.vao);gl.drawElements(gl.TRIANGLES,ring.count,gl.UNSIGNED_INT,0)}
   continue
 }
 gl.uniform2f(u('gridOrigin'),area.x,round(area.z/row));
 if(!previewTerrain)drawBlocks(basis,screen.width/screen.height)
 }
 if(!previewTerrain)drawArchitecture(eye,basis);
 drawAddresses($('roofs3'),(x,y,z)=>{
   if(max(abs(x-X),abs(z-Z))<=halfSpan)return projectRoof(basis,x-ex,y-ey,z-ez,innerWidth,innerHeight)
 },({x,z,f})=>!f.damage&&roofVisible(ex,ey,ez,x-ex,mappedRoofTop(f,x,z)+1-ey,z-ez));
 localImagery(X,Z);
 $('coords3').textContent=coordinates(X,Z)+'\nGround '+round(wideHeight(X,Z))+' m · Camera '+round(ey)+' m';
 $('bearing').textContent=['N','NE','E','SE','S','SW','W','NW'][(round(yaw*4/Math.PI)%8+8)%8]+'  '+String((round(yaw*180/Math.PI)%360+360)%360).padStart(3,'0')+'°';
 dirty=false
}
function frame(t){let dtCar=(t-last)/1000,dt=min(.05,dtCar);last=t;if(active){advanceFailure(dt);if(journey)advanceCar(min(.25,dtCar));else move(dt);if(dirty)render()}requestAnimationFrame(frame)}
function size(){let d=min(1.5,devicePixelRatio);screen.width=round(innerWidth*d);screen.height=round(innerHeight*d);dirty=true}
window.addEventListener('resize',size);
let pointer;
screen.onpointerdown=e=>{pointer=[e.clientX,e.clientY,0];screen.setPointerCapture(e.pointerId)};
screen.onpointermove=e=>{if(!pointer)return;let dx=e.clientX-pointer[0],dy=e.clientY-pointer[1];pointer=[e.clientX,e.clientY,pointer[2]+abs(dx)+abs(dy)];yaw+=dx*.004;tilt=clamp(tilt-dy*.004,-1.55,1.55);dirty=true};
screen.onpointerup=e=>{
 if(pointer&&pointer[2]<5){
   if(tool)edit();
   else{
     const aim=hit(350)?.[0];
     const f=aim&&mappedAt(aim[0]+(aim[1]&1)*.5,aim[1]*row);
     showFeature($('note3'),f)
   }
 }
 pointer=null
};screen.onpointercancel=()=>pointer=null;
screen.onwheel=e=>{e.preventDefault();if(!walk&&!journey){presetAltitude=null;Y=clamp(Y-e.deltaY*.09,datum-810,datum+3200);dirty=true}};
window.redrawLabels=()=>{dirty=true};
window.stopMovement=()=>{keys.clear();playCar(false)};
window.addEventListener('keydown',e=>{if(e.target.tagName==='SELECT'||e.metaKey||e.ctrlKey)return;
if(e.code==='KeyM'){if(!e.repeat)mapToggle();return}
if(!active)return;
if(journey){
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)playCar(!journey.playing)}
 if(e.code==='Escape')exitCar();
 return
}
keys.add(e.code);if(e.code==='Space')e.preventDefault();if(!e.repeat){if(e.code==='KeyF')toggle();if(e.code==='Space'&&!walk&&tool)edit();if(/^Digit[123]$/.test(e.code))choose(+e.key-1)}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
let tools=[...document.querySelectorAll('#actions button.mode')];
function choose(i){tool=i;tools.forEach((b,n)=>b.classList.toggle('on',i===n));sync();if(i)$('note3').textContent='Aim with the crosshair · Click to '+(i===1?'remove':'place')+' · Drag to look'}
tools.forEach((b,n)=>b.onclick=()=>choose(n));
$('back3').onclick=()=>{persist(log.pop());sync()};
$('fly3').onclick=toggle;
$('go').onchange=e=>{let n=+e.target.value;if(n===8||!atRim){
   place(spawnX,spawnZ,n===1?1.72:n===3?560:stadiumView?97:65,0,n===1?0:n===3?-1.55:stadiumView?-.69:-.54);
   e.target.blur();return
 }
 if(n===0)place(18,53,29,-.33,-.49);if(n===1)place(0,26,1.72,0,-.15);if(n===2){place(65,-275,datum-ground(65,-275)+110,0,-.15);presetAltitude=null}if(n===3)place(0,0,560,0,-1.55);
 if(n===4)place(-2452,316,22,-.32,-.48);
 if(n===5)place(-3289,302,9,2.60,-.53);
 if(n===6)place(-1049,1873,10,1.96,-.5);
 if(n===7)place(-2670,295,96,-.22,-.72);
 const landmark=[[0,9],null,null,null,[-2466,267],[-3280,317],[-1032,1880]][n];
 if(landmark&&document.createElement)showFeature($('note3'),mappedAt(...landmark));
 e.target.blur()};
function mapToggle(){
 presetAltitude=null;active=!active;keys.clear();document.body.classList.toggle('flat',!active);
 if(!active){playCar(false);cx=X;cy=Z;z=1.4;resize();schedule()}else if(journey){positionCar()}else{
   const stayed=walk&&X===cx&&Z===cy;
   X=cx;Z=cy;updateModels();
   if(!stayed)Y=ground(X,Z)+(walk?1.72:32);
   dirty=true
 }
}
$('flat3').onclick=$('return3').onclick=mapToggle;$('layers3').onclick=$('data').onclick;
let lastWater=area.water;
let lastLayers=[dem,photo,osm,regional,lidar,area];
window.layerChange=()=>{
 if(area.water!==lastWater){lastWater=area.water;clearRings();dirty=true}
 let layers=[dem,photo,osm,regional,lidar,area];if(layers.every((v,i)=>v===lastLayers[i]))return;
const moved=area!==lastLayers[5];lastLayers=layers;refitStructures();updateModels();rebuildModels();let old=datum;refresh();
 if(journey)positionCar();else if(walk||presetAltitude!==null)Y=ground(X,Z)+(walk?1.72:presetAltitude);else if(!moved)Y+=datum-old};
rebuildEdits();size();if(requested)place(spawnX,spawnZ,stadiumView?97:65,0,stadiumView?-.69:-.54);else place(18,53,29,-.33,-.49);
// CAR CONTROLS
render();requestAnimationFrame(frame)
}
