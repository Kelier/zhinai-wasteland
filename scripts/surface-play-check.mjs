import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>performance.setResourceTimingBufferSize(2000));
 await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4672');
 await page.getByRole('button',{name:'从沙滩出发'}).waitFor();
 await page.evaluate(async()=>{
   // 只在测试页面拦截正式入口，发行包不暴露可写调试接口。
   const url=performance.getEntriesByType('resource').map(r=>r.name).find(s=>new URL(s).pathname==='/src/game.ts');
   const {Game}=await import(url??'/src/game.ts'),begin=Game.prototype.begin;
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
   /** 单独测试装置命中区，长距离步行另走摇杆与完整碰撞。 */
   function beside(id){
     const mark=game.world.landmarks[game.stage].find(p=>p.id===id);
     game.position.set(mark.point[0],0,mark.point[2]+1.22);game.followSurface();
   }
   beside('relay');game.interact();
   beside('camp');game.hp=50;game.reserve[1]=0;game.interact();game.interact();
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
   beside('field');
   const foe=game.enemies.find(e=>e.hp>0);
   data.hp=foe.hp;
   foe.position.copy(game.position);game.prevDamage=-10;game.nextContact=0;
   const before=[game.hp,game.shield];game.moveCourier(1/60);data.hit=[before[0]-game.hp,before[1]-game.shield];
   foe.position.copy(game.position);game.elapsed+=.22;game.moveCourier(1/60);data.repeat=before[0]-game.hp;
   game.elapsed+=1;game.dashTimer=.18;foe.position.copy(game.position);game.moveCourier(1/60);data.dash=before[0]-game.hp;
   data.open=game.world.gates.slice(0,7).every(gate=>!gate.collider.enabled);
   game.dashTimer=0;
   for(let i=0;i<2;i++)game.damageEnemy(foe,72,game.aimPoint(foe),false,game.position.clone().set(1,0,0),false,false);
   data.afterShots=foe.hp;
   game.damageEnemy(foe,foe.hp,game.aimPoint(foe),false,game.position.clone().set(1,0,0),false,false);
   beside('field');game.updateEncounter(1/60);
   data.cleared=game.survey.stations[0].frontClear;data.outside=game.survey.inside===null;
   return data;
 });
 await button('暂停').click();await button('武器库').click();
 await button('甲板手枪').click();await button('装配武器').click();
 assert.deepEqual(await page.evaluate(()=>[window.testSession.loadout.primary,window.testSession.checkpoint.loadout.primary]),['deckhand','deckhand']);
 await button('关闭').click();await button('继续任务').click();
 await page.keyboard.press('2');await page.waitForFunction(()=>window.testSession.weapon===1);
 await page.keyboard.press('1');await page.waitForFunction(()=>window.testSession.weapon===0);
 const route=await page.evaluate(()=>{
   const game=window.testSession,scene=game.world.scene,physics=game.world.physics;
   game.begin(false);game.resume();
   const trace=[game.stage];
   /** 模拟固定帧摇杆运动，沿物理导航给出的路点走到目标近处。 */
   function walk(x,z){
     const goal=game.position.clone().set(x,0,z);
     const path=physics.path(game.position,goal);
     path.push(goal);
     for(const point of path){
       for(let frame=0;frame<115;frame++){
         const dx=point.x-game.position.x,dz=point.z-game.position.z,r=Math.hypot(dx,dz);
         if(r<.56)break;
         const c=Math.cos(game.camera.heading),s=Math.sin(game.camera.heading);
         game.touch.stick((c*dx-s*dz)/r,(s*dx+c*dz)/r);
         game.moveCourier(1/60);game.followSurface();game.updateEncounter(1/60);
         if(trace[trace.length-1]!==game.stage)trace.push(game.stage);
       }
     }
     if(game.position.distanceTo(goal)>1.35)throw Error('步道未连通 '+x+','+z+' 实际 '+game.position.toArray().join(','));
   }
   const stops=game.world.landmarks.map(marks=>{
     const [x,,z]=marks.find(mark=>mark.id==='entry').point;return [x,z+1.6];
   });
   for(const [x,z] of stops)walk(x,z);
   for(const [x,z] of stops.slice(0,-1).reverse())walk(x,z);
   walk(...stops[1]);
   const pt=game.position.toArray(),same=scene===game.world.scene&&physics===game.world.physics;
   game.touch.clear();game.pause();game.begin(true);
   return {trace,same,restored:game.position.distanceTo(game.position.clone().set(...pt))<.16,stage:game.stage};
 });
 assert.deepEqual(route.trace,[0,1,2,3,4,5,6,7,6,5,4,3,2,1,0,1]);assert.ok(route.same&&route.restored);
 const regional=await page.evaluate(async()=>{
   const {PROVINCES,groundPoint,regionAt}=await import('/src/island/regions.ts');
   const {islandHalfWidth}=await import('/src/physics.ts');
   const game=window.testSession,physics=game.world.physics,result=[];game.resume();
   for(const [stage,p] of PROVINCES.entries()){
     const [sx,,sz]=groundPoint(stage,p.nodes.entry),hub=groundPoint(stage,[0,0])[2];
     // 从入口扩散到本省所有设施，不允许经由另一张地图绕过堵塞。
     const start=[sx,sz+2],seen=new Set([start.join(',')]),todo=[start];
     for(let n=0;n<todo.length;n++){
       const [x,z]=todo[n];
       for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
         const tx=x+dx,tz=z+dz,key=tx+','+tz;
         if(seen.has(key)||Math.abs(tz-hub)>32||Math.abs(tx)>islandHalfWidth(tz,tx)-1||physics.blocked(tx,tz,0,.39,1.6))continue;
         seen.add(key);todo.push([tx,tz]);
       }
     }
     const goals=[...game.world.landmarks[stage].map(m=>m.point),
       groundPoint(stage,p.nodes.wonder),game.world.relays[stage].position.toArray()];
     goals.forEach(([x,,z],i)=>{
       if(!todo.some(([a,b])=>Math.hypot(a-x,b-z)<(i===8?7:1.95)))throw Error('区域内不可达 '+stage+' '+i);
     });
     const [x,,z]=groundPoint(stage,p.flows[0]);
     game.position.set(x,0,z);game.followSurface();game.elapsed=300*p.period+p.warning+.2;
     game.velocity.set(0,0,0);game.fieldPulseAt=0;game.prevDamage=-100;game.dashTimer=0;game.hp=100;game.shield=30;
     if(stage===4)game.spawnEnemy('can',[x+4.9,0,z],'proof/bell');
     const hp=game.hp+game.shield;
     game.applyGroundField(1/30);
     if(stage===0&&game.position.x<=x||stage===3&&game.position.z>=z||stage===1&&game.velocity.y<7)throw Error('环境动量 '+stage);
     if([2,5,6].includes(stage)&&game.hp+game.shield>=hp)throw Error('地形未造成伤害 '+stage);
     if(stage===4&&!game.enemies.some(e=>e.flinch>.4))throw Error('钟庭未打断敌人');
     if(stage===7){
       game.touch.clear();game.velocity.set(4,0,0);game.moveCourier(1/30);const ice=game.velocity.x;
       game.position.set(x+12,0,z);game.velocity.set(4,0,0);game.moveCourier(1/30);
       if(ice-game.velocity.x<.8)throw Error('冰面惯性未生效');
     }
     result.push({stage:regionAt(z),landmarks:goals.length,area:seen.size});
   }
   return result;
 });
 assert.equal(regional.length,8);
 const progress=await page.evaluate(()=>{
   const game=window.testSession;
   /** 驱动波次并按实际命中与收集结算模拟乱序回收。 */
   function collect(stage){
     const arena=game.world.landmarks[stage].find(mark=>mark.id==='arena');
     game.position.set(arena.point[0]+1.1,0,arena.point[2]);game.followSurface();
     for(let tick=0;tick<10&&!game.cleared;tick++){
       game.updateEncounter(2);
       for(const enemy of game.enemies.filter(e=>e.hp>0&&e.stage===stage)){
         game.damageEnemy(enemy,enemy.max*8,game.aimPoint(enemy),false,game.position.clone().set(1,0,0),false,false);
       }
     }
     if(!game.cleared)throw Error('守卫结算失败 '+stage);
     const relay=game.world.relays[stage].position;game.position.set(relay.x,0,relay.z);game.interact();
   }
   for(const stage of [1,7,3,4,6,0,5,2])collect(stage);
   const ready=game.coreOff&&!game.world.gates[7].collider.enabled;
   game.position.set(0,0,game.world.shaft.platform.parent.position.z);game.followSurface();game.interact();
   return {ready,materials:game.materials,mode:game.mode};
 });
 assert.equal(progress.materials.length,8);assert.equal(progress.ready,true);assert.equal(progress.mode,'transit');
 await page.evaluate(()=>{
   const key='onlydog-recipe-campaign-v1',save=JSON.parse(localStorage.getItem(key));
   save.stage=1;save.journey.at=8;save.materials=['sugar'];save.coreOff=false;save.complete=false;
   save.survey.stations[1].visited=['entry','camp'];save.survey.inside='camp';save.survey.stations[1].supplied=true;
   delete save.ground;localStorage.setItem(key,JSON.stringify(save));
 });
 await page.reload();await page.getByRole('button',{name:'继续地表远征'}).click();
 const migrated=await page.evaluate(()=>JSON.parse(localStorage.getItem('onlydog-recipe-campaign-v1')));
 assert.equal(migrated.stage,1);assert.equal(migrated.journey.at,1);assert.equal(migrated.survey.inside,null);
 assert.equal(migrated.survey.stations[1].supplied,true);assert.deepEqual(migrated.materials,['sugar']);
 await page.evaluate(()=>{
   const key='onlydog-recipe-campaign-v1',save=JSON.parse(localStorage.getItem(key));
   delete save.geography;save.stage=2;save.journey.at=2;save.ground=[-38,0,33];
   localStorage.setItem(key,JSON.stringify(save));
 });
 await page.reload();await page.getByRole('button',{name:'继续地表远征'}).click();
 const moved=await page.evaluate(()=>JSON.parse(localStorage.getItem('onlydog-recipe-campaign-v1')));
 assert.equal(moved.geography,2);assert.equal(moved.stage,2);assert.deepEqual(moved.ground,[-38,0,-55]);
 assert.deepEqual(moved.materials,['sugar']);
 assert.ok(report.gated&&report.nonlinear);assert.deepEqual(report.purchase,[23,'deckhand','deckhand',23]);
 assert.deepEqual(report.supply,[80,8]);assert.ok(report.hp>144&&report.afterShots>0);
 assert.ok(report.hit.every(n=>n>0));assert.equal(report.repeat,report.hit[0]);assert.equal(report.dash,report.hit[0]);
 assert.ok(report.open&&report.cleared&&report.outside);assert.deepEqual(errors,[]);
 console.log('地表实战回归通过',JSON.stringify({report,route,regional}));
}finally{await browser.close();}
