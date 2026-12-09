import {expect,test} from '@jest/globals';
import {actorShadow} from '../actors';
import {createCourier,sizeCourier,animateCourier,toolTip} from '../courier';
import {COURIER_SCALE,COURIER_STANCE} from '../courierDimensions';
import {getGun,STARTING_LOADOUT} from '../loadout/arsenal';
import {IsometricCamera,Vector3,projectHud} from '../native';
import {DEFAULT_FRAMING,FRAMING_VERSION,restoreFraming} from './framing';

test('旧偏好与非法值恢复默认；超出可选范围时对齐滑轨刻度',()=>{
  expect(restoreFraming({})).toEqual(DEFAULT_FRAMING);
  expect(restoreFraming({heroScale:NaN,viewScale:Infinity,projectionAngle:NaN})).toEqual(DEFAULT_FRAMING);
  expect(restoreFraming({heroScale:3,viewScale:.01,projectionAngle:70})).toEqual({heroScale:1.55,viewScale:.8,projectionAngle:55});
  expect(restoreFraming({heroScale:1.234,projectionAngle:null}).heroScale).toBe(1.25);
});

test('首开与旧版默认取景采用新构图，保留自定取景和随场景俯角',()=>{
  const previous = {heroScale:1.2,viewScale:1,projectionAngle:null};
  expect(restoreFraming({})).toEqual({heroScale:1.35,viewScale:1.25,projectionAngle:26});
  expect(restoreFraming(previous)).toEqual(DEFAULT_FRAMING);
  expect(restoreFraming({...previous,viewScale:1.4})).toEqual({...previous,viewScale:1.4});
  expect(restoreFraming({...previous,framingVersion:FRAMING_VERSION})).toEqual(previous);
});

test('调节骨架比例后双足贴地，枪口、影子与躯干共用倍率',()=>{
  const frog=createCourier(),shadow=actorShadow(1),gun=getGun(STARTING_LOADOUT,0);
  let oldTip=new Vector3();
  for(const scale of [1,1.55,.85]){
    sizeCourier(frog,shadow,scale);
    animateCourier(frog,0,{},gun);
    const tip=toolTip(frog);
    if(scale===1)oldTip=tip.clone();
    expect(tip.distanceTo(oldTip.clone().multiplyScalar(scale))).toBeLessThan(.00001);
    expect(shadow.scale.x).toBeCloseTo(.48*COURIER_SCALE*scale);
    for(const paw of frog.paws)expect(paw.anchor.y).toBeCloseTo(COURIER_STANCE.sole*scale);
  }
});

test('两端俯角和基础倍率下，屏幕准星均能反投影到原锁点',()=>{
  const camera=new IsometricCamera(),focus=new Vector3(0,.7,2),world=new Vector3(1,.8,1);
  for(const angle of [12,55])for(const zoom of [.8,1.6,3*1.6]){
    camera.follow(focus,18.3/zoom,1,true,0,angle,45);
    const {x,y}=projectHud(camera,world);
    expect(camera.pointAtHeight({x:x/100,y:y/100},world.y).distanceTo(world)).toBeLessThan(.002);
  }
});
