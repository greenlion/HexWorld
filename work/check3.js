
const $=id=>document.getElementById(id),ctx=$('map').getContext('2d'),lat=36.0592,lon=-112.1093,mx=90090,my=110960,
{sin,cos,abs,min,max,round,floor,ceil,sqrt}=Math,clamp=(x,l,h)=>max(l,min(h,x)),mix=(a,b,t)=>a+(b-a)*t;
let W,H,z,cx=0,cy=0,pitch=.78,lift=.46,step,mode=0,dem,photo,osm,aster=false,picks=[],ops=[],pending=false,loading=0;
try{ops=JSON.parse(localStorage.southRimHex1||'[]')}catch{}
function hash(x,y){let k=Math.imul(x,16777619)^Math.imul(y,374761393);k=Math.imul(k^k>>>13,1274126177);return ((k^k>>>16)>>>0)/4294967296}
let regional=null;
function wideHeight(x,z){
 let d=max(abs(x),abs(z));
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
   if(edge>0){let a=dem(x,z);if(a>0&&a<5000)far=mix(far,a,clamp(edge/600,0,1))}
 }
 if(d>=1900)return far;
 let u=(d-1000)/900;return mix(height(x*1000/d,z*1000/d),far,u*u*(3-2*u))
}
async function region(){
 const n=512*256,tx=x=>(lon+x/mx+180)*n/360-.5,ty=z=>(1-Math.asinh(Math.tan((lat-z/my)*Math.PI/180))/Math.PI)*n/2-.5;
 let tiles=new Map(),jobs=[];
 for(let i=floor((tx(-41200)-1)/256);i<=floor((tx(41200)+1)/256);i++)
 for(let j=floor((ty(-41200)-1)/256);j<=floor((ty(41200)+1)/256);j++)
 jobs.push(pixels('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/'+i+'/'+j+'.png',256).then(a=>tiles.set(i*n+j,a)));
 await Promise.all(jobs);
 let sample=grid(n,n,(i,j)=>{let a=tiles.get((i>>8)*n+(j>>8)),k=4*((j&255)*256+(i&255));return a[k]*256+a[k+1]+a[k+2]/256-32768});
 if(abs(sample(tx(0),ty(0))-2160)<300)regional=(x,z)=>sample(tx(x),ty(z))
}

