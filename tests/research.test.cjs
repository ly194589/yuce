const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../research');const vm=require('node:vm');const context={window:{}};
vm.runInNewContext(require('node:fs').readFileSync(require.resolve('../data/history.js'),'utf8'),context);
for(const [game,rows] of Object.entries(structuredClone(context.window.DRAW_DATA)))test(game+' chronological selection and next draw replay',()=>{
 const a=R.run(game,rows),b=R.run(game,rows.slice(0,-1));
 for(const m of Object.values(a.out)){
  assert.deepEqual(m.log.at(-1).ticket,b.out[m.key].next);
  assert.equal(m.hist.reduce((s,n)=>s+n),500);
  assert.equal(m.hist.reduce((s,n,i)=>s+i*n,0),m.test);
  const picks=R.cover(a,m.key,10);assert.deepEqual(picks[0],m.next);
  assert.equal(new Set(picks.map(String)).size,10);
 }
 assert.equal(a.best.train,Math.max(...Object.values(a.out).slice(0,5).map(m=>m.train)));
});
