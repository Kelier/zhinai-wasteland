import {Vector3} from '../native';
import {prepareAttack,type Telegraph} from '../threats/choreography';
import type {Pattern,Species} from '../threats/fieldGuide';

interface Overpressure {name:string;opening:Pattern;answer:Pattern;offset:number;interval:number}
const ENTRIES:readonly (readonly [string,Pattern,Pattern,number,number])[]=[
  ['断电复轨','comb','steps',2.4,.62],['双室倒灌','fork','tide',-2.1,.72],['错层崩解','scissors','crown',2,.68],
  ['授粉潮汛','spiral','islands',2.3,.66],['铜芯脱模','rail','fan',-2.5,.48],['热交换逆流','crown','well',1.8,.80],
  ['封带收口','scissors','comb',2.6,.62],['逆洗藻床','islands','fork',-2.1,.74],['缺齿花轮','crown','scissors',2.2,.67],
  ['糖线拉拔','hook','steps',-2.3,.71],['盲窗校相','fork','spiral',2.4,.54],['双桥错闸','comb','scissors',-2.4,.78],
  ['回流喷井','steps','fan',2,.59],['无主花期','spiral','tide',-2.3,.75],['红印套准','well','comb',2.5,.56],
  ['末阀放空','tide','fork',-2.2,.76],['闭站剪票','scissors','steps',2.3,.64],['极夜开瓶','spiral','crown',-2.6,.82],
];
export const OVERPRESSURES:readonly Overpressure[]=ENTRIES.map(([name,opening,answer,offset,interval])=>({name,opening,answer,offset,interval}));

/** 从两个固定发射位置/瞄点编排复合绝招。第二段在第一段结束之后触发并提前亮线。 */
export function overpressure(arena:number,origin:Vector3,target:Vector3):Telegraph{
  const {name,opening,answer,offset,interval}=OVERPRESSURES[arena];
  const axis=target.clone().sub(origin).setY(0).normalize(),side=new Vector3(axis.z,0,-axis.x);
  const make=(pattern:Pattern):Species=>({name,rank:'warden',moves:[{name,pattern},{name,pattern},{name,pattern}]});
  const first=prepareAttack(make(opening),3,1,origin,target);
  const next=prepareAttack(make(answer),3,1,origin,target.clone().addScaledVector(side,offset));
  const gap=first.beats[first.beats.length-1].delay+interval;
  first.beats.push(...next.beats.map(beat=>({...beat,delay:beat.delay+gap})));
  first.damage=14+arena*.25;first.windup=1.36;first.rest=2.06;return first;
}
