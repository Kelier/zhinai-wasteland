import { expect,test } from '@jest/globals';
import { ARSENAL,getGun,getHandWeapon,restoreLoadout } from './arsenal';
import { ACTIVE_SKILL_SLOTS,restoreSkills,SKILLS,SKILL_FAMILIES,waitsForContact } from './skills';

test('30 件有数据定义的装备按 9、9、12 分配到三个实战槽',()=>{
  expect(ARSENAL).toHaveLength(30);
  expect(new Set(ARSENAL.map(item=>item.id)).size).toBe(30);
  expect(['primary','special','melee'].map(slot=>ARSENAL.filter(item=>item.slot===slot).length)).toEqual([9,9,12]);
  const loadout=restoreLoadout({primary:'riveter',special:'foam-bell',melee:'sickle',owned:['riveter','foam-bell','sickle']});
  expect(getGun(loadout,0).mode).toBe('pierce');
  expect(getGun(loadout,1).mode).toBe('pulse');
  expect(getHandWeapon(loadout).cleave).toBe(5);
  expect(restoreLoadout({primary:'sickle',special:'sickle',melee:'fizz',owned:['sickle']}).primary).toBe('fizz');
});

test('八种触发各有十一种效果，存档最多接通三项已研究技能',()=>{
  expect(SKILLS).toHaveLength(88);
  expect(new Set(SKILLS.map(item=>item.id)).size).toBe(88);
  for(const family of SKILL_FAMILIES)expect(new Set(SKILLS.filter(item=>item.trigger===family.id).map(item=>item.effect)).size).toBe(11);
  const known=SKILLS.slice(0,6).map(item=>item.id);
  const restored=restoreSkills({known,active:['不存在的技能',...known],credits:4});
  expect(restored.active).toHaveLength(ACTIVE_SKILL_SLOTS);
  expect(restored.credits).toBe(4);
  expect(SKILLS.filter(waitsForContact).map(skill=>skill.effect)).toEqual(['pressure','conduit','frost','draw']);
});
