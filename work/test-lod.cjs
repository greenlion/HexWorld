const assert=require('assert'),fs=require('fs'),window={addEventListener(name,handler){this[name]=handler}},innerWidth=1280,innerHeight=720,devicePixelRatio=1,localStorage={},requestAnimationFrame=()=>{},nodes={},gl=new Proxy({createProgram:()=>({})},{get:(t,k)=>t[k]||(()=>true)}),document={body:{classList:{contains:()=>false,toggle(){}}},getElementById(id){return nodes[id]??={getContext:()=>gl,style:{},classList:{toggle(){}}}},querySelectorAll:()=>Array.from({length:3},()=>({classList:{toggle(){}}}))};
let code=fs.readFileSync('work/check3.js','utf8').split('window.onresize=resize')[0];
eval(code.replace('render();requestAnimationFrame(frame)',`render();assert.equal(halfSpan,1000);
function checkCoverage(){
 for(let dx of [-1000,0,1000])for(let dz of [-1000,0,1000]){
   const [i,j]=addr(X+dx,Z+dz);
   assert(chunks.has(floor(i/chunkSize)+','+floor(j/chunkSize)));
   assert(sections(i,j).length>0)
 }
}
checkCoverage();
assert([...chunks.values()].some(c=>c.parts?.[0].surface&&c.parts[0].count>=chunkSize**2));
for(let j of [0,1])for(let f=0;f<6;f++){
 const off=offsets[j][f],dj=round(off/stride),di=off-dj*stride;
 assert(Math.abs(di+((j+dj)&1)*.5-j*.5-Math.cos((f+1)*Math.PI/3))<1e-6);
 assert(Math.abs(dj*row-Math.sin((f+1)*Math.PI/3))<1e-6)
}
console.log('One-metre top faces, wall directions and 2 km coverage passed');
// The origin is now the edge of the actual Visitor Center, not its interior.
assert.equal(mappedAt(0,9).id,'way/144432989');
const visitorLabel=osm.labels.find(l=>l.f===mappedAt(0,9));
assert.equal(visitorLabel.text,'8 South Entrance Road');
assert.equal(mappedAt(visitorLabel.x,visitorLabel.z),visitorLabel.f);
const visitor=mappedAt(0,9);
assert.equal(sections(...addr(0,9)).length,1); // terrain only under a polygon structure
assert(models.has(visitor)&&models.get(visitor).windows>0);
assert.equal(ground(0,9),visitor.floor+visitor.height);
assert(visitor.plan.door&&visitor.plan.stair);
assert.equal(ground(0,9),ground(3,10));
assert.equal(mappedAt(-2466,267).tags.building,'train_station');
assert.equal(mappedAt(-1180,448).tags.name,'Park Headquarters');
assert(!mappedAt(-1180,475)?.height); // courtyard
assert.equal(mappedAt(-1032,1880).tags.name,'South Entrance Road');
assert.equal(mappedAt(-3280,317).tags.gauge,'1435');
assert.equal(osm.items.filter(f=>f.bridge).length,8);
for(const f of osm.items.filter(f=>f.bridge)){
 const crossing=[...osm.decks].find(([key,d])=>{
   const j=round(key/16384),i=key-j*16384;
   return d.f===f&&d.t>.2&&d.t<.8&&osm.at(i,j)?.kind==='stream'
 });
 assert(crossing,f.id);
 const [key,d]=crossing,j=round(key/16384),i=key-j*16384,parts=sections(i,j);
 assert(parts[0][1]<parts[1][0]);
 assert.equal(parts[1][1],deckTop(d));
 if(f.kind==='rail')assert(parts.some(p=>p[3]===2.5&&p[0]===deckTop(d)&&p[2].length===3&&p[1]>p[0]))
}
for(let [key,track] of osm.tracks){
 const j=round(key/16384),i=key-j*16384;
 if(osm.decks.has(key)||osm.at(i,j)?.kind!=='rail')continue;
 const bed=sections(i,j).find(p=>p[3]===2.5);
 assert(bed&&bed[1]>bed[0]&&bed[1]-bed[0]<1.121&&bed[1]===track.grade+.12)
}
console.log('OSM footprints, level roofs, railway gauge, bridges and open spans passed');
let h=ground(0,0)-15;log=[[0,0,h,0,false]];rebuildEdits();assert(!sections(0,0).some(([a,b])=>a<=h&&b>h));assert(sections(0,0).some(([a,b])=>a===h+1));log.push([0,0,h,0,true]);rebuildEdits();assert(sections(0,0).some(([a,b])=>a===h&&b===h+1));console.log('cavity and fill passed');log=[];rebuildEdits();assert(hit());$('size3').value='1';choose(1);edit();assert.equal(JSON.parse(localStorage.rimVolume2).length,1);$('back3').onclick();assert(!log.length);console.log('raycast, save and undo passed');toggle();assert(walk);keys.add('KeyW');let before=Z;move(.03);assert(Z<before);keys.clear();toggle();keys.add('KeyE');before=Y;move(.03);assert(Y>before);keys.clear();const m={code:'KeyM',key:'m',target:{tagName:'BODY'}};
window.keydown(m);assert(!active);window.keydown({...m,repeat:true});assert(!active);
window.keydown(m);assert(active);console.log('walk, fly, map passed');assert.deepEqual(levels,[8,16,32,64,128,256]);assert(rings.length===6);
let previous,n=321;
for(let s of levels){
 let {xyz,indices}=ringData(s);
 assert.equal(indices.length,(s===8?320*320:320*320-160*160)*6);
 for(let index of indices){assert(index<n*n);assert(Number.isFinite(xyz[index*3+1]));assert(xyz[index*3+1]>0)}
 if(previous){
 let point=(grid,i,j)=>grid[3*((j+160)*n+i+160)+1];
 for(let k=-160;k<=160;k++)
 for(let side of [1,-1])
 for(let reverse of [true,false]){
 let along=(grid,edge,index)=>reverse?point(grid,side*edge,index):point(grid,index,side*edge);
 let f=along(previous,160,k),c=(along(xyz,80,Math.floor(k/2))+along(xyz,80,Math.ceil(k/2)))/2;
 assert(Math.abs(f-c)<.001)
 }}
 previous=xyz
}
console.log('All ring edges and mesh indices passed, radius',levels.at(-1)*radius);
$('go').onchange({target:{value:'2',blur(){}}});render();assert(yaw===0&&tilt<0&&tilt>-.2);
let buffers=rings.slice();X=999;Z=-999;render();checkCoverage();
const far=chunks.get('15,-36');assert(far?.parts?.[0].surface);
const saved=far.parts[0];refresh([999,-1154,2000,2,false]);stream();assert.equal(far.parts[0],saved);
for(let x of [rimLimits.west,rimLimits.east])for(let z of [rimLimits.north,rimLimits.south]){X=x;Z=z;stream();checkCoverage()}
assert(rings.every((b,i)=>b===buffers[i]));assert(Number.isFinite(ground(X,Z)));console.log('Panorama, corner travel and buffer reuse passed')
`)+';start3D()')
