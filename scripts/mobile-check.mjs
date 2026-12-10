import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const url=process.env.SODA_DEV_URL??'http://127.0.0.1:4672',out=process.env.SODA_SHOTS;
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});

/** 截图可选，回归检查默认不创建文件。 */
async function shot(page,name){if(out){await mkdir(out,{recursive:true});await page.screenshot({path:out+'/'+name+'.jpg'});}}
/** 取实际触控区中心，兼容横竖屏。 */
async function center(locator,id){const box=await locator.boundingBox();assert.ok(box);return {id,x:box.x+box.width/2,y:box.y+box.height/2};}
/** 在干净的浏览器存储中从正式沙滩入口开始。 */
async function openSurface(page){await page.goto(url);}
/** 模拟双指长按、换向及两种松手顺序。 */
async function walkAndAttack(page){
 const cdp=await page.context().newCDPSession(page);
 const move=await center(page.getByLabel('移动摇杆'),1),fire=await center(page.locator('.pad-fire'),2);
 const dispatch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const state=()=>page.evaluate(()=>{
   const v=window.sodaDebug();
   return {p:v.position,count:v.state.stats.shots};
 });
 try{
   await dispatch('touchStart',[move]);move.x+=30;await dispatch('touchMove',[move]);
   const initial=await state();
   await dispatch('touchStart',[move,fire]);
   await page.waitForFunction(o=>{
     const v=window.sodaDebug();
     return Math.hypot(v.position[0]-o.p[0],v.position[2]-o.p[2])>.07&&v.state.stats.shots>o.count;
   },initial,{timeout:8000});

   await page.waitForTimeout(730);
   assert.ok(await page.evaluate(()=>{
     const trigger=document.querySelector('.pad-fire');
     return getComputedStyle(trigger).userSelect==='none'&&window.getSelection().isCollapsed&&
       ['selectstart','contextmenu','dragstart'].every(type=>!trigger.dispatchEvent(new Event(type,{cancelable:true,bubbles:true})));
   }));
   {
     const dash=await center(page.locator('.pad-dash'),5);
     await dispatch('touchStart',[move,fire,dash]);
     await page.waitForFunction(()=>window.sodaDebug().state.dash>0&&document.querySelector('.pad-fire').hasAttribute('data-held')&&parseFloat(document.querySelector('.touch-stick').style.getPropertyValue('--dx'))>0);
     await dispatch('touchEnd',[dash]);
   }
   // CDP 的 touchEnd 列出本次离开的触点；保持左手，继续换向。
   await dispatch('touchEnd',[fire]);
   move.x-=62;await dispatch('touchMove',[move]);
   await page.waitForFunction(()=>!document.querySelector('.pad-fire').hasAttribute('data-held')&&parseFloat(document.querySelector('.touch-stick').style.getPropertyValue('--dx'))<0);
   {
     const jump=await center(page.locator('.pad-jump'),3);
     await dispatch('touchStart',[move,jump]);
     await page.waitForFunction(()=>window.sodaDebug().position[1]>.1,null,{timeout:2500});
     await dispatch('touchEnd',[jump]);
     const size=page.viewportSize();
     await page.setViewportSize({...size,height:size.height-20});
     move.x+=6;await dispatch('touchMove',[move]);
     await page.waitForFunction(()=>parseFloat(document.querySelector('.touch-stick').style.getPropertyValue('--dx'))<0);
     await page.setViewportSize(size);
   }

   // 右手先按下，左手随后跨过圆盘边界再松开，射击必须仍在执行。
   await dispatch('touchEnd',[move]);await dispatch('touchStart',[fire]);
   const next=await center(page.getByLabel('移动摇杆'),4);
   await dispatch('touchStart',[fire,next]);next.y-=82;await dispatch('touchMove',[fire,next]);
   await page.waitForFunction(()=>parseFloat(document.querySelector('.touch-stick').style.getPropertyValue('--dy'))<-8);
   await dispatch('touchEnd',[next]);
   await page.waitForFunction(()=>document.querySelector('.pad-fire').hasAttribute('data-held')&&!document.querySelector('.touch-stick').style.getPropertyValue('--dy'));
   await dispatch('touchCancel',[]);
   await page.waitForFunction(()=>!document.querySelector('.pad-fire').hasAttribute('data-held'));
 }finally{await cdp.detach();}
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
 // 回归：窄屏也必须使用弧形塑封键，防止旧的方格皮肤覆盖新输入层。
 assert.equal(await page.locator('.touch-readout .pad-tools').count(),1);
 assert.ok(await page.locator('.touch-actions').evaluate(el=>{
   const fire=el.querySelector('.pad-fire'),dash=el.querySelector('.pad-dash');
   const attack=fire.getBoundingClientRect(),step=dash.getBoundingClientRect();
   return getComputedStyle(fire,'::before').borderRadius!=='0px'&&attack.width>step.width&&step.right<=attack.left+1;
 }));
 for(const el of await page.locator('.touch-console button:visible,.touch-stick').all()){
  assert.ok(await el.evaluate(node=>{const b=node.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;return b.width>=44&&b.height>=44&&b.top>=0&&b.left>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&node.contains(document.elementFromPoint(x,y));}),await el.textContent());
 }
}
try{
 const errors=[];
 for(const [name,width,height] of [['portrait',390,844],['landscape',844,390],['small',320,568],['short',568,320],['tablet',768,1024]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await context.newPage();page.setDefaultTimeout(11000);page.on('pageerror',e=>errors.push(e.message));await openSurface(page);await page.getByRole('button',{name:'从沙滩出发'}).waitFor();await shot(page,name+'-home');
  await page.getByRole('button',{name:'设置',exact:true}).tap();await page.getByRole('tab',{name:'声音、画面与契约',exact:true}).tap();await page.getByRole('button',{name:'角色与镜头'}).tap();await page.getByRole('button',{name:'完成',exact:true}).tap();await page.getByRole('button',{name:'关闭',exact:true}).tap();
  const bounds=await page.locator('.dispatch-story h1').boundingBox();assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=height);
  // 与生产入口同尺寸的宿主角标，检查手指真正命中游戏控件。
  await page.evaluate(()=>{const badge=document.createElement('iframe');badge.id='nl-badge-frame';badge.title='托管角标';badge.style.cssText='position:fixed;bottom:0;right:0;width:202px;height:64px;border:0;z-index:99999';document.body.append(badge);});
  await begin(page);await hitTest(page);await shot(page,name+'-combat');
  if(name==='landscape')await walkAndAttack(page);
  if(name==='portrait'){
   await walkAndAttack(page);await rotateWhileHeld(page);
   await page.locator('.pad-jump').tap();await page.waitForFunction(()=>window.sodaDebug().position[1]>.1);
   await page.locator('.pad-melee').tap();await page.waitForFunction(()=>window.sodaDebug().bite.slot==='melee');
   await page.locator('.pad-dash').tap();await page.waitForFunction(()=>window.sodaDebug().state.dash>0);
   await page.getByLabel('切换武器').tap();await page.waitForFunction(()=>window.sodaDebug().state.weapon===1);
   await page.locator('.pad-tools').tap();await hitTest(page);await page.getByRole('button',{name:'换弹',exact:true}).tap();
   await page.getByRole('button',{name:'地图',exact:true}).tap();await page.getByRole('dialog',{name:'地表远征图'}).waitFor();await page.getByRole('dialog',{name:'地表远征图'}).getByRole('button',{name:'关闭'}).tap();
   await page.getByRole('button',{name:'暂停',exact:true}).tap();await page.getByRole('button',{name:'继续任务'}).tap();
   const shots=await page.evaluate(()=>window.sodaDebug().state.stats.shots);await page.touchscreen.tap(150,320);await page.waitForFunction(n=>window.sodaDebug().state.stats.shots>n,shots);

  }
  console.log(name,'通过');await context.close();
 }
 const pc=await browser.newPage({viewport:{width:620,height:700},hasTouch:false});await openSurface(pc);await pc.getByRole('button',{name:'从沙滩出发'}).click();await pc.locator('.boon-card').first().click();await pc.locator('.field-console').waitFor();assert.equal(await pc.locator('.touch-console').count(),0);
 const before=await pc.evaluate(()=>window.sodaDebug().position);
 await pc.keyboard.down('w');await pc.waitForFunction(o=>{const p=window.sodaDebug().position;return Math.hypot(p[0]-o[0],p[2]-o[2])>.2;},before);await pc.keyboard.up('w');
 const shots=await pc.evaluate(()=>window.sodaDebug().state.stats.shots);
 await pc.mouse.click(310,350);await pc.waitForFunction(n=>window.sodaDebug().state.stats.shots>n,shots);
 await pc.close();
 assert.deepEqual(errors,[]);console.log('窄屏桌面继续使用键鼠 HUD');
}finally{await browser.close();}
