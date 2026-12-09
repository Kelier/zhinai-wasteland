import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { move, point, walk } from './iso-controls.mjs';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1024,height:740}});
const issues=[];
page.on('pageerror',error=>issues.push(error.message));
const read=()=>page.evaluate(()=>window.sodaDebug());

try{
  await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4638');
  await page.getByRole('button',{name:'开始登陆'}).waitFor({state:'visible'});
  await page.keyboard.down('w');
  await page.waitForTimeout(220);
  await page.keyboard.up('w');
  await page.locator('.field-objective').waitFor();
  assert.ok((await read()).position[2]<76.7,'首页移动键实际接管角色');
  assert.match(await page.locator('.weapon-count').innerText(),/∞/);
  await page.keyboard.down('j');
  await page.waitForFunction(()=>window.sodaDebug().state.ammo===0&&window.sodaDebug().state.reload>0,null,{timeout:12000});
  await page.locator('.aim-reload').waitFor();
  await page.waitForFunction(()=>window.sodaDebug().state.stats.shots>=25,null,{timeout:6000});
  await page.keyboard.up('j');
  assert.equal((await read()).state.weapon,0);
  console.log('首页按键接管，突击枪打空后自动装填并继续开火');

  await page.keyboard.press('Digit2');
  await page.waitForFunction(()=>window.sodaDebug().state.weapon===1);
  await page.keyboard.down('j');
  await page.waitForFunction(()=>window.sodaDebug().state.weapon===1&&window.sodaDebug().state.ammo===0&&window.sodaDebug().state.reserve===0,
    null,{timeout:85000});
  await page.waitForFunction(()=>window.sodaDebug().state.weapon===0,null,{timeout:7000});
  await page.keyboard.up('j');
  console.log('实际打完霰弹后自动切回可用主武器');

  await page.keyboard.press('Digit2');
  await page.waitForFunction(()=>window.sodaDebug().state.weapon===1&&window.sodaDebug().state.ammo===0);
  await walk(page,read,0,50,{near:2,jump:true});
  await page.waitForFunction(()=>window.sodaDebug().state.remaining>0);
  const limit=performance.now()+30000;
  let hit=false;
  while(performance.now()<limit){
    const current=await read();
    const [x,,z]=current.position;
    const ground=current.actors.filter(actor=>actor.kind==='can').sort((a,b)=>
      Math.hypot(a.point[0]-x,a.point[2]-z)-Math.hypot(b.point[0]-x,b.point[2]-z));
    const enemy=ground[0];
    if(!enemy)break;
    const dx=enemy.point[0]-x,dz=enemy.point[2]-z;
    if(Math.hypot(dx,dz)>2.2||!enemy.screen.shown){
      await move(page,dx,dz,Math.min(370,90+Math.hypot(dx,dz)*35));
      continue;
    }
    await point(page,enemy.screen);
    await page.mouse.down({button:'right'});
    await page.waitForTimeout(235);
    await page.mouse.up({button:'right'});
    hit=(await read()).state.stats.kills>0;
    if(hit)break;
    await page.waitForTimeout(300);
  }
  assert.ok(hit,'霰弹空仓时，右键近战依然能击杀地面机器人');
  const state=(await read()).state;
  assert.equal(state.weapon,1,'近战无需切武器');
  assert.ok(state.reserve>=2,'近战击杀同样回收炮弹');
  await page.screenshot({path:'../combat-v04.png'});
  await page.keyboard.press('KeyR');
  await page.waitForFunction(()=>window.sodaDebug().state.ammo>0&&window.sodaDebug().state.reload===0);
  assert.deepEqual(issues,[]);
  console.log('右键近战击杀，回收炮弹后重新装填通过');
}finally{
  if(issues.length)console.log(issues);
  await browser.close();
}
