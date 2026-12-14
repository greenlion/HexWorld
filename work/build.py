from pathlib import Path
import json
s=Path('outputs/South-Rim.html').read_text()
s=s.replace('</style>','''body:not(.flat) :is(#map,#pin,header,aside,nav,#tip,#return3),.flat #space{display:none}
#world{width:100vw;height:100vh;background:#88bed4}
.ui{position:fixed;display:flex;align-items:center;gap:6px;padding:6px;background:#102221ed;border:1px solid #ffffff2c;border-radius:14px;box-shadow:0 6px 16px #0002}
#banner{top:18px;left:18px;padding:15px 18px;display:block}
#coords3{white-space:pre-line}#coords3,#bearing{font:11px ui-monospace,monospace;letter-spacing:.6px}
#loc{right:18px;top:18px}#bearing,#actions,#note3{left:50%;transform:translateX(-50%)}
#bearing{top:18px;padding:9px 14px}#actions{bottom:46px}#note3{bottom:118px;padding:7px 14px;font-size:12px;white-space:nowrap}
#focus{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);text-shadow:0 1px 3px #000;font:28px monospace;pointer-events:none}
#tip a{pointer-events:auto}#note3,#tip{width:max-content;max-width:94vw;white-space:normal;text-align:center}
#return3{position:fixed;right:80px;top:20px;background:#172625;z-index:2}#info{max-height:72vh;overflow:auto;z-index:4}
@media(max-width:880px){#bearing{display:none}#loc{top:126px;left:18px;right:auto}#actions{width:max-content;max-width:97%;flex-wrap:wrap;justify-content:center}#actions>*{padding:9px}#note3{bottom:151px;font-size:10px;max-width:98%;white-space:normal}}
</style>
<div id="space"><canvas id="world"></canvas><div class="roofLabels" id="roofs3"></div>
<div id="banner" class="ui"><small>GRAND CANYON &nbsp; / &nbsp; 3D TERRAIN</small><h1>South Rim</h1><div id="coords3"></div></div>
<div class="ui" id="bearing"></div>
<div class="ui" id="loc"><select id="go" aria-label="Viewpoint"><option value="0">Visitor Center</option><option value="1">Plaza · on foot</option><option value="2">Canyon overlook</option><option value="3">Aerial view</option><option value="4">Grand Canyon Depot</option><option value="5">Railway bridge</option><option value="6">South Entrance Road bridge</option><option value="7">Grand Canyon Village</option></select><button id="flat3">2D map</button><button id="layers3">Data</button></div>
<div class="ui" id="dash" hidden>
<div><small id="road"></small><strong id="instruction"></strong><progress id="distance" aria-label="Trip progress"></progress><div id="remaining"></div></div>
<div><button id="drive" class="on">Drive</button><select id="pace" aria-label="Travel speed"><option value="15">15 km/h</option><option selected value="40">40 km/h</option><option value="80">80 km/h</option><option value="160">160 km/h</option></select><button id="leave">Exit car</button></div>
</div><div id="focus">+</div>
<div class="ui" id="note3"></div><div class="ui" id="actions"><button id="fly3">Fly</button><button class="mode on">Explore</button><button class="mode">Dig</button><button class="mode">Build</button><select id="size3" aria-label="Brush radius"><option value="0">1 hex</option><option value="1">1 m radius</option><option value="3">3 m radius</option><option value="6">6 m radius</option></select><button id="back3">↶ Undo</button></div></div>
<button id="return3">Enter 3D</button>''')
s=s.replace("window.onresize=resize;resize();load()",Path('work/survey.js').read_text()+Path('work/driving.js').read_text()+Path('work/engine.js').read_text().replace('// BUILDINGS',Path('work/ballpark.js').read_text()+Path('work/structures.js').read_text()+Path('work/architecture.js').read_text()).replace('// CAR CONTROLS',Path('work/car.js').read_text())+"""
features();
window.onresize=resize;resize();
previewTerrain=!atRim;
try{start3D()}catch(error){document.body.classList.add('flat');$('return3').textContent='3D error details';$('tip').textContent=error.message.slice(0,130);$('tip').style.cssText='white-space:normal;max-width:85vw';$('return3').onclick=()=>alert(error.message);console.error(error)}
load()""")
s=s.replace('function update(){','function update(){\n window.layerChange?.();').replace("function draw(){","function draw(){if(!document.body.classList.contains('flat')){pending=false;return}")
s=s.replace('Buildings are solid columns.','3D uses hollow buildings nearby. The 2D map has separate edits. Map history has').replace('Tap in Explore to center and zoom.', 'In 3D, use F to switch between walking and flying. Aim at the crosshair and click to edit. On the 2D map, tap Explore to center and zoom.')
s=s.replace('function demo(x,y){',Path('work/wide.js').read_text()+'\nfunction demo(x,y){')
s=s.replace('let jobs=[!dem&&terrain','let jobs=[lidarId&&!lidar&&!manualDEM&&loadLidar,backendSource&&!aster&&postgisTerrain,!dem&&terrain,!regional&&region')
s=s.replace('[d,p,o].join',"[d,p,o,regional?'AWS horizon':'Simulated horizon'].join")
s=s.replace('3D uses hollow buildings nearby.', 'View distance 39 km. Travel extends west to Grand Canyon Village and south to the road bridges. One-metre hexes cover a 2 km square around the camera. Coarser meshes begin beyond that square. Outside the central 2 km imagery square, surface colors are generated. Manually opening an ASTER file overrides the local DEM for this session. 3D uses hollow buildings nearby.')
s=s.replace("aster?'ASTER GDEM':dem?", "lidar?'USGS 3DEP 1 m · PostGIS':aster|| (dem?").replace("'Simulated elevation',p=", "'Simulated elevation'),p=")
s=s.replace("aster=true;update()", "manualDEM=true;lidar=null;aster='ASTER GDEM · local file';update()")
s=s.replace("'. Trees are estimated.", "(lidar?'. USGS 3DEP bare-earth lidar covers the full block area at 1 m spacing. Hex centres use bilinear sampling and block tops round to whole metres. Beyond this area the terrain blends into '+(aster|| (dem?'AWS terrain':'the background terrain'))+'.':(aster?'. ASTER samples are about 30 m apart and interpolated to hex centres.':'.')+(lidarId&&!manualDEM&&!loading?' USGS 1 m data unavailable. Retry online to reload.':''))+' Trees are estimated.")
s=s.replace('Canyon overlook','Canyon panorama')
# Replace the legacy online-only canvas overlay with the bundled OSM geometry.
items=json.loads(Path('data/south-rim-osm.json').read_text())
extract=json.dumps(items, separators=(',', ':')).replace('<',r'\u003c')
stadium=Path('work/stadium.js').read_text().replace('POINT_STADIUM_WAYS',json.dumps(json.loads(Path('data/point-stadium.json').read_text()),separators=(',', ':')))
features=Path('work/features.js').read_text().replace('OSM_EXTRACT',extract)
s=s[:s.index('async function features()')]+features+'\n'+stadium+'\n'+Path('work/water.js').read_text()+'\n'+Path('work/addresses.js').read_text()+'\n'+Path('work/vector.js').read_text()+'\n'+Path('work/roof-tiles.js').read_text()+'\n'+Path('work/us-buildings.js').read_text()+'\n'+Path('work/imagery-buildings.js').read_text()+'\n'+Path('work/travel.js').read_text()+'\n'+s[s.index('function load()'):]
s=s.replace(',!osm&&features',',!atRim&&!mapComplete&&globalFeatures,!area.waterReady&&loadWater').replace("osm?'OSM'", "osm?'OpenStreetMap · South Rim'")
s=s.replace(" Trees are estimated.", " OpenStreetMap provides footprints and routes. Heights without tags, widths without tags, foundations, windows, roofs and bridge clearances are estimated. Intermittent streams appear as dry washes. Tunnels are omitted. Click in Explore to inspect the crosshair or tap a map hex. Trees are estimated.")
s=s.replace('<b>Map layers</b>', '<b>Map layers</b><p>South Rim · OpenStreetMap extract · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank">ODbL 1.0</a></p>')
a,b=s.index('function draw(){'),s.index('let drag;')
view=s[a:b].replace('height(', 'wideHeight(')
view=view.replace('max(-1000,cx','(cx').replace('min(1000,cx','(cx')
view=view.replace('max(-1000,cy','(cy').replace('min(1000,cy','(cy')
view=view.replace('abs(y+row)>1000?top-70:','').replace('j*100+i','j*512+i').replace('floor(y/32)*100','floor(y/32)*512')
view=view.replace('rgb=photo&&photo(x,y)','rgb=photo&&max(abs(x),abs(y))<=1000&&photo(x,y)')
a1,b1=view.index(' let code=osm?'),view.index(' if(Y>H')
view=view[:a1]+""" let code=mappedAt(x,y);
 if(code?.height||code?.kind==='stadium')h=code.floor;
 if(code?.wet)h=waterLevel(code,x,y);
 let building=code?.height?mappedRoofTop(code,x,y)-h:0,roof=building+edit>0&&building>0,top=h+building+edit,Y=sy(y,top);
"""+view[b1:]
view=view[:view.index('code===1?')]+"code?.bridge?'#c3ad8a':code?code.color:"+view[view.index("rgb?'rgb("):]
view=view.replace(" let pin=$('pin');"," localImagery(cx,cy);drawNetwork(sx,sy);planOutlines(sx,sy);drawJourney(sx,sy);inspectMap(sx,sy);\n drawAddresses($('roofs2'),(x,h,y)=>[sx(x),sy(y,h),(x-cx)**2+(y-cy)**2]);\n let pin=$('pin');")
view=view.replace('origin=wideHeight(0,0)','origin=rimElevation').replace('let cliff=h<origin-32','let canyon=canyonCell(x,y),cliff=canyon&&h<origin-32')
view=view.replace(' if(cliff&&!rgb',""" if(!canyon&&!code&&!changed){
   green=canGrow(h)&&sin(x/78)+sin(y/71)+rand>-.2;
   col=canGrow(h)?(green?'#576e42':'#888953'):'rgb('+(115+shade)+','+(113+shade)+','+(109+shade)+')'
 }else if(cliff&&!rgb""")
