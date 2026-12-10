import {expect,test} from '@jest/globals';
import {bladeSample,composeSwing,HANDLING,sweepEnd,sweepHit,SWEEP_STEPS} from './strokes';
import {handStrike} from './counterplay';
import {ARSENAL} from '../loadout/arsenal';

const STANDARD={dash:false,perfect:false};
test('十二把近战的三十六式具有独立名称，前摇和实际轨迹可以完成整段采样',()=>{
  const names=new Set<string>();
  for(const w of ARSENAL)if(w.slot==='melee')for(let i=0;i<3;i++){
    const p=handStrike(w,i,STANDARD);names.add(p.name);
    expect(p.windup+p.motion!.active).toBeLessThan(p.duration);
    expect(sweepEnd(p.windup-.001,p.windup,p.motion!.active)).toBe(-1);
    expect(sweepEnd(p.duration,p.windup,p.motion!.active)).toBe(SWEEP_STEPS);
    const reach=w.reach*p.reach,tip=bladeSample(p,.5);
    expect(sweepHit(p,tip.x*reach,tip.z*reach,tip.height,reach,.10,0,SWEEP_STEPS)).toBeDefined();
    expect(sweepHit(p,0,-4,0,reach,.10,0,SWEEP_STEPS)).toBeUndefined();
  }
  expect(Object.keys(HANDLING)).toHaveLength(12);expect(names.size).toBe(36);
});
test('枪尖从近到远、横刀向侧面推、戟钩向内收，锤头的惯性和硬直更大',()=>{
  const hit=(id:string,chain:number,u:number)=>{
    const p=composeSwing(id,chain,1,STANDARD),v=bladeSample(p,u);
    return sweepHit(p,v.x*3,v.z*3,v.height,3,.05,Math.round(u*24),Math.round(u*24))!;
  };
  const point=composeSwing('brine-saw',0,1,STANDARD);
  expect(sweepHit(point,0,2.94,0,3,.05,0,5)).toBeUndefined();
  expect(sweepHit(point,0,2.94,0,3,.05,17,24)).toBeDefined();
  expect(hit('kelp-pole',1,.5).forward).toBeLessThan(0);
  expect(hit('sickle',0,.5).side).toBeGreaterThan(2);
  expect(hit('slug-hammer',0,.75).stagger).toBeGreaterThan(hit('quay-knife',0,.75).stagger);
});
