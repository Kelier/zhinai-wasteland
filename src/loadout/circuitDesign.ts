import {waitsForContact,type EffectId,type Skill,type Trigger} from './skills';

/** 主色对应效果轮廓，触发印章单独着色；数值由技能表提供。 */
export const EFFECT_DESIGN={
 pressure:{label:'震波',color:'#ffa774',ink:0xff945a,foil:0xffe2a1,target:'周围敌人',summary:'震波从触发点向外扩散，对范围内的其他敌人造成伤害。'},
 conduit:{label:'跳电',color:'#9eead2',ink:0x78e3bd,foil:0xf9f2b8,target:'一名邻敌',summary:'从触发点放出折线电弧，击中一名无遮挡的邻敌。'},
 frost:{label:'减速',color:'#9cdbff',ink:0x88cdff,foil:0xdbfffa,target:'附近敌群',summary:'冰晶在触发点结开，使范围内的敌人减速。'},
 draw:{label:'牵引',color:'#d7b0f3',ink:0xc799e9,foil:0xf2debd,target:'一名轻敌',summary:'钩缆抓住附近一名轻型敌人，朝奶蛙所在位置收紧。'},
 shield:{label:'充盾',color:'#8fdfcc',ink:0x72ddc4,foil:0xcbf4da,target:'自身护盾',summary:'护片在奶蛙身外闭合，立即补充护盾，最多回到护盾上限。'},
 repair:{label:'回血',color:'#f3b3aa',ink:0xf19790,foil:0xffe0bb,target:'自身生命',summary:'修复脉冲回到奶蛙身上，立即回复失去的生命。'},
 overdrive:{label:'增伤',color:'#ffac76',ink:0xff9154,foil:0xffde85,target:'自身火力',summary:'压阀短时增压，强化持续时间内的武器伤害。'},
 stride:{label:'移速',color:'#a5e3a5',ink:0x94da89,foil:0xe2f6b9,target:'自身移动',summary:'推进尾迹从脚边掠过，短时间提高移动速度。'},
 reserve:{label:'备弹',color:'#efcc82',ink:0xedbc68,foil:0xffe9a8,target:'特种备弹',summary:'弹壳落入特种武器的备用弹仓，补给受携带上限限制。'},
 recycle:{label:'快装',color:'#8ed9e0',ink:0x6ccdd7,foil:0xf5d89d,target:'自身装填',summary:'供弹轮加快转动，在有效时间内开始换弹可缩短装填。'},
 reset:{label:'回闪',color:'#b9baff',ink:0xa6a2ef,foil:0xe0f0ff,target:'自身闪避',summary:'回拨闪避计时，使下一次闪避更早可用。'},
} as const satisfies Record<EffectId,{label:string;color:string;ink:number;foil:number;target:string;summary:string}>;

export const TRIGGER_MARKS:Record<Trigger,string>={hit:'枪弹命中',critical:'击中弱点',melee:'刀刃命中',kill:'击毁敌人',reload:'完成装填',dash:'发动闪避',hurt:'承受伤害',secure:'回收目标'};

/** 详情与对照栏显示在当前引擎实际兑现的数值和单位。 */
export function circuitValue(skill:Skill,deep:boolean):string{
 if(skill.effect==='reset')return deep?'+'+Math.round(skill.amount*31)+'% 耐力':'闪避冷却 −'+skill.amount+' 秒';
 if(skill.effect==='overdrive')return '伤害 +22% · '+skill.amount+' 秒';
 if(skill.effect==='stride')return '移速 +28% · '+skill.amount+' 秒';
 if(skill.effect==='recycle')return '装填时间 −34% · '+skill.amount+' 秒';
 if(skill.effect==='draw')return '牵引强度 '+skill.amount;
 return skill.amount+' '+skill.unit;
}

/** 预充类回路同时说明领签与实际释放这两个时间点。 */
export function circuitTrigger(skill:Skill):string{
 return waitsForContact(skill)?'回收后首次命中':TRIGGER_MARKS[skill.trigger];
}
