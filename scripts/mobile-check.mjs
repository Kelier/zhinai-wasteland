import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const url=process.env.SODA_DEV_URL??'http://127.0.0.1:4672',out=process.env.SODA_SHOTS;
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});

/** 截图可选，回归检查默认不创建文件。 */
async function shot(page,name){if(out){await mkdir(out,{recursive:true});await page.screenshot({path:out+'/'+name+'.jpg'});}}
/** 取实际触控区中心，兼容横竖屏。 */
async function center(locator,id){const box=await locator.boundingBox();assert.ok(box);return {id,x:box.x+box.width/2,y:box.y+box.height/2};}
/** 地表与深井都从原生触摸事件开始，验证移动与攻击能在同一个模拟步内持续生效。 */
async function walkAndAttack(page,deep){
 const cdp=await page.context().newCDPSession(page);
 const move=await center(page.getByLabel('移动摇杆'),1),fire=await center(page.locator('.pad-fire'),2);
 const initial=await page.evaluate(d=>{const v=d?window.sodaDeckDebug():window.sodaDebug();return {p:v.position,ammo:v.state.ammo,shots:v.state.stats?.shots};},deep);
 const dispatch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 await dispatch('touchStart',[move]);move.x+=29;await dispatch('touchMove',[move]);await dispatch('touchStart',[move,fire]);
 await page.waitForFunction(({d,o})=>{const v=d?window.sodaDeckDebug():window.sodaDebug();return Math.hypot(v.position[0]-o.p[0],v.position[2]-o.p[2])>.07&&(d?v.state.ammo<o.ammo:v.state.stats.shots>o.shots);},{d:deep,o:initial},{timeout:8000});
 await dispatch('touchEnd',[]);await cdp.detach();
}
/** 旋屏时释放连续输入，重新按压后仍可正常操作。 */
async function rotateWhileHeld(page){
 const cdp=await page.context().newCDPSession(page);
 const move=await center(page.getByLabel('移动摇杆'),1),fire=await center(page.locator('.pad-fire'),2);
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 await send('touchStart',[move]);move.y-=28;await send('touchMove',[move]);await send('touchStart',[move,fire]);
 await page.waitForFunction(()=>document.querySelector('.pad-fire')?.hasAttribute('data-held'));
 await page.setViewportSize({width:844,height:390});
 await page.waitForFunction(()=>!document.querySelector('.pad-fire')?.hasAttribute('data-held')&&!document.querySelector('.touch-stick')?.style.getPropertyValue('--dy'));
 await send('touchCancel',[]);await cdp.detach();
 const first=await page.evaluate(()=>window.sodaDebug().state.stats.shots);
 await page.waitForTimeout(350);
 assert.equal(await page.evaluate(()=>window.sodaDebug().state.stats.shots),first);
 await page.setViewportSize({width:390,height:844});
}
/** 轻点出发和祝福，不使用鼠标触发兼容事件。 */
async function begin(page){await page.getByRole('button',{name:'从沙滩出发'}).tap();const gifts=page.locator('.boon-card:not([data-boon^="arm/"])');await page.locator('.boon-card').first().waitFor();await (await gifts.count()?gifts.first():page.locator('.boon-card').first()).tap();await page.locator('.touch-console').waitFor();}
/** 验证可交互的 HUD 元素在视口中，且中心无其它面板遮挡。 */
async function hitTest(page){
 for(const el of await page.locator('.touch-console button:visible,.touch-stick').all()){
  assert.ok(await el.evaluate(node=>{const b=node.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;return b.width>=44&&b.height>=44&&b.top>=0&&b.left>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&node.contains(document.elementFromPoint(x,y));}),await el.textContent());
 }
}
try{
 const errors=[];
 for(const [name,width,height] of [['portrait',390,844],['landscape',844,390],['small',320,568],['short',568,320],['tablet',768,1024]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.getByRole('button',{name:'从沙滩出发'}).waitFor();await shot(page,name+'-home');
  await page.getByRole('button',{name:'营地菜单'}).tap();await page.getByRole('button',{name:'设置',exact:true}).tap();await page.getByRole('button',{name:'角色与镜头'}).tap();await page.getByRole('button',{name:'完成',exact:true}).tap();await page.getByRole('button',{name:'完成',exact:true}).tap();
  const bounds=await page.locator('.dispatch-story h1').boundingBox();assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=height);
  // 与生产入口同尺寸的宿主角标，检查手指真正命中游戏控件。
  await page.evaluate(()=>{const badge=document.createElement('iframe');badge.id='nl-badge-frame';badge.title='托管角标';badge.style.cssText='position:fixed;bottom:0;right:0;width:202px;height:64px;border:0;z-index:99999';document.body.append(badge);});
  await begin(page);await hitTest(page);await shot(page,name+'-combat');
  if(name==='portrait'){
   await walkAndAttack(page,false);await rotateWhileHeld(page);
   await page.locator('.pad-jump').tap();await page.waitForFunction(()=>window.sodaDebug().position[1]>.1);
   await page.locator('.pad-melee').tap();await page.waitForFunction(()=>window.sodaDebug().bite.slot==='melee');
   await page.locator('.pad-dash').tap();await page.waitForFunction(()=>window.sodaDebug().state.dash>0);
   await page.getByLabel('切换武器').tap();await page.waitForFunction(()=>window.sodaDebug().state.weapon===1);
   await page.locator('.pad-tools').tap();await hitTest(page);await page.getByRole('button',{name:'换弹',exact:true}).tap();
   await page.getByRole('button',{name:'地图',exact:true}).tap();await page.getByRole('dialog',{name:'原料回收图'}).waitFor();await page.getByRole('button',{name:'关闭',exact:true}).tap();
   await page.getByRole('button',{name:'暂停',exact:true}).tap();await page.getByRole('button',{name:'继续任务'}).tap();
   const shots=await page.evaluate(()=>window.sodaDebug().state.stats.shots);await page.touchscreen.tap(150,320);await page.waitForFunction(n=>window.sodaDebug().state.stats.shots>n,shots);
   // 在独立存储中只准备地表通关记录，经游戏的结算入口进入深井。
   await page.evaluate(async()=>{const {ZONES}=await import('/src/rules.ts');const key='onlydog-recipe-campaign-v1',record=JSON.parse(localStorage.getItem(key));Object.assign(record,{stage:7,materials:ZONES.map(z=>z.specimen),complete:true,coreOff:true});localStorage.setItem(key,JSON.stringify(record));});
   await page.reload();await page.getByRole('button',{name:'查看配方'}).tap();await page.getByRole('button',{name:'地下试炼'}).tap();
   await page.locator('.deck-app .touch-console').waitFor();await page.getByLabel('切换武器').tap();await page.waitForFunction(()=>window.sodaDeckDebug().state.gun===0);
   await walkAndAttack(page,true);await page.locator('.pad-melee').tap();await page.waitForFunction(()=>window.sodaDeckDebug().bite.slot==='melee');
   await page.getByRole('button',{name:'地图',exact:true}).tap();await page.getByRole('dialog',{name:'深井海图'}).waitFor();await page.getByRole('button',{name:'关闭',exact:true}).tap();await hitTest(page);await shot(page,'depth-combat');
  }
  console.log(name,'通过');await context.close();
 }
 const pc=await browser.newPage({viewport:{width:620,height:700},hasTouch:false});await pc.goto(url);await pc.getByRole('button',{name:'从沙滩出发'}).click();await pc.locator('.boon-card').first().click();await pc.locator('.field-console').waitFor();assert.equal(await pc.locator('.touch-console').count(),0);await pc.close();
 assert.deepEqual(errors,[]);console.log('窄屏桌面继续使用键鼠 HUD');
}finally{await browser.close();}
