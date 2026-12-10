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
 assert.equal(await atlas.locator('.region-index li').count(),8);
 assert.equal(await atlas.getByRole('button',{name:/B01|深井|下探/}).count(),0);
 await atlas.getByRole('button',{name:'进入南极 Worldlab'}).click();await page.locator('.game.mode-play').waitFor();
 await page.keyboard.press('m');await atlas.waitFor();
 await pins.nth(7).click();await atlas.getByRole('button',{name:'本站分区图'}).click();
 const district=page.getByRole('dialog',{name:'地表分区图'});await district.waitFor();
 await district.getByRole('button',{name:'冰锁前厅'}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);assert.deepEqual(network,[]);console.log('离线航图通过，支路、修梯、换乘、读档和南极分区均可操作。');
}finally{await browser.close();}
