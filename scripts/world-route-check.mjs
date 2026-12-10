import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from '@playwright/test';
const url=pathToFileURL(resolve(process.argv[2]??'dist/index.html')).href;
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']});
try{
 const ctx=await browser.newContext({offline:true,viewport:{width:1380,height:860},reducedMotion:'reduce'});
 const page=await ctx.newPage(),errors=[],network=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
 const atlas=page.getByRole('dialog',{name:'地表世界地图'}),pins=atlas.locator('.world-pin');
 /** 走完一段后验证存档，按钮与方向键均经过正式 UI。 */
 async function go(i){
   await pins.nth(i).click();await pins.nth(i).click();
   await page.waitForFunction(want=>JSON.parse(localStorage.getItem('onlydog-recipe-campaign-v1'))?.journey.at===want,i);
 }
 await page.goto(url);
 if(!await atlas.isVisible())await page.getByRole('button',{name:'地表世界地图',exact:true}).click();
 await atlas.waitFor();assert.equal(await pins.count(),9);
 await pins.nth(3).click();assert.equal(await atlas.getByRole('button',{name:'从崖顶放梯'}).isDisabled(),true);
 await pins.nth(2).click();await pins.nth(2).click();await atlas.getByRole('button',{name:'中途折返'}).click();
 await atlas.getByRole('button',{name:'进入沙滩'}).waitFor();
 await page.keyboard.down('ArrowUp');await page.waitForTimeout(250);await page.keyboard.up('ArrowUp');
 const frog=atlas.locator('.world-actor');await page.waitForTimeout(80);const stopped=await frog.getAttribute('style');
 await page.waitForTimeout(160);assert.equal(await frog.getAttribute('style'),stopped);
 await atlas.getByRole('button',{name:'中途折返'}).click();await atlas.getByRole('button',{name:'进入沙滩'}).waitFor();
 await go(2);await atlas.getByRole('button',{name:'进入毒气沼泽'}).click();
 await page.waitForSelector('.game.mode-play');await page.keyboard.press('m');await atlas.waitFor();
 await go(3);await atlas.getByRole('button',{name:'放下崖壁检修梯'}).click();
 await go(0);await go(1);await go(3);await go(4);await go(6);await go(5);await go(6);
 await pins.nth(8).click();assert.equal(await atlas.getByRole('button',{name:'待修道岔'}).isDisabled(),true);
 await pins.nth(6).click();await atlas.getByRole('button',{name:'修复货运道岔'}).click();
 await go(8);await go(7);
 await page.reload();
 if(!await atlas.isVisible())await page.getByRole('button',{name:'地表世界地图',exact:true}).click();
 assert.match(await atlas.locator('[data-here=true]').innerText(),/Worldlab/);
 assert.equal(await atlas.locator('.atlas-actions').count(),0);
 await page.keyboard.press('=');await page.keyboard.press('-');await pins.nth(7).click();
 if(process.env.WORLD_SHOT)await page.screenshot({path:process.env.WORLD_SHOT});
 await atlas.getByRole('button',{name:/沿井口下探/}).click();
 await atlas.locator('.atlas-dive').waitFor();
 assert.equal(await atlas.locator('.world-depth-list button').count(),1);
 await atlas.getByRole('button',{name:'B01 回声'}).waitFor();
 await atlas.getByRole('button',{name:'进入 B01'}).click();
 const cards=page.locator('.boon-card');await cards.first().click();await page.locator('.deck-objective').waitFor();
 await page.keyboard.press('m');await page.getByRole('button',{name:'地表与井口剖面'}).click();
 assert.equal(await atlas.locator('.world-depth-list button').count(),2);
 await atlas.getByRole('button',{name:'B02 回声'}).click();
 assert.equal(await atlas.locator('.atlas-dive>span').innerText(),'未探舱层');
 await atlas.getByRole('button',{name:/返回深井/}).click();await page.keyboard.press('Escape');
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'返回地表营地'}).click();
 await atlas.waitFor();assert.match(await atlas.locator('[data-here=true]').innerText(),/Worldlab/);await pins.nth(7).click();
 await page.setViewportSize({width:390,height:780});await atlas.getByRole('button',{name:/沿井口下探/}).click();
 await atlas.getByRole('button',{name:'继续深井远征'}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await atlas.getByRole('button',{name:'继续深井远征'}).click();await page.locator('.deck-objective').waitFor();
 assert.deepEqual(errors,[]);assert.deepEqual(network,[]);console.log('离线往返通过：双环九站、按键停步、折返与修梯、道岔与换船、旧位置恢复、实战入站、逐层雾和地井续接。');
}finally{await browser.close();}
