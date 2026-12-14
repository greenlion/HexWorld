// Generated details over the surveyed map area. Heights are illustrative.
function ballpark(f){
 const parts=[],green=[.09,.34,.27],silver=[.76,.77,.72],white=[.97,.95,.83],dark=[.09,.18,.21];
 function box(x,z,y,w,d,h,color,angle=0){
   x+=f.x;z+=f.z;y+=f.floor;
   if(!hasCut(x,z,y,y+h))parts.push({x,z,y,w,d,h,color,c:cos(angle),s:sin(angle),pick:[x,z]})
 }
 function line(a,b,y,d,h,color){
   const dx=b[0]-a[0],dz=b[1]-a[1];
   box((a[0]+b[0])/2,(a[1]+b[1])/2,y,Math.hypot(dx,dz),d,h,color,Math.atan2(dz,dx))
 }
 // Rows of benches rise away from the playing field. Aisles divide sections.
 function stand(a,b,rows){
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),n=ceil(len/9);
   const at=(t,r)=>[a[0]+dx*t+r*dz/len,a[1]+dz*t-r*dx/len];
   for(let i=0;i<n;i++){
     for(let j=0;j<rows;j++){
       const y=.32*(j+1),r=.42+j*.82;
       line(at(i/n,r),at((i+1)/n,r),0,.84,y,silver);
       line(at((i+.09)/n,r),at((i+.91)/n,r),y,.46,.32,j%4===0?[.11,.43,.34]:green);
       line(at((i+.09)/n,r+.21),at((i+.91)/n,r+.21),y,.1,.62,green)
     }
     line(at(i/n,rows*.82),at((i+1)/n,rows*.82),rows*.32,.18,1,green)
   }
 }
 const west=[[-7,42],[5,-5],[15,-52],[18,-60],[25,-66],[33,-68],[42,-66],[48,-63],[91,-20]];
 for(let k=1;k<west.length;k++)stand(west[k-1],west[k],k===1?10:k===2?15:k===8?9:12);
 stand([46,69],[1,60],4);
 const fence=[[91,-20],[109,-12],[67,62],[47,68],[0,58],[-6,42]];
 for(let k=1;k<fence.length;k++){
   const a=fence[k-1],b=fence[k],h=k===2?7:3;
   line(a,b,0,.36,h,green);line(a,b,h,.45,.23,[1,.74,.19])
 }
 // Press box, dugouts and floodlights.
 box(25,-81,0,16,7,7,silver,-.17);box(25,-81,7,16.8,8,.48,green,-.17);
 box(25.6,-77.5,4.2,14,.24,1.9,dark,-.17);
 for(const [x,z,a] of [[12,-44,-1.37],[57,-48,.81]]){
   box(x,z,0,15,2.3,2.6,green,a);box(x,z,2.6,16,3,.22,silver,a)
 }
 for(const [x,z] of [[-12,36],[0,-40],[24,-84],[75,-51],[102,-21],[54,67]]){
   const angle=Math.atan2(z,x-43)+Math.PI/2;
   box(x,z,0,.45,.45,21,silver);
   box(x,z,20,5.7,.54,2,dark,angle);
   for(let i=-2;i<=2;i++)for(let j=0;j<2;j++)
     box(x+i*cos(angle),z+i*sin(angle),20.15+j*.91,.77,.66,.74,white,angle)
 }
 const home=[33.5,-53],first=[57.45,-39.7],second=[44.15,-15.75],third=[20.2,-29.05];
 for(const end of [first,third]){
   line(home,[home[0]+3.2*(end[0]-home[0]),home[1]+3.2*(end[1]-home[1])],.02,.17,.04,white);
   line(end,second,.02,.16,.04,white)
 }
 for(const [x,z] of [home,first,second,third,[38.55,-35.3]])box(x,z,.025,.85,.85,.09,white,.507);
 return {parts,falling:[]}
}
