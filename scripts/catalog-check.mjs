import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { walk } from './iso-controls.mjs';

const url=process.env.SODA_DEV_URL??'http://127.0.0.1:4638';
const browser=await chromium.launch({
  executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader'],
});
try{
  const page=await browser.newPage({viewport:{width:1290,height:850}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const read=()=>page.evaluate(()=>window.sodaDebug());
  await page.goto(url);
  await page.getByRole('button',{name:'武器库',exact:true}).click();
  const weapons=page.getByLabel('武器名录');
  for(const [label,amount] of [[/主武器/,9],[/特种武器/,9],[/近战武器/,12]]){
    await page.getByRole('button',{name:label}).first().click();
    assert.equal(await weapons.getByRole('button').count(),amount);
  }
  await page.screenshot({path:'../archive-weapons-v07.png'});
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.getByRole('button',{name:'技能回路',exact:true}).click();
  const branches=page.getByLabel('技能回路类别').getByRole('button');
  assert.equal(await branches.count(),8);
  for(const button of await branches.all()){
    await button.click();
    assert.equal(await page.getByLabel('回路节点').getByRole('button').count(),11);
  }
  await page.screenshot({path:'../archive-skills-v07.png'});
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.evaluate(()=>{
    const stats={shots:0,hits:0,damage:0,kills:0,deaths:0,discoveries:0};
    localStorage.setItem('soda-island-checkpoint-v1',JSON.stringify({
      stage:1,routeRevision:2,upgrades:['reload'],caps:34,weapon:0,elapsed:24,stats,
      skills:{known:[],active:[],credits:4},
    }));
  });
  await page.reload();
  await page.getByRole('button',{name:'继续远征'}).click();
  await page.waitForFunction(()=>window.sodaDebug().state.mode==='play');
  assert.ok(await walk(page,read,3.4,29,{near:1.42,jump:true}));
  await page.waitForFunction(()=>window.sodaDebug().state.prompt==='维修台 · 兑换芯片',null,{timeout:6000});
  await page.keyboard.press('KeyF');
  await page.getByRole('button',{name:'打开武器库'}).click();
  await page.getByRole('button',{name:/长嘴铆钉机/}).click();
  await page.getByRole('button',{name:/兑换并装配/}).click();
  assert.equal((await read()).state.loadout.primary,'riveter');
  assert.equal((await read()).state.caps,23);
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.getByRole('button',{name:'打开技能回路'}).click();
  await page.getByRole('button',{name:'装填',exact:true}).click();
  await page.getByRole('button',{name:/副仓回补/}).click();
  await page.getByRole('button',{name:/研究技能/}).click();
  assert.deepEqual((await read()).state.skills.active,['reload-reserve']);
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.getByRole('button',{name:'返回路线'}).click();
  await page.keyboard.press('Digit2');
  await page.waitForFunction(()=>window.sodaDebug().state.weapon===1);
  await page.keyboard.press('j');
  await page.waitForFunction(()=>window.sodaDebug().state.ammo===5,null,{timeout:4000});
  await page.keyboard.press('KeyR');
  await page.waitForFunction(()=>window.sodaDebug().state.skillPulse==='副仓回补',null,{timeout:5000});
  assert.equal((await read()).state.reserve,30);
  assert.equal(await page.locator('.chip-tray').count(),0);
  await page.screenshot({path:'../instrument-hud-v07.png'});
  await page.reload();
  await page.getByRole('button',{name:'继续远征'}).click();
  await page.waitForFunction(()=>window.sodaDebug().state.mode==='play');
  assert.equal((await read()).state.loadout.primary,'riveter');
  assert.deepEqual((await read()).state.skills.active,['reload-reserve']);

  await page.evaluate(()=>localStorage.setItem('soda-expedition-descent-v1',JSON.stringify({
    upgrades:['reload','damage'],salvage:45,loadout:{primary:'riveter',special:'soda',melee:'sickle',owned:['riveter','soda','sickle']},
    skills:{known:['reload-reserve'],active:['reload-reserve'],credits:3},
  })));
  await page.reload();
  await page.getByRole('button',{name:'继续远征'}).click();
  await page.locator('.deck-objective').waitFor();
  await page.keyboard.press('Digit1');
  await page.waitForFunction(()=>window.sodaDeckDebug().state.gun===0);
  await page.keyboard.press('j');
  await page.waitForFunction(()=>window.sodaDeckDebug().state.ammo===13,null,{timeout:5000});
  await page.keyboard.press('Digit3');
  await page.waitForFunction(()=>window.sodaDeckDebug().state.gun===null);
  assert.match(await page.locator('.deck-item').innerText(),/弧口割刀/);
  assert.deepEqual(errors,[]);
  console.log('88 项与 30 件的界面、兑换换装、换弹触发、刷新和深井近远程切换均通过');
}finally{await browser.close();}
