const assert=require('assert'),fs=require('fs'),document={getElementById:()=>({getContext(){}})},localStorage={};
let code=fs.readFileSync('work/check3.js','utf8').split('function schedule(')[0];
eval(code+`
let count=0;
async function pixels(url){assert(url.includes('terrarium/9/'));count++;let a=new Uint8Array(256*256*4);for(let i=0;i<a.length;i+=4){a[i]=136;a[i+1]=116}return a}
region().then(()=>{for(let x=-40960;x<=40960;x+=512)for(let z=-40960;z<=40960;z+=512)assert.equal(regional(x,z),2164);
console.log('Regional DEM decoded across all boundaries with',count,'fixture tiles')})
`)
