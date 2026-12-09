export type Trigger='hit'|'critical'|'melee'|'kill'|'reload'|'dash'|'hurt'|'secure';
export type EffectId='pressure'|'conduit'|'frost'|'draw'|'shield'|'repair'|'overdrive'|'stride'|'reserve'|'recycle'|'reset';

export const SKILL_FAMILIES=[
  {id:'hit',name:'火力',trigger:'远程命中',tone:'#f5b674',delay:7,power:.86,names:['膛压外泄','送电弹芯','冷却弹头','钩射弹簧','蓝色弹衣','弹回缓释','气压上调','轻步节拍','底仓回流','快退弹簧','冲刺耦接']},
  {id:'critical',name:'弱点',trigger:'远程暴击',tone:'#f7c881',delay:6,power:1.15,names:['共振凿口','高位电离','低温裂隙','内卷弹坑','背压护罩','精调回收','精确加压','侧向脱离','回扣药筒','磁轨回收','断口起跑']},
  {id:'melee',name:'刀工',trigger:'近战命中',tone:'#a6dfbd',delay:6,power:1,names:['踏板震荡','跳火刀背','冷凝刃光','回勾刃','护手薄甲','刃油回路','重刃鼓压','尾步收刀','刀柄储弹','倒手快取','劈后回步']},
  {id:'kill',name:'回收',trigger:'击毁机体',tone:'#ebd699',delay:8,power:1.22,names:['废芯爆裂','余电归流','冷却漏液','回收磁爪','拆出甲片','维修罐封','清场供气','拆机疾行','拆出备弹','空壳快装','卸压再行']},
  {id:'reload',name:'装填',trigger:'完成换弹',tone:'#c9d9b5',delay:9,power:.98,names:['卸壳爆压','弹槽搭桥','冷瓶开闸','簧盒牵引','弹仓暂盾','润滑补液','压阀待启','换手短跑','副仓回补','清膛提速','下仓回气']},
  {id:'dash',name:'机动',trigger:'发动闪避',tone:'#88e1d2',delay:8,power:1.08,names:['滑步扬压','滑轨带电','冷潮残迹','贴地回流','气泡身法','回身解压','顺势助推','长浪短跑','奔走拾弹','跃步快装','闪避回响']},
  {id:'hurt',name:'应急',trigger:'实际受击',tone:'#f09577',delay:11,power:1.22,names:['背罐泄压','反向电弧','闭阀结冰','退震反抓','应急薄盾','自封补液','伤后增压','脱身短跑','应急弹盒','自动快取','防撞复位']},
  {id:'secure',name:'远征',trigger:'封存原料、完成地下目标或打开货箱',tone:'#f5cc83',delay:0,power:1.48,names:['礼炮余震','站台送电','清场放冷','空舱回流','交割护甲','保温补给','回收满压','航道提速','通行补弹','装配回馈','双向过闸']},
] as const satisfies readonly {id:Trigger;name:string;trigger:string;tone:string;delay:number;power:number;names:readonly string[]}[];

const EFFECTS:readonly {id:EffectId;name:string;base:number;unit:string}[]=[
  {id:'pressure',name:'冲击震波',base:18,unit:'范围伤害'},
  {id:'conduit',name:'跳向附近敌人的电弧',base:23,unit:'电弧伤害'},
  {id:'frost',name:'冷凝控场',base:1.05,unit:'秒减速'},
  {id:'draw',name:'拉回轻型机体',base:2.4,unit:'米牵引'},
  {id:'shield',name:'快速充盾',base:17,unit:'点护盾'},
  {id:'repair',name:'自修复',base:12,unit:'点生命'},
  {id:'overdrive',name:'临时压缩火力',base:3.4,unit:'秒伤害 +22%'},
  {id:'stride',name:'临时加速',base:3.8,unit:'秒移速 +28%'},
  {id:'reserve',name:'回收特种弹药',base:5,unit:'发备弹'},
  {id:'recycle',name:'弹簧加速',base:4.4,unit:'秒换弹 −34%'},
  {id:'reset',name:'缩短闪避冷却',base:.68,unit:'秒冷却'},
];

export interface Skill {id:string;name:string;trigger:Trigger; effect:EffectId;effectName:string;amount:number;unit:string;cost:number;cooldown:number;}
export interface SkillRecord {known:string[];active:string[];credits:number;ready?:string[];}

/** 每个节点将独立触发条件和具体效果绑定，数值为运行时的唯一来源。 */
export const SKILLS:readonly Skill[]=SKILL_FAMILIES.flatMap(family=>EFFECTS.map((effect,index)=>({
  id:family.id+'-'+effect.id,name:family.names[index]!,trigger:family.id,effect:effect.id,effectName:effect.name,
  amount:Number((family.power*effect.base).toFixed(effect.id!=='reserve'&&effect.base<6?1:0)),unit:effect.unit,cost:index%4===0?1:2,
  cooldown:family.delay===0?0:family.delay+(index%3),
})));
const FIELD_EFFECTS:ReadonlySet<EffectId>=new Set(['pressure','conduit','frost','draw']);

/** 签收后的进攻回路等到第一次实际命中再放电。 */
export function waitsForContact(skill:Skill):boolean{return skill.trigger==='secure'&&FIELD_EFFECTS.has(skill.effect);}

const LOOKUP=new Map(SKILLS.map(item=>[item.id,item]));
export const ACTIVE_SKILL_SLOTS=3;

/** 复用档案中已有的技能定义。 */
export function skillSpec(id:string):Skill|undefined{return LOOKUP.get(id);}

/** 拒绝未知节点和超出同时装配槽位的旧数据。 */
export function restoreSkills(record?:SkillRecord):SkillRecord{
  const known=Array.from(new Set((record?.known??[]).filter(id=>LOOKUP.has(id))));
  const active=Array.from(new Set((record?.active??[]).filter(id=>known.includes(id)))).slice(0,ACTIVE_SKILL_SLOTS);
  const credits=Math.max(0,Math.floor(record?.credits??0));
  const ready=Array.from(new Set((record?.ready??[]).filter(id=>active.includes(id))));
  return {known,active,credits,ready};
}
