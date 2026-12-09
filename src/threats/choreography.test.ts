import {expect,test} from '@jest/globals';
import {Vector3} from '../native';
import {ZONES} from '../rules';
import {COLONIES,speciesFor,PATTERN_HINT} from './fieldGuide';
import {prepareAttack,threatTier} from './choreography';
import {overpressure,OVERPRESSURES} from '../decks/overpressure';
const START=new Vector3(0,.9,0),TARGET=new Vector3(0,.9,6);
test('八站实际波次包含各自四种异物，九十六个具名招式都产生有序判定',()=>{
  const names=new Set<string>(),patterns=new Set<string>(),species=new Set<string>();
  for(const [i,zone] of ZONES.entries()){
    expect(new Set(zone.waves.flat().map(k=>speciesFor(i,k).name)).size).toBe(4);
    for(const spec of COLONIES[i].species){
      species.add(spec.name);
      for(const [tier,seq] of [0,1,3].entries()){
        const plan=prepareAttack(spec,seq,1,START,TARGET);names.add(plan.move.name);patterns.add(plan.move.pattern);
        expect(plan.tier).toBe(tier);expect(plan.move).toEqual(spec.moves[tier]);expect(plan.beats.length).toBeGreaterThan(0);
        expect(plan.beats.every((b,j)=>b.width>0&&b.delay>=(plan.beats[j-1]?.delay??0))).toBe(true);
      }
    }
  }
  expect(species.size).toBe(32);expect(names.size).toBe(96);expect(patterns.size).toBe(Object.keys(PATTERN_HINT).length);
});
test('交剪瞄点锁定，双翼潮汐为中央的撤离留下时间',()=>{
  const target=TARGET.clone(),crab=COLONIES[0].species[3],tide=prepareAttack(crab,3,1,START,target);
  target.x=12;
  expect(tide.beats.map(b=>b.end.x)).toEqual([-2.36,2.36,0]);expect(tide.beats[1].delay).toBeCloseTo(.29);expect(tide.beats[2].delay).toBeCloseTo(.65);
  expect(threatTier('warden',0,.23)).toBe(2);expect(threatTier('runner',0,.23)).toBe(0);
});
test('深井十八层均具有双段过压招式，第二段存在独立预警间隔',()=>{
  const sequences=new Set<string>();
  for(const [index,entry] of OVERPRESSURES.entries()){
    const plan=overpressure(index,START,TARGET);expect(plan.move.name).toBe(entry.name);
    expect(plan.beats.at(-1)!.delay).toBeGreaterThanOrEqual(entry.interval);sequences.add(entry.opening+entry.answer);
  }
  expect(sequences.size).toBe(18);
});

test('八站守卫绝招的释放轴、拍数和间距彼此可区分',()=>{
  const patterns=COLONIES.map(group=>prepareAttack(group.species[3],3,1,START,TARGET).beats);
  expect(new Set(patterns.map(beats=>JSON.stringify(beats.map(b=>[b.type,b.delay,b.width,b.end.toArray()])))).size).toBe(8);
  expect(patterns[2].filter(beat=>beat.type==='pool')).toHaveLength(7);
  expect(patterns[4].filter(beat=>beat.type==='line')).toHaveLength(1);
});
