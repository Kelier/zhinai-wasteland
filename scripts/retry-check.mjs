import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { move } from './iso-controls.mjs';

const browser=await chromium.launch({
  executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader'],
});
try {
  const page=await browser.newPage({viewport:{width:1100,height:730}});
  await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4638');
  await page.getByRole('button',{name:'设置',exact:true}).click();
  await page.getByLabel('战斗难度').selectOption('pressure');
  await page.getByRole('button',{name:'完成',exact:true}).click();
  await page.getByRole('button',{name:'开始登陆'}).click();
  await move(page,0,-1,3650,true);
  await page.getByRole('heading',{name:'快递中断'}).waitFor({timeout:50000});
  const start=Date.now();
  await page.getByRole('button',{name:'快速重试'}).click();
  await page.getByRole('heading',{name:'前往废弃小镇'}).waitFor();
  const millis=Date.now()-start;
  const data=await page.evaluate(()=>window.sodaDebug());
  assert.equal(data.state.hp,100);assert.equal(data.state.shield,50);
  assert.equal(data.state.stats.deaths,1);assert.ok(data.position[2]>75);
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'返回标题'}).click();
  await page.reload();
  await page.getByRole('button',{name:'继续远征'}).click();
  await page.getByRole('heading',{name:'前往废弃小镇'}).waitFor();
  console.log('由实际受击进入死亡，成功恢复检查点并跨刷新继续',millis+'ms');
} finally {await browser.close();}
