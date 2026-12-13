from pathlib import Path
s=Path('outputs/South-Rim.html').read_text()
s=s.replace('</style>','''body:not(.flat) :is(#map,#pin,header,aside,nav,#tip,#return3),.flat #space{display:none}
#world{width:100vw;height:100vh;background:#88bed4}
.ui{position:fixed;display:flex;align-items:center;gap:6px;padding:6px;background:#102221ed;border:1px solid #ffffff2c;border-radius:14px;box-shadow:0 6px 16px #0002}
#banner{top:18px;left:18px;padding:15px 18px;display:block}
#coords3,#bearing{font:11px ui-monospace,monospace;letter-spacing:.6px}
#loc{right:18px;top:18px}#bearing,#actions,#note3{left:50%;transform:translateX(-50%)}
#bearing{top:18px;padding:9px 14px}#actions{bottom:46px}#note3{bottom:118px;padding:7px 14px;font-size:12px;white-space:nowrap}
#focus{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);text-shadow:0 1px 3px #000;font:28px monospace;pointer-events:none}
#return3{position:fixed;right:80px;top:20px;background:#172625;z-index:2}#info{max-height:72vh;overflow:auto;z-index:4}
@media(max-width:880px){#bearing{display:none}#loc{top:126px;left:18px;right:auto}#actions{width:max-content;max-width:97%;flex-wrap:wrap;justify-content:center}#actions>*{padding:9px}#note3{bottom:151px;font-size:10px;max-width:98%;white-space:normal}}
</style>
<div id="space"><canvas id="world"></canvas>
<div id="banner" class="ui"><small>GRAND CANYON &nbsp; / &nbsp; 3D TERRAIN</small><h1>South Rim</h1><div id="coords3"></div></div>
<div class="ui" id="bearing"></div>
<div class="ui" id="loc"><select id="go" aria-label="Viewpoint"><option value="0">Visitor Center</option><option value="1">Plaza · on foot</option><option value="2">Canyon overlook</option><option value="3">Aerial view</option></select><button id="flat3">2D map</button><button id="layers3">Data</button></div>
<div id="focus">+</div>
<div class="ui" id="note3"></div><div class="ui" id="actions"><button id="fly3">Fly</button><button class="mode on">Explore</button><button class="mode">Dig</button><button class="mode">Build</button><select id="size3" aria-label="Brush radius"><option value="0">1 hex</option><option value="1">1 m radius</option><option value="3">3 m radius</option><option value="6">6 m radius</option></select><button id="back3">↶ Undo</button></div></div>
<button id="return3">Enter 3D</button>''')
s=s.replace("window.onresize=resize;resize();load()",Path('work/engine.js').read_text()+"""
window.onresize=resize;resize();
try{start3D()}catch(error){document.body.classList.add('flat');$('return3').textContent='3D error details';$('tip').textContent=error.message.slice(0,130);$('tip').style.cssText='white-space:normal;max-width:85vw';$('return3').onclick=()=>alert(error.message);console.error(error)}
load()""")
s=s.replace('function update(){','function update(){\n window.layerChange?.();').replace("function draw(){","function draw(){if(!document.body.classList.contains('flat')){pending=false;return}")
s=s.replace('Buildings are solid columns.','3D uses hollow buildings nearby. The 2D map has separate edits. Map history has').replace('Tap in Explore to center and zoom.', 'In 3D, use F to switch between walking and flying. Aim at the crosshair and click to edit. On the 2D map, tap Explore to center and zoom.')
s=s.replace('function demo(x,y){',Path('work/wide.js').read_text()+'\nfunction demo(x,y){')
s=s.replace('let jobs=[!dem&&terrain','let jobs=[!regional&&region,!dem&&terrain')
s=s.replace('[d,p,o].join',"[d,p,o,regional?'AWS horizon':'Simulated horizon'].join")
s=s.replace('3D uses hollow buildings nearby.', 'View distance 39 km. The central 2 km square supports travel and editing. Distant terrain uses coarser meshes. Imported ASTER data takes priority inside its coverage. 3D uses hollow buildings nearby.')
s=s.replace('Canyon overlook','Canyon panorama')
Path('rim/dist/index.html').write_text(s)
Path('outputs/South-Rim-LOD-Fixed.html').write_text(s)
Path('work/check3.js').write_text(s.split('<script>')[1].split('</script>')[0])
