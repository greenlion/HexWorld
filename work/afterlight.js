const el=id=>root.getElementById(id),canvas=el('sky'),ctx=canvas.getContext('2d');
const colors=['#64e5da','#ff9776'],tau=Math.PI*2;
const icons=['M1 17H31L25 23H7ZM7 15V11H13V6H16V11H24V15Z','M2 14Q2 10 8 10H14V6H19V10H23L30 6V21L23 18H8Q2 18 2 14','M16 1L19 10L31 17V20L19 17L20 23H12L13 17L1 20V17L13 10Z','M3 22V19H29V22ZM7 17V10A9 9 0 0 1 25 10V17H19V11H13V17Z'];
let game=match(),chosen=null,piece=0,flat=false,turn=.26,drag=null,hits=[];
const dots=[];
for(let a=0;a<340;a++)for(let b=0;b<170;b++){
 const u=a/340,v=b/170;
 for(const c of game.cells){
   const x=(u-c.u)/.074,y=(v-c.v)/.147;
   if(x*x+y*y>2.5)continue;
   const shape=x*x+y*y+.23*Math.sin(5*x+3*y+c.i)+.25*Math.sin(7*y-c.i)+.13*Math.sin(12*x+9*y)+.08*Math.cos(a*6+b*17);
   if(shape<1){dots.push([u,v,c.side,shape>.73]);break}
 }
}
function draw(){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio);
 if(!w||!h)return;
 canvas.width=w*d;canvas.height=h*d;ctx.scale(d,d);
 const X=w/2,Y=h/2,r=Math.min(w*.44,(h-110)*.48),mw=Math.min(w-18,(h-105)*2),mh=mw*.5;
 function project(u,v){
   if(flat)return [X+(u-.5)*mw,Y+(v-.5)*mh,1];
   const lon=(u-turn)*tau,lat=(v-.5)*Math.PI,ring=Math.cos(lat);
   return [X+r*ring*Math.sin(lon),Y+r*Math.sin(lat),ring*Math.cos(lon)]
 }
 function circle(x,y,size,fill,stroke){
   ctx.beginPath();ctx.arc(x,y,size,0,tau);
   if(fill){ctx.fillStyle=fill;ctx.fill()}
   if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
 }
 for(let i=1;i<240;i++)circle(w*(i*.618033%1),h*(i*i*.41421%1),i%3===0?1:.6,'#d8f4ff45');
 if(!flat){
   const ocean=ctx.createRadialGradient(X-r*.32,Y-r*.48,0,X,Y,r);
   ocean.addColorStop(0,'#234655');ocean.addColorStop(.86,'#0c2435');ocean.addColorStop(1,'#1a4050');
   ctx.shadowColor='#37ceea77';ctx.shadowBlur=30;circle(X,Y,r,ocean,'#72b8cf');ctx.shadowBlur=0;
   circle(X,Y,r+6,null,'#5691a655')
 }else{ctx.fillStyle='#0d2432';ctx.fillRect(X-mw/2,Y-mh/2,mw,mh)}
 ctx.strokeStyle='#90bacc29';
 ctx.beginPath();
 for(let n=0;n<=24;n++){
   for(let axis=0;axis<2;axis++){
     let pen=false;
     for(let j=0;j<=120;j++){
       const [x,y,z]=axis?project(n/24,j/120):project(j/120,n/24);
       if(z>0){if(pen)ctx.lineTo(x,y);else ctx.moveTo(x,y)}
       pen=z>0
     }
   }
 }
 ctx.stroke();
 const size=flat?mw/380:r/62;
 for(const [u,v,side,coast] of dots){
   const [x,y,z]=project(u,v);
   if(z<=0)continue;
   ctx.fillStyle=colors[side]+(coast?'96':'53');
   ctx.fillRect(x,y,size*z,size*(flat?1:.86))
 }
 hits=[];
 const compact=flat&&mw<560;
 for(const c of game.cells){
   const [x,y,z]=project(c.u,c.v);
   if(z<.2)continue;
   const color=colors[c.side],selected=c===chosen,warning=game.state.warning.includes(c)&&!game.state.end;
   hits.push({x,y,c});
   if(warning||selected)circle(x,y,compact?17:24,null,selected?'white':'#ffd58a');
   circle(x,y,compact?12:16,selected?color:'#081928',color);
   ctx.fillStyle=selected?'#07111b':color;
   if(c.base!==null){
     ctx.save();ctx.translate(x,y);const k=compact?.48:.66;ctx.scale(k,k);ctx.translate(-16,-12);ctx.fill(new Path2D(icons[c.base]));ctx.restore()
   }else circle(x,y,3,ctx.fillStyle);
   if(c.shield)circle(x+10,y-10,4,'#fff','#07111b');
   ctx.font='bold '+(compact?10:12)+'px system-ui';ctx.textAlign='center';
   const width=ctx.measureText(c.name).width+10;
   ctx.fillStyle='#06111beb';ctx.fillRect(x-width/2,y+17,width,24);
   ctx.fillStyle='white';ctx.fillText(c.name,x,y+30);
   for(let i=0;i<6;i++){
     ctx.fillStyle=i<c.lost?'#44535d':color;
     ctx.fillRect(x-14+i*5,y+34,3.5,3)
   }
 }
}
function render(){
 const {round,peace,end,warning}=game.state,placing=!round;
 const losses=game.totals();
 el('scores').innerHTML=['Aurora · You','Ember · AI'].map((name,n)=>'<div class="'+(n?'rival':'mine')+'">'+name+'<strong>'+losses[n]+' M</strong></div>').join('');
 el('phase').textContent=end?'Match complete':placing?'Deployment  /  '+(game.cells.filter(c=>c.shield).length+1)+' of 4':'Round '+round+' / 8   ·   Ceasefire '+peace+'/3';
 el('title').textContent=end||(placing?'Place your bases':'Choose a district');
 el('task').textContent=end?(losses[0]+losses[1])+' million fictional lives lost. '+(72-losses[0]-losses[1])+' million survived.':placing?'Choose a piece and a teal district. Each base shields its district once.':'Guard a teal district or contest an orange one. Each lost pip represents one million lives.';
 el('brief').hidden=placing||!!end;
 if(!placing)el('brief').textContent='AI warning  ·  '+warning.map(c=>c.name).join(' or ')+'. '+(chosen?chosen.name+' has '+(6-chosen.lost)+'M people and '+(chosen.shield?'one shield.':'no shield.'):'A white dot marks a shield.');
 const list=game.cells.filter(c=>placing?!c.side&&c.base===null:c.lost<6);
 el('district').innerHTML='<option value="">Select on map or here…</option>'+list.map(c=>'<option value="'+c.i+'">'+c.name+' · '+(c.side?'Ember':'Aurora')+(c.base!==null?' · '+game.kinds[c.base]:'')+'</option>').join('');
 el('district').value=chosen?chosen.i:'';
 el('district').hidden=!!end;
 el('pieces').innerHTML='';
 if(placing)game.kinds.forEach((name,i)=>{
   const button=document.createElement('button');
   button.className=i===piece?'selected':'';
   button.disabled=game.cells.some(c=>c.base===i);
   button.innerHTML='<svg viewBox="0 0 32 26"><path d="'+icons[i]+'"/></svg>'+name;
   button.onclick=()=>{piece=i;render()};
   el('pieces').append(button)
 });
 el('go').disabled=!chosen&&!end;
 el('go').textContent=end?'Play again':placing?'Place '+game.kinds[piece]+(chosen?' · '+chosen.name:''):chosen?(chosen.side?'Contest ':'Guard ')+chosen.name:'Select a district';
 el('log').innerHTML=game.log.map(line=>'<div>'+line+'</div>').join('')||'No rounds played yet.';
 el('globe').className=flat?'':'selected';el('flat').className=flat?'selected':'';
 el('hint').textContent=flat?'Tap a district   /   Teal is yours   ·   Orange is AI':'Drag to rotate   /   Tap a district to select';
 draw()
}
function select(c,focus=false){
 if(game.state.end||c&&(game.state.round?c.lost>=6:c.side||c.base!==null))return;
 chosen=c;
 if(c&&focus)turn=c.u;
 render()
}
el('district').onchange=e=>select(e.target.value===''?null:game.cells[+e.target.value],true);
el('flat').onclick=()=>{flat=true;render()};
el('globe').onclick=()=>{flat=false;if(chosen)turn=chosen.u;render()};
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,start:turn,moved:false}};
canvas.onpointermove=e=>{
 if(!drag)return;
 const dx=e.clientX-drag.x;
 if(Math.hypot(dx,e.clientY-drag.y)>5)drag.moved=true;
 if(!flat&&drag.moved){turn=drag.start-dx/canvas.clientWidth*.6;draw()}
};
canvas.onpointercancel=()=>drag=null;
canvas.onpointerup=e=>{
 const click=drag&&!drag.moved;drag=null;
 if(!click)return;
 const rect=canvas.getBoundingClientRect();
 const hit=hits.find(h=>Math.abs(e.clientX-rect.left-h.x)<23&&e.clientY-rect.top-h.y>=-21&&e.clientY-rect.top-h.y<42);
 if(hit)select(hit.c)
};
function restart(){game=match();chosen=null;piece=0;turn=.26;render()}
el('reset').onclick=()=>{if(game.state.end||confirm('Discard this match and start over?'))restart()};
el('go').onclick=()=>{
 if(game.state.end)return restart();
 if(!chosen)return;
 if(!game.state.round){
   game.place(chosen.i,piece);
   piece=game.kinds.findIndex((_,i)=>!game.cells.some(c=>!c.side&&c.base===i));
   if(game.state.round)flat=true
 }else game.play(chosen.i);
 chosen=null;render()
};
new ResizeObserver(draw).observe(el('board'));
render();
