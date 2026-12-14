// The build embeds a local ODbL extract. Keep identity separate from styling
// so an edge pixel can never turn a road into a building or blend two IDs.
const hexRow=Math.sqrt(.75);
const material={
 stadium:[.21,.48,.29],
 road:[.31,.32,.33],path:[.74,.66,.51],parking:[.43,.43,.42],
 platform:[.69,.66,.59],rail:[.34,.29,.25],building:[.64,.58,.49],
 water:[.09,.46,.59],ocean:[.055,.34,.51],stream:[.09,.46,.59],wash:[.67,.52,.36],gravel:[.55,.48,.38]
};
function dimensions(f){
 const t=f.tags;
 f.bridge=t.bridge==='yes';
 f.area=f.kind==='building'||f.kind==='parking'||t.area==='yes';
 f.wet=f.kind==='water'||f.kind==='stream'&&t.intermittent!=='yes';
 f.ocean=f.wet&&t.waterway==='ocean';
 f.paint=f.ocean?'ocean':f.kind;
 if(f.kind==='stream'&&t.intermittent==='yes')f.paint='wash';
 if(f.kind==='road'&&(/gravel|unpaved|dirt|ground/.test(t.surface)||t.highway==='track'))f.paint='gravel';
 f.rgb=material[f.paint];
 f.color='rgb('+f.rgb.map(v=>round(v*255)).join(',')+')';
 if(f.kind==='building'){
   const levels=Number(t['building:levels']);
   const standard={roof:4,garage:4,storage_tank:6,hotel:9,apartments:9,train_station:8,toilets:4};
   f.height=round(Number(t.height)||levels*3.3||standard[t.building]||7);
   f.levels=t.building==='roof'?1:clamp(round(levels||f.height/3.4),1,max(1,floor(f.height/2.6)));
   const extent=f.extent={west:Infinity,east:-Infinity,north:Infinity,south:-Infinity};
   for(const ring of f.rings)for(const [x,z] of ring){
     extent.west=min(x,extent.west);extent.east=max(x,extent.east);
     extent.north=min(z,extent.north);extent.south=max(z,extent.south)
   }
   f.source=f.origin==='USA Structures'?'generated height':f.origin?'estimated height via Overture':f.bounds?'tile height, may be estimated':t.height?'mapped height':levels?'estimated from '+levels+' mapped storey'+(levels===1?'':'s'):'estimated height';
 }else{
   const widths={motorway:12,trunk:10,secondary:8,minor:6,primary:8,tertiary:7,residential:6,unclassified:5,service:4,track:3,cycleway:3,steps:1.5};
   f.width=f.wet?({river:12,canal:6,stream:3}[t.waterway]||3):Number(t.width)||Number(t.lanes)*3.4||widths[t.highway]||
     ({rail:3.6,platform:3,stream:3,path:2,road:5})[f.kind]||2;
 }
}
// Rasterize at actual hex centres. Only tiles containing features allocate
// storage. A second layer preserves the mapped wash under a bridge.
function features(items,points=[]){
 const venue=pointStadium(area);
 if(!items){
   if(!atRim&&!venue)return;
   items=atRim?OSM_EXTRACT:[]
 }
 if(venue&&!items.some(f=>f.kind==='stadium')){
   items=items.filter(f=>{
     if(f.kind!=='building')return true;
     const p=f.rings[0],x=p.reduce((s,v)=>s+v[0],0)/p.length,z=p.reduce((s,v)=>s+v[1],0)/p.length;
     return !inBoundary(venue.rings[0],x,z)
   });
   items.push(venue)
 }
 const priority={stadium:7,water:-1,stream:0,parking:1,path:2,road:3,platform:4,rail:5,building:6};
 const tiles=new Map(),tracks=new Map(),decks=new Map();
 function tileKey(i,j){return (j>>6)*256+(i>>6)}
 // Store whole ocean scanlines as spans rather than millions of references.
 const spans=new Map();
 function at(i,j){
   const land=tiles.get(tileKey(i,j))?.[(j&63)*64+(i&63)];
   if(land)return land;
   const row=spans.get(j);
   if(row)for(let k=0;k<row.length;k+=3)if(i>=row[k]&&i<row[k+1])return row[k+2]
 }
 function put(i,j,f){
   const key=tileKey(i,j);
   let tile=tiles.get(key);
   if(!tile){tile=new Array(4096);tiles.set(key,tile)}
   tile[(j&63)*64+(i&63)]=f
 }
 function polygon(f){
   // Even-odd scanlines preserve interior courtyards.
   const b=f.bounds||{north:-Infinity,south:Infinity,west:-Infinity,east:Infinity};
   let north=Infinity,south=-Infinity;
   for(let ring of f.rings)for(let [,y] of ring){north=min(north,y);south=max(south,y)}
   let best=-Infinity;
   for(let j=ceil(max(north,b.north)/hexRow);j<=floor(south/hexRow)&&j*hexRow<b.south;j++){
     const y=j*hexRow,shift=(j&1)*.5,xs=[];
     for(let ring of f.rings)for(let k=1;k<ring.length;k++){
       const [x0,y0]=ring[k-1],[x1,y1]=ring[k];
       if((y0>y)!==(y1>y))xs.push(x0+(x1-x0)*(y-y0)/(y1-y0))
     }
     xs.sort((a,b)=>a-b);
     for(let k=0;k+1<xs.length;k+=2){
       const start=ceil(max(xs[k],b.west)-shift),end=ceil(min(xs[k+1],b.east)-shift);
       if(f.wet){
         if(end<=start)continue;
         if(!spans.has(j))spans.set(j,[]);
         spans.get(j).push(start,end,f);
         continue
       }
       for(let i=start;i<end;i++)if(!f.origin||!at(i,j))put(i,j,f);
       // Pick an interior scanline, including for concave roofs and courtyards.
       if(f.tags['addr:housenumber']&&end>start){
         const score=end-start-abs(y-(north+south)/2);
         if(score>best){best=score;f.anchor=[floor((start+end-1)/2)+shift,y]}
       }
     }
   }
 }
 function line(f){
   const pts=f.rings[0],r=f.width/2;
   const b=f.bounds||{west:-5750,east:2051,north:-2050,south:3301};
   let distance=0;
   for(let k=1;k<pts.length;k++){
     const [x,y]=pts[k-1],[u,v]=pts[k],dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
     if(!len)continue;
     const ux=dx/len,uy=dy/len;
     // Restrict each scanline to the segment's thickness, including end caps.
     for(let j=ceil(max(b.north,min(y,v)-r)/hexRow);j*hexRow<=max(y,v)+r&&j*hexRow<b.south;j++){
       const z=j*hexRow,shift=(j&1)*.5;
       const x0=dy?x+dx*clamp((z-r-y)/dy,0,1):x,x1=dy?x+dx*clamp((z+r-y)/dy,0,1):u;
       for(let i=ceil(max(b.west,min(x0,x1)-r)-shift);i+shift<=max(x0,x1)+r&&i+shift<b.east;i++){
         const a=i+shift-x,b=z-y,s=a*ux+b*uy,q=clamp(s,0,len),side=b*ux-a*uy;
         if((s-q)**2+side**2>r*r)continue;
         const key=j*16384+i;
         if(f.bridge){
           if(s<0||s>len)continue;
           decks.set(key,{f,segment:k-1,t:q/len,edge:abs(side)>r-.76})
         }else put(i,j,f);
         if(f.kind==='rail')tracks.set(key,{x:x+ux*q,z:y+uy*q,detail:[Math.atan2(uy,ux),side,(distance+s)%8]})
       }
     }
     distance+=len
   }
 }
 for(let f of items)dimensions(f);
 items.sort((a,b)=>Number(a.bridge)-Number(b.bridge)||priority[a.kind]-priority[b.kind]||(a.bounds&&a.height? a.height-b.height:0));
 for(let f of items)f.area?polygon(f):line(f);
 osm={items,points,at,tracks,decks,labels:addressLabels(items,points,at)};
 refitStructures()
}
function refitStructures(){
 if(!osm)return;
 osm.riverLevel=riverProfile(osm.items);
 // Sample the centre line across the track width. The fractional ballast
 // layer meets the next hex without a full metre jump in the rails.
 for(let track of osm.tracks.values())track.grade=wideHeight(track.x,track.z);
 for(let f of osm.items){
   const pts=f.rings[0];
   if(f.kind==='stadium'){
     const levels=f.field.map(([x,z])=>wideHeight((x+f.x+43)/2,(z+f.z)/2)).sort((a,b)=>a-b);
     f.floor=round(levels[floor(levels.length/2)])
   }
   if(f.height){
     // One level foundation per footprint, even on a noisy DEM.
     const samples=pts.slice(1).map(([x,y])=>wideHeight(x,y)).sort((a,b)=>a-b);
     f.floor=round(samples[floor(samples.length/2)])
   }
   if(f.bridge){
     f.ends=pts.map(([x,y])=>wideHeight(x,y));
     // Raise low decks where the DEM represents the water underneath.
     if(f.bounds){
       for(let k=1;k<pts.length;k++){
         const [x,z]=pts[k-1],[u,v]=pts[k],a=(x+u)/2,b=(z+v)/2;
         const j=round(b/hexRow),water=osm.at(round(a-(j&1)*.5),j);
         if(water?.wet){
           const clearance=waterLevel(water,a,b)+4;
           f.ends[k-1]=max(f.ends[k-1],clearance);f.ends[k]=max(f.ends[k],clearance)
         }
       }
     }
   }
 }
}
function deckTop(d){
 const top=mix(d.f.ends[d.segment],d.f.ends[d.segment+1],d.t);
 return d.f.kind==='rail'||d.f.kind==='road'?top:round(top)
}
function soil(i,j){
 const f=osm?.at(i,j);
 if(f?.height||f?.kind==='stadium')return f.floor;
 const key=j*16384+i,deck=osm?.decks.get(key);
 if(f?.wet){
   const level=waterLevel(f,i+.5*(j&1),j*hexRow);
   return deck?min(level,floor(deckTop(deck))-2):level
 }
 if(deck)return floor(deckTop(deck))-(deck.t<.12||deck.t>.88?1:4);
 if(f?.kind==='road')return wideHeight(i+.5*(j&1),j*hexRow);
 if(f?.kind==='rail')return floor(osm.tracks.get(key).grade);
 return round(wideHeight(i+.5*(j&1),j*hexRow))-(f?.kind==='stream'?1:0)
}
function mappedAt(x,y){
 if(!osm)return;
 const j=round(y/hexRow),i=round(x-(j&1)*.5);
 return osm.decks.get(j*16384+i)?.f||osm.at(i,j)
}
function describe(f){
 if(!f)return 'No mapped structure here';
 if(f.kind==='stadium')return 'Point Stadium · Johnstown, PA · Mapped venue and pitch · Modeled stands and field markings';
 if(f.wet)return [f.tags.name,f.tags.waterway||'Water',f.ocean?'Sea level':'Estimated surface level'].filter(Boolean).join(' · ');
 const t=f.tags,parts=[t.name||t.ref||t.amenity||f.kind];
 const type=t.building==='yes'?'building':t.building||t.highway||t.railway||t.waterway||f.kind;
 if(type!==parts[0])parts.push(type.replaceAll('_',' '));
 if(f.bridge)parts.push('bridge · estimated clearance');
 if(f.numbers)parts.push('House '+[...f.numbers].join(', '));
 if(t['addr:street']||t['addr:housenumber'])parts.push([t['addr:housenumber'],t['addr:street']].filter(Boolean).join(' '));
 if(f.height){
   parts.push(f.height+' m ('+f.source+')',f.levels+' floors · '+(t['building:levels']?'mapped count':'estimated count'));
   if(f.origin)parts.push((f.origin==='USA Structures'?'FEMA/ORNL':'Overture Maps')+' · '+f.origin+' footprint');
   if(f.gable)parts.push('Gable · '+f.gable.source+' · estimated rise '+f.gable.rise.toFixed(1)+' m');
   if(f.damage)parts.push(round(100*f.damage)+'% of bays collapsed')
 }
 else if(!f.area)parts.push(f.width+' m '+(Number(t.width)?'mapped':'estimated')+' width');
 if(t.surface)parts.push(t.surface);
 if(t.gauge)parts.push(t.gauge+' mm gauge');
 if(t.intermittent==='yes')parts.push('intermittent');
 return parts.join(' · ')
}

