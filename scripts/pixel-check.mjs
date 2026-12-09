import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser=await chromium.launch({
  executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader'],
});
const errors=[];
const page=await browser.newPage({viewport:{width:1440,height:900}});
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
const read=()=>page.evaluate(()=>window.sodaDebug());
try {
  await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4638');
  await page.waitForFunction(()=>window.sodaDebug?.().state?.splatCount===110000,null,{timeout:20000});
  await page.waitForTimeout(1000);
  const first=await read();
  assert.equal(first.state.mode,'menu');
  assert.equal(await page.locator('.game-canvas').evaluate(canvas=>canvas.width),432);
  await page.screenshot({path:'../v3-menu.png'});
  await page.waitForTimeout(450);
  assert.notDeepEqual((await read()).camera,first.camera);
  await page.getByRole('button',{name:'开始登陆'}).click();
  await page.getByRole('heading',{name:'前往废弃小镇'}).waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({path:'../v3-dock.png'});
  const low=(await read()).camera[1];
  await page.keyboard.press('KeyC');
  await page.waitForFunction(()=>window.sodaDebug().state.tactical===true);
  await page.waitForTimeout(300);
  assert.ok((await read()).camera[1]>low+.6);
  await page.keyboard.press('KeyC');
  await page.keyboard.down('Shift');await page.keyboard.down('w');
  await page.waitForTimeout(3200);
  await page.keyboard.up('w');await page.keyboard.up('Shift');
  await page.waitForFunction(()=>window.sodaDebug().state.remaining>0,null,{timeout:10000});
  await page.screenshot({path:'../v3-town.png'});
  await page.keyboard.press('KeyM');
  await page.getByRole('dialog',{name:'泡泡岛'}).waitFor();
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'返回标题'}).click();
  await page.getByRole('button',{name:'深井回声',exact:true}).click();
  await page.getByRole('heading',{name:'深井回声'}).waitFor();
  assert.equal(await page.getByLabel('起始层').locator('option').count(),18);
  assert.deepEqual(errors,[]);
  console.log('原生演示镜头、270 像素内高、C 镜头、开战、海图和十八层入口通过');
}finally{
  if(errors.length)console.log(errors);
  await browser.close();
}
