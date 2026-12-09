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
  }
});