view=view.replace('!changed&&green&&rand','!changed&&!cliff&&green&&rand')
view=view.replace(' if(!canyon&&!code&&!changed){', ''' if(code?.kind==='stadium'&&!changed)col='rgb('+stadiumSurface(code,x,y).map(v=>round(255*v)).join(',')+')';
 if(!canyon&&!code&&!changed){''')
s=s[:a]+view+s[b:]
s=s.replace('cx=clamp(a+(x-e.clientX)/z,-1000,1000);cy=clamp(b+(y-e.clientY)/z/pitch,-1000,1000)', 'cx=a+(x-e.clientX)/z;cy=b+(y-e.clientY)/z/pitch')
s=s.replace('drag=null;if(moved)return;', 'drag=null;if(moved){followPosition(cx,cy);return}')
s=s.replace('canvas.onpointercancel=()=>drag=null;', 'canvas.onpointercancel=()=>{drag=null;followPosition(cx,cy)};')
s=s.replace('pending=false;ctx.clearRect','pending=false;followPosition(cx,cy);ctx.clearRect')
s=s.replace("if(!mode||r<step/2", "if(!mode)showFeature($('tip'),mappedAt(x,y));\n if(!mode||r<step/2")
# Location selection is shared between the two views. Keep the template standalone.
s=s.replace('</style>',Path('work/locations.css').read_text()+'</style>')
s=s.replace('</h1>','<button class="locationButton" title="Choose location (L)">Location ▾</button></h1>')
s=s.replace('<script>',Path('work/locations.html').read_text()+'<script>\n'+Path('work/locations.js').read_text())
s=s.replace('lat=36.0592,lon=-112.1093,mx=90090,my=110960,','')
s=s.replace('window.onresize=resize;resize();','window.onresize=resize;setupLocations();resize();')
s=s.replace('localStorage.southRimHex1',"localStorage[storageKey('southRimHex1')]")
s=s.replace('cx=cy=0;','cx=spawnX;cy=spawnZ;')
s=s.replace("sx(0)+'px';pin.style.top=sy(0,wideHeight(0,0)", "sx(spawnX)+'px';pin.style.top=sy(spawnZ,wideHeight(spawnX,spawnZ)")
s=s.replace("(lat-cy/my).toFixed(5)+'° N  '+(-lon-cx/mx).toFixed(5)+'° W  /  '","coordinates(cx,cy)+'  /  '")
s=s.replace('function demo(x,y){','function demo(x,y){\n if(!area.rim)return 120+35*sin(x/350)+22*cos(y/165)+8*sin((x+y)/56);')
a=s.index('async function terrain()',s.index('async function pixels('))
s=s[:a]+s[s.index('const bounds=',a):]
s=s.replace('!photo&&imagery','atRim&&!photo&&imagery')
for tag in ['<p>South Rim ·','<label>Open ASTER','<p>Use the unzipped']:
    s=s.replace(tag,tag.replace('>',' class="rimOnly">'))
