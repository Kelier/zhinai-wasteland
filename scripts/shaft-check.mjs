import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1120,height:820}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/shaft-check.html',r=>r.fulfill({contentType:'text/html',body:'<style>*{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'}));
 await page.goto((process.env.GAME_URL??'http://127.0.0.1:4672')+'/shaft-check.html');
 const report=await page.evaluate(async(capture)=>{
  const [{DeckRun},{MACHINES},{Vector3}]=await Promise.all([import('/src/decks/run.ts'),import('/src/decks/machinery.ts'),import('/src/native/math.ts')]);
  const g=new DeckRun(document.querySelector('canvas'),()=>{});
  cancelAnimationFrame(g.frame);const checked=[],frames=[];
  try{
   g.start({upgrades:[],salvage:0},false,0);
   for(let i=0;i<18;i++){
    g.index=i;g.nextLevel();g.mode='play';g.shot=null;
    const room=g.activeLayout.rooms[g.activeLayout.boss],x=room.x*14,z=room.z*14;
    g.position.set(x+2.3,0,z);g.room=room.id;g.spawn(room,'colossus',x-2.3,z);
    const mob=g.mobs.at(-1);mob.state='chase';mob.timer=0;g.updateThreats(.016);
    const plan=mob.plan;if(!plan||plan.move.name!==MACHINES[i].shot)throw Error('主招未起手 '+i);
    const markers=g.slashEffects.filter(e=>e.mesh.userData.tel===plan).length;
    if(!markers||markers>plan.beats.length)throw Error('预警数量异常 '+i);
    g.courier.root.position.copy(g.position);g.space.scene.roofFocus=g.position.clone().setY(1);
    g.camera.follow(new Vector3(x,.7,z),13.5,1,true,0,26,33);
    g.pixel.draw(g.space.scene,g.camera,2,g.position);
    if(capture&&[7,11].includes(i))frames.push(g.canvas.toDataURL().split(',')[1]);
    // 执行到最后一拍，验证同一只巨像会进入可反击的收招状态。
    g.updateThreats(plan.windup+plan.beats.at(-1).delay+.01);
    if(mob.state!=='recover'||mob.plan)throw Error('主招未收招 '+i);
    if(g.inspect().gpu!==0)throw Error('GPU 异常 '+i);
    checked.push({floor:i+1,move:plan.move.name,beats:plan.beats.length,marks:markers});
   }
  }finally{g.dispose();}
  return {checked,frames};
 },Boolean(process.env.SHAFT_FRAMES));
 if(process.env.SHAFT_FRAMES)for(const [j,frame] of report.frames.entries())await writeFile(process.env.SHAFT_FRAMES+'-'+j+'.png',Buffer.from(frame,'base64'));
 assert.equal(report.checked.length,18);assert.equal(new Set(report.checked.map(r=>r.move)).size,18);
 await page.goto(pathToFileURL(resolve('dist/index.html')).href);
 await page.getByRole('button',{name:'异物志',exact:true}).click();
 await page.getByRole('button',{name:'深井 · 十八层'}).click();
 const nav=page.getByRole('navigation',{name:'深井舱层'});assert.equal(await nav.getByRole('button').count(),18);
 await nav.getByRole('button',{name:'12 轨道搬运桥'}).click();
 await page.getByRole('button',{name:'箱庭剖面'}).click();
 await page.getByRole('button',{name:'切换招式节拍'}).click();
 assert.equal(await page.locator('.shaft-study [data-visibility="visited"]').count(),11);
 const zoom=page.locator('.shaft-study g[role="button"]').first();
 await zoom.focus();await page.keyboard.press('Enter');
 assert.equal(await page.locator('.shaft-study [data-visibility="visited"]').count(),1);
 await page.getByRole('button',{name:'返回整层',exact:false}).click();
 assert.deepEqual(errors,[]);
 if(process.env.SHAFT_CAPTURE)await page.getByRole('dialog',{name:'八站异物志'}).screenshot({path:process.env.SHAFT_CAPTURE});
 console.log('通过 18 层 WebGL2 房间装配、首领主招预警与收招、离线剖面选层与分拍索引。');
}finally{await browser.close();}