// At map overview scales the spacing between sampled hexes exceeds most
// path widths. Trace the centre lines to keep the network connected.
function drawNetwork(sx,sy){
 if(!osm||step<4)return;
 ctx.save();ctx.lineCap=ctx.lineJoin='round';
 for(const f of osm.items){
   if(f.area||f.wet&&step<8)continue;
   ctx.beginPath();
   let start=true;
   for(const [x,y] of f.rings[0]){
     const px=sx(x),py=sy(y,wideHeight(x,y));
     if(start)ctx.moveTo(px,py);else ctx.lineTo(px,py);
     start=false
   }
   ctx.strokeStyle=f.bridge?'#fff2cd':f.kind==='rail'?'#322d28':f.color;
   ctx.lineWidth=max(f.bridge?3:f.kind==='rail'?2:1,f.width*z);
   ctx.stroke();
   if(f.kind==='rail'||f.bridge){
     ctx.strokeStyle=f.bridge?'#574534':'#dfd2ba';
     ctx.lineWidth=max(1,ctx.lineWidth*.48);
     if(!f.bridge)ctx.setLineDash([2,4]);
     ctx.stroke();ctx.setLineDash([])
   }
 }
 ctx.restore()
}

function showFeature(element,f){
 element.textContent=describe(f);
 if(!f?.id||f.origin)return;
 const link=document.createElement('a');
 link.href='https://www.openstreetmap.org/'+f.id;
 link.textContent='OpenStreetMap ↗';
 link.target='_blank';link.rel='noopener';
 element.append(' · ',link)
}
function localImagery(x,y){
 const label=photo&&max(abs(x),abs(y))<=1000?'USGS NAIP':'Synthetic colors';
 const source=$('source');
 if(source.textContent){
   let text=source.textContent.replace(/USGS NAIP|Synthetic colors/,label);
   if(!area.rim&&lidar){
     text=text.replace('USGS 3DEP 1 m + ','');
     if(lidarMargin(lidarX(x),lidarZ(y))>=0)text='USGS 3DEP 1 m + '+text
   }
   if(source.textContent!==text)source.textContent=text
 }
}
