'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const errors=[];
 try {
  const page=await browser.newPage({viewport:{width:1440,height:1050}});
  const check=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'overflow at '+page.viewportSize().width);
  const click=sel=>page.locator(sel).first().click();
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../彩数研究所.html')).href);
  await page.locator('.picker').waitFor();
  if(process.env.PREVIEW)await page.screenshot({path:'preview.png',fullPage:true});
  for(const w of [320,360,375,390,412,540,550,720,735,850,911,960,1061,1140,1350]){
   await page.setViewportSize({width:w,height:850});await check();
   const overflow=await page.evaluate(()=>[...document.querySelectorAll('.pick,.heat,.bar,.choose,.picker,.hero-content,.gen-bottom,.modes,.scores,.games')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className));
   assert.deepEqual(overflow,[],'component overflow at '+w+': '+overflow);
   if(process.env.PREVIEW&&w===390)await page.screenshot({path:'mobile.png',fullPage:true});
  }
  console.log('14 viewport widths OK');
  for(const g of ['ssq','dlt','fc3d']) {
   await click('[data-game='+g+']');
   for(const m of ['weighted','random','balanced','mystic']){
    await click('[data-mode='+m+']');await click('[data-action=generate]');
    assert.equal(await page.locator('.pick').count(),5);
    assert.equal(await page.locator('.pick .ball').count(),g==='fc3d'?15:35);
   }
   await click('[data-element=水]');await page.selectOption('#count','10');assert.equal(await page.locator('.pick').count(),10);
   await page.selectOption('#count','5');await click('[data-zone="1"]');await click('[data-stat=gap]');
   await page.selectOption('#size','300');await click('[data-metric=odd]');await page.selectOption('#chartN','15');
   await click('[data-mode=weighted]');await click('[data-star="0"]');await click('[data-action=quickTest]');
   await page.locator('#testSize').waitFor();assert.equal(await page.locator('#testSize').inputValue(),'300');
   await page.selectOption('#testN','99999');await page.selectOption('#testMode','balanced');await click('[data-page="2"]');
   assert.equal(await page.locator('tbody tr').count(),20);
   await click('[data-view=history]');await page.locator('#query').waitFor();
   const id=await page.locator('tbody td').first().innerText();await page.fill('#query',id);assert.equal(await page.locator('tbody tr').count(),1);
   const [download]=await Promise.all([page.waitForEvent('download'),click('[data-action=csv]')]);assert.ok(download.suggestedFilename().endsWith('.csv'));
   await page.fill('#query','!!');assert.equal(await page.locator('tbody tr').count(),0);
   await click('[data-view=desk]');await page.locator('.picker').waitFor();
   console.log(g,'includes all modes, history query, CSV and full backtest OK');
  }
  await page.reload();await click('[data-action=saved]');assert.equal(await page.locator('.starred').count(),3);await click('[data-action=close]');
  await click('[data-game=fc3d]');await click('[data-action=data]');await click('[data-action=manual]');
  const next=await page.evaluate(()=>new Date(Date.parse(window.DRAW_DATA.fc3d.at(-1)[1])+86400000).toISOString().slice(0,10));
  if(!await page.locator('button[type=submit]').isDisabled()){
   await page.fill('input[name=drawDate]',next);await page.fill('input[name=main]','0 12 7');await click('button[type=submit]');assert.ok((await page.locator('#err').innerText()).length>0);
   await page.fill('input[name=main]','070');await click('button[type=submit]'); await page.locator('#notice').waitFor();
   await click('[data-action=close]');await click('[data-action=saved]');assert.match(await page.locator('.review').first().innerText(),/开奖 070/);await click('[data-action=close]');
   await click('[data-action=data]');await click('summary');await click('[data-action=reset]');await click('[data-action=confirm]');await click('[data-action=close]');
   console.log('Manual entry, validation, 3D leading zero, saved ticket review, reset OK');
  }
  await click('[data-action=data]');
  if(process.env.LIVE){await click('[data-action=update]');await page.waitForFunction(()=>!document.querySelector('[data-action=update]').disabled,undefined,{timeout:25000});console.log('online update:',await page.locator('#notice').innerText())}
  await page.setInputFiles('#infile',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"dlt": ["1234"]}')});await page.locator('#notice.error').waitFor();
  await click('[data-action=close]');await click('[data-action=help]');await page.keyboard.press('Escape');
  await page.setViewportSize({width:360,height:800});
  for(const view of ['history','test','desk']){await click('[data-view='+view+']');await page.waitForSelector(view==='desk'?'.picker':'table');await check()}
  assert.deepEqual(errors,[]);console.log('Offline bundle tested, no page errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});


