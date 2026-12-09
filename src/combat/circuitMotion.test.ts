import {expect,test} from '@jest/globals';
import {SKILLS,skillSpec} from '../loadout/skills';
import {Vector3} from '../native';
import {scoreFor,circuitPose,insideField,fieldRadius} from './circuitMotion';
import {CircuitTheatre} from './circuitTheatre';

test('八十八套动作均有独立的关键姿态序列，起止时完整还原骨架',()=>{
 const names=new Set(),tracks=new Set();
 for(const skill of SKILLS){
  const score=scoreFor(skill),start=circuitPose(skill,0),end=circuitPose(skill,score.length+.1);
  names.add(score.name);tracks.add(JSON.stringify([.16,.39,.62,.77].map(t=>circuitPose(skill,score.length*t))));
  expect(end).toEqual(start);expect(Object.values(start).every(v=>v===0)).toBe(true);
 }
 expect(names.size).toBe(88);expect(tracks.size).toBe(88);
});
test('冰场与震波的轮廓以真实朝向判定；侧敌和身后敌不会套用通用圆形',()=>{
 expect(insideField('critical',0,.1,-4.1,0)).toBe(true);expect(insideField('critical',2,.1,0,0)).toBe(false);
 expect(insideField('melee',0,.5,-3,0)).toBe(true);expect(insideField('melee',0,0,3,0)).toBe(false);
 expect(insideField('dash',0,0,3.2,0)).toBe(true);expect(insideField('dash',0,0,-3.2,0)).toBe(false);
 expect(insideField('dash',3.2,0,0,Math.PI/2)).toBe(true);expect(insideField('dash',3.2,5,0,Math.PI/2)).toBe(false);
 for(const s of SKILLS.filter(s=>s.effect==='frost'))for(const angle of [0,.34,1.9,4.12]){
  const r=fieldRadius(s.trigger,angle),dx=-Math.sin(angle),dz=-Math.cos(angle);
  expect(insideField(s.trigger,dx*(r-.001),.2,dz*(r-.001),0)).toBe(true);
  expect(insideField(s.trigger,dx*(r+.001),.2,dz*(r+.001),0)).toBe(false);
 }
});
test('并发回路保留所有轨迹，动作无目标时不会出现钩缆，切场后清空',()=>{
 const fx=new CircuitTheatre(),hero=new Vector3(),point=new Vector3(1,.6,0),end=new Vector3(2,.5,1);
 const draw=skillSpec('melee-draw')!,frost=skillSpec('dash-frost')!;
 fx.play(draw,hero,0,point);fx.update(.17);const without=fx.mesh.count;
 fx.clear();fx.play(draw,hero,0,point,end);fx.update(.17);const withTarget=fx.mesh.count;
 expect(withTarget).toBeGreaterThan(without);fx.play(frost,hero,0,point);fx.update(.1);
 expect(fx.mesh.count).toBeGreaterThan(withTarget);expect(fx.pose).toBeDefined();
 fx.update(2);expect(fx.pose).toBeUndefined();expect(fx.mesh.visible).toBe(false);
 expect(fx.performing(['reload-reserve'],new Map([['reload-reserve',7]]),1,'reload',.5)).toBeUndefined();
 expect(fx.performing(['reload-reserve'],new Map(),8,'reload',.5)?.feed).toBeGreaterThanOrEqual(0);
});
