import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4672');
 await page.getByRole('button',{name:'从沙滩出发'}).waitFor();
 await page.evaluate(async()=>{
   // 只在测试页面拦截正式入口，发行包不暴露可写调试接口。
   const url=performance.getEntriesByType('resource').map(r=>r.name).find(s=>new URL(s).pathname==='/src/game.ts');
   const {Game}=await import(url),begin=Game.prototype.begin;
   Game.prototype.begin=function(...args){window.testSession=this;return begin.apply(this,args);};
 });
 await page.getByRole('button',{name:'从沙滩出发'}).click();
 const button=name=>page.getByRole('button',{name,exact:true});
 await page.locator('.boon-card:not([data-boon^="arm/"])').first().click();
 await button('暂停').click();await button('武器库').click();await button('甲板手枪').click();
 assert.ok(await button('到现场维修台兑换').isDisabled());
 assert.ok(await page.getByText(/前往灯塔救护棚/).isVisible());
 await button('关闭').click();await button('继续任务').click();
 const report=await page.evaluate(()=>{
   const game=window.testSession,data={};
   game.enterRoom('entry');
   /** 将角色置于实际门槛并走交互逻辑，断言不会穿过锁门。 */
   function enter(to){
     const door=game.activeDoors().find(d=>d.to===to);
     if(!door?.open)throw Error('通行条件未满足 '+to);
     game.position.set(36+door.dx*6.75,0,door.dz*6.75);game.interact();
     if(to!=='arena'&&game.survey.inside!==to)throw Error('未能进门 '+to);
   }
   enter('relay');game.position.set(36,0,1.9);game.interact();
   enter('camp');game.hp=50;game.reserve[1]=0;game.position.set(36,0,1.9);game.interact();game.interact();
   if(game.mode!=='workshop')throw Error('补给箱第二次交互应打开维修台');
   data.supply=[game.hp,game.reserve[1]];
   game.caps=30;
   game.configureWeapon('splitter');
   data.gated=!game.loadout.owned.includes('splitter')&&game.caps===30;
   game.configureWeapon('deckhand');game.configureWeapon('deckhand');
   data.purchase=[game.caps,game.loadout.primary,game.checkpoint.loadout.primary,game.checkpoint.caps];
   game.materials.push('test-material');
   game.configureWeapon('splitter');
   data.nonlinear=game.stage===0&&game.loadout.primary==='splitter'&&game.caps===11;
   game.materials.pop();
   game.resume();
   enter('field');
   const foe=game.enemies.find(e=>e.hp>0);
   data.hp=foe.hp;
   game.position.set(36,0,0);foe.position.copy(game.position);game.prevDamage=-10;game.nextContact=0;
   const before=[game.hp,game.shield];game.moveCourier(1/60);data.hit=[before[0]-game.hp,before[1]-game.shield];
   foe.position.copy(game.position);game.elapsed+=.22;game.moveCourier(1/60);data.repeat=before[0]-game.hp;
   game.elapsed+=1;game.dashTimer=.18;foe.position.copy(game.position);game.moveCourier(1/60);data.dash=before[0]-game.hp;
   data.locked=!game.activeDoors().find(d=>d.to==='arena').open;
   game.dashTimer=0;
   for(let i=0;i<2;i++)game.damageEnemy(foe,72,game.aimPoint(foe),false,game.position.clone().set(1,0,0),false,false);
   data.afterShots=foe.hp;
   game.damageEnemy(foe,foe.hp,game.aimPoint(foe),false,game.position.clone().set(1,0,0),false,false);
   game.updateEncounter(1/60);enter('arena');
   data.cleared=game.survey.stations[0].frontClear;data.outside=game.survey.inside===null;
   return data;
 });
 await button('暂停').click();await button('武器库').click();
 await button('甲板手枪').click();await button('装配武器').click();
 assert.deepEqual(await page.evaluate(()=>[window.testSession.loadout.primary,window.testSession.checkpoint.loadout.primary]),['deckhand','deckhand']);
 await button('关闭').click();await button('继续任务').click();
 await page.keyboard.press('2');await page.waitForFunction(()=>window.testSession.weapon===1);
 await page.keyboard.press('1');await page.waitForFunction(()=>window.testSession.weapon===0);
 assert.ok(report.gated&&report.nonlinear);assert.deepEqual(report.purchase,[23,'deckhand','deckhand',23]);
 assert.deepEqual(report.supply,[80,8]);assert.ok(report.hp>144&&report.afterShots>0);
 assert.ok(report.hit.every(n=>n>0));assert.equal(report.repeat,report.hit[0]);assert.equal(report.dash,report.hit[0]);
 assert.ok(report.locked&&report.cleared&&report.outside);assert.deepEqual(errors,[]);
 console.log('地表实战回归通过',JSON.stringify(report));
}finally{await browser.close();}
