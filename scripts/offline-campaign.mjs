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
  await page.getByRole('button',{name:'从沙滩出发'}).waitFor();
  assert.equal(await page.title(),'只奶：蛙去何从');
  await page.getByRole('button',{name:'异物志',exact:true}).click();
  const book=page.getByRole('dialog',{name:'八站异物志'});
  const portrait=book.locator('[role="img"]');
  const decoded=await portrait.evaluate(async node=>{
    const url=getComputedStyle(node).backgroundImage.slice(5,-2);
    const image=new Image();image.src=url;await image.decode();return [image.naturalWidth,image.naturalHeight];
  });
  assert.deepEqual(decoded,[1600,2560]);
  assert.equal(await book.locator('.fauna-sites button').count(),8);
  await book.getByRole('button',{name:'火车走廊'}).click();
  await book.getByRole('button',{name:'关闭'}).click();
  await page.getByRole('button',{name:'神临试印'}).click();
  await page.getByRole('button',{name:/守井獒/}).click();
  await page.getByRole('button',{name:'反震',exact:true}).click();
  await page.getByRole('button',{name:/满阶试印/}).click();
  await page.locator('.trial-screen').waitFor();
  await page.locator('.trial-veil').waitFor({state:'hidden'});
  await page.keyboard.press('r');await page.locator('.verdict-caption').waitFor();
  await page.waitForTimeout(1500);await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'返回签谱'}).click();
  await page.getByRole('button',{name:/返回远征/}).click();
  await page.getByRole('button',{name:'从沙滩出发'}).click();
  const hud=page.locator('.field-console');
  const hand=page.locator('.boon-card');
  await hand.first().waitFor();
  const before=await hand.evaluateAll(cards=>cards.map(card=>card.dataset.boon));
  assert.equal(new Set(before).size,3);
  await page.reload();await page.getByRole('button',{name:'继续地表远征'}).click();
  await hand.first().waitFor();
  assert.deepEqual(await hand.evaluateAll(cards=>cards.map(card=>card.dataset.boon)),before);
  const arm=hand.filter({has:page.getByText(/签收并装备/)}).first();
  const weapon=(await arm.locator('.seal-foot').innerText()).split(' · ')[1];
  assert.ok(weapon);await arm.click();await hud.waitFor();
  await page.keyboard.press('i');
  const armory=page.getByRole('dialog',{name:'武器库'});
  for(const slot of ['主武器','特种武器','近战武器']){
   await armory.getByRole('button',{name:slot,exact:true}).click();
   const found=armory.getByRole('button',{name:weapon,exact:true});
   if(await found.count()){await found.click();break;}
  }
  assert.equal(await armory.locator('.rack-caption h3').innerText(),weapon);
  assert.ok(await armory.getByRole('button',{name:'已装配'}).isDisabled());
  await armory.getByRole('button',{name:'关闭'}).click();
  await hud.waitFor();
  await page.keyboard.press('m');
  const map=page.getByRole('dialog',{name:'地表世界地图'});await map.waitFor();
  await map.getByRole('button',{name:'沙滩',exact:true}).click();
  await map.getByRole('button',{name:'本站分区图'}).click();
  await page.getByRole('dialog',{name:'地表分区图'}).waitFor();
  assert.ok(await page.locator('.survey-node').count()>=3);
  await page.keyboard.press('Escape');await page.keyboard.press('Escape');await page.keyboard.press('i');
  await page.getByRole('dialog',{name:'武器库'}).waitFor();
  await page.keyboard.press('Escape');await page.keyboard.press('n');
  const circuits=page.getByRole('dialog',{name:'技能回路'});await circuits.waitFor();
  await circuits.getByRole('button',{name:'送电弹芯',exact:true}).click();
  await circuits.getByText(/双岔电弧/).waitFor();await circuits.locator('summary').filter({hasText:'动作分镜与对照'}).click();
  await circuits.getByRole('button',{name:'固定作对照'}).click();
  await circuits.getByRole('button',{name:'弱点',exact:true}).click();
  await circuits.getByText(/直贯电针/).waitFor();assert.equal(await circuits.locator('.fx-twins img').count(),2);
  await page.reload();await page.getByRole('button',{name:'继续地表远征'}).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('离线发行件通过，沙滩出发、生态图版、祝福恢复、地表分区、装备与续玩均可打开，HTTP 请求为零。');
}finally{await browser.close();}
