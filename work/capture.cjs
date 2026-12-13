const assert=require('assert'),fs=require('fs'),window={addEventListener(){}},innerWidth=1280,innerHeight=720,devicePixelRatio=1,localStorage={},requestAnimationFrame=()=>{},nodes={},gl=new Proxy({},{get:(t,k)=>t[k]||(()=>true)}),document={body:{classList:{contains:()=>false,toggle(){}}},getElementById(id){return nodes[id]??={getContext:()=>gl,style:{},classList:{toggle(){}}}},querySelectorAll:()=>Array.from({length:3},()=>({classList:{toggle(){}}}))};
let code=fs.readFileSync('work/check3.js','utf8').split('window.onresize=resize')[0];
let idx=0,settings={};
gl.bufferData=(target,v)=>{fs.writeFileSync('work/frame'+idx++,v)};
eval(code.replace('render();requestAnimationFrame(frame)',`render();fs.writeFileSync('work/camera.json',JSON.stringify({X,Y,Z,tilt,yaw,datum,anchorX,anchorZ,steps:[...chunks.values()].map(t=>t.s)}))`)+';start3D()')
