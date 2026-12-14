'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const games = {
  ssq: {defaults:[7,2], custom:[8,3], large:[12,8]},
  dlt: {defaults:[6,3], custom:[7,4], large:[11,8]},
  fc3d: {defaults:[2,2,2], custom:[3,2,4], large:[9,9,9]}
};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
  const errors = [];
  try {
    const page = await browser.newPage({viewport:{width:375,height:812},hasTouch:true});
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => { errors.push(e.message); console.error(e); });
    const click = selector => page.locator(selector).first().click();
    const sizes = () => page.locator('#pool0,#pool1,#pool2').evaluateAll(els => els.map(el => Number(el.value)));
    async function setSizes(values) {
      for (const [i,v] of values.entries()) await page.selectOption('#pool'+i, String(v));
      assert.deepEqual(await sizes(), values);
    }
    async function checkWidths() {
      for (const width of [320,1440,375]) {
        await page.setViewportSize({width,height:850});
        const overflow = await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.pick,.picker,.mini,.report,.scores')]
          .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.tagName));
        assert.deepEqual(overflow, [], 'content overflow at '+width+'px in '+overflow);
      }
    }
    const target = process.env.TARGET || pathToFileURL(path.resolve(__dirname,'../彩数研究所.html')).href;
    await page.goto(target);
    const stored = {};
    for (const [game,{defaults,custom,large}] of Object.entries(games)) {
      await click('[data-view=desk]');
      await page.waitForSelector('.picker');
      await click('[data-game='+game+']');
      await click('[data-play=single]');
      assert.deepEqual(await sizes(), []);
      await click('[data-play=compound]');
      assert.deepEqual(await sizes(), defaults);
      assert.match(await page.locator('.mini').innerText(), /中奖率/);
      await page.selectOption('#pool0', String(defaults[0]-1));
      if (defaults.length===3) await page.selectOption('#pool1','1');
      // At least one position has to stay expanded. Check a back-only pool.
      assert.equal(await page.locator('#pool'+(defaults.length-1)+' option[value="'+(defaults.at(-1)-1)+'"]').count(),0);
      await setSizes(defaults);
      await page.selectOption('#count','3');
      await setSizes(large);
      await checkWidths();
      await setSizes(custom);
      await page.selectOption('#size','300');
      for (const mode of ['balanced','random','mystic','weighted']) {
        await click('[data-mode='+mode+']');
        await click('[data-action=generate]');
        const picks = await page.locator('.pick').evaluateAll(els => els.map(el => Array.from(el.querySelectorAll('.ball'), b => Number(b.textContent))));
        assert.equal(picks.length, 3);
        for (const balls of picks) assert.equal(balls.length, custom.reduce((a,b) => a+b));
        assert.equal(new Set(picks.map(String)).size, 3);
        stored[game] = picks[0];
      }
      await click('[data-star="0"]');
      await click('[data-guard="0"]');
      await click('[data-action=quickTest]');
      await page.waitForSelector('#testMode');
      assert.deepEqual(await sizes(), custom);
      assert.equal(await page.inputValue('#testMode'), 'weighted');
      assert.equal(await page.inputValue('#testSize'), '300');
      assert.equal(await page.inputValue('#testN'), '500');
      assert.equal(await page.locator('[data-compare]').count(),4);
      await click('[data-compare=mystic]');
      await page.selectOption('#testElement','水');
      assert.match(await page.locator('.report .score-note').first().innerText(),/五行灵感.*水/);
      await checkWidths();
      await setSizes(defaults);
      for (const mode of ['random','mystic','balanced','weighted']) await page.selectOption('#testMode',mode);
      for (const n of ['100','1000','99999','30']) await page.selectOption('#testN',n);
      const expected = await page.evaluate(({game,defaults}) => {
        const res = Compound.backtest(game, window.DRAW_DATA[game], {sizes:defaults,mode:'weighted',window:300,count:30});
        return res.records.map(r => [r.issue,r.winning]).reverse();
      },{game,defaults});
      const readRows = () => page.locator('#table tbody tr').evaluateAll(trs => trs.map(tr => [tr.cells[0].textContent.trim(), Number(tr.cells[tr.cells.length-1].textContent.replace(/[^0-9]/g,''))]));
      assert.deepEqual(await readRows(), expected.slice(0,20));
      await click('[data-page="2"]');
      assert.deepEqual(await readRows(), expected.slice(20));
      const [download] = await Promise.all([page.waitForEvent('download'), click('[data-action=csv]')]);
      assert.match(download.suggestedFilename(), /\.csv$/);
      const csv = (await fs.readFile(await download.path(),'utf8')).trim().split(/\r?\n/);
      assert.equal(csv.length,31);
      assert.match(csv[0],/中奖注数/);
      expected.forEach(([issue,winning],i) => {
        assert.ok(csv[i+1].startsWith(`"${issue}",`));
        assert.ok(csv[i+1].endsWith(`,"${winning}"`));
      });
      await click('[data-play=single]');
      assert.deepEqual(await sizes(), []);
      assert.match(await page.locator('#table thead').innerText(), /命中个数/);
      await click('[data-play=compound]');
      assert.match(await page.locator('#table thead').innerText(), /中奖注数/);
      console.log(game, 'compound modes, sizing, mobile layout, rolling backtest and CSV OK');
    }
    await page.reload();
    await click('[data-action=saved]');
    assert.equal(await page.locator('.starred').count(), 3);
    await click('[data-action=close]');
    await click('[data-view=keep]');
    await page.waitForSelector('.kplan');
    for (const [game,{custom}] of Object.entries(games)) {
      await click('[data-game='+game+']');
      assert.equal(await page.locator('.kplan').count(), 1);
      await click('[data-loadpool]');
      const pool = await page.locator('.kzone').evaluateAll(els => els.map(el => Array.from(el.querySelectorAll('[aria-pressed=true]'), b => Number(b.dataset.number))));
      assert.deepEqual(pool.map(zone => zone.length), custom);
      assert.deepEqual(pool.flat(), stored[game]);
    }
    await click('[data-view=research]');
    await page.waitForSelector('#researchKey');
    await click('[data-play=compound]');
    for(const [game,{defaults,custom}] of Object.entries(games)) {
      await click('[data-game='+game+']');
      await setSizes(custom);
      assert.equal(await page.locator('[data-model]').count(),8);
      await click('[data-model=mix]');
      assert.equal(await page.inputValue('#researchKey'),'mix');
      await checkWidths();
      await setSizes(defaults);
      const predicted=await page.locator('.pool-pick .pool-balls>div').evaluateAll(zones=>zones.map(z=>Array.from(z.querySelectorAll('.ball'),b=>Number(b.textContent))));
      assert.deepEqual(predicted.map(a=>a.length),defaults);
      await click('[data-guardr="0"]');
      await click('[data-rsave="0"]');
      await click('[data-view=keep]');
      await page.waitForSelector('.kplan');
      assert.equal(await page.locator('.kplan').count(),2);
      await click('[data-k=useR]');
      assert.deepEqual(await page.locator('.kzone').evaluateAll(zones=>zones.map(z=>Array.from(z.querySelectorAll('[aria-pressed=true]'),b=>Number(b.dataset.number)))),predicted);
      await click('[data-view=research]');
      await page.waitForSelector('#researchKey');
    }
    const [modelExport]=await Promise.all([page.waitForEvent('download'),click('[data-action=researchCSV]')]);
    const lines=(await fs.readFile(await modelExport.path(),'utf8')).trim().split(/\r?\n/);
    assert.match(lines[0],/中奖注数/);
    assert.equal(lines.length,8001);
    await click('[data-action=saved]');
    assert.equal(await page.locator('.starred').count(),6);
    assert.deepEqual(errors, []);
    console.log('Saved compound groups and tracked numbers survive reload, including 3D positions');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode=1; });
