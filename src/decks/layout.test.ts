import { expect,test } from '@jest/globals';
import { deckRoute, makeDeck, seedFromString, THEMES, validateDeck } from './layout';
import { buildDeck } from './world';
import { Vector3 } from '../native/math';

test('18 层各有原创名称、首领和不可混淆的主题',()=>{
  expect(THEMES).toHaveLength(18);
  expect(new Set(THEMES.map(theme=>theme.title)).size).toBe(18);
  expect(new Set(THEMES.map(theme=>theme.colossus)).size).toBe(18);
  expect(new Set(THEMES.map(theme=>theme.patterns.join(','))).size).toBe(18);
});

test('随机图对 1,152 个种子和层号查验钥匙与单独锁门',()=>{
  for(let seed=0;seed<64;seed++)for(let level=0;level<18;level++){
    const layout=makeDeck(seed,level);
    expect(validateDeck(layout)).toEqual([]);
    expect(layout.rooms[layout.boss].exits.size).toBe(1);
  }
});

test('程序化房间的物理墙保留门道，关闭首领门会实际阻挡角色',()=>{
  const layout=makeDeck(4093,13);
  const world=buildDeck(layout);
  const arena=layout.rooms[layout.boss],near=layout.rooms[[...arena.exits.values()][0]];
  const point=new Vector3(near.x*14,1,near.z*14);
  const delta=new Vector3(arena.x*14,1,arena.z*14).sub(point);
  const direction=delta.clone().normalize();
  expect(world.physics.cast(point,direction,delta.length()).collider).toBe(world.gate?.proxy);
  if(world.gate)world.physics.enable(world.gate.proxy,false);
  expect(world.physics.cast(point,direction,delta.length()).collider).toBe(null);
});


test('每层地图推荐路线避开未解锁的竞技场',()=>{
  for(let index=0;index<THEMES.length;index++){
    const layout=makeDeck(seedFromString('潮汐-807'),index);
    const space=buildDeck(layout);
    expect(space.gate?.proxy.enabled).toBe(true);
    const toKey=deckRoute(layout,layout.start,false);
    expect(toKey.at(-1)).toBe(layout.key);
    expect(toKey).not.toContain(layout.boss);
    expect(deckRoute(layout,layout.key,true).at(-1)).toBe(layout.boss);
    space.physics.enable(space.gate!.proxy,false);
    // 用实际角色碰撞体逐门穿行，长站台尽头也不能受到旧海岸边界的限制。
    for(const room of layout.rooms)for(const id of room.exits.values()){
      const to=layout.rooms[id],dx=(to.x-room.x)*14,dz=(to.z-room.z)*14;
      const position=new Vector3(room.x*14,0,room.z*14);
      space.physics.moveCourier(position,dx,dz,Math.atan2(dx,-dz),1.2,0);
      expect(Math.hypot(position.x-to.x*14,position.z-to.z*14)).toBeLessThan(.01);
    }
  }
});

import {FLOOR_PLANS,VALVES} from './blueprints';
import {objectiveRoute,pendingStations} from './layout';

test('十八层的实战平面各异，同层换种子只更换陈设，全部闸控逻辑都能解锁',()=>{
  const silhouettes=new Set<string>();
  for(let i=0;i<18;i++){
    const a=makeDeck(17,i),b=makeDeck(93,i);
    const footprint=(d:typeof a)=>d.rooms.map(r=>[r.x,r.z,r.kind]);
    expect(footprint(a)).toEqual(footprint(b));
    expect(a.rooms.map(r=>r.props)).not.toEqual(b.rooms.map(r=>r.props));
    silhouettes.add(JSON.stringify(a.rooms.map(r=>[r.x,r.z])));
    expect(a.stations).toHaveLength(VALVES[i].stations.length);
    const done=new Set<number>();let at=a.start;
    while(pendingStations(a,done).length){
      const route=objectiveRoute(a,at,done);
      expect(route).not.toContain(a.boss);expect(route[0]).toBe(at);
      at=route.at(-1)!;expect(done.has(at)).toBe(false);done.add(at);
    }
    expect(done.size).toBe(VALVES[i].mode==='either'?1:a.stations.length);
    expect(objectiveRoute(a,at,done).at(-1)).toBe(a.boss);
  }
  expect(silhouettes.size).toBe(FLOOR_PLANS.length);
});