s=s.replace(" $('undo').disabled", """ if(!area.rim){
   const spacing=base=>round(40075017*cos((lat-area.z/my)*Math.PI/180)/(256*2**tileZoom(base)));
   const farSpacing=regional?.zoom!=null?round(40075017*cos((lat-area.z/my)*Math.PI/180)/(256*2**regional.zoom)):spacing(9);
   const source=dem?'AWS terrain · ~'+spacing(13)+' m grid':regional?'AWS regional · ~'+farSpacing+' m grid':'Simulated elevation';
   $('source').textContent=(loading?'Loading · ':'')+source+' · Synthetic colors · '+(regional?'AWS horizon ~'+farSpacing+' m':dem?'Extended edge heights':'Simulated horizon')+' · '+mapStatus;
   $('layers').textContent=source+'. '+(regional||dem?'Elevations are interpolated to one-metre hexes. ':'Terrain is generated. ')+
     'Ground shows the sampled terrain elevation before building and editing. Camera shows the viewing height above sea level. The 2 km block square follows the camera. Colors and trees are generated. '+mapStatus+'. OpenFreeMap supplies building footprints, roads, paths, railways and bridges where mapped. Tile heights may be estimated. Widths and bridge clearances are approximate. Tunnels are omitted. Lidar and aerial terrain colors are local to South Rim. Use F to fly or walk and M to switch views. Map edits and 3D edits save separately at this location.'
 }
 if(!area.rim&&lidar)$('layers').textContent+=' Within South Rim lidar coverage, USGS 3DEP one-metre elevations take precedence and blend into the surrounding terrain at the edge.';
 if(canyonCover(area.x,area.z)>0)$('layers').textContent+=' Canyon rock bands and vegetation are generated from elevation and location.';
 $('layers').textContent+=' Water follows mapped shorelines and channels. Ocean level is 0 m. Inland levels, narrow channel widths and ripples are estimated. Water is a static surface.';
 if(!area.waterReady&&!loading)$('source').textContent+=' · Limited distant water';
 if(destination)$('source').textContent='Loading next area · '+$('source').textContent;
 $('credits').hidden=area.rim&&!area.water;
 if(atRim&&$('file').parentElement)$('file').parentElement.hidden=!area.rim;
 requestImageryBuildings();
 if(buildingJob?.center===area&&buildingJob.message.startsWith('Checking'))$('source').textContent+=' · Loading buildings';
 $('layers').textContent+=imageryBuildingStatus();
 $('undo').disabled""")
