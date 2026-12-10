import {expect,test} from '@jest/globals';
import {Vector3} from '../native';
import {planArc} from './circuitArc';

const ORIGIN=new Vector3();
const OPEN=()=>true;
/** 构造同高靶位，使每段连线可以独立核对。 */
function target(name:string,x:number,z:number){return {target:name,point:new Vector3(x,0,z)};}

test('普攻同时分叉，单目标保留整段威力',()=>{
 const foes=[target('左',-2,1),target('右',2,1),target('远',0,6)];
 const hits=planArc('hit',ORIGIN,0,foes,OPEN);
 expect(hits.map(h=>[h.target,h.factor,h.from])).toEqual([['左',.7,ORIGIN],['右',.7,ORIGIN]]);
 expect(planArc('hit',ORIGIN,0,foes.slice(0,1),OPEN)[0]?.factor).toBe(1);
});

test('弱点电针沿实际朝向贯穿，忽略侧面、后方和掩体',()=>{
 const foes=[target('后',-1,0),target('侧',2,2),target('近',2,0),target('远',6,0),target('遮挡',3,0)];
 expect(planArc('critical',ORIGIN,-Math.PI/2,foes,(_,p)=>p.x!==3).map(h=>h.target)).toEqual(['近','远']);
});

test('击破余电从上一跳继续，每段独立验遮挡且不能回击同一敌人',()=>{
 const foes=[target('甲',0,-4),target('乙',0,-8),target('丙',0,-12)];
 const chain=planArc('kill',ORIGIN,0,foes,OPEN);
 expect(chain.map(h=>h.from.z)).toEqual([0,-4,-8]);
 expect(chain.map(h=>h.factor)).toEqual([1,.72,.72**2]);
 expect(planArc('kill',ORIGIN,0,foes,(a,b)=>!(a.z===-4&&b.z===-8))).toHaveLength(1);
 expect(planArc('dash',ORIGIN,0,foes,OPEN)).toHaveLength(1);
});
