import { expect,test } from '@jest/globals';
import { ARSENAL,type Gun } from '../loadout/arsenal';
import { GunCycle,PHASES,Recoil,kickProfile,weaponPhase } from './ordnance';

/** 取回不同调校的装备，测试由弹药结算推进的节拍。 */
function gun(id:string):Gun{return ARSENAL.find(item=>item.id===id) as Gun;}

test('30 件装备具有元素，18 把枪保持各自的回正、后推与偏摆组合',()=>{
  const guns=ARSENAL.filter(item=>item.slot!=='melee');
  expect(ARSENAL.every(item=>PHASES[weaponPhase(item)])).toBe(true);
  expect(new Set(guns.map(gun=>JSON.stringify(kickProfile(gun.id)))).size).toBe(18);
  const a=new Recoil(),b=new Recoil();a.fire(kickProfile('coil'));b.fire(kickProfile('anchor-bolt'));
  expect(b.rise).toBeGreaterThan(a.rise*8);a.step(.5);b.step(.5);expect(b.rise).toBeGreaterThan(a.rise);
  const first=b.rise;b.fire(kickProfile('anchor-bolt'));expect(b.rise).toBeGreaterThan(first);b.clear();expect([b.rise,b.side]).toEqual([0,0]);
});
test('双簧快慢交替，连射机需预热，破晓的储压不能靠切枪刷新',()=>{
  const cycle=new GunCycle();expect(cycle.discharge(gun('splitter'),0).interval).toBeLessThan(cycle.discharge(gun('splitter'),.08).interval);
  const cold=cycle.discharge(gun('tug'),0).interval;let warm=cold;
  for(let i=1;i<8;i++)warm=cycle.discharge(gun('tug'),i*.15).interval;
  expect(warm).toBeLessThan(cold*.5);expect(cycle.discharge(gun('tug'),3).interval).toBe(cold);
  expect(cycle.discharge(gun('daybreak'),0).power).toBe(1.55);cycle.discharge(gun('fizz'),.5);
  expect(cycle.discharge(gun('daybreak'),1.3).power).toBe(1);expect(cycle.discharge(gun('daybreak'),3.1).power).toBe(1.55);
});
