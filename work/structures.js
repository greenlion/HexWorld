// Inside start3D. Coordinates are metres in the same local frame as the hexes.
// Split even-odd scanline trapezoids at bay boundaries, preserving courtyards.
function floorPlan(f){
 const {west,east,north,south}=f.extent;
 const cols=ceil((east-west)/6),rows=ceil((south-north)/6);
 if(!cols||!rows||cols*rows*f.levels>1600)return;
 const dx=(east-west)/cols,dz=(south-north)/rows,bays=new Map(),edges=[],cuts=new Set();
 const key=(i,j)=>j*4096+i;
 const at=(x,z)=>bays.get(key(clamp(floor((x-west)/dx),0,cols-1),clamp(floor((z-north)/dz),0,rows-1)));
 for(let j=0;j<=rows;j++)cuts.add(north+j*dz);
 for(const ring of f.rings)for(let i=1;i<ring.length;i++){
   const [x,z]=ring[i-1],[u,v]=ring[i];
   cuts.add(z);
   edges.push({x,z,u,v,length:Math.hypot(u-x,v-z),at:y=>x+(u-x)*(y-z)/(v-z)})
 }
 const ys=[...cuts].sort((a,b)=>a-b);
 for(let n=1;n<ys.length;n++){
   const a=ys[n-1],b=ys[n],m=(a+b)/2,j=floor((m-north)/dz);
   if(b-a<1e-5)continue;
   const lines=edges.filter(e=>(e.z>m)!==(e.v>m)).sort((l,r)=>l.at(m)-r.at(m));
   for(let t=1;t<lines.length;t+=2){
     const l=lines[t-1],r=lines[t];
     const shape=[[l.at(a),a],[r.at(a),a],[r.at(b),b],[l.at(b),b]];
     for(let i=max(0,floor((min(l.at(a),l.at(b))-west)/dx));i<cols&&west+i*dx<max(r.at(a),r.at(b));i++){
       const left=west+i*dx;
       let p=clipPlan(clipPlan(shape,0,left,1),0,left+dx,-1);
       let size=0;
       for(let h=0;h<p.length;h++){
         const [x,z]=p[h],[u,v]=p[(h+1)%p.length];
         size+=((x-left)*(v-z)+(u-left)*(v-z))/2
       }
       if(size<.0001)continue;
       const id=key(i,j);
       if(!bays.has(id))bays.set(id,{id,i,j,x:left+dx/2,z:north+(j+.5)*dz,area:0,faces:[],walls:[]});
       const bay=bays.get(id);
       p.size=size;bay.faces.push(p);bay.area+=size
     }
   }
 }
 if(!bays.size)return;
 let stair,door;
 for(const b of bays.values()){
   b.neighbors=[-1,1,-4096,4096].map(o=>bays.get(b.id+o)).filter(Boolean);
   if(b.area>dx*dz-.01&&dx>=3.6&&dz>=3.9&&!stair)stair=b;
   // A clipped bay's support belongs inside its largest convex panel.
   if(b.area<dx*dz-.01){
     const face=b.faces.reduce((a,p)=>p.size>a.size?p:a);
     b.x=face.reduce((s,p)=>s+p[0],0)/face.length;b.z=face.reduce((s,p)=>s+p[1],0)/face.length
   }
 }
 for(const e of edges){
   const n=max(1,round(e.length/3));
   if(e.length<.01)continue;
   for(let k=0;k<n;k++){
     const t=(k+.5)/n,x=e.x+t*(e.u-e.x),z=e.z+t*(e.v-e.z);
     const b=at(x,z)||at(x+.02,z)||at(x-.02,z)||at(x,z+.02)||at(x,z-.02);
     if(!b)continue;
     const w={x,z,width:e.length/n,angle:Math.atan2(e.v-e.z,e.u-e.x)};
     b.walls.push(w);
     w.rank=z-abs(x-(west+east)/2)*.5;
     if(w.width>1.7&&(!door||w.rank>door.rank))door=w
   }
 }
 if(door)door.entry=true;
 return {bays,stair,dx,dz,door}
}
function clipPlan(p,axis,edge,sign){
 const out=[];
 for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],inside=v=>(v[axis]-edge)*sign>=0;
   if(inside(a))out.push(a);
   if(inside(a)!==inside(b)){
     const t=(edge-a[axis])/(b[axis]-a[axis]);
     out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
   }
 }
 return out
}
// A stylized load model. Each post carries the panels above it. Adjacent
// intact posts can bridge one missing post until their spare capacity runs out.
function solveFrame(f,plan){
 const {bays,stair}=plan,H=f.height/f.levels;
 for(const b of bays.values()){
   b.px=b.x+(b===stair?1.15:0);
   b.mass=max(2,b.area)+b.walls.length*1.2;
   b.posts=[];b.lost=[];b.load=0;
   const [i,j]=addr(b.px,b.z),ops=edits.get(j*67108864+i)||[];
   const cut=(a,c)=>ops.reduce((gone,[lo,hi,add])=>lo<c&&hi>a?(!add||gone&&!(lo<=a&&hi>=c)):gone,false);
   for(let k=0;k<f.levels;k++){
     const y=f.floor+k*H;
     b.posts.push(!cut(y,y+H-.18)&&(k>0||!cut(y-1,y)))
   }
 }
 // Recompute paths after each overload. Failed lower panels invalidate
 // the columns resting on them, including upper floors on the next pass.
 function fail(b,k){
   // A fractured panel takes the supported stack with it.
   for(let n=k;n<f.levels;n++)b.lost[n]=true;
   changed=true
 }
 let changed=true;
 while(changed){
   changed=false;
   for(const b of bays.values())b.load=0;
   for(let k=f.levels-1;k>=0;k--){
     for(const b of bays.values()){
       b.live=b.posts[k]&&(!k||!b.lost[k-1])&&!b.lost[k];
       b.incoming=b.lost[k]?0:b.load+b.mass;
       b.load=0
     }
     for(const b of bays.values()){
       if(!b.incoming)continue;
       const path=b.live?[b]:b.neighbors.filter(n=>n.live);
       if(!path.length){fail(b,k)}
       else for(const n of path)n.load+=b.incoming/path.length
     }
     for(const b of bays.values())if(b.live&&b.load>b.mass*(f.levels-k)*1.55){
       b.posts[k]=false;fail(b,k)
     }
   }
 }
}
function hasCut(x,z,lo,hi){
 const [i,j]=addr(x,z);
 return edits.get(j*67108864+i)?.some(([l,h,add])=>!add&&h>lo&&l<hi)
}
const masonry=[.78,.61,.43],trim=[.24,.29,.3],pane=[.23,.68,.81,.38],stone=[.66,.64,.59];
function construct(f,animate){
 if(f.kind==='stadium')return ballpark(f);
 const plan=f.plan,H=f.height/f.levels,{stair,dz,bays}=plan;
 const prior=new Set();
 for(const b of bays.values())if(b.lost)prior.add(b.id+':'+b.lost.indexOf(true));
 solveFrame(f,plan);
 const parts=[],falling=[];
 let out=parts,failures=0;
 function box(x,z,y,w,d,h,color,angle=0,pick){
   out.push({x,z,y,w,d,h,color,pick,c:cos(angle),s:sin(angle)})
 }
 for(const b of bays.values()){
   const first=b.lost.indexOf(true);
   let drop;
   if(first>=0){
     failures++;
     const groundY=first?f.floor+first*H:terrainTop(b.x,b.z,f.floor);
     const debris=[],pieces=[];
     drop={pieces,debris,fall:0,speed:0,groundY,impact:max(.1,f.floor+first*H+H*.55-groundY),
       distance:max(.1,f.floor+f.height-groundY),fragments:[]};
     for(let n=0;n<min(30,5+3*(f.levels-first));n++){
       const a=hash(n,b.id)*6.28,r=hash(b.id+31,n)*min(2.4,sqrt(b.area)*.5);
       const x=b.x+cos(a)*r,z=b.z+sin(a)*r;
       out=debris;
       const y=first?groundY:terrainTop(x,z,f.floor);
       if(y===f.floor&&hasCut(x,z,y,y+.3))continue;
       box(x,z,y,.33+hash(n,7)*.9,.28+hash(n,4)*.46,.24+hash(n,5)*.58,n%3?stone:masonry,a)
     }
     if(animate&&!prior.has(b.id+':'+first)){
       drop.fragments=debris.map((p,n)=>({p,y:p.y+.03,v:1+hash(n,b.id)*2.4,spin:hash(b.id,n)*4,angle:0}));
       falling.push(drop)
     }
     else parts.push(...debris)
   }
   for(let k=0;k<f.levels;k++){
     const y=f.floor+k*H,roof=k===f.levels-1;
     out=b.lost[k]?drop.pieces:parts;
     if(b.posts[k])box(b.px,b.z,y,.33,.33,H-.18,stone,0,[b.px,b.z]);
     for(const w of b.walls){
       if(f.tags.building==='roof'||hasCut(w.x,w.z,y,y+H-.2))continue;
       const wall=(offset,base,width,h,color,depth=.19)=>box(w.x+cos(w.angle)*offset,w.z+sin(w.angle)*offset,y+base,width,depth,h,color,w.angle,[w.x,w.z]);
       if(w.width<1.4||H<2.5){wall(0,0,w.width,H,masonry);continue}
       const entry=w.entry&&!k,gap=entry?min(1.85,w.width-.18):w.width*.72;
       const sill=entry?0:.84,top=entry?min(H-.25,2.45):H-.53;
       for(const side of [-1,1])wall(side*(w.width+gap)/4,0,(w.width-gap)/2,H,masonry);
       wall(0,top,gap,H-top,masonry);
       if(!entry){
         wall(0,0,gap,sill,masonry);wall(0,sill,gap,top-sill,pane,.035);
         wall(0,sill,.065,top-sill,trim);wall(0,sill-.07,gap,.09,trim,.29)
       }else wall(0,top, gap,.16,trim,1.25);
       wall(0,H-.19,w.width,.19,trim,.28)
     }
     const run=dz-1.8;
     let faces=b.faces;
     if(b===stair&&!roof){
       // A straight stair with level landings at both ends and a clear shaft.
       const x=b.x,z=b.z,n=ceil(H/.2);
       faces=[];
       for(const p of b.faces){
         const band=clipPlan(clipPlan(p,0,x-.7,1),0,x+.7,-1);
         faces.push(clipPlan(p,0,x-.7,-1),clipPlan(p,0,x+.7,1),
           clipPlan(band,1,z-run/2,-1),clipPlan(band,1,z+run/2,1))
       }
       for(let t=0;t<n;t++){
         const v=z+run*(.5-(t+.5)/n);
         box(x,v,y+H*(t+1)/n-.21,1.4,run/n+.01,.21,t%2?stone:[.56,.52,.46]);
         if(t%3===0)box(x-.66,v,y+H*(t+1)/n,.055,.055,.83,trim)
       }
     }
     for(const p of faces)if(p.length>=3){
       const x=p.reduce((a,v)=>a+v[0],0)/p.length,z=p.reduce((a,v)=>a+v[1],0)/p.length;
       const gable=roof&&f.gable;
       if(hasCut(x,z,y+H-.18,y+H+(gable?.rise||0)))continue;
       // A ridge crossing a panel produces two convex slopes. Keep a flat
       // underside for the occupied floor and an enclosed triangular end.
       for(const path of gable?splitRoof(p,gable):[p]){
         out.push({p:path,x,z,pick:[x,z],gable,y:y+H-.18,h:.18,color:roof?[.29,.405,.411]:stone})
       }
     }
   }
 }
 f.damage=failures/bays.size;
 return {parts,falling}
}
function terrainTop(x,z,limit){
 let top=-16000;
 for(const [l,u] of sections(...addr(x,z)))if(u<=limit)top=max(top,u);
 if(top===-16000)top=limit;
 return top
}
function containsPart(p,x,z,pad=0){
 if(!p.p){
   const a=x-p.x,b=z-p.z;
   return abs(a*p.c+b*p.s)<=p.w/2+pad&&abs(b*p.c-a*p.s)<=p.d/2+pad
 }
 let inside=false;
 for(let i=0,j=p.p.length-1;i<p.p.length;j=i++){
   const [a,b]=p.p[i],[u,v]=p.p[j];
   if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)inside=!inside
 }
 return inside
}
const models=new Map();
let modelMap,modelX=Infinity,modelZ=Infinity;
function closeTo(f,x,z,r){
 const b=f.extent;
 return b&&x>=b.west-r&&x<=b.east+r&&z>=b.north-r&&z<=b.south+r
}
function rebuildModels(animate=false){
 for(const [f,m] of models){
   releaseMesh(m);
   models.set(f,construct(f,animate))
 }
 dirty=true
}
function updateModels(){
 if(modelMap===osm&&abs(X-modelX)<12&&abs(Z-modelZ)<12)return;
 modelX=X;modelZ=Z;modelMap=osm;
 const keep=new Set();
 const distance=f=>max(0,f.extent.west-X,X-f.extent.east,f.extent.north-Z,Z-f.extent.south);
 for(const f of osm?.items||[])if(f.kind==='stadium'&&closeTo(f,X,Z,950)){
   if(!models.has(f))models.set(f,ballpark(f));
   keep.add(f)
 }
 const near=(osm?.items||[]).filter(f=>f.height&&closeTo(f,X,Z,160));
 near.sort((a,b)=>distance(a)-distance(b));
 let budget=3500;
 for(const f of near){
   if(!f.height||f.tags.building==='storage_tank'||!closeTo(f,X,Z,models.has(f)?160:135))continue;
   if(budget<=0&&distance(f)>15)continue;
   f.plan??=floorPlan(f);
   if(!f.plan)continue;
   budget-=f.plan.bays.size*f.levels;
   if(!models.has(f)){
     models.set(f,construct(f,false));invalidate(f)
   }
   keep.add(f)
 }
 for(const [f,m] of models)if(!keep.has(f)){
   releaseMesh(m);models.delete(f);invalidate(f)
 }
 function invalidate(f){
   for(const [id,c] of chunks)if(closeTo(f,c.x,c.z,40))remove(id);
   anchorX=Infinity
 }
}
function contact(x,z,lo,hi,pad=0){
 for(const [f,m] of models)if(closeTo(f,x,z,1))
   for(const p of m.parts)if(p.y<hi&&partTop(p,x,z)>lo&&containsPart(p,x,z,p.h<.3?0:pad))return p
}
function advanceFailure(dt){
 for(const m of models.values())if(m.falling.length){
   dirty=true;
   for(const d of m.falling){
     d.speed+=9.81*dt;d.fall+=d.speed*dt;
     if(d.fall<d.impact)continue;
     let settled=true;
     for(const a of d.fragments){
       if(a.rest)continue;
       a.v-=9.81*dt;a.y+=a.v*dt;a.angle+=a.spin*dt;
       if(a.y<=a.p.y){
         a.y=a.p.y;a.v*=-.23;a.spin*=.4;
         a.rest=a.v<.4
       }
       if(!a.rest)settled=false
     }
     if(settled&&d.fall>=d.distance){d.done=true;m.parts.push(...d.debris);releaseMesh(m)}
   }
   m.falling=m.falling.filter(d=>!d.done)
 }
}
function partTop(p,x,z){
 return p.y+p.h+(p.gable?roofRise(p.gable,x,z):0)
}
function splitRoof(path,g){
 const a=[],b=[];
 for(let i=0;i<path.length;i++){
   const p=path[i],q=path[(i+1)%path.length];
   const u=roofOffset(g,...p),v=roofOffset(g,...q);
   if(u<=0)a.push(p);
   if(u>=0)b.push(p);
   if(u*v<0){
     const t=u/(u-v),cut=[mix(p[0],q[0],t),mix(p[1],q[1],t)];
     a.push(cut);b.push(cut)
   }
 }
 return [a,b].filter(p=>p.length>=3)
}
