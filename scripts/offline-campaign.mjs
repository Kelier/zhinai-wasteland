import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from '@playwright/test';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']});
const context=await browser.newContext({offline:true,viewport:{width:1280,height:800}});
const page=await context.newPage(),errors=[],network=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('request',request=>{if(/^https?:/.test(request.url()))network.push(request.url());});
try{
  await page.goto(pathToFileURL(resolve(process.argv[2]??'dist/index.html')).href);
  await page.getByRole('button',{name:'进入深井十八层'}).waitFor();
  assert.equal(await page.title(),'只奶：蛙去何从');
  assert.equal(await page.locator('.expedition-track li').count(),6);
  await page.getByRole('button',{name:'异物志',exact:true}).click();
  const book=page.getByRole('dialog',{name:'八站异物志'});
  const portrait=book.locator('[role="img"]');
  const decoded=await portrait.evaluate(async node=>{
    const url=getComputedStyle(node).backgroundImage.slice(5,-2);
    const image=new Image();image.src=url;await image.decode();return [image.naturalWidth,image.naturalHeight];
  });
  assert.deepEqual(decoded,[1600,2560]);
  await book.getByRole('button',{name:'深井 · 十八层'}).click();
  await book.getByRole('button',{name:'18 碳酸心室'}).click();
  assert.ok((await book.textContent()).includes('极夜开瓶'));await book.getByRole('button',{name:'关闭'}).click();
  await page.getByRole('button',{name:'进入深井十八层'}).click();
  const hud=page.locator('.deck-objective');
  const hand=page.locator('.boon-card');
  await hand.first().waitFor();
  const before=await hand.evaluateAll(cards=>cards.map(card=>card.dataset.boon));
  assert.equal(new Set(before).size,3);
  await page.reload();await page.getByRole('button',{name:'继续深井远征'}).click();
  await hand.first().waitFor();
  assert.deepEqual(await hand.evaluateAll(cards=>cards.map(card=>card.dataset.boon)),before);
  await hand.first().click();await hud.waitFor();assert.match(await hud.innerText(),/回流入口/);
  await page.keyboard.press('m');
  const map=page.getByRole('dialog',{name:'深井海图'});await map.waitFor();
  assert.equal(await map.locator('[data-visibility="visited"]').count(),1);
  assert.ok(await map.locator('[data-visibility="edge"]').count()>=2);
  await page.keyboard.press('Escape');await page.keyboard.press('i');
  await page.getByRole('dialog',{name:'武器库'}).waitFor();
  await page.keyboard.press('Escape');await page.keyboard.press('n');
  await page.getByRole('dialog',{name:'技能回路'}).waitFor();
  await page.reload();await page.getByRole('button',{name:'继续深井远征'}).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('离线发行件通过，十八层直达、异物图版、祝福恢复、按室揭雾、装备与续玩均可打开，HTTP 请求为零。');
}finally{await browser.close();}
