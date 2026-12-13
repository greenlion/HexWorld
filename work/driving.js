// Explicit searches only. Keep the selected points separate from editable text.
let journey=null;
async function travelRequest(url,signal){
 const response=await fetch(url,{signal,referrerPolicy:'origin'});
 if(!response.ok&&response.status!==400)throw Error('Service unavailable');
 return response.json()
}
function addressName({properties:p}){
 return [...new Set([p.name,[p.housenumber,p.street].filter(Boolean).join(' '),p.district,p.city,p.state,p.postcode,p.country].filter(Boolean))].join(', ')
}
function setupJourney(dialog,form,a,b){
 const status=$('tripStatus'),start=$('originText'),end=$('endText');
 let car=false,goal=null,request=null;
 function cancel(){
   request?.abort();request=null;status.textContent='';$('spawn').disabled=false
 }
 dialog.addEventListener('close',cancel);
 async function online(message,run){
   cancel();
   const controller=request=new AbortController();
   const timer=setTimeout(()=>controller.abort(),20000);
   status.textContent=message;$('spawn').disabled=true;
   try{await run(controller.signal)}
   catch(error){if(request===controller)status.textContent=error.userMessage||'Online request failed. Check your connection and try again.'}
   finally{clearTimeout(timer);if(request===controller){request=null;$('spawn').disabled=false}}
 }
 function clearStart(){cancel();start.value='';$('originList').replaceChildren()}
 function fill(x,y){clearStart();a.value=x;b.value=y}
 a.oninput=b.oninput=clearStart;
 $('here').onclick=()=>fill(+(lat-focusZ/my).toFixed(7),+(((lon+focusX/mx+540)%360)-180).toFixed(7));
 function changeMode(value){
   cancel();car=value;$('tripEnd').hidden=!car;
   $('cameraMode').classList.toggle('on',!car);$('carMode').classList.toggle('on',car);
   $('spawn').textContent=car?'Plan drive':'Spawn in 3D'
 }
 $('cameraMode').onclick=()=>changeMode(false);$('carMode').onclick=()=>changeMode(true);
 for(const id of ['origin','end']){
   const input=$(id+'Text'),list=$(id+'List'),button=$(id+'Find');
   input.oninput=()=>{
     cancel();list.replaceChildren();
     if(id==='end')goal=null;else a.value=b.value=''
   };
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();button.click()}};
   button.onclick=()=>{
     const q=input.value.trim();
     if(!q){input.focus();return}
     list.replaceChildren();
     online('Finding addresses…',async signal=>{
       const data=await travelRequest('https://photon.komoot.io/api/?limit=5&q='+encodeURIComponent(q),signal);
       if(signal.aborted)return;
       for(const feature of data.features){
         const [x,y]=feature.geometry.coordinates,point=parsePoint(y,x);
         if(!point)continue;
         const item=document.createElement('button');
         item.type='button';item.textContent=addressName(feature);
         item.onclick=()=>{
           cancel();
           if(id==='origin')fill(...point);else goal=point;
           input.value=item.textContent;list.replaceChildren();
           if(id==='origin'&&car)end.focus()
         };
         list.append(item)
       }
       status.textContent=list.childElementCount?'Choose a match above.':'No matches. Try adding a city or postal code.'
     })
   }
 }
 // Search unconfirmed text on form submit instead of reusing stale coordinates.
 form.noValidate=true;
 form.onsubmit=e=>{
   e.preventDefault();
   const point=parsePoint(a.value,b.value);
   if(!point){
     if(start.value.trim())$('originFind').click();
     else status.textContent='Enter a valid latitude and longitude or search for an address.';
     return
   }
   function spawn([y,x],trip){
     const url=new URL(location.href);
     url.searchParams.set('lat',y);url.searchParams.set('lon',x);
     if(trip){
       try{sessionStorage.setItem('hexearth.drive',JSON.stringify({url:url.href,trip}))}
       catch{status.textContent='Car view needs tab storage. Enable it and try again.';return}
     }
     location.assign(url.href)
   }
   if(!car)return spawn(point);
   if(!goal){status.textContent='Search for a destination and choose a match.';end.focus();if(end.value.trim())$('endFind').click();return}
   online('Planning a driving route…',async signal=>{
     const pair=[point,goal].map(([y,x])=>x+','+y).join(';');
     const data=await travelRequest('https://router.project-osrm.org/route/v1/driving/'+pair+'?steps=true&geometries=geojson&overview=false',signal);
     if(signal.aborted)return;
     const steps=data.routes?.[0]?.legs[0].steps;
     if(!steps||data.waypoints.some(w=>w.distance>1000)){
       status.textContent='No driving route close to both locations. Try addresses nearer connected roads.';return
     }
     const trip={label:end.value,steps:steps.map(s=>({name:s.name||s.ref,turn:s.maneuver,points:s.geometry.coordinates}))};
     if(!makeJourney(trip)){status.textContent='These stops share the same road point. Choose another destination.';return}
     const [x,y]=trip.steps[0].points[0];
     spawn([y,x],trip)
   })
 }
 return fill
}
// Index full step geometry by cumulative metres. Keep each maneuver at its
// exact vertex even where neighbouring steps repeat the same coordinate.
function makeJourney(trip){
 const path=[],turns=[];
 let length=0;
 for(const step of trip.steps){
   for(const [i,[lng,latitude]] of step.points.entries()){
     const prev=path.at(-1);
     let x=(lng-lon)*mx;
     x-=Math.round((x-(prev?.x||0))/(360*mx))*360*mx;
     const z=(lat-latitude)*my;
     if(prev)length+=Math.hypot(x-prev.x,z-prev.z);
     if(!prev||length>prev.d)path.push({x,z,d:length});
     if(!i)turns.push({d:length,name:step.name,turn:step.turn})
   }
 }
 if(!(length>0))return null;
 return {path,turns,length,label:trip.label,d:0,playing:false}
}
function routePoint(route,d){
 const path=route.path;
 let lo=0,hi=path.length-1;
 while(hi-lo>1){
   const mid=(lo+hi)>>1;
   if(path[mid].d<=d)lo=mid;else hi=mid
 }
 const a=path[lo],b=path[hi],t=Math.max(0,Math.min(1,(d-a.d)/(b.d-a.d)));
 return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}
}
function restoreJourney(){
 try{
   const saved=JSON.parse(sessionStorage.getItem('hexearth.drive'));
   if(!saved)return;
   sessionStorage.removeItem('hexearth.drive');
   if(saved.url===location.href)journey=makeJourney(saved.trip)
 }catch{/* Ordinary camera mode works without tab storage. */}
}
function drawJourney(sx,sy){
 if(!journey)return;
 const position=routePoint(journey,journey.d);
 const pixel=({x,z})=>[sx(x),sy(z,wideHeight(x,z))];
 ctx.save();ctx.beginPath();ctx.moveTo(...pixel(position));
 for(const point of journey.path)if(point.d>journey.d)ctx.lineTo(...pixel(point));
 ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle='#102221';ctx.stroke();
 ctx.lineWidth=4;ctx.strokeStyle='#63eeff';ctx.stroke();
 for(const [point,color] of [[journey.path.at(-1),'#ffb05f'],[position,'#63eeff']]){
   ctx.beginPath();ctx.arc(...pixel(point),7,0,2*Math.PI);
   ctx.fillStyle=color;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#102221';ctx.stroke()
 }
 ctx.restore()
}
