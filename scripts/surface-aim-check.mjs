import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>performance.setResourceTimingBufferSize(2800));
  await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4672');
  await page.getByRole('button',{name:'从沙滩出发'}).waitFor();
  await page.evaluate(async()=>{
    const url=performance.getEntriesByType('resource').find(e=>new URL(e.name).pathname==='/src/game.ts').name;
    const {Game}=await import(url),begin=Game.prototype.begin;
    Game.prototype.begin=function(...args){window.testSession=this;return begin.apply(this,args);};
  });
  await page.getByRole('button',{name:'从沙滩出发'}).tap();
  await page.locator('.boon-card:not([data-boon^="arm/"])').first().tap();
  await page.locator('.pad-fire').waitFor();
  await page.evaluate(async()=>{
    const {projectHud}=await import('/src/native/isometric.ts');
    const game=window.testSession;
    // 两次输入间手动推进固定帧，射速测试不依赖软件 WebGL 的帧率。
    cancelAnimationFrame(game.renderFrame);
    game.clearKeys();game.position.set(38,0,81);game.moveCourier(1/60);
    game.spawnEnemy('drone',[38,2,65],'test/aim');
    const foe=game.enemies.find(e=>e.bounty==='test/aim');game.enemies=[foe];foe.hp=foe.max=1000;
    game.camera.follow(game.position.clone().set(38,1,73),25,1,true,0,26,45);
    window.gunTarget=foe;game.random=()=>.5;
    window.readAim=()=>({shots:game.stats.shots,hp:foe.hp});
    window.stepAim=n=>{for(let f=0;f<n;f++)game.update(1/60);return window.readAim();};
    window.placeAim=(distance,delay)=>{
      game.clearKeys();game.recoil.clear();game.ammo[0]=12;game.reloadTimer=0;game.shotCd=delay;
      game.position.set(38,0,81);foe.position.set(38,2,81-distance);foe.model.root.position.copy(foe.position);foe.model.root.updateMatrixWorld();
      const p=projectHud(game.camera,game.aimPoint(foe)),rect=game.canvas.getBoundingClientRect();
      return [rect.x+rect.width*p.x/100,rect.y+rect.height*p.y/100];
    };
  });
  const read=()=>page.evaluate(()=>window.readAim());
  const step=n=>page.evaluate(n=>window.stepAim(n),n);
  const place=(distance,delay=0)=>page.evaluate(([d,t])=>window.placeAim(d,t),[distance,delay]);
  await place(16,.55);
  let before=await read();await page.locator('.pad-fire').tap();await step(20);
  assert.equal((await read()).shots,before.shots);
  let after=await step(40);assert.equal(after.shots,before.shots+1);assert.ok(after.hp<before.hp);
  await place(6);before=await read();
  await page.evaluate(()=>{const g=window.testSession;g.ammo[0]=0;g.reloadTimer=g.reloadDuration=.55;});
  await page.keyboard.press('j');after=await step(40);assert.equal(after.shots,before.shots+1);
  for(const distance of [1.25,4,16]){
    const [x,y]=await place(distance);before=await read();
    await page.mouse.click(x,y);after=await step(1);
    assert.ok(after.hp<before.hp,'鼠标直接点击 '+distance+' 米处空中目标');
  }
  const at=await place(16);
  await page.evaluate(()=>window.testSession.world.physics.add([38,2,73],[4,5,1]));
  before=await read();await page.mouse.click(...at);after=await step(1);
  assert.equal(after.shots,before.shots+1);assert.equal(after.hp,before.hp);
  assert.deepEqual(errors,[]);console.log('轻点跨冷却和装填、触屏 16 米索敌、近远鼠标点射及掩体截弹通过。');
}finally{await browser.close();}
