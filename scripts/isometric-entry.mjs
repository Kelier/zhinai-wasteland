import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { move } from './iso-controls.mjs';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const issues=[];
page.on('pageerror',error=>issues.push(error.message));
page.on('console',message=>{if(message.type()==='error')issues.push(message.text());});
const read=()=>page.evaluate(()=>window.sodaDebug());
try {
  await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4638');
  await page.waitForFunction(()=>window.sodaDebug?.().state?.splatCount===110000,null,{timeout:20000});
  await page.waitForTimeout(700);
  assert.equal((await read()).projection,1);
  assert.equal(await page.locator('.game-canvas').evaluate(canvas=>canvas.height),270);
  assert.equal(await page.getByRole('list',{name:'远征进度'}).getByRole('listitem').count(),7);
  assert.equal(await page.getByRole('button',{name:'深井回声'}).count(),0);
  await page.screenshot({path:'../expedition-title.png'});
  await page.getByRole('button',{name:'开始登陆'}).click();
  await page.getByRole('heading',{name:'前往废弃小镇'}).waitFor();
  assert.ok((await read()).position[2]>76);
  assert.deepEqual((await read()).closedGates,[true,true,true,true,true]);
  await page.locator('.field-beacon').waitFor();
  await page.keyboard.press('KeyC');
  await page.waitForFunction(()=>window.sodaDebug().state.tactical);
  await move(page,0,-1,400,true);
  assert.ok((await read()).position[2]<76);
  await page.keyboard.press('KeyM');
  await page.getByRole('dialog',{name:'泡泡岛'}).waitFor();
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  assert.deepEqual(issues,[]);
  console.log('等轴投影、远征进度、首页入口、封锁闸门、镜头缩放与海图通过');
} finally {if(issues.length)console.log(issues);await browser.close();}
