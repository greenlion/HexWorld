// State is local to one match. District ids are board positions only.
function match(random=Math.random){
 const kinds=['Ship','Sub','Bomber','Silo'];
 const cells='Luma Vey Moss Cira Soln Avra Eon Rill Opal Nox Thal Iri'.split(' ').map((name,i)=>({
   name,i,side:i<6?0:1,base:null,shield:false,lost:0,
   u:(i%6)*.16+.1,v:(i<6?.29:.71)+.055*Math.sin(i*4)
 }));
 const pick=list=>list[Math.floor(random()*list.length)];
 const log=[];
 let round=0,peace=0,end='',warning=[],incoming;
 const totals=()=>[0,1].map(side=>cells.reduce((n,c)=>n+(c.side===side?c.lost:0),0));
 const free=(side)=>cells.filter(c=>c.side===side&&c.base===null);
 const put=(cell,kind)=>{cell.base=kind;cell.shield=true};
 function plan(){
   const available=cells.filter(c=>!c.side&&c.lost<6);
   const first=pick(available);
   warning=[first,pick(available.filter(c=>c!==first))];
   incoming=pick(warning)
 }
 function place(i,k){
   if(round||!kinds[k]||!free(0).includes(cells[i])||cells.some(c=>!c.side&&c.base===k))return false;
   put(cells[i],k);
   if(free(0).length===2){
     for(let n=0;n<4;n++)put(pick(free(1)),n);
     round=1;plan()
   }
   return true
 }
 function impact(c){
   if(c.shield){c.shield=false;return c.name+' absorbed the impact.'}
   c.lost++;
   return c.name+' lost 1 million people.'
 }
 function play(i){
   const c=cells[i];
   if(!round||end||!c||c.lost>=6)return false;
   const guarded=c===incoming;
   if(guarded)peace++;
   const message=guarded?c.name+' protected.':impact(incoming);
   log.unshift('R'+round+'  ·  '+message+(c.side?' '+impact(c):guarded?'':' Guard missed at '+c.name+'.'));
   if(peace===3)end='Ceasefire';
   else if(round===8){
     const [a,b]=totals();
     end=a===b?'Draw':a<b?'Aurora wins':'Ember wins'
   }else{round++;plan()}
   return true
 }
 return {cells,kinds,totals,place,play,log,get state(){return {round,peace,end,warning}}}
}
