const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../research');const vm=require('node:vm');const context={window:{}};
const K=require('../keeper');
const defaults={ssq:[7,2],dlt:[6,3],fc3d:[2,2,2]};
vm.runInNewContext(require('node:fs').readFileSync(require.resolve('../data/history.js'),'utf8'),context);
for(const [game,rows] of Object.entries(structuredClone(context.window.DRAW_DATA))){
 const prior=rows.slice(0,-1);
 test(game+' chronological selection and next draw replay',()=>{
  const a=R.run(game,rows),b=R.run(game,prior);
  for(const m of Object.values(a.out)){
   assert.deepEqual(m.log.at(-1).ticket,b.out[m.key].next);
   assert.equal(m.hist.reduce((s,n)=>s+n),500);
   assert.equal(m.hist.reduce((s,n,i)=>s+i*n,0),m.test);
   const picks=R.cover(a,m.key,10);assert.deepEqual(picks[0],m.next);
   assert.equal(new Set(picks.map(String)).size,10);
  }
  assert.equal(a.best.train,Math.max(...Object.values(a.out).slice(0,5).map(m=>m.train)));
 });
 test(game+' compound predictions replay, score by draw and preserve single rankings',()=>{
  const sizes=defaults[game].slice();
  const before=R.run(game,prior,sizes), result=R.run(game,rows,sizes), single=R.run(game,rows);
  const candidates=Object.values(result.out).slice(0,5);
  const trainMax=Math.max(...candidates.map(m=>m.train));
  assert.equal(result.best,candidates.find(m=>m.train===trainMax));
  assert.equal(result.tickets,K.count(game,result.best.next));
  assert.equal(result.expected,K.odds(game,result.best.next));
  const testRows=rows.slice(-1000);
  for(const m of Object.values(result.out)){
   assert.deepEqual(m.log.at(-1).ticket,before.out[m.key].next);
   assert.deepEqual(m.next.map(a=>a.length),sizes);
   assert.equal(m.log.length,1000);
   let train=0,testHits=0,winning=0;
   m.log.forEach((rec,i)=>{
    const row=testRows[i];
    assert.equal(rec.id,row[0]);
    assert.deepEqual(rec.actual,row.slice(2));
    assert.equal(K.count(game,rec.ticket),result.tickets);
    assert.equal(rec.winning,K.check(game,rec.ticket,row));
    if(i<500)train+=Number(rec.winning>0);
    else{testHits+=Number(rec.winning>0);winning+=rec.winning}
    if(candidates.includes(m)){
     const pick=single.split(single.out[m.key].log[i].ticket);
     assert.ok(pick.every((a,z)=>a.every(n=>rec.ticket[z].includes(n))));
    }
   });
   assert.deepEqual([m.train,m.test,m.winning],[train,testHits,winning]);
  }
  assert.equal(R.run(game,rows,[...sizes]),result);
  sizes[0]++;
  assert.notEqual(R.run(game,rows,sizes).tickets,result.tickets);
  assert.equal(R.run(game,rows),single);
  assert.throws(()=>R.run(game,rows,[]),RangeError);
 });
}
