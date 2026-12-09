import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { move,walk } from './iso-controls.mjs';

const browser=await chromium.launch({
  executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader'],
});
try{
  const page=await browser.newPage({viewport:{width:1100,height:730}});
  const read=()=>page.evaluate(()=>window.sodaDebug());
  await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4638');
  await page.evaluate(()=>{
    localStorage.setItem('soda-island-iso-settings-v1',JSON.stringify({difficulty:'assist'}));
    const stats={shots:0,hits:0,damage:0,kills:0,deaths:0,discoveries:0};
    localStorage.setItem('soda-island-checkpoint-v1',JSON.stringify({stage:3,routeRevision:2,upgrades:['reload','arc','guard'],caps:22,weapon:0,elapsed:0,stats}));
  });
  await page.reload();
  await page.getByRole('button',{name:'继续远征'}).click();
  await page.waitForFunction(()=>window.sodaDebug().state.stage===3&&window.sodaDebug().state.mode==='play',null,{timeout:8000});
  for(const [x,z] of [[19,-54.6],[24.9,-57.96],[29.5,-56.9]]){
    assert.ok(await walk(page,read,x,z,{near:1.32,jump:true,steps:36}),`抵达船边路点 ${x},${z}`);
  }
  /** 在货箱旁先按单轴绕开甲板货柜，再走到打开距离。 */
  async function align(axis,target){
    for(let attempt=0;attempt<10;attempt++){
      const scene=await read();
      const delta=target-scene.position[axis];
      if(Math.abs(delta)<.67)return true;
      const time=Math.max(90,Math.min(260,Math.abs(delta)*100));
      await move(page,axis===0?delta:0,axis===2?delta:0,time);
    }
    return false;
  }
  assert.ok(await align(2,-55.48),'沿甲板宽面绕过货柜');
  assert.ok(await align(0,33.9),'靠近实际的沉船货箱');
  const key='soda-island-checkpoint-v1';
  await page.waitForFunction(()=>window.sodaDebug().state.prompt==='打开沉船货箱',null,{timeout:6500});
  await page.keyboard.press('KeyF');
  await page.waitForFunction(()=>window.sodaDebug().state.caps===34,null,{timeout:6500});
  assert.deepEqual(await page.evaluate(key=>{
    const {caps,cacheFound}=JSON.parse(localStorage.getItem(key));
    return {caps,cacheFound};
  },key),{caps:34,cacheFound:true});
  await page.reload();
  await page.getByRole('button',{name:'继续远征'}).click();
  await page.waitForFunction(()=>window.sodaDebug().state.caps===34,null,{timeout:6500});
  console.log('实际攀上沉船，货箱奖励与开盖状态保存成功');
}finally{await browser.close();}
