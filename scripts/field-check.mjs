import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { point,walk } from './iso-controls.mjs';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1344,height:840}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
/** 从引擎只读投影瞄准地脉，每次发射都由鼠标触发。 */
async function shootSite(below,index,weapon){
  await page.keyboard.press(String(weapon));
  await page.waitForFunction(([below,weapon])=>below?window.sodaDeckDebug().state.gun===weapon-1:window.sodaDebug().state.weapon===weapon-1,[below,weapon]);
  await page.waitForTimeout(220);
  const {field}=await page.evaluate(below=>below?window.sodaDeckDebug():window.sodaDebug(),below);
  await point(page,field.sites[index].screen);await page.mouse.down();await page.waitForTimeout(90);await page.mouse.up();
}
/** 通过第二、第三相注入，验证冷却期间的重复射击不会再次引爆。 */
async function combo(below,index){
  const state=()=>page.evaluate(b=>b?window.sodaDeckDebug():window.sodaDebug(),below);
  const before=(await state()).field;
  await shootSite(below,index,1);
  await page.waitForFunction(([b,n])=>(b?window.sodaDeckDebug():window.sodaDebug()).field.pairs>n,[below,before.pairs],{timeout:5000});
  await shootSite(below,index,2);
  await page.waitForFunction(([b,n])=>(b?window.sodaDeckDebug():window.sodaDebug()).field.majors>n,[below,before.majors],{timeout:5000});
  await page.waitForTimeout(190);
  const after=await state();assert.equal(after.field.last,'沸海花火');assert.ok(after.field.instances>=200);
  if(process.env.SODA_FIELD_CAPTURE&&!below&&!index)await page.screenshot({path:process.env.SODA_FIELD_CAPTURE});
  await shootSite(below,index,1);assert.equal((await state()).field.pairs,after.field.pairs);
  return after;
}
try{
  await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4638');
  await page.getByRole('button',{name:'开始登陆'}).click();await page.waitForFunction(()=>window.sodaDebug()?.state.mode==='play'&&!window.sodaDebug().state.shot&&window.sodaDebug().state.seconds>=2);
  const stocked=await page.evaluate(()=>window.sodaDebug().intactProps);
  await combo(false,0);console.log('海滩初始双枪三相反应及冷却通过');
  const read=()=>page.evaluate(()=>window.sodaDebug());
  assert.ok(await walk(page,read,1.3,47,{near:2,jump:true}));
  await page.waitForFunction(()=>window.sodaDebug().state.remaining>0);
  const battle=await combo(false,2);assert.ok(battle.field.victims>0);assert.ok(battle.state.stats.damage>0);assert.ok(battle.intactProps<stocked,'地脉爆发应真实打破小镇的箱桶');
  console.log('小镇实战地脉击中敌人',battle.field.victims,'次');
  await page.evaluate(()=>{
    const record=JSON.parse(localStorage.getItem('soda-island-checkpoint-v1'));
    record.skills={known:['dash-pressure','dash-frost'],active:['dash-pressure','dash-frost'],credits:0};
    localStorage.setItem('soda-island-checkpoint-v1',JSON.stringify(record));
  });
  await page.reload();await page.getByRole('button',{name:'继续远征'}).click();
  assert.ok(await walk(page,read,2.1,72.8,{near:1.4,speed:5}));
  await page.keyboard.press('Shift');await page.waitForFunction(()=>window.sodaDebug().field.majors===1,null,{timeout:5000});
  console.log('木芽床 + 滑步扬压 + 冷潮残迹，真实闪避触发三相反应');
  await page.evaluate(()=>localStorage.setItem('soda-expedition-descent-v1',JSON.stringify({upgrades:[],salvage:0})));
  await page.reload();await page.getByRole('button',{name:'继续远征'}).click();await page.locator('.deck-objective').waitFor();await page.waitForFunction(()=>!window.sodaDeckDebug().state.shot&&window.sodaDeckDebug().state.seconds>=2);
  const deck=await combo(true,0);assert.equal(deck.gpu,0);assert.deepEqual(errors,[]);
  console.log('深井键鼠、核心投影、反应批次及 WebGL 错误检查通过');
  const readDeck=()=>page.evaluate(()=>window.sodaDeckDebug());
  const next=deck.state.route[1],room=deck.layout.rooms[next];
  assert.ok(await walk(page,readDeck,room.x*14,room.z*14,{near:2.2,speed:5}));
  await page.waitForFunction(id=>window.sodaDeckDebug().state.room===id,next);
  const site=(await readDeck()).field.sites[next];
  await shootSite(true,next,site.phase==='water'?1:2);
  await page.waitForFunction(()=>window.sodaDeckDebug().cooledVents>0,null,{timeout:5000});
  assert.deepEqual(errors,[]);console.log('地下实战舱室的含水反应实际关闭喷口');
} catch(error){
  console.error(errors,await page.evaluate(()=>{const v=window.sodaDeckDebug?.()??window.sodaDebug?.();return v?{at:v.position,sites:v.field.sites.slice(0,4),field:[v.field.last,v.field.pairs,v.field.majors],ammo:v.state.ammo}:document.body.innerText.slice(0,400);}));throw error;
} finally{await browser.close();}
