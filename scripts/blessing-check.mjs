import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {openSurveyRoute} from './iso-controls.mjs';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1200,height:768}});
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const ledgerKey='onlydog-sixdog-ledger-v1';
const checkpointKey='onlydog-recipe-campaign-v1';
const read=()=>page.evaluate(()=>window.sodaDebug());
const draft=page.getByRole('dialog',{name:'SixDog 神谕邮局'});
try{
 await page.goto(process.env.GAME_URL??'http://127.0.0.1:4672/');
 await page.getByRole('radio',{name:/^死线/}).check();
 await page.getByRole('button',{name:'从沙滩出发'}).click();
 await draft.waitFor();
 const cards=page.locator('.boon-card');
 const hand=await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.boon));assert.equal(hand.length,3);
 if(process.env.SEAL_CAPTURE){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:process.env.SEAL_CAPTURE});}
 await page.reload();await page.getByRole('button',{name:'继续回收'}).click();await draft.waitFor();
 assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.boon)),hand);
 const weapon=hand.find(id=>id.startsWith('arm/'));await page.locator('[data-boon="'+weapon+'"]').click();
 await page.locator('.field-console').waitFor();
 const active=(await read()).state;assert.ok(active.loadout.owned.includes(weapon.slice(4)));
 assert.equal(active.ledger.run.grade,'pressure');assert.deepEqual(active.ledger.run.owned,[weapon]);
 // 构造一次历史结算余额与两份已签收祝福，后续只通过游戏界面操作。
 await page.evaluate(([wallet,checkpoint])=>{
   const ledger=JSON.parse(localStorage.getItem(wallet));ledger.balance=31;
   ledger.run.owned.push('heart');ledger.run.earned=15;localStorage.setItem(wallet,JSON.stringify(ledger));
   const save=JSON.parse(localStorage.getItem(checkpoint));save.upgrades=['guard'];save.skills={known:['old'],active:[],credits:5};localStorage.setItem(checkpoint,JSON.stringify(save));
 },[ledgerKey,checkpointKey]);
 await page.reload();await page.getByRole('button',{name:'继续回收'}).click();await page.locator('.field-console').waitFor();
 assert.equal((await read()).state.maxHp,140);
 await page.keyboard.press('Escape');await page.getByRole('button',{name:/本轮祝福/}).click();
 await page.getByRole('button',{name:/重铸 2 个选点/}).click();await draft.waitFor();
 const reset=(await read()).state;assert.equal(reset.ledger.balance,19);assert.equal(reset.ledger.run.queue.length,2);assert.equal(reset.maxHp,100);
 await page.reload();await page.getByRole('button',{name:'继续回收'}).click();await draft.waitFor();
 for(let n=0;n<2;n++){await page.locator('.boon-card').first().click();}
 await page.locator('.field-console').waitFor();
 assert.equal((await read()).state.ledger.run.owned.length,2);
 await openSurveyRoute(page,read,0);
 await page.waitForFunction(()=>window.sodaDebug()?.state.mode==='dead',null,{timeout:150000});
 const lost=(await read()).state;
 assert.equal(lost.ledger.run,null);assert.equal(lost.ledger.balance,19);assert.equal(lost.canContinue,false);
 assert.deepEqual(lost.skills.known,[]);assert.deepEqual(lost.installed,[]);
 await page.reload();await page.getByRole('button',{name:'从沙滩出发'}).waitFor();assert.equal(await page.getByRole('button',{name:'继续回收'}).count(),0);
 await page.getByRole('radio',{name:/^寻路/}).check();
 await page.getByRole('button',{name:'从沙滩出发'}).click();await draft.waitFor();
 const fresh=(await read()).state;assert.equal(fresh.stage,0);assert.equal(fresh.ledger.balance,19);assert.equal(fresh.ledger.run.grade,'assist');assert.equal(fresh.ledger.run.owned.length,0);
 assert.equal(fresh.skills.credits,0);assert.deepEqual(fresh.loadout.owned,['fizz','soda','shock-tool']);assert.deepEqual(errors,[]);
 console.log('实机通过：三签、刷新、兵装、重铸选点、真实战亡、跨轮钱包与换约。');
}finally{await browser.close();}