function demo(x,y){
 let rim=310+65*sin(x/154)+28*cos(x/48)+11*sin(x/18),d=max(0,-y-rim);
 let ravine=sin(x/60+y/130)+.6*cos(x/24-y/37)+.24*sin(x/9+y/15);
 return 2165+4*sin(x/100)+3*sin(y/73)-d*.31-min(1,d/85)*(70+ravine*34+floor(d/123)*22)
}
function grid(w,h,get){return (x,y)=>{x=clamp(x,0,w-1.001);y=clamp(y,0,h-1.001);let i=floor(x),j=floor(y);return mix(mix(get(i,j),get(i+1,j),x-i),mix(get(i,j+1),get(i+1,j+1),x-i),y-j)}}
function height(x,y){return (dem||demo)(x,y)}
function schedule(){if(!pending){pending=true;requestAnimationFrame(draw)}}
function update(){
 window.layerChange?.();
 let d=aster?'ASTER GDEM':dem?'AWS Terrain Tiles':'Simulated elevation',p=photo?'USGS NAIP':'Synthetic colors',o=osm?'OSM':'Illustrative roads & buildings';
 $('source').textContent=(loading?'Loading · ':'')+[d,p,o,regional?'AWS horizon':'Simulated horizon'].join(' · ');
 $('layers').textContent=[d,p,o,regional?'AWS horizon':'Simulated horizon'].join(' • ')+'. Trees are estimated. View distance 39 km. The central 2 km square supports travel and editing. Distant terrain uses coarser meshes. Imported ASTER data takes priority inside its coverage. 3D uses hollow buildings nearby. The 2D map has separate edits. Map history has '+ops.length+' edits.';
 $('undo').disabled=!ops.length;schedule()
}
function home(){cx=cy=0;z=max(.36,min(W/1190,H/920));schedule()}
function resize(){W=innerWidth;H=innerHeight;let r=min(devicePixelRatio,2);$('map').width=W*r;$('map').height=H*r;$('map').style.width=W+'px';$('map').style.height=H+'px';ctx.setTransform(r,0,0,r,0,0);if(!z)home();schedule()}
function polygon(c,...pts){ctx.fillStyle=c;ctx.beginPath();for(let i=0;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);ctx.closePath();ctx.fill()}
function draw(){if(!document.body.classList.contains('flat')){pending=false;return}
 pending=false;ctx.clearRect(0,0,W,H);picks=[];
 step=z>=6?1:z>=3?2:z>=1.45?4:z>=.56?8:16;
 let dx=step*z/2,dy=dx*pitch/Math.sqrt(3),row=step*.866025403784,base=height(cx,cy),sx=x=>W/2+(x-cx)*z,sy=(y,h)=>H/2+((y-cy)*pitch-(h-base)*lift)*z;
 $('stats').textContent=(lat-cy/my).toFixed(5)+'° N  '+(-lon-cx/mx).toFixed(5)+'° W  /  '+step+' m hex';
 let cells=new Map,origin=height(0,0);
 for(let op of ops){let [a,b,r]=op;for(let j=floor((b-r-step)/32);j<=floor((b+r+step)/32);j++)for(let i=floor((a-r-step)/32);i<=floor((a+r+step)/32);i++){let k=j*100+i;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(op)}}
 for(let j=ceil(max(-1000,cy-(H/2/z+560*lift)/pitch)/row);j<=floor(min(1000,cy+(H/2/z+560*lift)/pitch)/row);j++){
 let y=j*row,offset=(j&1)*step/2;
 for(let i=ceil((max(-1000,cx-W/2/z-step)-offset)/step);i<=floor((min(1000,cx+W/2/z+step)-offset)/step);i++){
 let x=i*step+offset,X=sx(x),h=round(height(x,y)),rand=hash(i,j),edit=0,changed=false;
 for(let [a,b,r,v] of cells.get(floor(y/32)*100+floor(x/32))||[])if((x-a)**2+(y-b)**2<=max(r,step===1?.1:step*.58)**2){edit+=v;changed=true}
 if(sy(y,h+edit)>H+4*dy+51*z||sy(y,h+edit)< -max(240*z,100))continue;
 let code=osm?osm[(round(y)+1000)*2001+round(x)+1000]:abs(x)<32&&abs(y)<14||abs(x-85)<19&&abs(y-44)<12?8:abs(y-97-30*sin(x/131))<max(6,step*.53)||abs(x+55+100*sin(y/210))<max(5,step*.55)&&y>0||abs(y+260+55*sin(x/154))<max(3,step*.55)?1:0;
 let building=code>=5?code:0,roof=building+edit>0&&building>0,top=h+building+edit,Y=sy(y,top);
 if(Y>H+4*dy+50*z||Y< -max(240*z,100))continue;
 let cliff=h<origin-32,shade=floor(rand*16),rgb=photo&&photo(x,y),green=rgb?rgb[1]>rgb[0]*.94&&rgb[1]>rgb[2]*1.05&&rgb[0]<135:!cliff&&sin(x/78)+sin(y/71)+rand>-.2;
 let col=roof?'#799395':edit>0?'#c08a68':edit<0?'#995333':code===1?'#686864':code===2?'#518691':code===3?'#463b35':rgb?'rgb('+rgb.join(',')+')':cliff?'rgb('+(186+shade)+','+(98+shade)+','+(63+shade)+')':green?'rgb('+(140+shade)+','+(134+shade)+','+(86+shade)+')':'rgb('+(206+shade)+','+(164+shade)+','+(111+shade)+')';
 if(cliff&&!rgb&&!code&&!changed){
 let stone=[[156,72,47],[186,92,56],[219,139,86],[227,165,116],[173,83,60],[128,61,48]][floor(abs(origin-h)/32)%6];
 col='rgb('+stone.map(v=>v+shade).join(',')+')'
 }
 let a=dx+.35,b=dy+.35;
 for(let side of [-1,1]){
 let low=abs(y+row)>1000?top-70:height(x+side*step/2,y+row)-step-2;
 if(cells.size)low-=max(60,ops.length*10);
 let depth=max(1,(top-low)*lift*z+1),u=X+a*side;
 function face(c,start,end){polygon(c,X,Y+2*b+start,u,Y+b+start,u,Y+b+end,X,Y+2*b+end)}
 face(side<0?'#aa5738':'#7c392b',0,depth);
 if(roof)face(side<0?'#e4c191':'#ae815d',0,(building+edit)*lift*z);
 else if(depth>4)face(side<0?'#d68c57':'#b36b43',0,min(depth,2*z*lift));
 }
 polygon(col,X-a,Y-b,X,Y-2*b,X+a,Y-b,X+a,Y+b,X,Y+2*b,X-a,Y+b);
 if(dx>5){ctx.strokeStyle='#38221235';ctx.lineWidth=.7;ctx.stroke()}
 if(!code&&!changed&&green&&rand<min(.43,.022*step*step)){
 let s=(4+hash(j,i)*4+step*.18)*z*(pitch===1?.55:1);
 polygon('#28352355',X-s*.5,Y,X+s*1.4,Y+s*.35,X+s*.4,Y-s*.2);
 polygon('#243f32',X-s*.56,Y,X,Y-s*1.52,X+s*.55,Y,X,Y+s*.2);
 polygon('#54704a',X-s*.56,Y,X,Y-s*1.52,X,Y+s*.2)
 }
 picks.push([X,Y,x,y,top])
 }}
 let pin=$('pin');pin.style.left=sx(0)+'px';pin.style.top=sy(0,height(0,0)+8)-20+'px';pin.hidden=mode!==0||z>7
}
let drag;
function zoom(v){z=clamp(v,.3,44);schedule()}
function pick(e){let best=Infinity,p;for(let t of picks){let d=(t[0]-e.clientX)**2+((t[1]-e.clientY)/pitch)**2;if(d<best){best=d;p=t}}return best<(step*z*.62)**2?p:null}
function save(){try{localStorage.southRimHex1=JSON.stringify(ops)}catch{$('tip').textContent='Storage unavailable · edits are temporary'}update()}
let canvas=$('map');
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,cx,cy,false]};
canvas.onpointermove=e=>{
 if(!drag)return;
 let [x,y,a,b]=drag;if(Math.hypot(x-e.clientX,y-e.clientY)>4)drag[4]=true;
 if(drag[4]){cx=clamp(a+(x-e.clientX)/z,-1000,1000);cy=clamp(b+(y-e.clientY)/z/pitch,-1000,1000);schedule()}
};
canvas.onpointercancel=()=>drag=null;
canvas.onpointerup=e=>{
 if(!drag)return;let moved=drag[4];drag=null;if(moved)return;
 let t=pick(e);if(!t)return;let [,,x,y]=t,r=+$('brush').value;
 if(!mode||r<step/2&&step>1){cx=x;cy=y;zoom(mode?12:z*2);return}
 ops.push([x,y,r,(mode===1?-1:1)*(r===0?1:r===3?2:r===10?5:10)]);save()
};
canvas.onwheel=e=>{e.preventDefault();zoom(z*Math.exp(-e.deltaY*.003))};
$('plus').onclick=()=>zoom(z*1.7);$('minus').onclick=()=>zoom(z/1.7);$('home').onclick=home;
$('view').onclick=()=>{pitch=pitch===1?.78:1;lift=pitch===1?0:.46;schedule()};
$('data').onclick=()=>$('info').hidden=!$('info').hidden;$('close').onclick=()=>$('info').hidden=true;
$('undo').onclick=()=>{ops.pop();save()};
let buttons=[...document.querySelectorAll('nav button')].slice(0,3);
buttons.forEach((b,i)=>b.onclick=()=>{mode=i;buttons.forEach(t=>t.classList.toggle('on',t===b));$('tip').textContent=['Drag to pan · Click to zoom','Click to excavate · Drag to pan','Click to add rock · Drag to pan'][i];schedule()});
$('brush').onchange=()=>{if(+$('brush').value===0&&z<6)zoom(12)};
async function get(url){let res=await fetch(url,{signal:AbortSignal.timeout(18000)});if(!res.ok)throw Error(res.status);return res}
async function pixels(url,w){
 let img=await createImageBitmap(await (await get(url)).blob(),{colorSpaceConversion:'none'});if(img.width!==w||img.height!==w)throw Error('size');
 let c=document.createElement('canvas');c.width=c.height=w;let g=c.getContext('2d');g.drawImage(img,0,0);img.close();return g.getImageData(0,0,w,w).data
}
async function terrain(){
 const n=8192*256,tx=x=>(lon+x/mx+180)*n/360-.5,ty=y=>(1-Math.asinh(Math.tan((lat-y/my)*Math.PI/180))/Math.PI)*n/2-.5;
 let tiles={},jobs=[];
 for(let i=floor(tx(-1010)/256);i<=floor(tx(1010)/256);i++)for(let j=floor(ty(-1010)/256);j<=floor(ty(1010)/256);j++)jobs.push(pixels('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/'+i+'/'+j+'.png',256).then(p=>tiles[i+','+j]=p));
 await Promise.all(jobs);
 let f=grid(n,n,(i,j)=>{let a=tiles[(i>>8)+','+(j>>8)],k=((j&255)*256+(i&255))*4;return a[k]*256+a[k+1]+a[k+2]/256-32768});
 if(!aster&&abs(f(tx(0),ty(0))-2160)<160)dem=(x,y)=>f(tx(clamp(x,-1000,1000)),ty(clamp(y,-1000,1000)))
}
const bounds=[lon-1000/mx,lat-1000/my,lon+1000/mx,lat+1000/my];
async function imagery(){
 let a=await pixels('https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox='+bounds.join(',')+'&bboxSR=4326&imageSR=4326&adjustAspectRatio=false&size=2000,2000&format=jpg&f=image',2000);
 photo=(x,y)=>{let i=4*(min(1999,floor(y+1000))*2000+min(1999,floor(x+1000)));return [a[i],a[i+1],a[i+2]]}
}
async function features(){
 let [w,s,e,n]=bounds,q='[out:json][timeout:15];way[~"^(building|highway|railway|waterway)$"~"."]('+[s,w,n,e]+');out geom;';
 let json=await (await get('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(q))).json();
 if(!json.elements?.length)throw Error('No ways');
 let c=document.createElement('canvas');c.width=c.height=2001;let g=c.getContext('2d');
 for(let way of json.elements.sort((a,b)=>Number(!!a.tags.building)-Number(!!b.tags.building))){
 let t=way.tags;g.beginPath();for(let p of way.geometry)g.lineTo(1000.5+(p.lon-lon)*mx,1000.5+(lat-p.lat)*my);
 if(t.building){g.fillStyle='rgb('+clamp(round(parseFloat(t.height)||Number(t['building:levels'])*3||7),5,50)+',0,0)';g.fill()}
 else{g.lineWidth=parseFloat(t.width)||(/footway|path|steps/.test(t.highway)?2:6);g.strokeStyle='rgb('+(t.waterway?2:t.railway?3:1)+',0,0)';g.stroke()}
 }
 let a=g.getImageData(0,0,2001,2001).data;osm=Uint8Array.from({length:2001**2},(_,i)=>a[4*i+3]>110?a[4*i]:0)
}
function load(){if(loading)return;let jobs=[!regional&&region,!dem&&terrain,!photo&&imagery,!osm&&features].filter(Boolean);loading=jobs.length;update();for(let job of jobs)job().catch(e=>console.warn(job.name,e)).finally(()=>{loading--;update()})}
$('retry').onclick=load;
function readDEM(buf){
 let v=new DataView(buf),le=v.getUint16(0)===0x4949,u=i=>v.getUint16(i,le),l=i=>v.getUint32(i,le),p=l(4),tags={};
 if(u(2)!==42)throw Error();
 for(let i=0;i<u(p);i++){let a=p+2+12*i,t=u(a+2),count=l(a+4);if(t!==3&&t!==4)continue;let size=t===3?2:4,b=count*size>4?l(a+8):a+8;tags[u(a)]=Array.from({length:min(count,5000)},(_,j)=>(t===3?u:l)(b+j*size))}
 if(tags[256][0]!==3601||tags[257][0]!==3601||tags[258][0]!==16||(tags[259]?.[0]||1)!==1)throw Error();
 let rows=tags[278]?.[0]||3601,strip=tags[273],f=grid(3601,3601,(i,j)=>v.getInt16(strip[floor(j/rows)]+2*(3601*(j%rows)+i),le));
 let sample=(x,y)=>f((lon+113+x/mx)*3600,(37-lat+y/my)*3600);
 if(abs(sample(0,0)-2160)>160)throw Error();return sample
}
$('file').onchange=async e=>{try{let file=e.target.files[0];if(!/N36W113/i.test(file.name))throw Error();dem=readDEM(await file.arrayBuffer());aster=true;update()}catch{alert('Choose the original uncompressed ASTGTM V3 N36W113 DEM .tif file.')}}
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
const land=program(`
layout(location=0) in vec4 columnData;
layout(location=1) in vec4 pigment;
layout(location=2) in vec2 shape;
uniform mat3 basis;uniform vec3 eye;uniform float aspect;
out vec3 world;out vec3 tint;out float dist;flat out float side;flat out float kind;out vec2 local;
void main(){
 int id=gl_VertexID,face=id/6,k=id%6;
 bool wall=face<6;bool high=wall?(k==1||k==2||k==4):id<48;
 int n=wall?(face+((k==2||k==4||k==5)?1:0)):int[12](0,1,2,0,2,3,0,3,4,0,4,5)[id%12];
 float angle=(float(n)+.5)*1.0471975512;
 vec2 delta=vec2(cos(angle),sin(angle))*.577350269;
 local=delta;vec2 h=columnData.xy+delta*(high?shape.y:shape.x);
 world=vec3(h.x,high?columnData.w:columnData.z,h.y);
 vec3 rel=world-eye;vec3 v=rel*basis;dist=length(rel);
 gl_Position=vec4(v.x*1.52/aspect,v.y*1.52,v.z*1.0000022-.14,v.z);
 side=wall?1.:0.;kind=pigment.w;
 float light=wall?.68+.31*cos(float(face)*1.04719755+2.65):(high?1.:.47);
 tint=pigment.rgb*light;
}`,`
in vec3 world;in vec3 tint;in float dist;flat in float side;flat in float kind;in vec2 local;
uniform vec2 center;uniform int distant;uniform float datum;out vec4 color;
float grain(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec2 sep=abs(world.xz-center);
 float extent=max(sep.x,sep.y);
 if((distant==0&&extent>=106.)||(distant==1&&(extent<106.||extent>=278.)))discard;
 vec3 c=tint;
 if(kind==0.&&side>.5){
 float t=datum-world.y;
 c=mix(vec3(.74,.353,.217),vec3(.97,.70,.44),.5+.5*sin(t*.215+sin(t*.53)))*(.56+.55*tint.r);
 c*=.92+.08*cos(t*3.14159);}
 if(kind==1.&&side>.5&&mod(world.y,4.)>1.8&&mod(world.x+world.z,4.)<2.7)c=vec3(.16,.285,.325);
 if(kind<3.){
 float edge=max(abs(local.x),abs(local.y)*.8660254+abs(local.x)*.5);
 if(side<.5)c*=1.-.16*smoothstep(.466,.5,edge)*(1.-smoothstep(13.,60.,dist));
 c*=.945+.11*grain(floor(world*9.));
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
uniform float datum;uniform vec3 eye;uniform vec2 center;out vec4 color;
void main(){
 vec2 sep=abs(loc.xz-center);
 if(max(sep.x,sep.y)<275.)discard;
 vec3 N=normalize(cross(dFdx(loc),dFdy(loc)));
 if(N.y<0.)N=-N;
 float d=length(loc-eye),depth=datum-loc.y;
 float layers=.5+.5*sin(depth*.041+.7*sin(depth*.019));
 vec3 rock=mix(vec3(.63,.296,.197),vec3(.94,.64,.426),layers);
 float cover=smoothstep(.8,.995,N.y)*(1.-smoothstep(18.,170.,depth));
 float vegetationMix=.5+.25*sin(loc.x*.012+loc.z*.017)+.25*cos(loc.z*.021);
 vec3 base=mix(rock,mix(vec3(.36,.405,.239),vec3(.72,.59,.389),vegetationMix),cover);
 float lit=.46+.63*max(0.,dot(N,normalize(vec3(-.6,.78,-.43))));
 vec3 c=base*lit;
 float haze=1.-exp(-d*.000036);
 c=mix(c,vec3(.84,.783,.75),haze);
 c=mix(c,vec3(1.,.867,.718),smoothstep(30000.,39000.,d));
 color=vec4(c,1.);
}`);
let rings=[];
function ringData(step){
 let n=radius*2+1,xyz=new Float32Array(n*n*3),indices=new Uint32Array(24*radius*radius),count=0;
 for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
   let m=max(abs(i),abs(j)),idx=(j+radius)*n+i+radius,x=i*step,z=j*step;
   if(step>8&&m<radius/2)continue;
   let y;
   if(abs(i)===radius&&(j&1))y=(wideHeight(x,z-step)+wideHeight(x,z+step))*.5;
   else if(abs(j)===radius&&(i&1))y=(wideHeight(x-step,z)+wideHeight(x+step,z))*.5;
   else y=wideHeight(x,z);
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
try{log=JSON.parse(localStorage.rimVolume2||'[]')}catch{}
function rebuildEdits(){
 edits.clear();
 for(let edit of log){let [i,j,b,r]=edit;
 for(let m=-ceil(r/row);m<=ceil(r/row);m++)for(let n=-r-1;n<=r+1;n++){
 let dx=n+((j+m)&1)*.5-(j&1)*.5,dd=r*r-dx*dx-.75*m*m;if(dd<0)continue;
 let key=(j+m)*4096+i+n;if(!edits.has(key))edits.set(key,[]);
 let d=floor(sqrt(dd));edits.get(key).push([b-d,b+d+1,edit[4]])
 }}
 $('back3').disabled=!log.length
}
function addr(x,z){
 let j=round(z/row),best=99,a;
 for(let k=j-1;k<=j+1;k++){let u=x-(k&1)*.5,i=round(u),d=(u-i)**2+(z-k*row)**2;if(d<best){best=d;a=[i,k]}}
 return a
}
function feature(x,z){
 if(max(abs(x),abs(z))>1000)return 0;
 if(osm)return osm[(round(z)+1000)*2001+round(x)+1000]||0;
 return abs(x)<32&&abs(z)<14||abs(x-85)<19&&abs(z-44)<12?8:
 abs(z-97-30*sin(x/131))<6||abs(x+55+100*sin(z/210))<5&&z>0||abs(z+260+55*sin(x/154))<3?1:0
}
function sections(i,j,s=1){
 let x=(i+(j&1)*.5)*s,z=j*row*s;
 if(abs(x)>1500||abs(z)>1500)return [];
 let h=round(wideHeight(x,z)),f=feature(x,z),a=hash(round(x*2),round(z*2)),cliff=h<datum-32;
 let rgb=photo&&max(abs(x),abs(z))<=1000&&photo(x,z),forest=rgb?rgb[1]>rgb[0]*.94&&rgb[1]>rgb[2]*1.05&&rgb[0]<135:!cliff&&sin(x/78)+sin(z/71)+a>-.2;
 let base=rgb?rgb.map(c=>.12+.85*c/255):forest?[.59,.55,.33]:[.86,.685,.455];
 if(cliff)base=[[.69,.32,.22],[.84,.48,.31],[.93,.68,.47],[.71,.38,.26]][floor(abs(h-datum)/29)%4];
 if(f)base=f===1?[.32,.32,.30]:f===2?[.21,.52,.61]:f===3?[.23,.19,.17]:[.73,.65,.53];
 let list=[[datum-850,h,base.map(c=>c*(.91+a*.15)),f?2:0]];
 if(f>=5){
 let wall=s!==1||[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>feature(x+dx,z+dz)<5);
 if(wall)list.push([h,h+f-1,[.85,.68,.48],1]);
 list.push([h+f-1,h+f,[.29,.405,.411],2]);
 }else if(!f&&forest&&a<min(.58,.016*s*s)&&!cliff){
 let t=4+floor(hash(i+5,j)*5);
 list.push([h,h+2,[.37,.235,.144],3,.43,.35],[h+1,h+t*.78,[.165,.32,.21],4,3.7,.25],[h+t*.42,h+t,[.24,.405,.259],4,2.8,.06])
 }
 if(s===1)for(let [lo,hi,add] of edits.get(j*4096+i)||[]){
 let next=[];for(let seg of list){let [l,u,...mat]=seg;if(l>=hi||u<=lo)next.push(seg);else{
 if(l<lo)next.push([l,lo,...mat]);if(u>hi)next.push([hi,u,...mat])}}
 if(add)next.push([lo,hi,[.82,.51,.338],2]);list=next
 }
 return list
}
let datum=round(height(0,0));
function make(id,s,i0,j0,size){
 let buf=[];
 for(let j=j0;j<j0+size;j++)for(let i=i0;i<i0+size;i++){
 let x=(i+(j&1)*.5)*s,z=j*row*s;
 for(let [l,u,c,t,w=s,v=s] of sections(i,j,s)){
 if(l===datum-850){
   let bottom=u-1;
   for(let [di,dj] of [[1,0],[-1,0],[j&1,1],[(j&1)-1,1],[j&1,-1],[(j&1)-1,-1]]){
     let xx=(i+di+((j+dj)&1)*.5)*s,zz=(j+dj)*row*s;
     bottom=min(bottom,round(wideHeight(xx,zz))-1);
     if(s===1)for(let op of edits.get((j+dj)*4096+i+di)||[])bottom=min(bottom,op[0]-1)
   }
   l=max(l,bottom)
 }
 buf.push(x,z,l,u,...c,t,w,v)
 }
 }
 let vao=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(buf),gl.STATIC_DRAW);
 for(let k=0;k<3;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,k===2?2:4,gl.FLOAT,false,40,k*16);gl.vertexAttribDivisor(k,1)}
 chunks.set(id,{vao,b,count:buf.length/10,s,i0,j0})
}
function remove(id){let c=chunks.get(id);gl.deleteBuffer(c.b);gl.deleteVertexArray(c.vao);chunks.delete(id)}
function refresh(all=true){
 if(all)clearRings();
 for(let [id,c] of chunks)if(all||c.s===1)remove(id);
 anchorX=Infinity;datum=round(height(0,0));dirty=true
}
function stream(){
 if(!rings.length)buildRings();
 if(abs(X-anchorX)<16&&abs(Z-anchorZ)<16)return;
 anchorX=X;anchorZ=Z;
 let keep=new Set();
 for(let [s,r] of [[1,110],[4,290]]){
   let w=32*s,h=w*row;
   for(let a=floor((X-r)/w);a<=floor((X+r)/w);a++)for(let b=floor((Z-r)/h);b<=floor((Z+r)/h);b++){
     let id=s+':'+a+','+b;keep.add(id);if(!chunks.has(id))make(id,s,a*32,b*32,32)
   }
 }
 for(let id of chunks.keys())if(!keep.has(id))remove(id)
}
function ground(x,z,limit=Infinity){
 let [i,j]=addr(x,z),h=-Infinity;
 for(let [l,u,c,t] of sections(i,j))if(t<3&&u<=limit)h=max(h,u);return h
}
function hit(){
 let prev;
 for(let t=.18;t<74;t+=.085){
 let x=X+t*sin(yaw)*cos(tilt),y=Y+t*sin(tilt),z=Z-t*cos(yaw)*cos(tilt),[i,j]=addr(x,z);
 let target=[i,j,floor(y)];if(sections(i,j).some(([l,u])=>y>=l&&y<u))return [target,prev];prev=target
 }
}
function persist(){
 try{localStorage.rimVolume2=JSON.stringify(log)}catch{$('note3').textContent='Session only'}
 rebuildEdits();refresh(false)
}
function edit(){
 let ray=hit(),p=ray?.[tool===2?1:0];
 if(!p){$('note3').textContent='Move within 74 m and aim at a surface';return}
 let r=+$('size3').value;
 if(tool===2&&Math.hypot(p[0]+.5*(p[1]&1)-X,p[1]*row-Z,p[2]-Y)<r+1.8){$('note3').textContent='Step back to build';return}
 log.push([...p,r,tool===2]);persist();$('note3').textContent=log.length+' edits · Saved locally'
}
function place(x,z,alt,angle,pitch){
 X=x;Z=z;Y=ground(X,Z)+alt;yaw=angle;tilt=pitch;vy=0;walk=alt<2;dirty=true;sync()
}
function sync(){$('fly3').textContent=walk?'Walk':'Fly';$('fly3').title=walk?'Switch to flight':'Switch to walking';$('note3').textContent=walk?'WASD move · Space jump · Drag to look':'WASD fly · Q / E down / up · Shift boost · Drag to look'}
function toggle(){walk=!walk;if(walk)Y=ground(X,Z)+1.72;vy=0;sync();dirty=true}
function move(dt){
 let k=a=>+keys.has(a),f=k('KeyW')-k('KeyS'),r=k('KeyD')-k('KeyA'),v=k('KeyE')-k('KeyQ'),speed=dt*(walk?5:22)*(k('ShiftLeft')||k('ShiftRight')?3:1);
 if(!f&&!r&&!v&&(!walk||(!vy&&!k('Space')&&abs(Y-ground(X,Z,Y+.1)-1.72)<.001)))return;
 let nx=clamp(X+speed*(f*sin(yaw)+r*cos(yaw)),-999,999),nz=clamp(Z+speed*(-f*cos(yaw)+r*sin(yaw)),-999,999);
 if(walk){
 let blocked=sections(...addr(nx,nz)).some(([lo,hi,,t])=>t<3&&lo<Y+.08&&hi>Y-.66);
 if(!blocked){X=nx;Z=nz}
 let g=ground(X,Z,Y+.1)+1.72;if(k('Space')&&Y<=g+.01)vy=6;
 vy-=17*dt;Y=max(g,Y+vy*dt);if(Y===g)vy=0
 }else{X=nx;Z=nz;Y=clamp(Y+v*speed,datum-810,datum+3200)}
 dirty=true
}
function render(){
 stream();let a=sin(yaw),b=cos(yaw),c=cos(tilt),d=sin(tilt),basis=[b,0,a,-a*d,c,b*d,a*c,d,-b*c];
 gl.viewport(0,0,screen.width,screen.height);gl.clear(gl.DEPTH_BUFFER_BIT);
 for(let p of [sky,land,landscape]){
 let u=name=>gl.getUniformLocation(p,name);gl.useProgram(p);gl.uniformMatrix3fv(u('basis'),false,basis);gl.uniform1f(u('aspect'),screen.width/screen.height);
 if(p===sky){gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLES,0,3);continue}
 gl.enable(gl.DEPTH_TEST);gl.uniform3f(u('eye'),X,Y,Z);gl.uniform2f(u('center'),anchorX,anchorZ);gl.uniform1f(u('datum'),datum);
 if(p===landscape){
   for(let ring of rings){gl.bindVertexArray(ring.vao);gl.drawElements(gl.TRIANGLES,ring.count,gl.UNSIGNED_INT,0)}
   continue
 }
 for(let chunk of chunks.values()){gl.uniform1i(u('distant'),chunk.s>1?1:0);gl.bindVertexArray(chunk.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,60,chunk.count)}
 }
 $('coords3').textContent=(lat-Z/my).toFixed(5)+'° N  '+(-lon-X/mx).toFixed(5)+'° W  /  '+round(Y)+' m';
 $('bearing').textContent=['N','NE','E','SE','S','SW','W','NW'][(round(yaw*4/Math.PI)%8+8)%8]+'  '+String((round(yaw*180/Math.PI)%360+360)%360).padStart(3,'0')+'°';
 dirty=false
}
function frame(t){let dt=min(.05,(t-last)/1000);last=t;if(active){move(dt);if(dirty)render()}requestAnimationFrame(frame)}
function size(){let d=min(1.5,devicePixelRatio);screen.width=round(innerWidth*d);screen.height=round(innerHeight*d);dirty=true}
window.addEventListener('resize',size);
let pointer;
screen.onpointerdown=e=>{pointer=[e.clientX,e.clientY,0];screen.setPointerCapture(e.pointerId)};
screen.onpointermove=e=>{if(!pointer)return;let dx=e.clientX-pointer[0],dy=e.clientY-pointer[1];pointer=[e.clientX,e.clientY,pointer[2]+abs(dx)+abs(dy)];yaw+=dx*.004;tilt=clamp(tilt-dy*.004,-1.55,1.55);dirty=true};
screen.onpointerup=e=>{if(pointer&&pointer[2]<5&&tool)edit();pointer=null};screen.onpointercancel=()=>pointer=null;
screen.onwheel=e=>{e.preventDefault();if(!walk){Y=clamp(Y-e.deltaY*.09,datum-810,datum+3200);dirty=true}};
window.addEventListener('keydown',e=>{if(!active||e.target.tagName==='SELECT'||e.metaKey||e.ctrlKey)return;keys.add(e.code);if(e.code==='Space')e.preventDefault();if(!e.repeat){if(e.code==='KeyF')toggle();if(e.code==='KeyM')mapToggle();if(e.code==='Space'&&!walk&&tool)edit();if(/^Digit[123]$/.test(e.code))choose(+e.key-1)}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
let tools=[...document.querySelectorAll('#actions button.mode')];
function choose(i){tool=i;tools.forEach((b,n)=>b.classList.toggle('on',i===n));sync();if(i)$('note3').textContent='Aim with the crosshair · Click to '+(i===1?'remove':'place')+' · Drag to look'}
tools.forEach((b,n)=>b.onclick=()=>choose(n));
$('back3').onclick=()=>{log.pop();persist();sync()};
$('fly3').onclick=toggle;
$('go').onchange=e=>{let n=+e.target.value;if(n===0)place(18,53,29,-.33,-.40);if(n===1)place(0,24,1.72,0,0);if(n===2)place(65,-275,datum-ground(65,-275)+110,0,-.15);if(n===3)place(0,0,560,0,-1.55);e.target.blur()};
function mapToggle(){
 active=!active;keys.clear();document.body.classList.toggle('flat',!active);
 if(!active){cx=X;cy=Z;z=1.4;resize();schedule()}else{X=cx;Z=cy;Y=ground(X,Z)+(walk?1.72:32);dirty=true}
}
$('flat3').onclick=$('return3').onclick=mapToggle;$('layers3').onclick=$('data').onclick;
let lastLayers=[dem,photo,osm,regional];
window.layerChange=()=>{let layers=[dem,photo,osm,regional];if(layers.every((v,i)=>v===lastLayers[i]))return;
lastLayers=layers;let old=datum;refresh();Y+=datum-old;if(walk)Y=ground(X,Z)+1.72};
rebuildEdits();size();place(18,53,29,-.33,-.40);render();requestAnimationFrame(frame)
}

window.onresize=resize;resize();
try{start3D()}catch(error){document.body.classList.add('flat');$('return3').textContent='3D error details';$('tip').textContent=error.message.slice(0,130);$('tip').style.cssText='white-space:normal;max-width:85vw';$('return3').onclick=()=>alert(error.message);console.error(error)}
load()
