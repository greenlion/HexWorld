// Exercise the built viewer, including the one-use trip handoff across page loads.
const assert=require('node:assert/strict'),fs=require('node:fs');
const location={search:'?lat=0&lon=179.9999',href:'https://example.org/?lat=0&lon=179.9999'};
const localStorage={},nodes={},window={addEventListener(){}};
const sessionStorage={getItem(k){return this[k]},removeItem(k){delete this[k]}};
const gl=new Proxy({createProgram:()=>({})},{get:(o,k)=>o[k]||(()=>true)});
const document={body:{classList:{contains:()=>false,toggle(){}}},
 getElementById(id){return nodes[id]??={getContext:()=>gl,style:{},classList:{toggle(){}}}},
 querySelectorAll:()=>[]};
const innerWidth=1000,innerHeight=600,devicePixelRatio=1,requestAnimationFrame=()=>{};
const a=[179.9999,0],b=[-179.9999,0],c=[-179.9999,.0002];
const trip={label:'Library',steps:[
 {name:'First',turn:{type:'depart'},points:[a,a,b]},
 {name:'Second',turn:{type:'turn',modifier:'left'},points:[b,c]},
 {name:'',turn:{type:'arrive'},points:[c,c]}
]};
sessionStorage['hexearth.drive']=JSON.stringify({url:location.href,trip});
const code=fs.readFileSync('work/check3.js','utf8').split('window.onresize=resize')[0];
eval(code.replace('render();requestAnimationFrame(frame)',`
assert(!sessionStorage['hexearth.drive']);
// A 7% incline crosses two chunk boundaries, a bridge and a gravel road.
dem=(x,z)=>100.23+.07*x;
const street=(x,y,tags)=>({kind:'road',tags:{width:8,...tags},rings:[[[x,0],[y,0]]]});
features([street(-20,40,{}),street(40,80,{bridge:'yes'}),street(80,150,{surface:'gravel'})]);
const close=(a,b)=>assert(Math.abs(a-b)<.00002,a+' != '+b);
const uploads=[];
gl.bufferData=(target,data)=>{if(data instanceof Float32Array)uploads.push(data)};
for(let i0 of [0,64,128])make({i0,j0:0});
let count=0;
for(const data of uploads)for(let n=0;n<data.length;n+=10){
 const [x,z,base,v0,v1,v2,v3,kind,v4,v5]=data.subarray(n,n+10);
 if(kind<6||z!==0||x>140)continue;
 count++;
 assert.equal(kind,x<40?6:x<=80?8:7);
 [v0,v1,v2,v3,v4,v5].forEach((h,k)=>close(h,dem(x+roadVertices[k][0],0)))
}
assert.equal(count,141);
for(let x=0;x<=140;x+=.125){
 close(roadHeight(x,0),dem(x,0));
 close(ground(x,.33),dem(x,.33))
}
assert(Number.isInteger(soil(12,20)));
console.log('Continuous pavement, road deck, gravel, chunk seams and integer terrain passed');
assert.equal(makeJourney({steps:[{points:[a,a]}]}),null);
assert.equal(journey.path.length,3);
assert(journey.length>44&&journey.length<45);
assert.match($('instruction').textContent,/Turn left onto Second/);
assert.equal($('drive').textContent,'Drive');
assert(Math.abs(yaw-Math.PI/2)<1e-5);
$('pace').value='36';$('drive').onclick();advanceCar(1);
assert(Math.abs(X-10)<1e-6);assert.equal(Z,0);close(Y,dem(X,Z)+1.65);
mapToggle();assert(!journey.playing);cx=92;mapToggle();
assert(Math.abs(X-10)<1e-6);
drawJourney(x=>x,z=>z);
advanceCar(1);assert.equal(journey.d,10);
$('drive').onclick();advanceCar(2);
assert(Z< -7&&Z> -8);assert(Math.abs(yaw)<1e-6);
assert.equal($('road').textContent,'Second');
advanceCar(5);assert(!journey.playing);
assert.equal(journey.d,journey.length);
assert.equal($('drive').textContent,'Replay');
$('drive').onclick();assert.equal(journey.d,0);
$('leave').onclick();assert.equal(journey,null);assert(!walk);
assert.equal(Y,ground(X,Z)+12);
console.log('Car handoff, dateline, turns, map, pause, arrival, replay and exit passed')
`)+ ';start3D()')
