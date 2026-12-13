const architecture=program(`
layout(location=0) in vec3 pos;
layout(location=1) in vec4 paint;
uniform vec3 eye;
uniform mat3 basis;
uniform float aspect;
out vec4 tint;
void main(){
 vec3 v=(pos-eye)*basis;
 gl_Position=vec4(v.x*1.52/aspect,v.y*1.52,v.z*1.0000022-.14,v.z);
 tint=paint;
}`,`
in vec4 tint;out vec4 color;
void main(){color=tint;}`);
function mesh(parts){
 const solid=[],glass=[];
 for(const p of parts){
   const {x,z,y,w,d,h,c,s,color}=p;
   const dst=color[3]?glass:solid;
   let path=p.p||[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+(w*i*c-d*j*s)/2,z+(w*i*s+d*j*c)/2]);
   const group=p.group;
   function vertex(v,height,light){
     let a=v[0],b=v[1];
     if(group){
       const {origin,angle,pivot}=group;
       if(angle){
         const dz=b-pivot[1],dy=height-pivot[0];
         height=pivot[0]+dy*cos(angle)-dz*sin(angle);b=pivot[1]+dy*sin(angle)+dz*cos(angle)
       }
       const u=a*cos(yaw)-b*sin(yaw);
       b=origin[2]+a*sin(yaw)+b*cos(yaw);a=origin[0]+u;height+=origin[1]
     }
     dst.push(a,height,b,color[0]*light,color[1]*light,color[2]*light,color[3]||1)
   }
   if(dst===glass){
     const a=[x-w*c/2,z-w*s/2],b=[x+w*c/2,z+w*s/2];
     vertex(a,y,1);vertex(b,y,1);vertex(b,y+h,1);
     vertex(a,y,1);vertex(a,y+h,1);vertex(b,y+h,1);
     continue
   }
   const g=p.gable;
   const side=g?Math.sign(path.reduce((d,v)=>d+roofOffset(g,...v),0)):0;
   const roofLight=g ? .91+side*(g.s*.19-g.c*.14):1;
   for(let i=1;i+1<path.length;i++)for(const v of [path[0],path[i],path[i+1]]){
     vertex(v,partTop(p,...v),roofLight)
   }

   for(let i=1;i+1<path.length;i++)for(const v of [path[0],path[i],path[i+1]])vertex(v,y,.53);
   for(let i=0;i<path.length;i++){
     const a=path[i],b=path[(i+1)%path.length];
     const light=.76+.19*cos(Math.atan2(b[1]-a[1],b[0]-a[0])+1.1+(group?yaw:0));
     vertex(a,y,light);vertex(b,y,light);vertex(b,partTop(p,...b),light);
     vertex(a,y,light);vertex(a,partTop(p,...a),light);vertex(b,partTop(p,...b),light)
   }
 }
 return [solid,glass]
}
function uploadMesh(m){
 const [solid,glass]=mesh(m.parts);
 m.vao=gl.createVertexArray();m.buffer=gl.createBuffer();
 gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(solid.concat(glass)),gl.STATIC_DRAW);
 for(let i=0;i<2;i++){
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3+i,gl.FLOAT,false,28,i*12)
 }
 m.count=solid.length/7;m.windows=glass.length/7
}
function releaseMesh(m){
 if(m.vao){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.buffer);m.vao=null}
}
let stridePhase=0,walkingNow=false;
function avatar(){
 const parts=[],origin=[X,Y-1.72,Z],boots=[.13,.16,.19],pants=[.22,.3,.36],
 jacket=[.97,.39,.11],stripe=[1,.81,.39],pack=[.09,.31,.32],skin=[.79,.53,.37];
 function part(x,y,z,w,h,d,color,angle=0,pivot){
   parts.push({x,y,z,w,h,d,color,c:1,s:0,group:{origin,angle,pivot}})
 }
 const swing=walkingNow?sin(stridePhase)*.49:0;
 for(const side of [-1,1]){
   const x=side*.115,a=side*swing;
   part(x,.1,0,.185,.71,.21,pants,a,[.81,0]);
   part(x,.025,-.045,.205,.15,.32,boots,a,[.81,0]);
   part(side*.278,.88,0,.145,.48,.21,jacket,-a,[1.33,0]);
   part(side*.278,.97,0,.15,.06,.22,stripe,-a,[1.33,0]);
   part(side*.278,.79,0,.135,.14,.16,boots,-a,[1.33,0])
 }
 part(0,.76,0,.43,.16,.26,pants);
 part(0,.89,0,.44,.49,.28,jacket);
 part(0,1.31,0,.45,.08,.29,stripe);
 part(0,.9,.205,.34,.43,.17,pack);
 part(0,.93,.3,.29,.16,.06,[.14,.43,.42]);
 part(0,1.16,.3,.11,.06,.03,stripe);
 part(0,1.38,0,.28,.26,.26,skin);
 part(0,1.49,-.04,.309,.084,.27,boots);
 part(0,1.57,-.02,.354,.06,.37,jacket);
 part(0,1.63,0,.304,.1,.29,stripe);
 return parts
}
function viewpoint(){
 if(!walk)return [X,Y,Z];
 // Move over the right shoulder to clear the reticle. Shorten the boom under ceilings.
 const dx=-sin(yaw)*cos(tilt),dz=cos(yaw)*cos(tilt),dy=-sin(tilt);
 let result=[X,Y,Z];
 for(let t=.18;t<=4.5;t+=.12){
   const x=X+(dx+.16*cos(yaw))*t,z=Z+(dz+.16*sin(yaw))*t,y=Y+(dy-.075)*t;
   if(contact(x,z,y-.12,y+.12,.1)||sections(...addr(x,z)).some(([l,u])=>l<y+.12&&u>y-.12))break;
   result=[x,y,z]
 }
 return result
}
function drawArchitecture(eye,basis){
 const p=architecture,u=name=>gl.getUniformLocation(p,name);
 gl.useProgram(p);gl.uniform3f(u('eye'),...eye);
 gl.uniformMatrix3fv(u('basis'),false,basis);gl.uniform1f(u('aspect'),screen.width/screen.height);
 const dynamic={parts:walk&&Math.hypot(eye[0]-X,eye[2]-Z)>.62?avatar():[]};
 for(const m of models.values())for(const d of m.falling){
   for(const part of d.pieces){
     const y=part.y-d.fall;
     if(y+part.h>d.groundY)dynamic.parts.push({...part,y:max(d.groundY,y),h:min(part.h,y+part.h-d.groundY)})
   }
   if(d.fall>=d.impact)for(const {p,y,angle,rest} of d.fragments){
     const a=rest?0:angle;
     dynamic.parts.push({...p,y,c:p.c*cos(a)-p.s*sin(a),s:p.s*cos(a)+p.c*sin(a)})
   }
 }
 const scene=[...models.values()];
 if(dynamic.parts.length)scene.push(dynamic);
 for(const m of scene){
   if(!m.vao)uploadMesh(m);
   gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,0,m.count)
 }
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 for(const m of scene)if(m.windows){
   gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,m.count,m.windows)
 }
 gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);releaseMesh(dynamic)
}
