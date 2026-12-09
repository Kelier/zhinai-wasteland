import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args:['--enable-webgl','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:960,height:640}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/field-range',route=>route.fulfill({contentType:'text/html',body:'<style>*{margin:0}canvas{width:960px;height:640px}</style><canvas></canvas>'}));
  await page.goto((process.env.GAME_URL??'http://127.0.0.1:4672')+'/field-range');
  const result=await page.evaluate(async()=>{
    const [{Game,DEFAULT_SETTINGS},{DeckRun},{Vector3},{ZONES},{THEMES},{roomCenter}]=await Promise.all([
      import('/src/game.ts'),import('/src/decks/run.ts'),import('/src/native/index.ts'),import('/src/rules.ts'),import('/src/decks/layout.ts'),import('/src/decks/layout.ts')]);
    const canvas=document.querySelector('canvas');
    const g=new Game(canvas,{...DEFAULT_SETTINGS,volume:0},()=>{},()=>{});await g.scanReady;cancelAnimationFrame(g.renderFrame);
    g.stage=0;g.resetStage(false);g.mode='play';g.started=true;g.elapsed=8;g.shot=null;
    g.position.set(0,0,80);g.courier.root.position.copy(g.position);g.courier.root.rotation.y=0;g.yaw=0;g.faceYaw=0;
    g.spawnEnemy('heavy',[0,0,76],'range');const enemy=g.enemies.at(-1);enemy.hp=enemy.max=2000;
    enemy.position.set(0,0,76);enemy.model.root.position.copy(enemy.position);enemy.model.root.updateMatrixWorld(true);
    g.pointer=null;g.aimedEnemy=enemy;g.weapon=0;g.fire();
    const first=enemy.primer?.phase,firstDamage=2000-enemy.hp;
    g.elapsed+=.6;g.changeWeapon(1);g.aimedEnemy=enemy;g.fire();
    const pair=g.numbers.some(n=>n.value==='骤沸喷泉')&&enemy.primer===undefined&&enemy.slow>0;
    g.elapsed+=.6;g.changeWeapon(0);g.aimedEnemy=enemy;g.fire();
    const before=enemy.hp;g.position.set(0,0,77.25);g.counter.dash(g.elapsed-.3);g.beginStrike();g.melee();
    const hands={spent:enemy.primer===undefined,damage:before-enemy.hp,names:g.numbers.map(n=>n.value)};
    const {openRun}=await import('/src/blessings/ledger.ts');
    const signed=openRun(g.ledger,'normal',93);signed.hand=[];signed.queue=[];
    signed.owned=['facets','returnStep','etching','fixative','glassWake','palimpsest'];
    g.position.set(0,0,77.3);g.yaw=0;g.weapon=0;g.damagePlayer(0);
    g.elapsed+=1;g.counter.dash(g.elapsed-.33);g.beginStrike();g.melee();
    const inked=enemy.primer?.phase==='metal';
    g.position.set(0,0,80);g.courier.root.position.copy(g.position);g.courier.root.updateMatrixWorld(true);
    g.elapsed+=1;g.recoil.clear();g.changeWeapon(0);g.aimedEnemy=enemy;g.fire();
    const fixed=enemy.primer?.phase==='fire'&&g.numbers.some(n=>n.value==='熔轨流星');
    g.position.set(0,0,77.25);g.elapsed+=.7;g.counter.dash(g.elapsed-.31);g.beginStrike();g.melee();
    const stamped=g.numbers.some(n=>n.value==='双印覆潮');
    // 真实擦弹取得冰纹和回响，再让首发命中薄墙，触发折返合签。
    g.counter.clear();g.elapsed+=1;g.counter.dash(g.elapsed);g.dashTimer=.23;enemy.slow=0;
    g.damagePlayer(6);const frost=enemy.slow>0;
    g.dashTimer=0;g.elapsed+=.3;g.position.set(0,0,80);g.courier.root.position.copy(g.position);
    g.yaw=0;g.faceYaw=0;g.courier.root.rotation.y=0;g.courier.root.updateMatrixWorld(true);g.pointer=null;g.aimedEnemy=null;g.recoil.clear();
    const barrier=g.world.physics.add([0,1.2,77],[5,2.4,.18]);g.weapon=0;g.fire();
    const mirror=g.numbers.some(n=>n.value==='碎镜返潮');g.world.physics.enable(barrier,false);
    g.dispose();
    const run=new DeckRun(canvas,()=>{});cancelAnimationFrame(run.frame);
    const room=run.activeLayout.rooms.find(r=>r.kind==='arena');run.room=room.id;
    const [x,z]=roomCenter(room);run.position.set(x,0,z+3);const deep=[];
    // 为每层巨像布置正常与过压生命值，然后让实际 AI 完成预警和整个两段释放。
    for(const theme of THEMES){
      run.activeLayout.theme=theme;run.index=theme.arena;run.spawn(room,'colossus',x,z);
      const boss=run.mobs.at(-1);boss.state='chase';boss.hp=boss.max*.26;boss.pattern=2;
      run.updateThreats(1/60);const plan=boss.plan;
      if(!plan)throw Error('过压未启动 '+theme.title);
      const tell=run.slashEffects.filter(e=>e.mesh.userData.tel===plan).length;
      const time=plan.windup+plan.beats.at(-1).delay+.08;
      for(let t=0;t<time;t+=1/60)run.updateThreats(1/60);
      deep.push({name:plan.move.name,count:plan.beats.length,tell,played:plan.cursor,rest:boss.state});
      for(const unit of run.mobs){run.space.scene.remove(unit.unit.root,unit.shadow);}run.mobs.length=0;
    }
    run.dispose();return {first,firstDamage,pair,hands,tickets:{inked,fixed,stamped,frost,mirror},deep,stages:ZONES.length};
  });
  assert.equal(result.first,'fire');assert.ok(result.firstDamage>0);assert.ok(result.pair);
  assert.ok(result.hands.spent&&result.hands.damage>0,JSON.stringify(result.hands));
  assert.ok(result.hands.names.includes('沸芯爆裂')&&result.hands.names.includes('跨接放电'),JSON.stringify(result.hands));
  assert.ok(Object.values(result.tickets).every(Boolean),JSON.stringify(result.tickets));
  assert.equal(new Set(result.deep.map(r=>r.name)).size,18);
  assert.ok(result.deep.every(r=>r.count===r.tell&&r.count===r.played&&r.rest==='recover'));
  assert.deepEqual(errors,[]);console.log('枪接枪、闪接刀、击中引爆火印、六份新签效果及十八巨像完整双段释放通过。');
}finally{await browser.close();}
