import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1080,height:740}});
/** 从静止姿态只发一枪，读取角色在物理世界中的实际退距和消耗弹量。 */
async function retreat(slot,below){
  await page.keyboard.press(String(slot));
  await page.waitForFunction(([slot,b])=>b?window.sodaDeckDebug().state.gun===slot-1:window.sodaDebug().state.weapon===slot-1,[slot,below]);
  await page.waitForTimeout(320);
  const snapshot=()=>page.evaluate(b=>{const v=b?window.sodaDeckDebug():window.sodaDebug();return [v.state.ammo,...v.position];},below);
  const [ammo,x,,z]=await snapshot();await page.keyboard.press('j');
  await page.waitForFunction(([b,ammo])=>(b?window.sodaDeckDebug():window.sodaDebug()).state.ammo===ammo-1,[below,ammo]);
  const [,afterX,,afterZ]=await snapshot();return Math.hypot(afterX-x,afterZ-z);
}
try{
  await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4638');await page.getByRole('button',{name:'开始登陆'}).click();
  for(const below of [false,true]){
    if(below){await page.evaluate(()=>localStorage.setItem('soda-expedition-descent-v1',JSON.stringify({salvage:0,upgrades:[]})));await page.reload();await page.getByRole('button',{name:'继续远征'}).click();}
    const rifle=await retreat(1,below),scatter=await retreat(2,below);
    assert.ok(rifle>.024&&rifle<.04);assert.ok(scatter>.22&&scatter<.26);assert.ok(scatter>rifle*6);
    console.log(below?'深井':'地表','突击枪 / 霰弹炮单发实测退距',rifle.toFixed(3),scatter.toFixed(3));
  }
}finally{await browser.close();}
