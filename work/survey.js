// Map-only readout of the current 3D support simulation.
let inspection=false;
function inspectMap(sx,sy){
 if(!inspection)return;
 const x=sx(cx),y=sy(cy,wideHeight(cx,cy));
 ctx.save();ctx.strokeStyle='#e4fffa';ctx.lineWidth=1.5;
 ctx.font='bold 12px system-ui';ctx.textAlign='center';
 for(let m=200;m<=1000;m+=200){
   const r=m*z;
   ctx.beginPath();ctx.ellipse(x,y,r,r*pitch,0,0,2*Math.PI);ctx.stroke();
   ctx.fillStyle='#102221';ctx.fillRect(x-30,y-r*pitch-10,60,20);
   ctx.fillStyle='#e4fffa';ctx.fillText(m+' m',x,y-r*pitch+4)
 }
 ctx.fillStyle='#ffbf7c';ctx.beginPath();ctx.arc(x,y,6,0,7);ctx.fill();
 ctx.restore();
 const f=mappedAt(cx,cy);
 $('structureName').textContent=f?.height?f.tags.name||'Mapped building':'Pan to a building';
 $('structureInfo').textContent=f?.height?describe(f):'Center a footprint on the amber dot.';
 const plan=f?.plan;
 $('supportInfo').textContent=plan&&f.damage!==undefined?
   [...plan.bays.values()].filter(b=>b.posts[0]).length+' of '+plan.bays.size+' ground posts intact · '+round(100*f.damage)+'% of bays affected':
   'Visit in 3D to simulate nearby structures.'
}
$('survey').onclick=()=>{
 inspection=!inspection;
 $('surveyPanel').hidden=!inspection;
 $('survey').classList.toggle('on',inspection);
 if(inspection){pitch=1;lift=0;buttons[0].onclick();zoom(.7)}
 schedule()
};
$('surveyClose').onclick=$('survey').onclick;
