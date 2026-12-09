import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:960,height:640}});
try{
 await page.goto(process.env.GAME_URL??'http://127.0.0.1:4672/');
 await page.getByRole('button',{name:'从沙滩出发'}).waitFor();
 const results=await page.evaluate(async()=>{
  // 独立回放实例固定敌我站位；调用正式的命中、钩索与死亡结算。
  const {Game,DEFAULT_SETTINGS}=await import('/src/game.ts');
  const {Vector3}=await import('/src/native/math.ts');
  const {DeckRun}=await import('/src/decks/run.ts');
  const {readLedger}=await import('/src/blessings/ledger.ts');
  const canvas=document.createElement('canvas');
  canvas.width=480;canvas.height=320;document.body.append(canvas);
  const game=new Game(canvas,{...DEFAULT_SETTINGS,volume:0},()=>{},()=>{});
  const casts=[],effects=[];
  let hp=0,after=0;
  try{
   // 回放固定枪械与弹丸随机序列；启程签中的随机兵装会改变枪口的实际位置。
   let seed=419;game.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   game.begin();game.chooseBlessing(game.ledger.run.hand.find(id=>!id.startsWith('arm/')));
   game.ledger.run.owned=['frost','ember','steam','relay','haul','harpoon','salvo','wake','comet','iron','fan','storm','dash','ward','aegis','sweep','crater','fault'];
   game.ledger.run.hand=[];game.ledger.run.queue=[];game.ledger.run.attuned='fault';game.settings.shake=0;
   const original=game.resonance.bind(game);game.resonance=(kind,at)=>{effects.push(kind);original(kind,at);};
   const round=game.rounds.launch.bind(game.rounds);
   game.rounds.launch=(scene,a,b,gun,hue)=>{casts.push(hue);return round(scene,a,b,gun,hue);};
   const trace=game.trail.bind(game);game.trail=(a,b,tint,width,life)=>{casts.push(tint);trace(a,b,tint,width,life);};
   game.position.set(0,0,78);game.courier.root.position.copy(game.position);game.courier.root.updateMatrixWorld(true);
   game.spawnEnemy('can',[0,0,75.8],'replay/0');game.spawnEnemy('can',[1,0,75.7],'replay/1');
   const target=game.enemies[0];
   for(const [index,actor] of game.enemies.entries()){
    actor.position.set(index,0,75.8);actor.model.root.position.copy(actor.position);actor.model.root.updateMatrixWorld(true);actor.hp=actor.max=5000;
   }
   // 弧刃覆盖侧位的冻敌，狭长电击器则只检查正面电极通道。
   game.loadout.melee='sickle';
   game.elapsed=5;game.clock=5;game.enemies[1].slow=1.8;game.yaw=0;game.beginStrike();hp=target.hp;game.melee();after=target.hp;
   // 保留真实枪口、后坐、弹道与射线检测，仅将测试准星设在固定目标。
   game.aimedEnemy=target;game.shotTarget=()=>game.aimPoint(target);
   game.weapon=0;game.stats.shots=2;game.fire();
   game.weapon=1;game.elapsed+=.7;game.fire();
   game.dashInput=.05;game.dashCd=0;game.moveCourier(1/60);
   game.grappleCd=1;game.hook=new Vector3(game.position.x,game.position.y+1.1,game.position.z);game.moveCourier(1/60);
   game.sealEffects.update(.12);
   const observed={sealLayers:game.sealEffects.mesh.geometry.instanceCount,refund:game.grappleCd,kinds:[...new Set(effects)].sort(),damage:hp-after,fork:casts.includes(0x89eee7),strokes:casts.length};
   // 关闭其余神赐，只保留穿孔底片；验证原有穿甲枪的一发真实射线命中三名敌人。
   game.ledger.run.owned=['pierce'];game.installed=[];game.signatureHits.clear();
   game.spawnEnemy('can',[0,0,72],'replay/2');game.position.set(0,0,78);
   game.loadout.primary='riveter';game.weapon=0;game.reloadTimer=0;game.recoil.clear();game.cycle.clear();game.ammo[0]=10;
   game.elapsed+=3;game.clock+=3;game.courier.root.position.copy(game.position);game.courier.root.rotation.y=0;
   game.shotTarget=muzzle=>{
    for(const [i,actor] of game.enemies.entries()){
     actor.position.set(muzzle.x,muzzle.y-.82,muzzle.z-2-i*1.6);
     actor.model.root.position.copy(actor.position);actor.model.root.updateMatrixWorld(true);actor.hp=5000;
    }
    return muzzle.clone().add(new Vector3(0,0,-12));
   };
   game.fire();
   observed.pierced=game.enemies.filter(actor=>actor.hp<5000).length;
   game.save();const ledgerBefore=game.ledger.balance;
   game.dispose();canvas.remove();
   const floor=document.createElement('canvas');document.body.append(floor);
   const deck=new DeckRun(floor,()=>{});
   try{
    deck.start({runId:game.ledger.run.id,upgrades:[],salvage:0});
    deck.ledger.run.owned=['aegis','ward','dash'];deck.ledger.run.attuned='aegis';
    deck.hp=60;deck.tapped.add('KeyQ');deck.movePlayer(1/60);deck.sealEffects.update(.12);
    observed.deckLife=deck.hp;observed.deckLayers=deck.sealEffects.mesh.geometry.instanceCount;
    // 闪避保护结束后再结算致命伤。
    deck.dash=0;deck.hitInvulnerable=0;deck.harm(10000);
    return {...observed,deckDeath:deck.mode==='dead'&&readLedger().run===null,balanced:readLedger().balance===ledgerBefore,
      erased:['onlydog-recipe-campaign-v1','onlydog-worldlab-deck-v1','onlydog-worldlab-trial-v1'].every(key=>localStorage.getItem(key)===null)};
   }finally{deck.dispose();floor.remove();}
  }catch(error){canvas.remove();throw error;}
 });
 assert.deepEqual(results.kinds,['aegis','comet','fault','harpoon','steam','storm']);
 assert.equal(results.pierced,3);assert.ok(results.damage>=92);assert.ok(results.fork&&results.sealLayers>=12);assert.ok(results.refund>.40&&results.refund<.47);
 assert.equal(results.deckLife,64);assert.ok(results.deckLayers>=2);
 assert.ok(results.deckDeath&&results.balanced&&results.erased);
 console.log('固定站位战斗回放通过',JSON.stringify(results));
}finally{await browser.close();}
