const assert=require('assert'),fs=require('fs'),window={addEventListener(){}},innerWidth=1280,innerHeight=720,devicePixelRatio=1,localStorage={},requestAnimationFrame=()=>{},nodes={},gl=new Proxy({},{get:(t,k)=>()=>true}),document={body:{classList:{contains:()=>false,toggle(){}}},getElementById(id){return nodes[id]??={getContext:()=>gl,style:{},classList:{toggle(){}}}},querySelectorAll:()=>Array.from({length:3},()=>({classList:{toggle(){}}}))};
let code=fs.readFileSync('work/check3.js','utf8').split('window.onresize=resize')[0];
eval(code.replace('render();requestAnimationFrame(frame)',`render();assert(chunks.size>30);assert(sections(0,0).length===2);let h=ground(0,0)-15;log=[[0,0,h,0,false]];rebuildEdits();assert(!sections(0,0).some(([a,b])=>a<=h&&b>h));assert(sections(0,0).some(([a,b])=>a===h+1));log.push([0,0,h,0,true]);rebuildEdits();assert(sections(0,0).some(([a,b])=>a===h&&b===h+1));console.log('cavity and fill passed');log=[];rebuildEdits();assert(hit());$('size3').value='1';choose(1);edit();assert.equal(JSON.parse(localStorage.rimVolume2).length,1);$('back3').onclick();assert(!log.length);console.log('raycast, save and undo passed');toggle();assert(walk);keys.add('KeyW');let before=Z;move(.03);assert(Z<before);keys.clear();toggle();keys.add('KeyE');before=Y;move(.03);assert(Y>before);keys.clear();mapToggle();assert(!active);mapToggle();assert(active);console.log('walk, fly, map passed');assert.deepEqual(levels,[8,16,32,64,128,256]);assert(rings.length===6);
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
let buffers=rings.slice();X=999;Z=-999;render();assert(rings.every((b,i)=>b===buffers[i]));assert(Number.isFinite(ground(X,Z)));console.log('Panorama, corner travel and buffer reuse passed')
`)+';start3D()')
