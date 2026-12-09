import {expect,test} from '@jest/globals';
import {animateCourier,createCourier} from '../courier';
import {getGun,STARTING_LOADOUT} from '../loadout/arsenal';
import {COURIER_STANCE} from '../courierDimensions';
import {Vector3} from '../native';

test('匀速小跑的支撑足在世界坐标保持接地，左右脚分别完成摆动',()=>{
  const dog=createCourier(),gun=getGun(STARTING_LOADOUT,0),lifted=new Set<number>();
  const previous=dog.paws.map(()=>new Vector3()),inStance=[false,false];
  let observed=0,maximumDrift=0;
  for(let frame=0;frame<181;frame++){
    dog.root.position.z=-frame*2/60;
    animateCourier(dog,frame/60,{speed:2},gun);dog.root.updateMatrixWorld();
    dog.paws.forEach((paw,i)=>{
      const at=paw.pad.localToWorld(new Vector3());
      if(paw.swing)lifted.add(i);
      if(frame>60&&inStance[i]&&!paw.swing){
        maximumDrift=Math.max(maximumDrift,at.distanceTo(previous[i]));observed++;
      }
      previous[i].copy(at);inStance[i]=!paw.swing;
    });
  }
  expect(lifted.size).toBe(2);expect(observed).toBeGreaterThan(80);
  expect(maximumDrift).toBeLessThan(.018);
});

test('切换地图或从空中落下后清除旧坐标系中的脚印',()=>{
  const dog=createCourier(),gun=getGun(STARTING_LOADOUT,0);
  animateCourier(dog,0,{},gun);
  dog.root.position.set(23,2,-87);animateCourier(dog,.02,{airborne:true},gun);
  dog.root.position.y=.40;animateCourier(dog,.04,{floorAt:()=>.40},gun);dog.root.updateMatrixWorld();
  for(const paw of dog.paws){
    expect(paw.anchor.y).toBeCloseTo(.40+COURIER_STANCE.sole);
    const rest=new Vector3(paw.hip.position.x*1.04,0,paw.hip.position.z+.012);
    dog.root.localToWorld(rest);
    expect(paw.anchor.x).toBeCloseTo(rest.x,5);
    expect(paw.anchor.z).toBeCloseTo(rest.z,5);
  }
});
