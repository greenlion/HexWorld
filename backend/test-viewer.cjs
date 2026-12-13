// Run against terrain.py serve with the 2164 m fixture described in README.md.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = 'http://127.0.0.1:8125';
const document = {currentScript:{dataset:{terrain:'fixture'}},getElementById:()=>({getContext(){}})};
const localStorage = {};
const script = fs.readFileSync('work/check3.js','utf8').split('function schedule(')[0];
const reader = fs.readFileSync('work/check3.js','utf8').split('function readDEM')[1].split("$('file').onchange")[0];
let response;
async function get(path) {
  response = await fetch(base+path);
  assert.equal(response.status,200);
  return response;
}
eval(script+'function readDEM'+reader+`
(async()=>{
 assert.match(await (await fetch(base)).text(), /data-terrain="fixture"/);
 await postgisTerrain();
 assert.equal(aster,'Synthetic PostGIS test');
 for(const [x,y] of [[0,0],[-1000,1000],[1000,-1000],[-30000,-30000]])
   assert.equal(wideHeight(x,y),2164);
 const tag=response.headers.get('etag');
 assert.ok(tag);
 assert.equal((await fetch(response.url,{headers:{'If-None-Match':tag}})).status,304);
 const pending=postgisTerrain();
 dem=()=>2111;
 aster='ASTER GDEM · local file';
 await pending;
 assert.equal(height(0,0),2111);
 console.log('PostGIS viewer fixture, cache and manual override passed');
})()`).catch(error=>{console.error(error);process.exitCode=1});
