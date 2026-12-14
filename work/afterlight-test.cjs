const assert=require('node:assert/strict');
const match=Function(require('node:fs').readFileSync('work/afterlight-rules.js','utf8')+';return match')();
function setup(){
 const g=match(()=>0);
 assert(!g.play(0)&&!g.place(8,1));
 for(let i=0;i<4;i++){
   assert(g.place(i,i));
   assert(!g.place(i+1,i)&&!g.place(i,i+1))
 }
 assert.equal(g.cells.filter(c=>c.shield).length,8);
 assert.equal(g.state.round,1);
 return g
}
let g=setup();
for(let i=0;i<3;i++)assert(g.play(g.state.warning[0].i));
assert.equal(g.state.end,'Ceasefire');
assert.deepEqual(g.totals(),[0,0]);
assert(!g.play(10));
g=setup();
for(let i=0;i<8;i++)assert(g.play(i<6?11:10));
assert.deepEqual(g.totals(),[6,8]);
assert.equal(g.state.end,'Aurora wins');
assert.equal(g.log.length,8);
console.log('Placement, computer turns, shield use, scoring and ceasefire passed');
