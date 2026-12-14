(() => {
'use strict';
const $ = (query, root = document) => root.querySelector(query);
const $$ = (query, root = document) => [...root.querySelectorAll(query)];
const paths = {
 dashboard:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 history:'M3 11a9 9 0 1 1 2.8 7.6M3 4v7h6M12 7v5l3 2',
 flask:'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M7.5 14H17',
 star:'M12 2.5l3 6.2 6.8 1-4.9 4.8 1.1 6.8-6-3.2-6 3.2 1.1-6.8-4.9-4.8 6.8-1z',
 help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0M9 9a3 3 0 1 1 4.4 2.7Q12 12.5 12 14M12 17h.01',
 lotto:'M3 17L9 5h4L7 17Zm7 0 5-10 6 10z',
 database:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8.5 12l2.5 2.5 4.5-5',
 arrow:'M9 6l6 6-6 6',x:'M6 6l12 12M18 6L6 18',
 spark:'M10 4C11 10 12 11 18 12C12 13 11 14 10 21C9 14 8 13 2 12C8 11 9 10 10 4ZM19 2v6M16 5h6M18 17v4M16 19h4',
 bars:'M4 20v-7h3v7zM10.5 20V4h3v16zM17 20V9h3v11z',
 balance:'M12 3v17M6 21h12M4 7l16-2M5.5 7L2 15q3.5 4 7 0L5.5 7M18.5 5L15 13q3.5 4 7 0z',
 random:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3M18 3l3 3-3 3',
 mystic:'M12 2l8.7 5v10L12 22l-8.7-5V7zM12 6l2 4 4 2-4 2-2 4-2-4-4-2 4-2z',
 copy:'M9 8h10q2 0 2 2v9q0 2-2 2H9q-2 0-2-2v-9q0-2 2-2zM3 15V5q0-2 2-2h10',
 redo:'M20 10A8.4 8.4 0 1 0 19 17M20 4v6h-6',
 chart:'M3 4v16h18M6 15l4-5 4 3 6-8',
 calendar:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',
 download:'M4 16v4h16v-4M12 3v12M7 10l5 5 5-5',
 upload:'M4 16v4h16v-4M12 15V3M7 8l5-5 5 5',
 fire:'M9 3q8 3 7 10 2-1 2.5-4C25 19 14 24 8 21 0 17 6 9 7 9q0 3 2 4 4-6 0-10z',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
};
const icon = key => `<svg class="svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
$$('[data-i]').forEach(e => e.outerHTML = icon(e.dataset.i));
const names = {ssq:'双色球',dlt:'大乐透',fc3d:'福彩3D'};
const rules = {ssq:'红球 6/33 · 蓝球 1/16', dlt:'前区 5/35 · 后区 2/12', fc3d:'直选 · 百位 / 十位 / 个位'};
const modes = {weighted:'频次加权', balanced:'均衡组合',random:'均匀随机',mystic:'五行灵感'};
const elements = {金:'4、9',木:'3、8',水:'1、6',火:'2、7',土:'5、0'};
const pad = n => String(n).padStart(2,'0');
const fmt = n => n.toLocaleString('zh-CN');
const iso = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
const sum = a => a.reduce((s,n) => s+n,0);
const odd = a => a.filter(n => n%2).length;
const esc = s => String(s).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const view = () => ['history','test','research','keep'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'desk';
const root = $('#app'), dialog=$('#dialog');
let data, favorites=[];
try {data = Archive.load()} catch(e) { data=window.DRAW_DATA; console.warn(e.message) }
if(!data || !window.Lab) {
 root.textContent='缺少开奖数据或统计模块。请完整解压应用文件夹，或打开单文件版。';return;
}
const storageKey='cai-lab-star-v1';
try {
 const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');
 if(Array.isArray(saved)) favorites=saved.filter(x=>x && Object.hasOwn(names,x.g) &&
  (Object.hasOwn(modes,x.mode)||x.mode==='v2') && Array.isArray(x.t) && x.t.every(Array.isArray) &&
  (x.g==='fc3d' && x.t.length===2 ? x.t[0].length===3 && !x.t[1].length && x.t[0].every(n=>Number.isInteger(n)&&n>=0&&n<=9) : Keeper.count(x.g,x.t)));
} catch {}
let g='ssq', mode='weighted', count=5, size=100, zone=0, stat='count', element='木', day=iso(), batch=0;
let chartType='sum', chartN=30, page=1, query='', year='', testMode='weighted', testN=500, testSize=100;
let compound=new URLSearchParams(location.search).get('play')==='compound', otherCount=compound?5:1, testElement='木';
if(compound)count=1;
const sizes={ssq:[7,2], dlt:[6,3], fc3d:[2,2,2]};
const pct=value=>value==null?'—':(100*value).toFixed(2)+'%';
const specLabel=()=>sizes[g].join(g==='fc3d'?' × ':' + ');
const playSwitch=()=>tabs('play',{single:'单式',compound:'复式'},compound?'compound':'single');
let tickets=[], result, displayRows=[], timer;
const rows = () => data[g];
const is3 = () => g==='fc3d';
const firstZone = () => is3()?'三位':Lab.zones(g)[0].label;
function toast(text) {
 const el=$('#toast'); if(dialog.open) dialog.append(el); else document.body.append(el);
 el.textContent=text; el.classList.add('show'); clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),2600);
}
function modal(title, html) {
 $('#dialogTitle').textContent=title;$('#dialogBody').innerHTML=html;
 if(!dialog.open) dialog.showModal(); $('#dialogBody').scrollTop=0;
}
function btn(action,title,ico,cls='plain') {
 return `<button class="${cls}" data-action="${action}">${ico?icon(ico):''}${title}</button>`;
}
function select(id,label,choices,current) {
 return `<select id="${id}" aria-label="${label}">${Object.entries(choices).map(([v,name])=>`<option value="${v}" ${String(current)===v?'selected':''}>${name}</option>`).join('')}</select>`;
}
function tabs(key, choices, active) {
 return `<div class="switch">${Object.entries(choices).map(([v,n])=>`<button data-${key}="${v}" aria-pressed="${String(active)===v}">${n}</button>`).join('')}</div>`;
}
function heading(ico,title,side='') {
 return `<div class="heading"><h2>${icon(ico)}${title}</h2>${side}</div>`;
}
function isPool(t,game) {
 return game==='fc3d'?t.length===3:t.some((a,i)=>a.length>Lab.zones(game)[i].k);
}
function balls(t,cls='',game=g) {
 const digit=game==='fc3d';
 const group=(a,k)=>a.map(n=>`<span class="ball ${digit?'digit':k?'blue':''}">${digit?n:pad(n)}</span>`).join('');
 if(isPool(t,game)) {
  const fields=Lab.zones(game);
  return `<div class="pool-balls ${cls}">${t.map((a,i)=>`<div><small>${fields[i].label}</small><div class="balls">${group(a,i)}</div></div>`).join('')}</div>`;
 }
 return `<div class="balls ${cls}">${group(t[0],0)}${t[1].length?'<span class="plus">+</span>'+group(t[1],1):''}</div>`;
}
function textTicket(t,game=g) {
 if(game==='fc3d')return t.length===3?t.map(a=>a.join(' ')).join(' / '):t[0].join('');
 return t.map(a=>a.map(pad).join(' ')).join(' + ');
}
function keyOf(t,game=g) {return game+textTicket(t,game)}
const rangeOptions = {30:'近 30 期',100:'近 100 期',300:'近 300 期',500:'近 500 期'};
const modeIcons = {weighted:'bars',balanced:'balance',random:'random',mystic:'mystic'};
const limits = {ssq:'81–123',dlt:'69–111',fc3d:'9–18'};
function generate() {
 const seed = mode==='mystic' ? [day,batch,element].join('|') : undefined;
 tickets=compound ? Compound.generate(g,rows(),{sizes:sizes[g],mode,window:size,count,seed,element})
                  : Lab.generate(g,rows(),{mode,window:size,count,seed});
}
function poolControls(n) {
 const fields=Lab.zones(g);
 const controls=fields.map(({k,label},i)=>{
  // Keep at least one zone expanded when editing compound sizes.
  const min=sizes[g].some((v,j)=>j!==i && v>fields[j].k)?k:k+1;
  const options=Object.fromEntries(Array.from({length:Compound.maxSizes[g][i]-min+1},(_,j)=>[min+j,min+j]));
  return `<label>${label} ${select('pool'+i,label+'个数',options,sizes[g][i])}</label>`;
 });
 return `<div class="pool-controls">${controls.join('')}<strong>每组 ${fmt(n)} 注</strong></div>`;
}
function testLink() {
 return `<a href="#test" class="link" data-action="quickTest">查看回测 ${icon('arrow')}</a>`;
}
function banner() {
 const [issue,date,main,extra] = rows().at(-1);
 const weekday='日一二三四五六'[new Date(date+'T00:00:00Z').getUTCDay()];
 return `<section class="banner"><div class="hero-content"><div class="hero-top"><h1>${names[g]}</h1><span>第 ${issue} 期</span><span class="latest">最近开奖</span></div>
 ${balls([main,extra],'hero-balls')}
 <div class="hero-date">${icon('calendar')}${date}　星期${weekday}<em></em><a href="#history">查看往期 ${icon('arrow')}</a></div></div>
 <div class="banner-stats"><div><span>${firstZone()}和值</span><b>${sum(main)}</b></div><div><span>奇偶比</span><b>${odd(main)} : ${main.length-odd(main)}</b></div><div><span>跨度</span><b>${Math.max(...main)-Math.min(...main)}</b></div></div></section>`;
}
function ticketRows() {
 return tickets.map((t,i)=>{
  const saved=favorites.some(f=>keyOf(f.t,f.g)===keyOf(t));
  return `<div class="pick ${compound?'pool-pick':''}"><span class="num">${pad(i+1)}</span>${balls(t)}<div class="pick-actions"><button class="guard" data-guard="${i}">守号</button><button class="icon ${saved?'marked':''}" data-star="${i}" title="${saved?'取消收藏':'收藏号码'}" aria-label="第${i+1}组${saved?'取消收藏':'收藏'}" aria-pressed="${saved}">${icon('star')}</button><button class="icon" data-copy="${i}" title="复制号码" aria-label="复制第${i+1}组">${icon('copy')}</button></div></div>`;
 }).join('');
}
function picker() {
 const details = {
  weighted:`近 ${size} 期${is3()?'各位置':'各区'}的频次加 1 作为权重，无法提高中奖概率。`,
  balanced:compound?`按${is3()?'三位全部候选数字':firstZone()+'号码池'}控制奇偶与和值，拆分后各注可能不均衡。`:`${firstZone()}奇偶数量相差不超过 1，和值范围为 ${limits[g]}。`,
  random:`${is3()?'各位置独立抽取 0–9，可出现相同数字。':'分区等概率抽取，同一区内号码不重复。'}`,
  mystic:`仅供娱乐 · 尾数 ${elements[element]} 的抽样权重加倍，日期和批次决定随机种子。`
 };
 return `<section class="card picker">
 ${heading('spark','下期参考选号',playSwitch())}
 ${compound?poolControls(Keeper.count(g,tickets[0])):''}
 <div class="modes">${Object.entries(modes).map(([id,label])=>`<button data-mode="${id}" aria-pressed="${mode===id}">${icon(modeIcons[id])}${label}</button>`).join('')}</div>
 ${mode==='mystic'?`<div class="mystic-controls"><input type="date" id="day" value="${day}" min="1900-01-01" max="2200-12-31" aria-label="灵感日期">${tabs('element',Object.fromEntries(Object.keys(elements).map(e=>[e,e])),element)}<small>第 ${batch+1} 批</small></div>`:''}
 <p class="method">${details[mode]}${compound&&count>1?` 共 ${fmt(count*Keeper.count(g,tickets[0]))} 注，组间可能有重复单注。`:''}${compound&&Keeper.count(g,tickets[0])>100?' 大组合仅供数学分析。':''}</p>
 <div class="picks">${ticketRows()}</div>
 <div class="gen-bottom">${select('count','生成组数',{1:'1 组',3:'3 组',5:'5 组',10:'10 组'},count)}${btn('generate','换一批号码','redo','primary generate')}${btn('copyAll','全部复制','copy','secondary')}</div>
 </section>`;
}

function heatmap() {
 const z=Lab.zones(g), list=Lab.stats(g,rows(),size)[zone];
 const vals=list.map(x=>x[stat]), min=Math.min(...vals), max=Math.max(...vals);
 const freq=stat==='count';
 const cells=list.map(({n,count,gap},i)=>{
   const level = max===min?2:Math.round((vals[i]-min)/(max-min)*4);
   const num=is3()?n:pad(n), missing=gap===size?'≥'+gap:gap;
   const tip=`${z[zone].label} ${num}　出现 ${count} 次，遗漏 ${missing} 期`;
   return `<button class="cell c${level}" data-cell="${i}" title="${tip}" aria-label="${tip}"><strong>${num}</strong><small>${freq?count:missing}</small></button>`;
 }).join('');
 return `<section class="card heat">${heading('fire','号码热力图',select('size','频次统计与选号窗口',rangeOptions,size))}
 <div class="heat-tools">${tabs('zone',z.map(o=>o.label),zone)}${tabs('stat',{count:'频次',gap:'遗漏'},stat)}</div>
 <div class="cells ${list.length<=16?'few':''}">${cells}</div>
 <div class="legend"><span class="low">低</span>${[0,1,2,3,4].map(n=>`<i class="c${n}"></i>`).join('')}高<span id="cellInfo">${freq?'数字下方为出现次数':'数字下方为遗漏期数'}</span></div></section>`;
}
function chart() {
 const raw=rows().slice(-chartN);
 const type={sum:'和值',span:'跨度',odd:'奇数个数'}[chartType];
 const values=raw.map(([, ,a])=>chartType==='sum'?sum(a):chartType==='span'?Math.max(...a)-Math.min(...a):odd(a));
 const mean=sum(values)/values.length, min=Math.min(...values),max=Math.max(...values);
 const step=Math.max(1,Math.ceil((max-min)/4)), yMin=Math.max(0,Math.floor(min-step*.22));
 const yMax=Math.max(max,yMin+step*4), y=v=>17+(yMax-v)*126/(yMax-yMin);
 const p=values.map((v,i)=>[33+i*495/(values.length-1),y(v)]);
 const line=p.map(([x,y])=>[x.toFixed(2),y.toFixed(2)].join(',')).join(' ');
 const labels=Array.from({length:5},(_,i)=>Math.round(i*(values.length-1)/4));
 return `<section class="card trend">${heading('chart',firstZone()+'走势',select('chartN','走势期数',{15:'近 15 期',30:'近 30 期',50:'近 50 期'},chartN))}
 <div class="chart-tools">${tabs('metric',{sum:'和值',span:'跨度',odd:'奇数个数'},chartType)}<span class="average"><em></em>均值 ${mean.toFixed(1)}</span></div>
 <div class="graph"><svg viewBox="0 0 552 174" role="img" aria-label="${type}走势图，均值 ${mean.toFixed(1)}，最小 ${min}，最大 ${max}">
 <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#568aff" stop-opacity=".29"/><stop offset="1" stop-color="#568aff" stop-opacity=".02"/></linearGradient></defs>
 ${Array.from({length:5},(_,i)=>{const n=Math.round(yMin+(yMax-yMin)*i/4);return `<path d="M33 ${y(n)}H528" stroke="#e6eaf2" stroke-dasharray="4 4"/><text x="23" y="${y(n)+4}" text-anchor="end">${n}</text>`}).join('')}
 <polygon fill="url(#area)" points="33,143 ${line} 528,143"/><path d="M33 ${y(mean)}H528" stroke="#e6a341" stroke-dasharray="5 4"/>
 <polyline points="${line}" fill="none" stroke="#3367f6" stroke-width="2.3" stroke-linejoin="round"/>
 ${labels.map(i=>`<text x="${p[i][0]}" y="165" text-anchor="middle">${raw[i][0].slice(-3)}期</text>`).join('')}
 ${p.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${chartN>30?1.9:3.2}" stroke="#366bf4" stroke-width="1.7" fill="white"/><rect data-pt="${i}" x="${x-247.5/(values.length-1)}" y="2" width="${495/(values.length-1)}" height="148" fill="transparent"/>`).join('')}</svg><div id="tip"></div></div>
 <div class="chart-values"><span>最近一期 <b>${values.at(-1)}</b></span><span>区间最高 <b>${max}</b></span><span>区间最低 <b>${min}</b></span></div>
 </section>`;
}
function miniCard() {
 return `<section class="card mini${compound?' pool-mini':''}">${heading('flask',compound?'复式策略回测':'历史回测',testLink())}${summary(true)}</section>`;
}
function desk() {
 return `${banner()}<div class="desk"><div class="left">${picker()}${miniCard()}</div><div class="right">${heatmap()}${chart()}</div></div>`;
}
const prizeNote=()=>({ssq:'中蓝球或至少中 4 个红球，不含福运奖',dlt:'后区全中或两区合计至少中 3 个',fc3d:'按百、十、个位全部相符计直选中奖'})[g];
function compoundSummary(info, strategy, elem, mini) {
 const {records,tickets,hits,winning,rate,expected}=info;
 if(!records.length)return '<p>当前历史不足，请缩短统计窗口。</p>';
 const title=modes[strategy]+(strategy==='mystic'?'（'+elem+'，娱乐）':'');
 const delta=(rate-expected)*100;
 const difference=Math.abs(delta)<.005?'与理论值相差不到 0.01':`比理论值${delta>0?'高':'低'} ${Math.abs(delta).toFixed(2)}`;
 return `<p class="score-note">${title} · ${specLabel()} · 每期 1 组，${fmt(tickets)} 注${mini?'':` · 第 ${records[0].issue} 至 ${records.at(-1).issue} 期`}</p>
 <div class="scores pool-scores">
  <div><label>历史中奖率</label><strong>${pct(rate)}</strong></div>
  <div><label>同规格理论中奖率</label><strong>${pct(expected)}</strong></div>
  <div><label>中奖期数 / 回测期数</label><strong>${fmt(hits)} / ${fmt(records.length)}</strong></div>
 </div>
 <p class="explain">逐期重新选号，累计 ${fmt(winning)} 注中奖。${mini?'每期只测一组，多组不合并。':`历史中奖率${difference} 个百分点。${prizeNote()}，每期至少一注中奖就计一期。`} 增加注数也会增加投入，中奖率不代表盈利概率。</p>`;
}
function summary(mini=false) {
 if(compound){
  const info=mini?Compound.backtest(g,rows(),{sizes:sizes[g],mode,window:size,count:500,element}):result;
  return compoundSummary(info,mini?mode:testMode,mini?element:testElement,mini);
 }
 const filter=mini?(mode==='mystic'?'weighted':mode):testMode;
 const info=mini?Lab.backtest(g,rows(),{mode:filter,window:size,count:500}):result;
 const {mean,expected,low,high,records}=info;
 const inside=mean>=low&&mean<=high;
 if(!records.length)return '<p>当前历史不足，请缩短统计窗口。</p>';
 const values=[['策略平均命中',mean.toFixed(3)],['随机理论期望',expected.toFixed(3)],['随机均值 95% 区间',low.toFixed(3)+' – '+high.toFixed(3)]];
 return `<div class="score-note">${modes[filter]} · ${fmt(records.length)} 期 · 每期 1 组，按${is3()?'同位数字':'同区号码'}计算命中个数</div>
 <div class="scores">${values.map(([l,v])=>`<div><label>${l}</label><strong>${v}</strong></div>`).join('')}</div>
 <p class="explain">${inside?'结果在随机波动范围内，未显示预测优势。':'本段均值超出随机模型的近似区间，单次回测不足以证明预测有效。'}${mini?'':'该区间基于独立、均匀开奖假设和正态近似。平均命中个数不等于中奖率。'}</p>`;
}
function history() {
 const years=[...new Set(rows().map(r=>r[1].slice(0,4)))].reverse();
 return `<section class="card listing">${heading('history','历史开奖',btn('csv','导出 CSV','download','secondary'))}
 <div class="filters"><div class="search">${icon('search')}<input type="search" id="query" placeholder="搜索期号或日期" aria-label="搜索期号或日期" value="${esc(query)}"></div><select id="year" aria-label="选择年份"><option value="">全部年份</option>${years.map(v=>`<option ${year===v?'selected':''}>${v}</option>`).join('')}</select><span class="sub">${rules[g]}</span></div>
 <div id="table">${table()}</div></section>`;
}
function test() {
 const options={mode:testMode,window:testSize,count:testN,sizes:sizes[g],element:testElement};
 result=compound?Compound.backtest(g,rows(),options):Lab.backtest(g,rows(),options);
 const strategies=compound?modes:{weighted:modes.weighted,balanced:modes.balanced,random:modes.random};
 const compare=compound?compareStrategies(options):'';
 return `<section class="card report">${heading('flask','策略回测',playSwitch())}
 ${compound?poolControls(result.tickets):''}
 <div class="filters"><label>选号策略 ${select('testMode','选号策略',strategies,testMode)}</label>${compound&&testMode==='mystic'?`<label>五行 ${select('testElement','五行',Object.fromEntries(Object.keys(elements).map(e=>[e,e])),testElement)}</label>`:''}<label>回看窗口 ${select('testSize','回看窗口',rangeOptions,testSize)}</label><label>测试区间 ${select('testN','测试区间',{30:'最近 30 期',100:'最近 100 期',500:'最近 500 期',1000:'最近 1000 期',99999:'全部可测期数'},testN)}</label>${btn('help','回测说明','help','link')}</div>
 ${summary()}
 <p class="sub">每期只读取此前 ${testSize} 期，用上期期号生成固定随机种子。${testMode==='weighted'?'权重随历史窗口逐期更新。':'当前策略不使用历史频次，回看窗口只决定起测时间。'}${compound?'按相同常规奖条件回看历史，不计临时派奖。':'单式五行灵感仅供娱乐，不参加回测。'}</p></section>
 ${compare}
 <section class="card listing">${heading('bars','逐期明细',btn('csv','导出回测 CSV','download','secondary'))}<div id="table">${table()}</div></section>`;
}
function compareStrategies(options) {
 const body=Object.entries(modes).map(([key,name])=>{
  const r=key===testMode?result:Compound.backtest(g,rows(),{...options,mode:key});
  return `<tr class="${key===testMode?'chosen':''}"><td><button class="link" data-compare="${key}">${name}${key==='mystic'?' · '+testElement:''}</button></td><td>${pct(r.rate)}</td><td>${fmt(r.hits)}</td><td>${fmt(r.winning)}</td></tr>`;
 }).join('');
 return `<section class="card report">${heading('chart','同规格策略对比')}<p class="score-note">同一批 ${fmt(result.records.length)} 期开奖，每种策略每期 ${fmt(result.tickets)} 注。点策略名查看逐期明细。五行仅供娱乐，历史差异可能来自随机波动。</p>
 <div class="scroll"><table class="compare"><thead><tr><th>选号策略</th><th>历史中奖率</th><th>中奖期数</th><th>中奖注数</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
}
function table() {
 const history=view()==='history';
 const cols=history?['期号','开奖日期','开奖号码',firstZone()+'和值','奇偶比','跨度']:['期号','开奖日期','回测选号','实际开奖',compound?'中奖注数':'命中个数'];
 displayRows=history?rows().filter(([id,d])=>d.startsWith(year)&&(id.includes(query.trim())||d.includes(query.trim()))).reverse():result.records.slice().reverse();
 const total=displayRows.length, pages=Math.max(1,Math.ceil(total/20));page=Math.min(page,pages);
 const body=displayRows.slice((page-1)*20,page*20).map(r=>{
   if(history){const [id,d,a,b]=r;return [id,d,balls([a,b],'tiny'),sum(a),odd(a)+' : '+(a.length-odd(a)),Math.max(...a)-Math.min(...a)]}
   if(compound)return [r.issue,r.date,balls(r.pool,'tiny'),balls(r.actual,'tiny'),r.winning?`<b class="hit">${fmt(r.winning)}</b>`:'0'];
   return [r.issue,r.date,balls(r.ticket,'tiny'),balls(r.actual,'tiny'),`<b class="hit">${r.hits}</b>`];
 });
 return `<div class="pagination"><span>共 ${fmt(total)} 期</span><button data-page="1" ${page===1?'disabled':''}>首页</button><button data-page="${page-1}" ${page===1?'disabled':''}>上一页</button>${page} / ${pages}<button data-page="${page+1}" ${page===pages?'disabled':''}>下一页</button><button data-page="${pages}" ${page===pages?'disabled':''}>末页</button></div>
 <div class="scroll"><table><thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${body.map(a=>`<tr>${a.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${total?'':'<p class="empty">未找到匹配的期号或日期，请调整筛选条件。</p>'}`;
}
function render() {
 const section=view();
 $$('#gameSwitch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.game===g)));
 $$('#nav a').forEach(a=>a.classList.toggle('active',a.dataset.view===section));
 $('#coverage').textContent=`已载入 ${fmt(rows().length)} 期`;
 $('#savedCount').textContent=favorites.length||'';
 root.innerHTML=section==='keep'?keepPage():section==='research'?researchPage():section==='desk'?desk():section==='history'?history():test();
}
function picksOnly() {
 generate(); $('.picker').outerHTML=picker(); $('.mini').outerHTML=miniCard();
}

function saveStars() {
 try { localStorage.setItem(storageKey, JSON.stringify(favorites)); } catch {toast('浏览器存储不可用，收藏仅保留在当前页面。')}
 $('#savedCount').textContent=favorites.length||'';
 if($('.picks'))$('.picks').innerHTML=ticketRows();
}
function review(f) {
 const a=data[f.g], i=a.findIndex(r=>r[0]===f.after);
 if(i<0)return '';
 if(i===a.length-1)return '<div class="review">等待第 '+f.after+' 期之后的首次开奖</div>';
 const [id,,main,extra]=a[i+1];
 if(isPool(f.t,f.g))return `<div class="review">第 ${id} 期 · 中奖 ${fmt(Keeper.check(f.g,f.t,a[i+1]))} 注 · 开奖 ${textTicket([main,extra],f.g)}</div>`;
 const hits=f.g==='fc3d'?main.filter((d,p)=>d===f.t[0][p]).length:[main,extra].reduce((s,nums,z)=>s+nums.filter(n=>f.t[z].includes(n)).length,0);
 return `<div class="review">第 ${id} 期 · 命中 ${hits} ${f.g==='fc3d'?'位':'个'} · 开奖 ${textTicket([main,extra],f.g)}</div>`;
}
function favoriteLabel(f) {
 const method=modes[f.mode]||'二版组合';
 return isPool(f.t,f.g)?`${method} · 复式 ${fmt(Keeper.count(f.g,f.t))} 注`:method;
}
function showSaved(){
 modal('我的收藏',favorites.length?`<p class="sub">共 ${favorites.length} 组，保存在当前浏览器。</p>${favorites.map((f,i)=>`<div class="starred"><div><small>${names[f.g]} · ${favoriteLabel(f)} · ${esc(f.date)}</small>${balls(f.t,'tiny',f.g)}${review(f)}</div><button class="icon" data-fcopy="${i}" aria-label="复制收藏">${icon('copy')}</button><button class="icon" data-remove="${i}" aria-label="删除收藏">${icon('trash')}</button></div>`).join('')}<div class="d-actions">${btn('saveStars','导出收藏','download','secondary')}</div>`:'<p class="empty">还没有收藏。点击号码右侧的星标，即可在这里查看。</p>');
}
async function copy(text) {
 try {await navigator.clipboard.writeText(text);toast('号码已复制')}
 catch {modal('复制号码',`<p>浏览器限制了自动复制，请复制下方已选中的号码。</p><textarea readonly id="clip">${esc(text)}</textarea>`);$('#clip').select()}
}
function download(name,content,format) {
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:format}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function exportCSV() {
 if(!displayRows.length){toast('当前没有可导出的记录');return}
 const isHistory=view()==='history';
 const columns=isHistory?['期号','开奖日期','开奖号码',firstZone()+'和值','奇偶比','跨度']:compound?['期号','开奖日期','策略','回看期数','复式规格','每期注数','回测选号','实际开奖','中奖注数']:['期号','开奖日期','策略','回看期数','回测选号','实际开奖','命中个数'];
 const list=displayRows.map(r=>{
  if(isHistory){const [id,d,a,b]=r;return [id,d,textTicket([a,b]),sum(a),odd(a)+':'+(a.length-odd(a)),Math.max(...a)-Math.min(...a)]}
  if(compound)return [r.issue,r.date,modes[testMode]+(testMode==='mystic'?' · '+testElement:''),testSize,specLabel(),result.tickets,textTicket(r.pool),textTicket(r.actual),r.winning];
  return [r.issue,r.date,modes[testMode],testSize,textTicket(r.ticket),textTicket(r.actual),r.hits];
 });
 const csv=[columns,...list].map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n');
 download(names[g]+(isHistory?'历史开奖':compound?'复式策略回测':'策略回测')+'.csv','\uFEFF'+csv,'text/csv;charset=utf-8');
}
const source=`<p>数据来自 <a href="https://github.com/ahbencat/futurefortune" rel="noopener" target="_blank">GitHub · FutureFortune</a>（MIT）。根据上海福彩公告补录了 2026 年 12 月 13 日的<a href="https://www.swlc.net.cn/lottery/ssq.html?limit=30&amp;view=previous" target="_blank" rel="noopener">双色球</a>与<a href="https://www.swlc.net.cn/lottery/3d.html" target="_blank" rel="noopener">福彩 3D</a>，并校正了四条早期 3D 日期。第三方档案可能滞后，未逐期核对官方公告。</p>`;
function help(){
 modal('方法与数据来源',`<h3>怎样选号</h3><p>频次加权采用加一平滑，按各号码在所选窗口的出现次数加 1 分配权重。可在热力图调整窗口。均衡组合限制主区奇偶差不超过 1，和值在理论均值上下一个标准差内。均匀随机对合法号码等权抽取。双色球与大乐透按区不放回抽取，福彩 3D 每一位独立抽取。</p>
 <p>五行灵感借用河图的数字配对，水 1、6，火 2、7，木 3、8，金 4、9，土 5、0。所选尾数权重加倍，相同日期、彩种、五行和批次可复现。此项仅供娱乐。</p>
 <h3>怎样看图</h3><p>热力图按当前分区数值的最小值和最大值映射为五档颜色。遗漏是截至最近一期连续未开出的期数。若窗口内未开出，显示该窗口长度为下限。和值、跨度和奇偶比仅统计红球、前区或 3D 三位。跨度等于最大值减最小值。</p>
 <h3>怎样理解回测</h3><p>逐期只读取此前的完整窗口，以彩种、上一期期号生成固定种子，每期模拟一组。回测检验同一选号方法，工作台上刚生成的具体号码不参与过去的开奖。双色球和大乐透按各区交集数量相加，福彩 3D 只计位置和数字都相同的位数。</p>
 <p>独立均匀开奖时，从 N 个号码选 k 个的单区期望命中数为 k²/N。各区超几何方差相加，3D 按三次独立的十分之一命中计算。随机均值的近似 95% 区间为理论期望上下 1.96 倍标准误。多次尝试不同策略和窗口会增加偶然超出区间的机会。</p>
 <h3>复式策略怎样回测</h3><p>在工作台切到复式，选择每区或每位的号码数量，至少有一区多选。均衡策略约束整个红球或前区号码池，3D 则合并三位的候选数字。五行回测固定所选元素，每期用上期期号生成种子，工作台的日期和批次不参与。</p>
 <p>每期按同一规格重选一组，统计至少中一注常规奖的期数和中奖总注数。各组内有多注共用部分号码，理论中奖率按整组覆盖的开奖组合计算。大额组合仅供数学分析。要回看某组固定号码，请到「守号与复式」。</p>
 <h3>单式号码全部命中的理论概率</h3><p>双色球为 1/17,721,088，大乐透为 1/21,425,712，福彩 3D 直选为 1/1,000。同一玩法下每组合法单式号码的全中概率相同，选号偏好不会提高这个概率。</p><h3>数据来源</h3>${source}`);
}
const total = d => sum(Object.values(d).map(a=>a.length));
let busy=false;
function manual(){
 const last=rows().at(-1),z=Lab.zones(g);
 const id=String(+last[0]+1).padStart(last[0].length,'0');
 const earliest=new Date(Date.parse(last[1])+86400000).toISOString().slice(0,10);
 modal('录入'+names[g]+'开奖',`<p>本地末期为第 ${last[0]} 期，开奖日期 ${last[1]}。请按官方公告填写下一期，跨年时注意修改期号。</p>
 <form id="record" class="manual">
 <label>期号<input type="text" name="issue" inputmode="numeric" value="${id}" required></label>
 <label>开奖日期<input type="date" name="drawDate" value="${iso()}" max="${iso()}" min="${earliest}" required></label>
 <label>${firstZone()}<input name="main" placeholder="${is3()?'按百十个位输入，如 070':z[0].k+' 个号码，空格分隔'}" required></label>
 ${is3()?'':`<label>${z[1].label}<input name="extra" placeholder="${z[1].k} 个号码，空格分隔" required></label>`}
 <div role="alert" class="error" id="err"></div>
 <div class="d-actions"><button class="primary" type="submit" ${earliest>iso()?'disabled':''}>保存并校验</button><button type="button" class="secondary" data-action="data">返回</button></div>
 ${earliest>iso()?'已记录至今天，暂无可录入日期。':''}</form>`);
 $('#record').onsubmit=event=>{
  event.preventDefault();const f=new FormData(event.target);
  try {
   const parse=v=>{if(!/^\d{1,2}([\s,，、]+\d{1,2})*$/.test(v.trim()))throw Error('请用空格或逗号分隔号码。');return v.trim().split(/[\s,，、]+/).map(Number)};
   const front=f.get('main').trim();
   const a=is3()&&/^\d{3}$/.test(front)?front.split('').map(Number):parse(front);
   const raw=[f.get('issue').trim(),f.get('drawDate'),a,is3()?[]:parse(f.get('extra'))];
   if(raw[1]<=last[1])throw Error('请录入上期之后的开奖。');
   data=Archive.merge({[g]:[raw]});page=1;generate();render();dataModal('已追加第 '+raw[0]+' 期。');
  } catch(e){$('#err').textContent=e.message}
 };
}
function dataModal(msg='',error=false){
 const entries=Object.entries(data).map(([k,a])=>`<tr><td>${names[k]}</td><td>${fmt(a.length)} 期</td><td>${a.at(-1)[0]}</td><td>${a.at(-1)[1]}</td></tr>`).join('');
 modal('数据管理',`<p>本地共 ${fmt(total(data))} 期。只在点击更新时连接 GitHub，收藏和本地文件留在浏览器内。</p><div class="scroll"><table><thead><tr><th>彩种</th><th>期数</th><th>末期</th><th>开奖日期</th></tr></thead><tbody>${entries}</tbody></table></div>
 <div class="d-actions">${btn('update',busy?'正在检查…':'检查更新','redo','primary')}${btn('manual','录入开奖','calendar','secondary')}${btn('import','导入 JSON','upload','secondary')}<input type="file" accept=".json,application/json" id="infile" hidden>${btn('backup','导出数据','download','secondary')}</div>
 <div id="notice" role="status" class="${error?'error':''}">${esc(msg||Archive.warning||'')}</div>
 <details><summary>导入格式与恢复</summary><p>支持包含任意彩种的增量 JSON，也可导入本应用的完整备份。只接受按期号连续的新记录，重复记录自动跳过，若有冲突则整批取消。以下为当前彩种最后一期示例。</p><pre>${JSON.stringify({[g]:[rows().at(-1)]})}</pre>${btn('reset','恢复内置开奖数据','redo','secondary')}</details>${source}`);
 if(busy)$$('[data-action="update"],[data-action="import"],[data-action="manual"],[data-action="reset"]').forEach(el=>el.disabled=true);
}
async function changeData(type,file){
 if(busy)return;
 const old=total(data);busy=true;dataModal(type==='update'?'正在校验三份开奖档案…':'正在处理…');
 let msg,failed=false;
 try {
  if(type==='update')data=await Archive.update();
  else if(type==='reset')data=Archive.reset();
  else {if(file.size>10000000)throw Error('文件过大，请使用小于 10 MB 的 JSON。');data=Archive.merge(JSON.parse((await file.text()).replace(/^\uFEFF/,'')))}
  const diff=total(data)-old;
  msg=type==='reset'?'已恢复内置记录。':diff>0?`已校验并追加 ${diff} 期。`:'已核对，没有可追加的新记录。';
  if(diff){page=1;generate();render()}
 } catch(e) {failed=true;msg=e instanceof SyntaxError?'JSON 格式有误，请检查文件。':e.message}
 finally {busy=false;if(dialog.open&&$('#notice'))dataModal(msg,failed);else toast(msg)}
}
const actions={
 manual,
 help,saved:showSaved,data:()=>dataModal(),close:()=>dialog.close(),
 generate(){batch++;picksOnly()},copyAll:()=>copy(tickets.map(t=>textTicket(t)).join('\n')),
 quickTest(){testMode=!compound&&mode==='mystic'?'weighted':mode;testElement=element;testSize=size;testN=500},
 csv:exportCSV,update:()=>changeData('update'),import:()=>$('#infile').click(),
 backup:()=>download('彩数研究所-'+iso()+'.json',JSON.stringify(data),'application/json'),
 saveStars:()=>download('我的收藏.txt',favorites.map(f=>[names[f.g],textTicket(f.t,f.g),favoriteLabel(f),f.date].join('　')).join('\r\n'),'text/plain;charset=utf-8'),
 reset(){modal('恢复内置记录',`<p>将移除当前浏览器追加的开奖记录，保留所有收藏。建议先导出备份。</p><div class="d-actions">${btn('confirm','确认恢复','','primary')}${btn('data','取消','','secondary')}</div>`)},
 confirm:()=>changeData('reset')
};
function cellInfo(el){$('#cellInfo').textContent=el.getAttribute('aria-label').replace(/^\S+ /,'').replace('　',' · ')}
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a[data-action],a[data-view]');if(!b||b.disabled)return;
 const d=b.dataset;
 if(d.view==='test'&&view()==='desk')actions.quickTest();
 if(d.action)return actions[d.action]?.();
 if(d.play){
  if(compound===(d.play==='compound'))return;
  compound=d.play==='compound';[count,otherCount]=[otherCount,count];
  if(!compound&&testMode==='mystic')testMode='weighted';
  page=1;batch=0;generate();render();return;
 }
 if(d.compare){testMode=d.compare;page=1;render();return}
 if(d.game){if(g===d.game)return;g=d.game;year=query='';page=1;zone=0;batch=0;generate();render()}
 if(d.mode){mode=d.mode;batch=0;picksOnly()}
 if(d.element){element=d.element;batch=0;picksOnly()}
 if(d.zone||d.stat){if(d.zone)zone=+d.zone;else stat=d.stat;$('.heat').outerHTML=heatmap()}
 if(d.metric){chartType=d.metric;$('.trend').outerHTML=chart()}
 if(d.cell)cellInfo(b);
 if(d.copy)copy(textTicket(tickets[+d.copy]));
 if(d.star){const t=tickets[+d.star],index=favorites.findIndex(x=>keyOf(x.t,x.g)===keyOf(t));if(index>=0)favorites.splice(index,1);else favorites.unshift({g,t,date:iso(),mode,after:rows().at(-1)[0]});toast(index>=0?'已取消收藏':'已添加到我的收藏');saveStars()}
 if(d.remove){favorites.splice(+d.remove,1);saveStars();showSaved()}
 if(d.fcopy){const f=favorites[+d.fcopy];copy(textTicket(f.t,f.g))}
 if(d.page){page=+d.page;$('#table').innerHTML=table()}
});
document.addEventListener('change',e=>{
 const el=e.target,v=el.value;
 if(/^pool[0-2]$/.test(el.id)){
  sizes[g][Number(el.id.at(-1))]=+v;page=1;batch=0;generate();render();return;
 }
 switch(el.id){
  case 'size': size=+v;if(mode==='weighted')generate();render();break;
  case 'count':count=+v;picksOnly();break;
  case 'day':if(el.validity.valid&&v)day=v;batch=0;picksOnly();break;
  case 'chartN':chartN=+v;$('.trend').outerHTML=chart();break;
  case 'testSize':testSize=+v;page=1;render();break;
  case 'testMode':testMode=v;page=1;render();break;
  case 'testElement':testElement=v;page=1;render();break;
  case 'testN':testN=+v;page=1;render();break;
  case 'year':year=v;page=1;$('#table').innerHTML=table();break;
  case 'infile':if(el.files.length)changeData('file',el.files[0]);break;
 }
});
document.addEventListener('input',e=>{if(e.target.id==='query'){query=e.target.value;page=1;$('#table').innerHTML=table()}});
document.addEventListener('pointerover',e=>{
 const cell=e.target.closest('[data-cell]');if(cell)cellInfo(cell);
 const pt=e.target.closest('[data-pt]'); const tip=$('#tip');if(!tip)return;
 if(!pt){tip.hidden=true;return}
 const i=+pt.dataset.pt, [id,,a]=rows().slice(-chartN)[i];
 const val=chartType==='sum'?sum(a):chartType==='span'?Math.max(...a)-Math.min(...a):odd(a);
 tip.textContent=`第 ${id} 期 · ${val}`;tip.hidden=false;tip.style.left=Math.min(76,Math.max(24,i/(chartN-1)*100))+'%';
});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
window.addEventListener('hashchange',()=>{page=1;render();window.scrollTo(0,0)});
let researchKey='',amount=1;
const researchResults=()=>Research.run(g,rows(),compound?sizes[g]:undefined);
function researchPools({out,best,tickets,expected}) {
 const current=out[researchKey]||best, names2=Research.names;
 const rate=n=>pct(n/500);
 const comparison=Object.values(out).map(m=>`<tr class="${m===current?'chosen':''}">
  <td><button class="link" data-model="${m.key}">${names2[m.key]}${m===best?' · 入选':''}</button></td>
  <td>${rate(m.train)}</td><td>${rate(m.test)}</td><td>${m.test} / 500</td><td>${fmt(m.winning)}</td></tr>`).join('');
 return `<section class="card report">${heading('flask','模型实验室 · V2',playSwitch())}
 ${poolControls(tickets)}
 <p class="score-note">${names[g]} · 前 500 期（${best.log[0].id} 至 ${best.log[499].id}）按中奖期数筛选前五种模型，后 500 期（${best.log[500].id} 至 ${best.log.at(-1).id}）检验入选模型。每期只用此前数据选一组复式。</p>
 <div class="scores pool-scores"><div><label>入选模型 · ${names2[best.key]}</label><strong>${rate(best.test)}</strong></div><div><label>同规格理论中奖率</label><strong>${pct(expected)}</strong></div><div><label>检验段中奖期数</label><strong>${best.test} / 500</strong></div></div>
 <p class="explain">${prizeNote()}。按每期至少一注中常规奖统计。历史差异可能来自随机波动，中奖率不代表盈利概率。</p></section>
 <section class="card report">${heading('spark','下期参考复式',btn('copyResearch','复制号码','copy','secondary'))}
 <div class="filters"><label>选号模型 ${select('researchKey','模型',names2,current.key)}</label><span>检验段中奖率 ${rate(current.test)}</span></div>
 <div class="pick pool-pick">${balls(current.next)}<div class="pick-actions"><button class="guard" data-guardr="0">守号</button><button class="icon" data-rsave="0" aria-label="收藏复式号码">${icon('star')}</button></div></div></section>
 <section class="card report">${heading('bars','复式模型对比',btn('researchCSV','导出逐期明细','download','secondary'))}
 <p class="score-note">点模型名可切换上方参考号码。筛选段同分时取表中靠前者，最后三项为对照。五行与卦数仅供娱乐。</p>
 <div class="scroll"><table class="compare"><thead><tr><th>模型</th><th>筛选段中奖率</th><th>检验段中奖率</th><th>检验段中奖期数</th><th>检验段中奖注数</th></tr></thead><tbody>${comparison}</tbody></table></div></section>`;
}
function researchPage(){
 const r=researchResults();
 if(compound)return researchPools(r);
 const {out,best,baseline:b,runs}=r;
 const names2=Research.names, current=out[researchKey]||best;
 const list=Research.cover(r,current.key,amount), mean=v=>(v/500).toFixed(3);
 const within=best.test/500>=b.low&&best.test/500<=b.high;
 return `<section class="card report">${heading('flask','模型实验室 · V2',playSwitch())}
 <p class="score-note">${names[g]} · 前 500 期（${best.log[0].id} 至 ${best.log[499].id}）按平均命中选模型，后 500 期（${best.log[500].id} 至 ${best.log.at(-1).id}）检验。每期每个方法只出一组，开奖后再更新模型。</p>
 <div class="scores"><div><label>入选模型 · ${names2[best.key]}</label><strong>${mean(best.test)} 个 / 期</strong></div><div><label>随机理论期望</label><strong>${b.expected.toFixed(3)}</strong></div><div><label>随机均值近似 95% 区间</label><strong>${b.low.toFixed(3)} – ${b.high.toFixed(3)}</strong></div></div>
 <p class="explain">${within?'入选模型在检验期的表现落在随机波动区间内。':'本段结果超出随机区间，仍需在未来开奖中复核。'}30 轮随机对照均值为 ${(sum(runs)/30).toFixed(3)}，各轮从 ${Math.min(...runs).toFixed(3)} 到 ${Math.max(...runs).toFixed(3)}。平均命中数不等于中奖率。</p></section>
 <section class="card report">${heading('bars','同期开奖对比',btn('researchCSV','导出逐期明细','download','secondary'))}<div class="scroll"><table><thead><tr><th>方法</th><th>前段均值</th><th>检验均值</th><th>零命中</th><th>命中 1 个</th><th>命中 2 个</th><th>命中 ≥3 个</th></tr></thead><tbody>${Object.values(out).map(m=>`<tr><td>${names2[m.key]} ${m===best?'<b class="hit">入选</b>':''}</td><td>${mean(m.train)}</td><td><b>${mean(m.test)}</b></td><td>${m.hist[0]}</td><td>${m.hist[1]}</td><td>${m.hist[2]}</td><td>${sum(m.hist.slice(3))}</td></tr>`).join('')}</tbody></table></div>
 <p class="sub">命中分布取检验期，单位为期。只在前五种方法中选优。最后三项为对照，五行与卦数仅供娱乐。</p>
 <details><summary>模型如何选号</summary><p class="sub">贝叶斯法用 30 期均匀先验平滑近 100 期频率，同区排名与原始频次相同。马尔可夫法根据上期是否出现，估计本期出现的条件频率。指数衰减每期加入 5.5% 新信息。32 棵随机划分的树用上期状态、遗漏、近 10 期与 100 期频次、衰减值在线更新叶节点。融合取四项等权均值。每区选得分最高的号码，同分取较小号码，3D 按位计算。娱乐对照用上期月、日和期号末三位之和对 8 和 5 取余，生成卦数种子和五行权重。所有对照都只用此前信息。历史检验不能代替未来实测。</p></details></section>
 <section class="card report">${heading('spark','下期参考组合')}<div class="filters">${select('researchKey','模型',names2,current.key)}${select('amount','覆盖组数',{1:'1 组',3:'3 组',5:'5 组',10:'10 组'},amount)}${btn('copyResearch','复制全部','copy','secondary')}</div>
 <p class="sub">第一组来自所选方法。追加组合按区轮换剩余号码，尽量减少重复。回测只统计第一组。分散覆盖无法提高单注中奖概率。</p>
 ${list.map((t,i)=>`<div class="pick"><span class="num">${pad(i+1)}</span>${balls(t)}<button class="guard" style="margin-left:auto" data-guardr="${i}">守号</button><button class="icon" data-rsave="${i}" aria-label="收藏第${i+1}组">${icon('star')}</button></div>`).join('')}</section>`;
}
function currentResearch(){
 const r=researchResults(), key=researchKey||r.best.key;
 return compound?[r.out[key].next]:Research.cover(r,key,amount);
}
actions.copyResearch=()=>copy(currentResearch().map(t=>textTicket(t)).join('\n'));
actions.researchCSV=()=>{
 const r=researchResults();
 const lines=[compound?'方法,阶段,期号,复式规格,每期注数,参考组合,实际开奖,中奖注数':'方法,阶段,期号,参考组合,实际开奖,命中个数'];
 for(const m of Object.values(r.out))m.log.forEach((p,i)=>lines.push([Research.names[m.key],i<500?'筛选':'检验',p.id,...(compound?[specLabel(),r.tickets]:[]),textTicket(p.ticket),textTicket(p.actual),compound?p.winning:p.hits].join(',')));
 download(names[g]+(compound?'复式':'')+'模型对比.csv','\uFEFF'+lines.join('\r\n'),'text/csv;charset=utf-8');
};
document.addEventListener('change',e=>{if(e.target.id==='researchKey'||e.target.id==='amount'){if(e.target.id==='researchKey')researchKey=e.target.value;else amount=+e.target.value;render()}});
document.addEventListener('click',e=>{
 const model=e.target.closest('[data-model]');
 if(model){researchKey=model.dataset.model;render();$('#researchKey').scrollIntoView({block:'center'});return}
 const button=e.target.closest('[data-rsave]');if(!button)return;
 const t=currentResearch()[+button.dataset.rsave];
 if(favorites.some(f=>keyOf(f.t,f.g)===keyOf(t)))return toast('这组号码已在收藏中');
 favorites.unshift({g,t,date:iso(),mode:'v2',after:rows().at(-1)[0]});saveStars();toast('已收藏，可在更新后核对');
});
const keepPage=initKeeper({root,game:()=>g,draws:rows,forecast:()=>tickets,research:currentResearch,modal,close:()=>dialog.close(),toast,esc,download,refresh:render});
generate();render();
})();


