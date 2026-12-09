import {expect,test} from '@jest/globals';
import {COLONIES} from './fieldGuide';
import {THEMES} from '../decks/layout';
import {surfaceBeats,shaftBeats} from './atlasPlans';

test('所有物种的三栏都有可描摹的轨迹，退潮守卫末招准确显示左右中三拍',()=>{
 for(const colony of COLONIES)for(const spec of colony.species)for(let i=0;i<3;i++){
  expect(surfaceBeats(spec,i).every(b=>b.end.distanceTo(b.start)>0&&b.width>0)).toBe(true);
  expect(surfaceBeats(spec,i).length).toBeGreaterThan(0);
 }
 const tide=surfaceBeats(COLONIES[0].species[3],2);
 expect(tide.map(b=>b.delay)).toEqual([0,.29,.65]);expect(tide[0].end.z*tide[1].end.z).toBeLessThan(0);
});

test('十八张深井图版含轮换和分段过压，两段各有实际图元',()=>{
 for(const theme of THEMES){
  expect(shaftBeats(theme,0).length).toBeGreaterThan(0);expect(shaftBeats(theme,1).length).toBeGreaterThan(0);
  const beats=shaftBeats(theme,2);expect(beats[0].delay).toBe(0);expect(beats.at(-1)!.delay).toBeGreaterThan(0);
 }
});
