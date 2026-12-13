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
