import { PHASES,type Phase } from './ordnance';
import type { EffectId } from '../loadout/skills';

export type Motif='arc'|'bloom'|'geyser'|'flare'|'fault';
export interface Reaction {name:string;motif:Motif;radius:number;damage:number;control:number;phases:readonly Phase[];major:boolean;}
export interface Charge {second:Phase|null;until:number;coolUntil:number;}
export const WINDOW=5;
export const FIELD_COOLDOWN=10;
export const CIRCUIT_PHASE:Partial<Record<EffectId,Phase>>={pressure:'fire',conduit:'metal',frost:'water',draw:'wood',shield:'earth'};
const PAIRS:readonly [Phase,Phase,string,Motif,number,number,number][]=[
 ['metal','water','潮汐导电','arc',6.6,52,.3],['wood','fire','引藤燎原','flare',5.6,58,0],
 ['wood','water','潮生缠根','bloom',5.9,30,2.1],['fire','earth','熔岩地裂','fault',5.4,68,.3],
 ['earth','metal','晶簇弹射','arc',6,56,.2],['fire','water','骤沸喷泉','geyser',5.8,55,.7],
 ['metal','wood','磁剪飞叶','bloom',5.6,47,1.1],['water','earth','流沙涡井','geyser',6.1,37,1.5],
 ['fire','metal','熔轨流星','flare',6.2,62,0],['earth','wood','裂岩根网','fault',5.7,40,1.65],
];
const MAJORS:readonly [Phase,Phase,Phase,string,Motif,number,number,number][]=[
 ['wood','fire','water','沸海花火','geyser',12,185,1.35],['metal','water','earth','引雷潮狱','arc',13,202,.85],
 ['wood','earth','fire','赤根地葬','fault',11.5,218,.9],['fire','metal','earth','熔星坠阵','flare',12.5,226,.35],
 ['metal','water','wood','天河织网','bloom',13,168,2.7],['metal','wood','fire','金叶火雨','flare',12.4,195,.72],
 ['wood','water','earth','万根潮生','bloom',12.6,170,3],['metal','wood','earth','裂晶剑林','fault',12.2,208,1.1],
 ['metal','water','fire','暴雨电冠','arc',13.4,196,1.1],['water','fire','earth','地心沸潮','geyser',12.8,212,1],
];
/** 只按参与元素选配方，换装与技能触发顺序不影响结果。 */
function key(phases:readonly Phase[]):string{return [...phases].sort().join('+');}
const RECIPES=new Map<string,Reaction>();
for(const [a,b,name,motif,radius,damage,control] of PAIRS)RECIPES.set(key([a,b]),{name,motif,radius,damage,control,phases:[a,b],major:false});
for(const [a,b,c,name,motif,radius,damage,control] of MAJORS)RECIPES.set(key([a,b,c]),{name,motif,radius,damage,control,phases:[a,b,c],major:true});
export const FIELD_RECIPES:readonly Reaction[]=Array.from(RECIPES.values());
/** 按有效期限接续两相或三相，重复同元素不能延长窗口或反复计伤。 */
export function infuse(base:Phase,state:Charge,incoming:Phase,now:number):Reaction|null{
  if(now>=state.until)state.second=null;
  if(now<state.coolUntil||incoming===base||incoming===state.second)return null;
  const phases=state.second?[base,state.second,incoming]:[base,incoming];
  const reaction=RECIPES.get(key(phases))!;
  if(reaction.major){state.coolUntil=now+FIELD_COOLDOWN;state.second=null;state.until=0;}
  else{state.second=incoming;state.until=now+WINDOW;}
  return reaction;
}
/** 内圈全额，外圈平滑衰减，越过外缘后无伤害。 */
export function fieldDamage(reaction:Reaction,distance:number):number{
  if(distance>=reaction.radius)return 0;
  return Math.round(reaction.damage*(1-.57*Math.max(0,(distance/reaction.radius-.27)/.73)));
}
/** 将参与元素转换成现场及武器档案使用的短标签。 */
export function phaseLabel(phases:readonly Phase[]):string{return phases.map(phase=>PHASES[phase].name).join(' × ');}

/** 查找双枪击中同一目标时借用的两相配方。 */
export function pairFor(first:Phase,second:Phase):Reaction|undefined{return RECIPES.get(key([first,second]));}
