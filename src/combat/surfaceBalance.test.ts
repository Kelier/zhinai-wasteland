import {expect,test} from '@jest/globals';
import {WEAPONS,type Grade} from '../rules';
import {absorbImpact,contactForce,dashImpact,surfaceHealth} from './surfaceBalance';

test('地表轻兵在所有契约都承受得住两次初始霰弹齐射和两次直接闪避爆发',()=>{
 const volley=WEAPONS[1].damage*WEAPONS[1].pellets;
 for(const grade of ['assist','normal','pressure'] satisfies Grade[])for(const kind of ['can','drone'] as const){
   const hp=surfaceHealth(kind,0,grade);
   expect(hp).toBeGreaterThan(volley*2);
   const first=dashImpact(28,hp,0),stack=dashImpact(999,hp,first);
   expect(2*(first+stack)).toBeLessThan(hp);
 }
 expect(surfaceHealth('heavy',5,'normal')).toBeGreaterThan(surfaceHealth('heavy',0,'normal'));
 expect(surfaceHealth('boss',7,'pressure')).toBeGreaterThan(surfaceHealth('boss',7,'normal'));
});

test('贴身撞击即使满盾也伤血，普通弹道优先由盾吸收',()=>{
 const hit=contactForce('can');
 expect(absorbImpact(hit,100,true)).toEqual({shieldLoss:8,healthLoss:4});
 expect(absorbImpact(hit,2,true)).toEqual({shieldLoss:2,healthLoss:10});
 expect(absorbImpact(hit,100,false)).toEqual({shieldLoss:12,healthLoss:0});
 expect(contactForce('heavy')).toBeGreaterThan(hit);
});
