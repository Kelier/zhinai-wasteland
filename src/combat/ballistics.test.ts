import {expect,test} from '@jest/globals';
import {ARSENAL,weaponSpec,type Gun} from '../loadout/arsenal';
import {Vector3} from '../native';
import {Physics} from '../physics';
import {cartridge,CHAMBERS,continuations,mirrorFlanks} from './ballistics';
const ORIGIN=new Vector3(0,1,0),AIM=new Vector3(0,0,1);
/** 从满仓后的第几发生成可重复的无随机弹道。 */
function shots(id:string,n:number,physics=new Physics(),charged=false){
  const gun=weaponSpec(id) as Gun;
  return cartridge(gun,ORIGIN,AIM,20,gun.capacity-n,false,charged,0,()=>.5,physics);
}
test('18 套枪管覆盖全部枪械，弹仓拍点与回响可以分别启动',()=>{
  expect(Object.keys(CHAMBERS).sort()).toEqual(ARSENAL.filter(w=>w.slot!=='melee').map(w=>w.id).sort());
  for(const gun of ARSENAL)if(gun.slot!=='melee')expect(shots(gun.id,1).length).toBeGreaterThan(0);
  expect(shots('fizz',2)[0].banks).toBe(0);expect(shots('fizz',3)[0].banks).toBe(1);
  expect(shots('fizz',1,new Physics(),true)[0].banks).toBe(1);
});
test('侧管在四米汇聚，靠墙的一侧不能隔墙起射',()=>{
  const pairs=shots('deckhand',1);
  for(const f of pairs)expect(f.origin.clone().addScaledVector(f.dir,4/f.dir.z).x).toBeCloseTo(0,5);
  const world=new Physics();world.add([.13,1,0],[.035,2,1]);
  expect(shots('deckhand',1,world)).toHaveLength(1);
});
test('分裂点之前命中不会产生背后子弹，三叉续航损耗守恒',()=>{
  const f=shots('foam-bell',1)[0],p=f.origin.clone().addScaledVector(f.dir,f.split);
  const children=continuations(f,p,f.split,null,false);
  expect(children).toHaveLength(3);expect(children.map(c=>Math.sign(c.dir.x))).toEqual([-1,0,1]);
  expect(children[0].range).toBeCloseTo(f.range-f.split);
  expect(continuations(f,p,1,null,true)).toEqual([]);
});
test('碰壁翻转入射面的法向分量，反弹不能凭空延长射程',()=>{
  const f=shots('fizz',3)[0],world=new Physics(),wall=world.add([0,1,3],[4,2,1]);
  const next=continuations(f,new Vector3(0,1,2.5),2.5,wall,false)[0];
  expect(next.dir.z).toBe(-1);expect(next.banks).toBe(0);expect(next.power).toBeLessThan(f.power);
  expect(next.range+2.5).toBeLessThan(f.range);expect(next.origin.z).toBeLessThan(2.5);
});

test('镜背复写只生成两束有界短弹，不会递归扩散',()=>{
  const primary=shots('fizz',3)[0],flanks=mirrorFlanks(primary);
  expect(flanks).toHaveLength(2);expect(flanks.every(f=>f.banks===0&&f.split===0&&f.range<=9&&f.power===primary.power*.4)).toBe(true);
});

test('潮汐中束与两翼依次分流，玻屑分别折向中线，撞击会截断续段',()=>{
 const tide=shots('tidefork',1),saw=shots('glass-saw',1);
 expect(tide.map(f=>f.split)).toEqual([6,3.5,6]);
 for(const f of tide){
  const p=f.origin.clone().addScaledVector(f.dir,f.split),children=continuations(f,p,f.split,null,false);
  expect(children).toHaveLength(3);expect(children.every(child=>child.split===0&&child.power<.5)).toBe(true);
 }
 expect(saw.filter(f=>f.split===0)).toHaveLength(1);
 for(const f of saw.filter(f=>f.split)){
  const point=f.origin.clone().addScaledVector(f.dir,f.split);
  const children=continuations(f,point,f.split,null,false);
  expect(children).toHaveLength(1);expect(children[0].dir.x*f.dir.x).toBeLessThan(0);
  expect(children[0].range+f.split).toBeCloseTo(f.range);expect(continuations(f,point,f.split,null,true)).toHaveLength(0);
 }
});