s=s[:s.index("for(let job of jobs)",s.index("function load(){"))]+"beginLoads(jobs)}"+s[s.index("\n",s.index("function load(){")):]
s=s.replace("get(url){let res=await fetch(url,{signal:AbortSignal.timeout(18000)", "get(url,timeout=18000){let res=await fetch(url,{signal:AbortSignal.timeout(timeout)")
s=s.replace("async function pixels(url,w){","async function pixels(url,w,timeout=w===256?45000:18000){")
s=s.replace("await (await get(url)).blob()", "await (await get(url,timeout)).blob()")
s=s.replace("g=c.getContext('2d');g.drawImage(img", "g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img")
s=s.replace("$('retry').onclick=load", "$('retry').onclick=()=>area.rim?load():followPosition(focusX,focusZ,true)")
s=s.replace('<canvas id="map"></canvas>', '<canvas id="map"></canvas><div class="roofLabels" id="roofs2"></div>')
s=s.replace('<b>Map layers</b>', '''<b>Map layers</b><p><label><input type="checkbox" id="addresses" checked> Show building addresses</label></p>
<p><label><input type="checkbox" id="imageryBuildings" checked> Use imagery-derived buildings</label></p>
<p>Supplemental footprints from <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener">Overture Maps and contributors</a> and <a href="https://gis-fema.hub.arcgis.com/pages/usa-structures" target="_blank" rel="noopener">FEMA/ORNL USA Structures</a>. Aerial imagery from USDA and <a href="https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer" target="_blank" rel="noopener">USGS The National Map</a>. Imagery-based outlines and roof forms are estimates.</p>
<p>Labels use mapped addresses. Global tiles supply house numbers only. Unmatched buildings stay unlabeled. Move closer to see overlapping labels.</p>''')
s=s.replace('setupLocations();resize();', '''setupLocations();resize();
$('addresses').onchange=()=>{schedule();window.redrawLabels?.()};''')
s=s.replace('<footer>', '<footer><span id="credits" hidden><a href="https://openfreemap.org/" target="_blank">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank">© OpenMapTiles</a> · </span>')
s=s.replace('</aside>', '''<button id="survey" title="Inspect building supports" aria-label="Inspect building supports">▥</button></aside>
<section id="surveyPanel" hidden aria-label="Building inspection">
<button id="surveyClose" aria-label="Close inspection">×</button><small>STRUCTURES · 3D EDITS</small>
<h2 id="structureName"></h2><p id="structureInfo"></p><strong id="supportInfo"></strong>
<p>Generated interiors and supports. Game simulation only. Rings every 200 m.</p></section>''')
s=s.replace('</style>', '''body:not(.flat) #surveyPanel,.flat:has(#surveyPanel:not([hidden])) #pin{display:none}
#surveyPanel{position:fixed;left:18px;top:145px;max-width:min(280px,54vw);background:#102221f5;border:1px solid #ffffff33;padding:16px;border-radius:14px;line-height:1.45;font-size:13px;max-height:48vh;overflow:auto}
#surveyPanel h2{font-size:18px;line-height:1.15}#surveyPanel strong{color:#9ae4d1}
#surveyClose{float:right;padding:3px 9px;font-size:19px}#surveyPanel p:last-child{color:#bdd0c9;margin-bottom:0}
</style>''')
s=s.replace('Show building addresses</label></p>', 'Show building addresses</label></p><p>Nearby floors, stairs, glass and supports are generated from footprints. Collapse uses simplified game physics. In Walk, drag to orbit the avatar. Dig removes material and Undo restores it.</p>')
# Keep the fictional board separate from geographic coordinates and saved terrain.
board=Path('work/afterlight.html').read_text()
game=Path('work/afterlight-rules.js').read_text()+Path('work/afterlight.js').read_text()
standalone=board.replace('href="?"','href="South-Rim-LOD-Fixed.html"')
Path('outputs/Afterlight.html').write_text(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    '<title>Afterlight · Orra</title><body style="margin:0">'+standalone+
    '<script>const root=document;\n'+game+'</script></body></html>')
s=s.replace('<button id="layers3">Data</button>', '<button id="layers3">Data</button><button onclick="location.search=&quot;?game=afterlight&quot;">Afterlight</button>')
s=s.replace('\nfeatures();\nwindow.onresize=resize;', "\nif(query?.get('game')!=='afterlight')features();\nwindow.onresize=resize;")
start=s.rindex('window.onresize=resize;')+len('window.onresize=resize;')
stop=s.index('</script>',start)
s=s[:start]+"""
if(query?.get('game')==='afterlight'){
 window.onresize=null;
 document.title='Afterlight · Orra';
 document.body.replaceChildren();
 const root=document.body.attachShadow({mode:'open'});
 root.innerHTML="""+json.dumps(board)+""";
"""+game+"""
}else{
"""+s[start:stop]+"\n}\n"+s[stop:]
Path('rim/dist/index.html').write_text(s)
Path('outputs/South-Rim-LOD-Fixed.html').write_text(s)
Path('work/check3.js').write_text(s.split('<script>')[1].split('</script>')[0])
