'use strict';
const Keeper=(()=>{
 const specs={ssq:[[33,6],[16,1]],dlt:[[35,5],[12,2]],fc3d:[[10,1],[10,1],[10,1]]};
 function choose(n,k){if(k<0||k>n)return 0;let v=1;for(let i=1;i<=k;i++)v=v*(n-i+1)/i;return v}
 function count(g,p){const spec=specs[g];if(!spec||!Array.isArray(p)||p.length!==spec.length)return 0;
 return spec.reduce((a,[n,k],i)=>{const b=p[i],lo=g==='fc3d'?0:1;return Array.isArray(b)&&b.every(x=>Number.isInteger(x)&&x>=lo&&x<n+lo)&&new Set(b).size===b.length?a*choose(b.length,k):0},1)}
 const wins=(g,a,b)=>g==='ssq'?b===1||a>=4:b===2||a+b>=3;
 function weight(g,p,a,b){let total=0;const [[,k],[,l]]=specs[g];
 for(let x=0;x<=a;x++)for(let y=0;y<=b;y++)if(wins(g,x,y))total+=choose(a,x)*choose(p[0].length-a,k-x)*choose(b,y)*choose(p[1].length-b,l-y);
 return total}
 function odds(g,p){const n=count(g,p);if(!n)return 0;if(g==='fc3d')return n/1000;
 const [[A,k],[B,l]]=specs[g];let total=0;
 for(let a=0;a<=k;a++)for(let b=0;b<=l;b++)if(wins(g,a,b))total+=choose(p[0].length,a)*choose(A-p[0].length,k-a)*choose(p[1].length,b)*choose(B-p[1].length,l-b);
 return total/(choose(A,k)*choose(B,l))}
 function check(g,p,row){if(g==='fc3d')return +p.every((a,i)=>a.includes(row[2][i]));
 const a=row[2].filter(v=>p[0].includes(v)).length,b=row[3].filter(v=>p[1].includes(v)).length;
 return wins(g,a,b)?weight(g,p,a,b):0}
 function report(g,pools,rows){const log=rows.map(row=>({row,n:pools.reduce((s,p)=>s+check(g,p,row),0)}));
 const hits=log.filter(r=>r.n);return {log,hits:hits.length,winning:hits.reduce((s,h)=>s+h.n,0),rate:log.length?hits.length/log.length:null}}
 function simulate(g,seed=20261214,rounds=100000){
 const rand=()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296};
 const sample=()=>specs[g].map(([n,k])=>{const a=[];while(a.length<k){const v=Math.floor(rand()*n)+(g==='fc3d'?0:1);if(!a.includes(v))a.push(v)}return a.sort((x,y)=>x-y)});
 const fixed=[];while(fixed.length<5){const p=sample();if(!fixed.some(x=>String(x)===String(p)))fixed.push(p)}
 const totals=[0,0,0,0,0];
 for(let i=0;i<rounds;i++){const draw=sample();let any=false;
 for(let j=0;j<5;j++){const p=fixed[j];if(!any)any=g==='fc3d'?p.every((a,z)=>a[0]===draw[z][0]):wins(g,p[0].filter(v=>draw[0].includes(v)).length,p[1].filter(v=>draw[1].includes(v)).length);
 if(any)totals[j]++}}
 const N=specs[g].reduce((s,[n,k])=>s*choose(n,k),1),w=Math.round(odds(g,fixed[0])*N);let miss=1;
 return totals.map((t,i)=>{miss*=(N-w-i)/(N-i);return {sample:fixed[i],rate:t/rounds,average:1-miss}})}
 function tracked(plan,rows){return rows.filter(r=>r[0]>plan.after&&(!plan.end||r[0]<=plan.end))}
 return {specs,count,odds,check,report,simulate,tracked};
})();
if(typeof module!=='undefined')module.exports=Keeper;
function initKeeper({root,game,draws,forecast,research,modal,close,toast,esc,download,refresh}){
 const K=Keeper,storage='cai-keeper-1',sim={},draft={},names={ssq:'双色球',dlt:'大乐透',fc3d:'福彩3D'};
 const pct=p=>p===null?'待开奖':(p*100).toFixed(3)+'%';
 const format=(p,g=game())=>p.map(a=>a.map(n=>g==='fc3d'?n:String(n).padStart(2,'0')).join(' ')).join(g==='fc3d'?' / ':' + ');
 const toPool=t=>game()==='fc3d'&&t.length===2?t[0].map(n=>[n]):t.map(a=>a.slice());
 const empty=()=>K.specs[game()].map(()=>[]);
 let plans=[],limit=500,seed=20261214,blocked=false;
 try{plans=JSON.parse(localStorage.getItem(storage)||'[]');if(!Array.isArray(plans)||!plans.every(p=>Object.hasOwn(names,p.g)&&K.count(p.g,p.pool)&&typeof p.after==='string'&&(!p.end||typeof p.end==='string')))throw Error()}catch{plans=[];blocked=true}
 function save(a){try{if(blocked)throw Error();localStorage.setItem(storage,JSON.stringify(a));plans=a;return true}catch{toast('本地存储不可用，未保存。请检查浏览器设置。');return false}}
 const windowRows=()=>draws().slice(-limit);
 function record(pool,source){
  const g=game(),after=draws().at(-1)[0];
  if(!K.count(g,pool))return toast('请补齐号码');
  if(plans.some(p=>p.g===g&&!p.end&&JSON.stringify(p.pool)===JSON.stringify(pool)))return toast('该号码正在守号中');
  if(save([{pool:structuredClone(pool),g,after,source},...plans])){toast('已加入守号，从本地末期的下一期开始核对');if(location.hash==='#keep')refresh()}
 }
 function board(){
  const g=game(),p=draft[g]??=empty(),n=K.count(g,p),labels=g==='fc3d'?['百位','十位','个位']:g==='ssq'?['红球','蓝球']:['前区','后区'];
  const stats=n?K.report(g,[p],windowRows()):null;
  return `<section class="card report" id="builder"><div class="heading"><h2>自选号码 · 单式与复式</h2><button class="link" data-k="clear">清空</button></div>
  <p class="sub">按票面点选号码。每区满足最低个数后，继续多选即为复式。${g==='fc3d'?'仅统计直选，每位可选多个数字。':''}</p>
  <div class="filters"><button class="secondary" data-k="use">填入工作台第 1 组</button><button class="secondary" data-k="useR">填入实验室第 1 组</button></div>
  ${K.specs[g].map(([max,k],z)=>`<div class="kzone ${z===1&&g!=='fc3d'?'back':''}"><b>${labels[z]} · 已选 ${p[z].length}，至少 ${k} 个</b><div>${Array.from({length:max},(_,i)=>{const v=g==='fc3d'?i:i+1;return `<button data-z="${z}" data-number="${v}" aria-pressed="${p[z].includes(v)}">${g==='fc3d'?v:String(v).padStart(2,'0')}</button>`}).join('')}</div></div>`).join('')}
  <div class="scores"><div><label>${n>1?'复式':'单式'}组合数</label><strong>${n.toLocaleString()} 注</strong></div><div><label>单期理论中奖率</label><strong>${n?pct(K.odds(g,p)):'—'}</strong></div><div><label>历史中奖期占比</label><strong>${stats?pct(stats.rate):'—'}</strong></div></div>
  <p class="sub">${stats?`回测 ${stats.log.length} 期，中奖 ${stats.hits} 期，累计 ${stats.winning.toLocaleString()} 注中奖。`:'补齐号码后自动计算中奖率。'}${n>1?'组合增加会同步增加投入。':''}</p>
  <div class="d-actions"><button class="primary" data-k="add" ${!n?'disabled':''}>加入守号</button><button class="secondary" data-k="details" ${!n?'disabled':''}>逐期回测</button></div></section>`;
 }
 function ledger(){
  const g=game(),a=plans.map((p,i)=>({...p,i})).filter(p=>p.g===g);
  const active=a.filter(p=>!p.end);
  const summary=active.length?K.report(g,active.map(p=>p.pool),windowRows()):null;
  return `<section class="card report"><div class="heading"><h2>我的守号 · ${active.length} 组跟踪中</h2><a class="link" href="#desk">从工作台添加</a></div>
  <p class="sub">本机保存，末期 ${draws().at(-1)[0]}。更新开奖后按期核对，停止后保留记录。只统计跟踪期间的号码表现，不代表实际购票。</p>
  ${a.map(p=>{const s=K.report(g,[p.pool],K.tracked(p,draws()));return `<article class="kplan"><small>${esc(p.source)} · ${K.count(g,p.pool)} 注 · ${esc(p.after)} 期之后${p.end?'至 '+esc(p.end)+' 期':'开始'}</small><strong>${format(p.pool)}</strong><p>${p.end?'已停止':'跟踪中'} · ${s.log.length} 期 · 中奖 ${s.hits} 期 · ${s.winning} 注 · ${pct(s.rate)}</p><div class="d-actions"><button class="link" data-track="${p.i}">核对明细</button><button class="link" data-loadpool="${p.i}">填入回测</button>${p.end?'':`<button class="link" data-stop="${p.i}">停止守号</button>`}<button class="plain" data-delplan="${p.i}">删除</button></div></article>`}).join('')}
  ${summary?`<div class="explain">用全部跟踪中的号码回看最近 ${summary.log.length} 期，至少一注中奖 ${summary.hits} 期，占 ${pct(summary.rate)}。此处含添加前的历史。<button class="link" data-k="combined">查看联合回测</button></div>`:'<p class="empty">还没有正在跟踪的号码，可在自选区录入已购号码，也可直接添加当期预测。</p>'}</section>`;
 }
 function simulation(){
  const g=game(),list=sim[g]??=K.simulate(g,seed),past=windowRows();
  return `<section class="card report"><div class="heading"><h2>守号模拟 · 1 至 5 注</h2><button data-k="reroll" class="link">换一组样本</button></div><p class="sub">固定 5 注不同的随机号码，依次取前 1 至 5 注，模拟同一批 10 万期开奖。历史回测使用同样的固定号码。理论平均对所有随机选出的不同单注组合取平均，具体号码的重叠会影响结果。</p>
  <div class="scroll"><table><thead><tr><th>每期</th><th>理论平均</th><th>10 万期模拟</th><th>历史中奖率</th><th>中奖期数</th></tr></thead><tbody>${list.map((r,i)=>{const s=K.report(g,list.slice(0,i+1).map(o=>o.sample),past);return `<tr><td>${i+1} 注</td><td>${pct(r.average)}</td><td>${pct(r.rate)}</td><td>${pct(s.rate)}</td><td>${s.hits} / ${past.length}</td></tr>`}).join('')}</tbody></table></div>
  <details><summary>本轮模拟的 5 注号码</summary>${list.map((r,i)=>`<p>${i+1}　${format(r.sample)}</p>`).join('')}</details></section>`;
 }
 function render(){return `<div class="keep"><section class="card report"><div class="heading"><h2>${names[game()]} · 守号与复式</h2><select id="kLimit" aria-label="回测期数">${[30,100,500,1000,99999].map(v=>`<option value="${v}" ${v===limit?'selected':''}>${v===99999?'全部历史':'近 '+v+' 期'}</option>`).join('')}</select></div><p class="sub">每期至少中一注常规奖算一个中奖期。${game()==='ssq'?'中蓝球或至少中 4 个红球，不含福运奖。':game()==='dlt'?'后区全中，或前后区合计至少中 3 个。':'按百、十、个位全部相符计直选中奖。'}统一口径回看历史，不计派奖，不计算盈利。守号时长不会改变下一期概率。</p></section><div class="kgrid">${board()}${ledger()}</div>${simulation()}</div>`}
 function detail(pools,past,title){
  const r=K.report(game(),pools,past);let page=0;
  function show(){const list=r.log.slice().reverse();modal(title,`<p>共 ${past.length} 期，中奖 ${r.hits} 期，中奖 ${r.winning} 注，中奖率 ${pct(r.rate)}</p><div class="scroll"><table><thead><tr><th>期号</th><th>开奖号码</th><th>中奖注数</th></tr></thead><tbody>${list.slice(page*25,page*25+25).map(({row,n})=>`<tr><td>${row[0]}</td><td>${format(toPool(row.slice(2)))}</td><td>${n}</td></tr>`).join('')}</tbody></table></div><div class="d-actions"><button class="secondary" id="kp" ${page?'':'disabled'}>上一页</button><button class="secondary" id="kn" ${(page+1)*25<list.length?'':'disabled'}>下一页</button></div>`);document.querySelector('#kp').onclick=()=>{page--;show()};document.querySelector('#kn').onclick=()=>{page++;show()}}
  show();
 }
 document.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button||button.disabled)return;
  const d=button.dataset,g=game();
  if(d.guard!==undefined)return record(toPool(forecast()[+d.guard]),'当期工作台');
  if(d.guardr!==undefined)return record(toPool(research()[+d.guardr]),'当期实验室');
  if(location.hash!=='#keep')return;
  if(d.number!==undefined){const a=draft[g][+d.z],v=+d.number;if(a.includes(v))a.splice(a.indexOf(v),1);else a.push(v);a.sort((x,y)=>x-y)}
  else if(d.k==='clear')draft[g]=empty();
  else if(d.k==='use'||d.k==='useR')draft[g]=toPool((d.k==='use'?forecast():research())[0]);
  else if(d.k==='add')return record(draft[g],'自选录入');
  else if(d.k==='details')return detail([draft[g]],windowRows(),'历史回测');
  else if(d.k==='combined')return detail(plans.filter(p=>p.g===g&&!p.end).map(p=>p.pool),windowRows(),'联合回测');
  else if(d.k==='reroll'){delete sim[g];seed++;return refresh()}
  else if(d.loadpool!==undefined){draft[g]=structuredClone(plans[+d.loadpool].pool);document.getElementById('builder').scrollIntoView()}
  else if(d.track!==undefined){const p=plans[+d.track];return detail([p.pool],K.tracked(p,draws()),'守号核对')}
  else if(d.stop!==undefined||d.delplan!==undefined){const i=Number(d.stop??d.delplan),stop=d.stop!==undefined;modal(stop?'停止守号':'删除守号',`<p>${format(plans[i].pool)}</p><p>${stop?'停止后将保留已跟踪期次。':'该条守号记录将被移除。'}</p><button class="primary" id="kconfirm">确认</button>`);document.getElementById('kconfirm').onclick=()=>{const a=structuredClone(plans);if(stop)a[i].end=draws().at(-1)[0];else a.splice(i,1);if(save(a)){close();refresh()}};return}
  else return;
  document.getElementById('builder').outerHTML=board();
 });
 document.addEventListener('change',e=>{if(e.target.id==='kLimit'){limit=+e.target.value;refresh()}});
 return render;
}
