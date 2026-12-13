// A tile number can be an entrance or an interior point. Match only the
// containing footprint, never an arbitrary building across the street.
function addressLabels(items,points,at){
 const labels=[],seen=new Set();
 function add(f,x,z,text){
   const key=text+'@'+round(x)+','+round(z);
   if(seen.has(key))return;
   seen.add(key);
   labels.push({f,x,z,text})
 }
 for(const f of items){
   // Features may be reused when an extra footprint layer arrives. Rebuild
   // house numbers for this pass so old deduplication never hides labels.
   if(f.numbers)delete f.numbers;
   const t=f.tags;
   if(!f.height||!t['addr:housenumber'])continue;
   const text=[t['addr:housenumber'],t['addr:street']].filter(Boolean).join(' ');
   if(f.anchor)add(f,...f.anchor,text)
 }
 for(const {x,z,number} of points){
   const j=round(z/hexRow),i=round(x-(j&1)*.5);
   const f=at(i,j);
   if(!f?.height)continue;
   if(!f.numbers)f.numbers=new Set();
   if(f.numbers.has(number))continue;
   f.numbers.add(number);
   add(f,i+(j&1)*.5,j*hexRow,number)
 }
 return labels
}
function projectRoof(basis,x,y,z,w,h){
 const depth=x*basis[6]+y*basis[7]+z*basis[8];
 if(depth<=.1)return;
 const factor=.76*h/depth;
 return [w/2+factor*(x*basis[0]+y*basis[1]+z*basis[2]),
         h/2-factor*(x*basis[3]+y*basis[4]+z*basis[5]),depth]
}
function mappedRoofTop(f,x,z){
 return f.floor+f.height+(f.gable?roofRise(f.gable,x,z):0)
}
function roofVisible(x,y,z,dx,dy,dz){
 // Test the line to the roof against intervening terrain and buildings.
 const steps=ceil(Math.hypot(dx,dz)/2);
 for(let i=1;i<steps;i++){
   const t=i/steps,u=x+dx*t,v=z+dz*t,h=y+dy*t;
   const j=round(v/hexRow),f=osm.at(round(u-(j&1)*.5),j);
   if((f?.height?mappedRoofTop(f,u,v):wideHeight(u,v))>h+.5)return false
 }
 return true
}
function drawAddresses(layer,project,visible){
 if(!layer.children)return;
 const candidates=[],placed=[],w=innerWidth,h=innerHeight;
 const blocked=[];
 if($('addresses').checked){
   const controls=layer.id==='roofs3'?'#banner,#loc,#bearing,#focus,#actions,#note3':'header,aside,nav,#return3,#tip,#pin';
   for(const node of document.querySelectorAll(controls)){
     const rect=node.getBoundingClientRect();
     if(rect.width)blocked.push(rect)
   }
   for(const label of osm?.labels||[]){
     const {x,z,f}=label,p=project(x,mappedRoofTop(f,x,z),z);
     if(!p||p[0]<12||p[0]>w-12||p[1]<47||p[1]>h-30)continue;
     candidates.push({label,p})
   }
 }
 candidates.sort((a,b)=>a.p[2]-b.p[2]);
 for(const {label,p:[x,y]} of candidates){
   const half=min(115,12+label.text.length*4.2);
   if(x<half||x>w-half||placed.some(a=>abs(x-a.x)<half+a.half+5&&abs(y-a.y)<36))continue;
   if(blocked.some(r=>x+half>r.left-4&&x-half<r.right+4&&y>r.top-4&&y-40<r.bottom))continue;
   if(visible&&!visible(label))continue;
   let tag=layer.children[placed.length];
   if(!tag){tag=document.createElement('span');layer.append(tag)}
   if(tag.textContent!==label.text)tag.textContent=label.text;
   tag.style.transform='translate('+round(x)+'px,'+round(y)+'px) translate(-50%,-100%)';
   tag.hidden=false;placed.push({x,y,half});
   if(placed.length===80)break
 }
 for(let i=placed.length;i<layer.children.length;i++)layer.children[i].hidden=true
}
