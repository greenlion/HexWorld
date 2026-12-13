const assert=require('assert'),fs=require('fs'),window={addEventListener(){}},innerWidth=1280,innerHeight=720,devicePixelRatio=1,localStorage={},requestAnimationFrame=()=>{},nodes={},gl=new Proxy({createProgram:()=>({})},{get:(t,k)=>t[k]||(()=>true)}),document={body:{classList:{contains:()=>false,toggle(){}}},getElementById(id){return nodes[id]??={getContext:()=>gl,style:{},classList:{toggle(){}}}},querySelectorAll:()=>Array.from({length:3},()=>({classList:{toggle(){}}}))};
let code=fs.readFileSync('work/check3.js','utf8').split('window.onresize=resize')[0];
let idx=0,surfaces=[];
gl.bufferData=(target,v)=>{if(idx>=12)surfaces.push(v instanceof Uint8Array);fs.writeFileSync('work/frame'+idx++,v)};
eval(code.replace('render();requestAnimationFrame(frame)',`if(process.env.HEXEARTH_VIEW)$('go').onchange({target:{value:process.env.HEXEARTH_VIEW,blur(){}}});render();fs.writeFileSync('work/camera.json',JSON.stringify({X,Y,Z,tilt,yaw,datum,halfSpan,surfaces}))`)+';start3D()')
