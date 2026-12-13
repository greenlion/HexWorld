let regional=null;
function wideHeight(x,z){
 let d=max(abs(x),abs(z));
 if(d<=1000)return height(x,z);
 let far;
 if(regional)far=regional(x,z);
 else{
   let north=-z+1000*sin(x/4300)+420*sin(x/1620);
   let basin=clamp(min((north-340)/5400,(17900-north)/6200),0,1);
   let crags=135*sin(x/890+z/510)+94*cos(z/434-x/340)+68*sin(z/215+x/206)+27*cos(z/83+x/96);
   let plateau=2160+240*sin(north/9300)+88*sin(x/3100+z/2600)+65*sin(z/1080);
   far=plateau-basin*(1340+crags*1.45)+crags*.32;
 }
 if(aster){
   let edge=min((lon+113)*mx+x,(-112-lon)*mx-x,(37-lat)*my+z,(lat-36)*my-z);
   if(edge>0){let a=dem(x,z);if(a>0&&a<5000)far=mix(far,a,clamp(edge/600,0,1))}
 }
 if(d>=1900)return far;
 let u=(d-1000)/900;return mix(height(x*1000/d,z*1000/d),far,u*u*(3-2*u))
}
async function region(){
 const n=512*256,tx=x=>(lon+x/mx+180)*n/360-.5,ty=z=>(1-Math.asinh(Math.tan((lat-z/my)*Math.PI/180))/Math.PI)*n/2-.5;
 let tiles=new Map(),jobs=[];
 for(let i=floor((tx(-41200)-1)/256);i<=floor((tx(41200)+1)/256);i++)
 for(let j=floor((ty(-41200)-1)/256);j<=floor((ty(41200)+1)/256);j++)
 jobs.push(pixels('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/'+i+'/'+j+'.png',256).then(a=>tiles.set(i*n+j,a)));
 await Promise.all(jobs);
 let sample=grid(n,n,(i,j)=>{let a=tiles.get((i>>8)*n+(j>>8)),k=4*((j&255)*256+(i&255));return a[k]*256+a[k+1]+a[k+2]/256-32768});
 if(abs(sample(tx(0),ty(0))-2160)<300)regional=(x,z)=>sample(tx(x),ty(z))
}
