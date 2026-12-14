'use strict';
const Research=(()=>{
 const names={bayes:'贝叶斯平滑',markov:'马尔可夫转移',decay:'指数衰减',forest:'在线随机树集成',mix:'四模型融合',weighted:'一版频次加权',random:'均匀随机',symbol:'五行与卦数'};
 const candidates=['bayes','markov','decay','forest','mix'];
 const cache=new WeakMap();
 function rng(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
 // Changing the ticket size only changes the cutoff in each pre-draw ranking.
 function fit(spec,history,start){
  const state=spec.map(({min,max,k},z)=>{
   const rand=rng(9876+z),p=k/(max-min+1);
   const cells=Array.from({length:max-min+1},(_,i)=>({n:i+min,c:0,recent:0,e:p,last:0,gap:0,trans:[0,0],seen:[0,0]}));
   const trees=Array.from({length:32},()=>({tests:Array.from({length:4},()=>{const f=Math.floor(rand()*5);return [f,rand()*[1,24,10,40,0.6][f]]}),yes:new Float64Array(16),total:new Float64Array(16)}));
   return {cells,p,trees,rand};
  });
  const rankings=Object.fromEntries(candidates.map(key=>[key,[]]));
  for(let i=0;i<=history.length;i++){
   // Snapshot all features for a zone before incorporating any outcome from this draw.
   const ranks=state.map(({cells,p,trees,rand},z)=>{
    const scores=cells.map(c=>{
     const x=[c.last,c.gap,c.recent,c.c,c.e];
     let forest=0;
     for(const t of trees){let leaf=0;for(const [f,v] of t.tests)leaf=2*leaf+Number(x[f]>v);forest+=(t.yes[leaf]+50*p)/(t.total[leaf]+50);t.leaf=leaf}
     forest/=trees.length;
     const bayes=(c.c+30*p)/130,markov=(c.trans[c.last]+30*p)/(c.seen[c.last]+30);
     return {n:c.n,bayes,markov,decay:c.e,forest,mix:(bayes+markov+c.e+forest)/4,leaves:trees.map(t=>t.leaf)};
    });
    if(i<history.length)cells.forEach((c,j)=>{
     const y=+history[i][z].includes(c.n);
     trees.forEach((t,a)=>{const l=scores[j].leaves[a];if(rand()<.7){t.total[l]++;t.yes[l]+=y}});
     c.trans[c.last]+=y;c.seen[c.last]++;c.last=y;c.gap=y?0:c.gap+1;
     c.e+=.055*(y-c.e);c.c+=y-Number(i>=100&&history[i-100][z].includes(c.n));
     c.recent+=y-Number(i>=10&&history[i-10][z].includes(c.n));
    });return scores;
   });
   if(i<start)continue;
   for(const key of candidates){
    rankings[key].push(ranks.map(a=>a.slice().sort((x,y)=>y[key]-x[key]||x.n-y.n).map(x=>x.n)));
   }
  }
  return rankings;
 }
 function run(g,rows,sizes){
  const L=typeof window==='undefined'?require('./engine.js'):window.Lab;
  const spec=L.zones(g), start=rows.length-1000, mid=start+500;
  if(start<400)throw Error('至少需要 1400 期开奖');
  const multi=sizes!==undefined;
  const sampler=multi?(typeof window==='undefined'?require('./compound.js'):Compound):L;
  const checker=multi?(typeof window==='undefined'?require('./keeper.js'):Keeper):null;
  const split=t=>g==='fc3d'?t[0].map(n=>[n]):t;
  const join=a=>g==='fc3d'?[a.flat(),[]]:a;
  let entry=cache.get(rows);
  if(!entry||entry.g!==g||entry.start!==start||entry.last!==rows.at(-1)){
   entry={g,start,last:rows.at(-1)};
   cache.set(rows,entry);
  }
  if(!multi&&entry.single)return entry.single;
  if(multi&&entry.compound&&Array.isArray(sizes)&&entry.sizes.length===sizes.length&&entry.sizes.every((n,i)=>sizes[i]===n))return entry.compound;

  const weighted=sampler.backtest(g,rows,{mode:'weighted',sizes,count:1000,window:100});
  const random=sampler.backtest(g,rows,{mode:'random',sizes,count:1000,window:100});
  const history=entry.history??=rows.map(r=>split(r.slice(2)));
  const rankings=entry.rankings??=fit(spec,history,start);
  const out=Object.fromEntries(Object.keys(names).map(key=>[key,multi?
   {key,train:0,test:0,winning:0,log:[]}:{key,train:0,test:0,hist:Array(8).fill(0),log:[]}]));
  for(let i=start;i<=rows.length;i++){
   for(const model of Object.values(out)){
    const key=model.key,prev=rows[i-1];let ticket;
    if(key==='symbol'){
     const d=new Date(prev[1]+'T00:00:00Z'),v=Number(prev[0].slice(-3))+d.getUTCDate()+d.getUTCMonth()+1;
     const element='木火土金水'[v%5];
     ticket=sampler.generate(g,[],{mode:'mystic',sizes,element,seed:prev[1]+'|'+v%8+'|'+element})[0];
    }else if(key==='weighted'||key==='random'){
     const record=(key==='random'?random:weighted).records[i-start];
     ticket=i===rows.length?sampler.generate(g,rows,{mode:key,sizes,seed:'roll-v1|'+prev[0]})[0]:multi?record.pool:record.ticket;
    }else{
     const pool=rankings[key][i-start].map((a,z)=>a.slice(0,multi?sizes[z]:spec[z].k).sort((a,b)=>a-b));
     ticket=multi?pool:join(pool);
    }
    if(i===rows.length){model.next=ticket;continue}
    if(multi){
     const winning=checker.check(g,ticket,rows[i]);
     if(i<mid)model.train+=Number(winning>0);
     else{model.test+=Number(winning>0);model.winning+=winning}
     model.log.push({id:rows[i][0],ticket,winning,actual:rows[i].slice(2)});
     continue;
    }
    const hits=split(ticket).reduce((s,a,z)=>s+a.filter(n=>history[i][z].includes(n)).length,0);
    if(i<mid)model.train+=hits;else{model.test+=hits;model.hist[hits]++}
    model.log.push({id:rows[i][0],ticket,hits,actual:rows[i].slice(2)});
   }
  }
  const best=candidates.map(key=>out[key]).sort((a,b)=>b.train-a.train)[0];
  if(multi){
   // Retain only the most recent size, even after many changes to the controls.
   entry.sizes=sizes.slice();
   entry.compound={out,best,tickets:weighted.tickets,expected:weighted.expected};
   return entry.compound;
  }
  const baseline=L.backtest(g,rows,{mode:'random',count:500});
  const runs=Array.from({length:30},(_,r)=>{
   let n=0;const roll=rng(7654+7919*r);
   for(let i=mid;i<rows.length;i++)spec.forEach(({min,max,k},z)=>{
    const a=new Set();while(a.size<k)a.add(min+Math.floor(roll()*(max-min+1)));
    for(const v of history[i][z])n+=Number(a.has(v));
   });return n/500;
  });
  entry.single={out,best,baseline,runs,spec,split,join};
  return entry.single;
 }
 function cover(res,key,count){
  const first=res.out[key].next;
  const pools=res.split(first).map((a,z)=>{const {min,max}=res.spec[z];const rest=Array.from({length:max-min+1},(_,i)=>min+i).filter(v=>!a.includes(v));const roll=rng(751+z+a.reduce((s,x)=>s*31+x,0));for(let i=rest.length-1;i>0;i--){const j=Math.floor(roll()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}return [...a,...rest]});
  return Array.from({length:count},(_,i)=>res.join(pools.map((pool,z)=>Array.from({length:res.spec[z].k},(_,j)=>pool[(i*res.spec[z].k+j)%pool.length]).sort((a,b)=>a-b))));
 }
 return {run,names,cover};
})();
if(typeof module!=='undefined')module.exports=Research;

