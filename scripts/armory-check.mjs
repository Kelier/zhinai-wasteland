import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {join} from 'node:path';
import {mkdir} from 'node:fs/promises';
const url=process.argv[2]??'http://127.0.0.1:4672',dest=process.env.SHOT_DIR;
if(dest)await mkdir(dest,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport:{width:1230,height:870},offline:url.startsWith('file:')});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const button=name=>page.getByRole('button',{name,exact:true}),roll=page.getByLabel('套装名录'),rack=page.getByLabel('武器名录');
 await page.goto(url);await button('武器库').click();
 for(const [name,count] of [['主武器',9],['特种武器',9],['近战武器',12]]){
  await page.getByRole('button',{name:new RegExp('^'+name)}).click();assert.equal(await rack.getByRole('button').count(),count);
  if(name==='特种武器'){
   const traces=[];for(const id of ['泡沫钟炮','玻屑切割炮','潮汐叉炮']){
    await rack.getByRole('button',{name:new RegExp(id)}).click();traces.push(await page.locator('.trace-card svg').innerHTML());
   }
   assert.equal(new Set(traces).size,3);if(dest)await page.locator('[data-sheet="武器库"]').screenshot({path:join(dest,'special.png')});
  }
  if(name==='近战武器'){
   await rack.getByRole('button',{name:/回潮铜戈/}).click();await button('切换示范动作').click();
   if(dest)await page.locator('[data-sheet="武器库"]').screenshot({path:join(dest,'melee.png')});
  }
 }
 const openCloset=()=>page.getByRole('button',{name:/^套装库/}).click();
 await openCloset();assert.equal(await roll.getByRole('button').count(),5);
 for(const [id,name] of [['yujie','东北雨姐套装'],['trump','Trump 西装套装'],['tian','田一鸣套装'],['kun','蔡徐坤套装']]){
  await roll.getByRole('button',{name:new RegExp(name)}).click();
  await page.locator('.look-photo').focus();await page.keyboard.press('ArrowRight');await page.getByRole('group',{name:name+'实机试穿，第 2 个角度'}).waitFor();
  await page.keyboard.press('ArrowLeft');await button('穿上套装').click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('onlymilk-courier-outfit-v1')),id);
  if(!url.startsWith('file:'))assert.equal(await page.evaluate(()=>window.sodaDebug().outfit),id);
 }
 if(dest)await page.locator('[data-sheet="武器库"]').screenshot({path:join(dest,'wardrobe.png')});
 await page.reload();await button('武器库').click();await openCloset();
 assert.equal(await roll.getByRole('button',{name:/蔡徐坤/}).getAttribute('aria-pressed'),'true');assert.ok(await button('已穿戴').isDisabled());
 await page.setViewportSize({width:390,height:770});
 assert.ok(await page.locator('[data-sheet="武器库"]').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await roll.getByRole('button',{name:/原装回收员/}).click();await button('穿回原装').click();assert.equal(await page.evaluate(()=>localStorage.getItem('onlymilk-courier-outfit-v1')),'field');
 await roll.getByRole('button',{name:/蔡徐坤/}).click();await button('穿上套装').click();
 await page.setViewportSize({width:1230,height:870});
 await button('关闭').click();await page.getByRole('button',{name:'进入深井十八层'}).click();
 await page.locator('.boon-card').first().click();await page.locator('.deck-hud').waitFor();
 await page.keyboard.press('i');await openCloset();assert.ok(await button('已穿戴').isDisabled());
 if(!url.startsWith('file:'))assert.equal(await page.evaluate(()=>window.sodaDeckDebug().outfit),'kun');
 await roll.getByRole('button',{name:/田一鸣/}).click();await button('穿上套装').click();
 if(!url.startsWith('file:'))assert.equal(await page.evaluate(()=>window.sodaDeckDebug().outfit),'tian');
 assert.deepEqual(errors,[]);console.log('九主武、九特种、十二近战、四套穿戴、转台、重载与窄屏均通过。');
}finally{await browser.close();}
