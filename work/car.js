// Runs inside start3D so the driver shares terrain, bridge and streaming state.
function roadHeight(x,z){
 const [i,j]=addr(x,z),deck=osm?.decks.get(j*16384+i);
 const paved=pavement(x,z,i,j);
 if(paved!==undefined)return paved;
 if(deck)return deckTop(deck);
 const f=osm?.at(i,j);
 if(f?.kind==='rail')return osm.tracks.get(j*16384+i).grade+.12;
 return f?.wet?soil(i,j):wideHeight(x,z)
}
function distanceLabel(m){
 return m<1000?Math.ceil(m)+' m':(m/1000).toFixed(1)+' km'
}
function dashboard(){
 const {length,d,turns,playing,label}=journey;
 const index=turns.findIndex(t=>t.d>d),next=turns[index];
 const street=turns[index-1]?.name||'Car view';
 $('road').textContent=next?street:'Car view';
 let instruction='Arrived at the nearest road';
 if(next){
   const {type,modifier,exit}=next.turn;
   const action=type==='arrive'?'Arrive':exit?'Take exit '+exit:
     [type==='new name'?'Continue':type,modifier].filter(Boolean).join(' ');
   instruction=action.charAt(0).toUpperCase()+action.slice(1)+(next.name?' onto '+next.name:'')+' in '+distanceLabel(next.d-d)
 }
 $('instruction').textContent=instruction;
 $('remaining').textContent=distanceLabel(length-d)+' left · '+label;
 $('distance').max=length;$('distance').value=d;
 $('drive').textContent=d>=length?'Replay':playing?'Pause':'Drive'
}
function positionCar(){
 const {d}=journey;
 const p=routePoint(journey,d),back=routePoint(journey,d-3),front=routePoint(journey,d+7);
 X=p.x;Z=p.z;
 // Follow the rendered incline and look along the approaching grade.
 const h=roadHeight(X,Z),ahead=roadHeight(front.x,front.z),behind=roadHeight(back.x,back.z);
 Y=h+1.65;
 yaw=Math.atan2(front.x-back.x,back.z-front.z);
 tilt=-.106+clamp(Math.atan2(ahead-behind,10),-.18,.18);
 dirty=true;dashboard()
}
function playCar(play){
 if(!journey)return;
 if(play&&journey.d>=journey.length){journey.d=0;positionCar()}
 journey.playing=play;dashboard()
}
function advanceCar(dt){
 if(!journey.playing||loading||document.hidden)return;
 journey.d=min(journey.length,journey.d+dt*Number($('pace').value)/3.6);
 if(journey.d>=journey.length)journey.playing=false;
 positionCar()
}
function exitCar(){
 if(!journey)return;
 journey=null;keys.clear();$('dash').hidden=true;
 document.body.classList.toggle('driving',false);
 place(X,Z,12,yaw,-.36)
}
restoreJourney();
if(journey){
 presetAltitude=null;walk=false;
 document.body.classList.toggle('driving',true);$('dash').hidden=false;
 $('drive').onclick=()=>playCar(!journey.playing);
 $('leave').onclick=exitCar;
 $('pace').onchange=e=>e.target.blur();
 positionCar()
}
