import {expect,test} from '@jest/globals';
import {THEMES,makeDeck,validateDeck,deckRoute} from './layout';
import {ATLAS_ORIGIN,ATLAS_TARGET,shaftBeats} from '../threats/atlasPlans';
import {MACHINES,MACHINE_PARTS} from './machinery';
import {signaturePlan} from './signatures';
import {fitout} from './fitout';

test('十八种实战主招使用不同的空间节拍，图鉴逐拍同步',()=>{
  const attacks=new Set<string>();
  for(const theme of THEMES){
    const plan=signaturePlan(theme.arena,ATLAS_ORIGIN,ATLAS_TARGET);
    expect(plan.move.name).toBe(MACHINES[theme.arena].shot);
    expect(plan.beats).toEqual(shaftBeats(theme,0));
    expect(plan.beats.every((b,i)=>b.width>0&&b.end.distanceTo(b.start)>0&&(!i||b.delay>=plan.beats[i-1].delay))).toBe(true);
    attacks.add(JSON.stringify(plan.beats));
  }
  expect(attacks.size).toBe(18);expect(new Set(MACHINES.map(m=>m.stamp.join(''))).size).toBe(18);
  expect(new Set(MACHINE_PARTS.map(p=>JSON.stringify(p))).size).toBe(18);
});

test('庭院从两侧进入同一内室，每层可在首领门上锁时取得钥匙',()=>{
  for(let seed=0;seed<24;seed++)for(let i=0;i<18;i++){
    const d=makeDeck(seed,i);
    const wings=[...d.rooms[d.start].exits.values()];
    expect(wings.length).toBeGreaterThanOrEqual(2);
    expect([...d.rooms[wings[0]].exits.values()].some(id=>id!==d.start&&[...d.rooms[wings[1]].exits.values()].includes(id))).toBe(true);
    expect(validateDeck(d)).toEqual([]);expect(deckRoute(d,d.start,false).at(-1)).toBe(d.key);
    for(const v of [0,1,2])expect(fitout(i,'key',v).every(p=>!p.solid||Math.abs(p.at[0])-p.size[0]/2>1&&Math.abs(p.at[2])-p.size[2]/2>1)).toBe(true);
  }
});
