import assert from 'node:assert/strict';
import { move,point,walk } from './iso-controls.mjs';

/** 实际移动、挥刀、取钥匙和下行，沿正常战役验证指定数量的层。 */
export async function playDepths(page,amount,checkpointPath){
  const read=()=>page.evaluate(()=>window.sodaDeckDebug());
  const wait=ms=>page.waitForTimeout(ms);
  const start=(await read()).state.index;

  /** 从当前舱找到尚未上锁的实际路线。 */
  function roomRoute(rooms,from,to,locked=-1){
    const previous=new Map([[from,-1]]),queue=[from];
    for(let i=0;i<queue.length;i++){
      const room=queue[i];
      if(room===to)break;
      for(const next of rooms[room].links)if(next!==locked&&!previous.has(next)){
        previous.set(next,room);queue.push(next);
      }
    }
    assert.ok(previous.has(to),'存在可通行路线');
    const order=[];
    for(let i=to;i!==from;i=previous.get(i))order.push(i);
    return order.reverse();
  }

  /** 仅由真实键盘执行恢复。 */
  async function medicine(scene){
    if(scene.state.health<scene.state.maxHealth*.67&&scene.state.kit>0)await page.keyboard.press('KeyE');
    if(scene.state.mode==='dead')throw new Error('战斗死亡，'+scene.state.title);
  }

  /** 用实际屏幕鼠标跟踪目标并通过空格连续挥刃。 */
  async function engage(){
    const limit=performance.now()+34000;
    await page.keyboard.down('Space');
    try{
      while(performance.now()<limit){
        const scene=await read(),[x,,z]=scene.position;
        await medicine(scene);
        const unit=scene.targets.map(target=>({...target,distance:Math.hypot(target.point[0]-x,target.point[2]-z)}))
          .sort((a,b)=>a.distance-b.distance)[0];
        if(!unit)return;
        if(unit.screen.shown)await point(page,unit.screen);
        if(unit.distance>(unit.role==='colossus'?2.72:1.74))
          await move(page,unit.point[0]-x,unit.point[2]-z,Math.min(300,75+unit.distance*38));
        else await wait(141);
      }
      throw new Error('战斗超时 '+JSON.stringify((await read()).targets));
    }finally{await page.keyboard.up('Space');}
  }

  /** 进室、清敌、走近真实的交互物。 */
  async function travel(to){
    const {state}=await read();
    const arena=state.rooms.find(room=>room.kind==='arena').id;
    for(const id of roomRoute(state.rooms,state.room,to,state.key?-1:arena)){
      const room=state.rooms[id],x=room.x*14,z=room.z*14;
      assert.ok(await walk(page,read,x,z,{speed:5.45,near:room.kind==='arena'?4.5:1.3,sustain:medicine,steps:55}),
        `进入第 ${state.index+1} 层舱室 ${id}`);
      await engage();
      assert.ok(await walk(page,read,x,z,{speed:5.45,near:1.27,sustain:medicine}),`靠近舱室 ${id} 的中央`);
    }
  }

  for(let index=start;index<Math.min(18,start+amount);index++){
    const {state}=await read();
    assert.equal(state.index,index);
    assert.equal(state.tier,Math.floor(index/3));
    assert.equal(state.maxHealth,100+8*Math.floor(index/3));
    const key=state.rooms.find(room=>room.kind==='key'),arena=state.rooms.find(room=>room.kind==='arena');
    assert.equal(state.route.at(-1),key.id);
    assert.ok(!state.route.includes(arena.id),'钥匙路线不会越过锁定竞技场');
    await travel(key.id);
    await page.waitForFunction(()=>window.sodaDeckDebug().state.prompt==='领取阀门钥匙',null,{timeout:5500});
    await page.keyboard.press('KeyF');
    await page.waitForFunction(()=>window.sodaDeckDebug().state.key);
    assert.equal((await read()).state.route.at(-1),arena.id);
    await travel(arena.id);
    await page.waitForFunction(()=>window.sodaDeckDebug().state.finished);
    if(index===17){
      await page.waitForFunction(()=>window.sodaDeckDebug().state.prompt==='完成地下行动');
      await page.keyboard.press('KeyF');
      await page.getByRole('heading',{name:'包裹已签收'}).waitFor();
      if(checkpointPath)await page.context().storageState({path:checkpointPath});
      console.log('连续远征完成，收到最后一层的签收结算');
      return;
    }
    await page.waitForFunction(()=>window.sodaDeckDebug().state.prompt==='进入下一层');
    await page.keyboard.press('KeyF');
    await page.getByText('升降机 · 继续下行',{exact:true}).waitFor();
    await page.waitForFunction(level=>window.sodaDeckDebug().state.index===level+1,index);
    if(checkpointPath)await page.context().storageState({path:checkpointPath});
    console.log('通过地下第',index+1,'层',state.title);
  }
}
