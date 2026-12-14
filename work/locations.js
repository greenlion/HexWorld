// One page per origin keeps edits, pending requests and GPU buffers isolated.
const places=[
 ['South Rim',36.0592,-112.1093],
 ['Ocean Beach',37.76,-122.511],
 ['New York',40.7536,-73.9836],
 ['Mount Fuji',35.3606,138.7274],
 ['Matterhorn',45.9763,7.6586],
 ['Table Mountain',-33.9628,18.4098],
 ['Yosemite Valley',37.7456,-119.5936],
 ['Point Stadium',40.3278,-78.92475]
];
const [,rimLat,rimLon]=places[0],rimLimits={west:-4680,east:1000,north:-1000,south:2250};
function parsePoint(a,b){
 const decimal=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
 if(!decimal.test(a)||!decimal.test(b)||Math.abs(+a)>90||Math.abs(+b)>180)return null;
 return [+a,+b===180?-180:+b]
}
const query=typeof location==='undefined'?null:new URLSearchParams(location.search);
const requested=query&&parsePoint(query.get('lat'),query.get('lon'));
const [startLat,startLon]=requested||[rimLat,rimLon];
const east=(startLon-rimLon)*90090,south=(rimLat-startLat)*110960;
const atRim=east>=rimLimits.west&&east<=rimLimits.east&&south>=rimLimits.north&&south<=rimLimits.south;
const spawnX=atRim?east:0,spawnZ=atRim?south:0;
const lat=atRim?rimLat:startLat,lon=atRim?rimLon:startLon;
const rad=lat*Math.PI/180,scale=Math.sqrt(1-.00669438*Math.sin(rad)**2);
const mx=atRim?90090:111319.49*Math.max(.000001,Math.cos(rad))/scale;
const my=atRim?110960:110574.28/scale**3;
const placeName=places.find(([,a,b])=>a===startLat&&b===startLon)?.[0]||(atRim?'South Rim':'Custom location');
const storageKey=key=>atRim?key:key+':'+lat+','+lon;
// Heuristic only. Tile elevations do not include land cover.
const treeLine=Math.max(0,3900-32*Math.abs(lat)-90*Math.max(0,Math.abs(lat)-45));
function canGrow(h){return h>0&&h<treeLine}
// Generated South Rim rock colors. Anchor both the stratum heights and the
// transition to geography, independent of the current elevation tile window.
// The ellipse fades across the surrounding plateaus. It is not land-cover data.
const rimElevation=2165;
const canyonX=(rimLon-lon)*mx,canyonZ=(lat-36.15)*my;
const canyonScaleX=1/(.32*mx),canyonScaleZ=1/(.18*my);
function canyonCover(x,z){
 const dx=(x-canyonX)*canyonScaleX,dz=(z-canyonZ)*canyonScaleZ;
 const t=Math.max(0,Math.min(1,(1-dx*dx-dz*dz)/.51));
 return t*t*(3-2*t)
}
function canyonCell(x,z){
 const cover=canyonCover(x,z);
 return cover===1||(cover>0&&hash(Math.round(x),Math.round(z)+7919)<cover)
}
function coordinates(x,z){
 let a=lat-z/my,b=lon+x/mx;
 if(Math.abs(a)>90){a=Math.sign(a)*180-a;b+=180}
 b=((b+180)%360+360)%360-180;
 return Math.abs(a).toFixed(5)+'° '+(a<0?'S':'N')+'  '+Math.abs(b).toFixed(5)+'° '+(b<0?'W':'E')
}
function setupLocations(){
 const dialog=$('locations'),form=$('destination'),a=$('latitude'),b=$('longitude');
 const fill=setupJourney(dialog,form,a,b);
 fill(startLat,startLon);
 for(const [name,x,y] of places){
   const button=document.createElement('button');
   button.type='button';button.textContent=name;
   button.onclick=()=>fill(x,y);
   $('presets').append(button)
 }
 const open=()=>{if(!dialog.open){
   $('info').hidden=true;window.stopMovement?.();dialog.showModal();$('originText').focus()
 }};
 for(const button of document.querySelectorAll('.locationButton'))button.onclick=open;
 dialog.onkeydown=e=>e.stopPropagation();
 window.addEventListener('keydown',e=>{
   if(e.code==='KeyL'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&e.target.tagName!=='SELECT'){e.preventDefault();open()}
 });
 $('cancelLocation').onclick=()=>dialog.close();
 if(requested){
   $('go').insertBefore(new Option('Spawn point','8',true,true),$('go').firstChild);
   $('home').title='Center on spawn point';
   $('pin').textContent='● '+placeName+' · Spawn'
 }
 if(!atRim){
   $('credits').hidden=false;
   document.title=placeName+' • HexEarth';
   for(const heading of document.querySelectorAll('h1')){
     heading.firstChild.textContent=placeName;
     heading.previousElementSibling.textContent='HEXEARTH  /  '+(heading.parentNode.id==='banner'?'3D TERRAIN':'2D MAP')
   }
   for(const node of document.querySelectorAll('.rimOnly'))node.hidden=true;
   $('go').replaceChildren(new Option('Spawn point','8'),new Option('On foot','1'),new Option('Aerial view','3'))
 }
 if(!requested&&(query.has('lat')||query.has('lon'))){
   $('invalidPoint').hidden=false;open()
 }
}
