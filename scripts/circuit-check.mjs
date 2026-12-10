import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();
 await page.route('**/circuit-check',route=>route.fulfill({contentType:'text/html',body:'<canvas></canvas>'}));
 await page.goto((process.env.GAME_URL??'http://127.0.0.1:4672')+'/circuit-check');
 const outcome=await page.evaluate(async()=>{
  const [{Game,DEFAULT_SETTINGS},{DeckRun},{Vector3}]=await Promise.all([import('/src/game.ts'),import('/src/decks/run.ts'),import('/src/native/index.ts')]);
  const canvas=document.querySelector('canvas'),game=new Game(canvas,{...DEFAULT_SETTINGS,volume:0},()=>{},()=>{});
  const at=new Vector3(0,0,78),result={};
  try{
   game.begin();game.chooseBlessing(game.ledger.run.hand.find(id=>!id.startsWith('arm/')));
   game.position.copy(at);game.courier.root.rotation.y=0;
   for(const [i,d] of [[0,3],[1,-3]])game.spawnEnemy('can',[0,0,78+d],'test/'+i);
   const actors=game.enemies.slice(-2);
   for(const [i,mob] of actors.entries()){mob.position.copy(at);mob.position.z+=i?-3:3;mob.slow=0;mob.hp=mob.max=500;}
   game.skills={known:['dash-frost','dash-shield'],active:['dash-frost','dash-shield'],credits:0};
   game.dashInput=.05;game.dashCd=0;game.yaw=0;game.moveCourier(1/60);game.circuitTheatre.update(.21);
   result.shore=actors.map(m=>m.slow);result.shield=game.shield;result.strokes=game.circuitTheatre.mesh.count;
   game.skills={known:['secure-pressure'],active:['secure-pressure'],credits:0};game.emitSkill('secure',at);
   result.stored=[...game.skills.ready];game.dischargePrepared(at);result.ready=game.skills.ready.length;
   result.shoreDamage=actors.map(m=>500-m.hp);
   // 固定敌位验证狭长贯线与扇形侧后盲区，碰墙检查继续走正常世界射线。
   for(const m of actors)m.slow=0;
   actors[0].position.copy(at).z-=3.9;actors[1].position.copy(at).x+=2;
   game.skillImpact('frost',1.2,at,undefined,'critical',0);result.line=actors.map(m=>m.slow);
   for(const m of actors)m.slow=0;
   actors[0].position.copy(at).z-=2.8;actors[1].position.copy(at).z+=2.8;
   game.skillImpact('frost',1.2,at,undefined,'melee',0);result.fan=actors.map(m=>m.slow);
   // 同一组活靶实际扣血和实机笔迹共用一组落点。
   game.spawnEnemy('can',[0,0,75],'test/arc');
   const group=[...actors,game.enemies.at(-1)],impact=at.clone().setY(.91);
   const layouts={hit:[[-1,-1],[1,-1],[0,-3]],critical:[[0,-1],[0,-3],[2,-1]],kill:[[0,-1],[0,-3],[0,-4]]};
   result.arcHits={};
   for(const [trigger,positions] of Object.entries(layouts)){
    for(const [i,m] of group.entries()){m.hp=500;m.position.copy(at);m.position.x+=positions[i][0];m.position.z+=positions[i][1];}
    const arcs=[];
    game.skillImpact('conduit',20,impact,undefined,trigger,0,arcs);
    result.arcHits[trigger]={hp:group.map(m=>Math.round((500-m.hp)*100)/100),count:arcs.length};
   }
   const floor=document.createElement('canvas');document.body.append(floor);
   const deck=new DeckRun(floor,()=>{});
   try{
    deck.start({runId:game.ledger.run.id,upgrades:[],salvage:0});
    deck.skills={known:['dash-reset','dash-shield'],active:['dash-reset','dash-shield'],credits:0};
    deck.stamina=.7;deck.ward=0;deck.tapped.add('KeyQ');deck.movePlayer(1/60);deck.circuitTheatre.update(.16);
    result.deck=deck.ward;result.deckStrokes=deck.circuitTheatre.mesh.count;result.deckPose=deck.circuitTheatre.pose!==undefined;
   }finally{deck.dispose();floor.remove();}
  }finally{game.dispose();}
  return result;
 });
 assert.ok(outcome.shore[0]>0&&outcome.shore[1]===0);assert.ok(outcome.shield>0&&outcome.strokes>12);
 assert.deepEqual(outcome.stored,['secure-pressure']);assert.equal(outcome.ready,0);assert.ok(outcome.shoreDamage.every(x=>x>0));
 assert.deepEqual(outcome.line,[1.2,0]);assert.deepEqual(outcome.fan,[1.2,0]);
 assert.deepEqual(outcome.arcHits,{hit:{hp:[14,14,0],count:2},critical:{hp:[20,20,0],count:2},kill:{hp:[20,14.4,10.37],count:3}});
 assert.ok(outcome.deck>0&&outcome.deckPose&&outcome.deckStrokes>3);
 console.log('地表前后排、定向贯线、近战扇面、封存延后释放与深井双槽通过',JSON.stringify(outcome));
}finally{await browser.close();}
