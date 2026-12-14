const K=require('../keeper'),assert=require('node:assert/strict'),test=require('node:test');
const row=['2026123','2026-01-01',[1,2,3,4,5,6],[1]];
test('SSQ compound exact count and blue overlap',()=>{
 const pool=[[1,2,3,4,5,6,7],[1,2]];
 assert.equal(K.count('ssq',pool),14);assert.equal(K.check('ssq',pool,row),14);
 assert.equal(K.check('ssq',pool,['','',[8,9,10,11,12,13],[1]]),7);
 assert.equal(K.check('ssq',pool,['','',[1,2,3,8,9,10],[3]]),0);
 assert.equal(K.report('ssq',[pool,pool],[row]).hits,1);
 assert.equal(K.report('ssq',[pool,pool],[row]).winning,28);
});
test('DLT exact thresholds and expansion',()=>{
 const p=[[1,2,3,4,5,6],[1,2,3]];assert.equal(K.count('dlt',p),18);
 assert.equal(K.check('dlt',p,['','',[7,8,9,10,11],[1,2]]),6);
 assert.equal(K.check('dlt',p,['','',[1,2,9,10,11],[1,4]]),8);
 assert.equal(K.check('dlt',p,['','',[1,2,9,10,11],[4,5]]),0);
});
test('3D leading zero, order and tracking cutoff',()=>{
 const p=[[0,1],[0],[1,3]];assert.equal(K.odds('fc3d',p),.004);assert.equal(K.check('fc3d',p,['','',[0,0,1],[]]),1);assert.equal(K.check('fc3d',p,['','',[0,1,0],[]]),0);
 assert.deepEqual(K.tracked({after:'00001',end:'00002'},[['00001'],['00002'],['00003']]),[['00002']]);
});
test('probability boundaries, simulation monotonicity',()=>{for(const g of Object.keys(K.specs)){
 const all=K.specs[g].map(([n])=>Array.from({length:n},(_,i)=>i+(g==='fc3d'?0:1)));
 assert.equal(K.odds(g,all),1);const s=K.simulate(g,123,1000);assert.equal(s.length,5);assert.ok(s.every((v,i)=>!i||v.rate>=s[i-1].rate));
}});
