import {expect,test} from '@jest/globals';
import {dispatchCourier} from './camera';
import {createCourier,animateCourier} from '../courier';
import {getGun,STARTING_LOADOUT} from '../loadout/arsenal';
import {Vector3} from '../native';

test('八处电报的行进朝向跟随位移，收尾后角色留在出发线上',()=>{
  for(let station=0;station<8;station++){
    for(let t=2.5;t<7.7;t+=.13){
      const shot=dispatchCourier(station,t),next=dispatchCourier(station,t+.001);
      const d=next.at.clone().sub(shot.at);
      expect(d.length()/.001).toBeCloseTo(shot.speed,2);
      expect(d.normalize().dot(new Vector3(Math.sin(shot.yaw),0,-Math.cos(shot.yaw)))).toBeGreaterThan(.9999);
    }
    expect(dispatchCourier(station,48).at.toArray()).toEqual(dispatchCourier(station,9).at.toArray());
  }
});

test.each([24,60])('电报接收和待命时足底保持不动，%i 帧下起步和刹停连续',fps=>{
  const dog=createCourier(),gun=getGun(STARTING_LOADOUT,0);
  let idleDrift=0,peakTravel=0,restFrames=0;
  const previous=dog.paws.map(()=>new Vector3());
  for(let i=0;i<12*fps;i++){
    const t=i/fps,shot=dispatchCourier(0,t);
    dog.root.position.copy(shot.at);dog.root.rotation.y=-shot.yaw;
    animateCourier(dog,t,{speed:shot.speed,pitch:shot.pitch,aimOffset:shot.look},gun);
    dog.root.updateMatrixWorld();
    dog.paws.forEach((paw,j)=>{
      const pos=paw.pad.localToWorld(new Vector3());
      if(i>1)peakTravel=Math.max(peakTravel,pos.distanceTo(previous[j]));
      if((t>.4&&t<2.3)||t>8.8){idleDrift=Math.max(idleDrift,pos.distanceTo(previous[j]));restFrames++;}
      previous[j].copy(pos);
    });
  }
  expect(restFrames).toBeGreaterThan(100);
  expect(idleDrift).toBeLessThan(.001);
  expect(peakTravel).toBeLessThan(6/fps);
});
