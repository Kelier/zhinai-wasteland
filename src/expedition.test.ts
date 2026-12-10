import { expect,test } from '@jest/globals';
import { REACTOR_STAGE,ZONES } from './rules';
import { depthEquipment,restoreRecipe,islandDestination,ISLAND_GATES,regionReward,SYNTHESIS_BAY } from './expedition';

test('已开通关卡先指向实体闸门，过闸门后更新目的地',()=>{
  expect(islandDestination(1,75,false,false).point[2]).toBeLessThan(ISLAND_GATES[0]);
  expect(islandDestination(1,ZONES[1].checkpoint[2],false,false).label).toBe('废弃邮轮');
  expect(islandDestination(REACTOR_STAGE,-74,true,false).label).toBe('极冰母液');
  expect(islandDestination(REACTOR_STAGE,-80,true,true).point).toEqual(SYNTHESIS_BAY);
});

test('阶段奖励自动安装且兼容旧版提前安装的芯片',()=>{
  expect(regionReward(0,[])).toBe('reload');
  expect(regionReward(0,['reload','dash'])).toBe('shield');
  expect(regionReward(1,['reload'])).toBe('arc');
});

test('深井成长由抵达层数和表层战利品决定',()=>{
  const empty={upgrades:[],salvage:0};
  expect(depthEquipment(2,empty)).toEqual(depthEquipment(0,empty));
  expect(depthEquipment(3,empty).health).toBe(108);
  expect(depthEquipment(17,empty).tier).toBe(5);
  expect(depthEquipment(0,{upgrades:['damage'],salvage:48}).blade).toBeGreaterThan(depthEquipment(0,empty).blade);
});

test('原料必须按八站顺序封存，调制是独立的最终操作',()=>{
  const recipe=ZONES.map(zone=>zone.specimen);
  expect(restoreRecipe(undefined,false)).toBeNull();
  expect(restoreRecipe(['salt','salt'],false)).toBeNull();
  expect(restoreRecipe(['ice'],true)).toBeNull();
  for(let i=0;i<recipe.length;i++)expect(restoreRecipe(recipe.slice(0,i),true)).toEqual({stage:i,ready:false,complete:false});
  expect(restoreRecipe(recipe,false)).toEqual({stage:7,ready:true,complete:false});
  expect(restoreRecipe(recipe,true)).toEqual({stage:7,ready:true,complete:true});
});
