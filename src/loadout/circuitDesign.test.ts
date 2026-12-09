import {expect,test} from '@jest/globals';
import {SKILLS} from './skills';
import {circuitValue,circuitTrigger,EFFECT_DESIGN} from './circuitDesign';
test('触发印章和效果组合对应全部八十八份技能，组内使用不同识别色',()=>{
 expect(new Set(SKILLS.map(s=>s.trigger+' '+EFFECT_DESIGN[s.effect].label)).size).toBe(88);
 expect(new Set(Object.values(EFFECT_DESIGN).map(d=>d.color)).size).toBe(11);
});
test('领取后首次命中、生效对象和地下耐力使用所处玩法的显示单位',()=>{
 const find=(id:string)=>SKILLS.find(s=>s.id===id)!;
 expect(circuitTrigger(find('secure-conduit'))).toBe('回收后首次命中');
 expect(circuitTrigger(find('secure-repair'))).toBe('回收目标');
 expect(circuitValue(find('hit-draw'),false)).toContain('牵引强度');
 expect(circuitValue(find('hit-reset'),true)).toMatch(/% 耐力/);
 expect(circuitValue(find('hit-reset'),false)).toContain('秒');
});
