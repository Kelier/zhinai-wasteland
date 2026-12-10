import { ARSENAL } from '../loadout/arsenal';

export const GODS = [
  { name:'折镜灵缇', mark:'折', color:'#a8ecdf', domain:'弹道' },
  { name:'逐日惠比特', mark:'逐', color:'#f7ca73', domain:'疾行' },
  { name:'守井獒', mark:'守', color:'#a8cd91', domain:'生存' },
  { name:'牵星猎犬', mark:'牵', color:'#b5b6fc', domain:'钩索' },
  { name:'炉心杜宾', mark:'炉', color:'#ff9d78', domain:'兵装' },
  { name:'渡潮水犬', mark:'渡', color:'#83d1f5', domain:'五行' },
] as const;
export type Pulse = 'pressure'|'conduit'|'frost'|'draw';
export interface Boon {id:string; name:string; god:number; text:string; brief:string; type:'gift'|'weapon'|'duo'; requires?:readonly string[]; weapon?:string; pulse?:Pulse; amount?:number; cadence?:number;}
type GiftRow = [string,string,number,string,string];
const GIFTS:GiftRow[] = [
  ['facets','镜背复写',0,'反弹确实碰到墙后，额外折出两束短弹，各保留折返弹的 40% 威力，最多飞行 9 米。','撞墙反弹 → 2 束短弹 · 各 40%'],
  ['returnStep','逆流爪印',1,'闪避擦过一次有效攻击时，脚下留下水相寒纹，令身边敌人减速 1.4 秒。','擦身闪避 → 周围减速 1.4 秒'],
  ['etching','出鞘蘸印',4,'武器闪击打中没有有效印记的目标时，用刃具本身的元素给它上印。可接另一相枪弹。','闪击未标记目标 → 刃具上印'],
  ['fixative','潮墨定色',5,'双枪合成反应后，保留后一枪的元素印记四秒。立刻接近战还可再引爆一次。','双枪反应 → 后一相印记保留 4 秒'],
  ['fan','三岔航线',0,'每次射击增加左右两道分弹，各造成基础伤害的 42%。','开火 → 额外 2 束 · 各 42%'],
  ['reach','远岸回信',0,'所有枪械的有效射程延长 45%。','枪械射程 +45%'],
  ['pierce','穿孔底片',0,'子弹多穿一名敌人，每穿过一名保留 74% 伤害。穿甲枪可连击三名。','多穿透 1 名 · 穿后保留 74%'],
  ['focus','静线',0,'枪口散布收紧 45%，直击伤害提高 15%。','散布 −45% · 直击 +15%'],
  ['stride','顺风爪',1,'地面步行与奔跑速度提高 24%。','地面移动速度 +24%'],
  ['dash','偷走一秒',1,'闪避冷却缩短 36%。','闪避冷却 −36%'],
  ['wake','雷爪折返',1,'闪避起步激起电弧，对近处一个敌人造成 24 伤害。','闪避起步 → 近敌电弧 24'],
  ['ambush','逆风拔刀',1,'闪避后 2 秒内的第一次近战命中伤害提高 85%。','闪避后 2 秒内 → 首次近战 +85%'],
  ['heart','备用心室',2,'生命上限增加 40，领取时补回新增的生命。','生命上限 +40 · 立即回复 40'],
  ['shell','碳化外壳',2,'所有受到的伤害降低 22%。','受到伤害 −22%'],
  ['ward','瓶壁偏振',2,'护盾上限增加 32，闪避恢复 6 护盾。','护盾上限 +32 · 闪避回盾 6'],
  ['siphon','盐水输血',2,'每击倒一个有赏金的敌人恢复 4 生命。','击倒赏金敌人 → 回复 4 生命'],
  ['winch','快拆绞盘',3,'钩索冷却缩短 45%，地表牵引速度提高 30%。','钩索冷却 −45% · 地表牵引速度 +30%'],
  ['haul','逆向牵引',3,'抵达钩点时，把附近一名普通敌人拉向自己。','抵达钩点 → 拉近 1 名普通敌人'],
  ['crater','锚点落雷',3,'抵达钩点时释放近距离冲击波，造成 42 伤害。','抵达钩点 → 范围冲击 42'],
  ['tether','带电缆线',3,'抛出钩索时，钩点附近一名敌人受到 36 电弧伤害。','抛钩 → 钩点电弧 36'],
  ['sweep','潮刃横扫',5,'近战触及距离增加 38%，攻击角度扩大，并可多击中两名敌人。','近战触及 +38% · 扇面扩大 · 多击 2 名'],
  ['relay','枪刃接驳',4,'近战命中后 3 秒内，下一枪的直击伤害提高 65%。','近战命中后 3 秒内 → 下一枪直击 +65%'],
  ['salvo','异膛接力',4,'两种枪在 3 秒内交替开火时，后一枪命中激起 30 点范围爆破。','3 秒内交替开火 → 命中爆破 30'],
  ['tempo','双簧击针',4,'枪械射速提高 22%。','枪械射速 +22%'],
  ['frost','落潮盐霜',5,'枪弹命中使目标减速 1.8 秒，并向地脉注入水相。','枪弹命中 → 减速 1.8 秒 · 注水'],
  ['ember','炽木刀油',4,'每次挥击首次命中向地脉注入火相，并引爆 16 点范围余烬。','每刀首次命中 → 余烬 16 · 注火'],
  ['vine','根系捕网',5,'钩点注入木相，冻结附近敌人步态 2.4 秒。','钩点注木 → 附近敌人定身 2.4 秒'],
  ['iron','磁化底火',5,'每第三次射击首次命中时注入金相，并向邻敌放出 26 点电弧。','每第三枪首次命中 → 邻敌电弧 26 · 注金'],
];
const DUOS:[string,string,number,string,string,string,string][] = [
  ['glassWake','碎镜返潮',0,'facets','returnStep','消耗擦身回响的枪弹第一次撞墙反弹时，在墙边释放 42 点冲击并展开碎镜光翼。','擦身回响弹首次撞墙 → 震波 42'],
  ['palimpsest','双印覆潮',4,'etching','fixative','武器闪击引爆有效元素印记时，叠加 44 点近域冲击，在命中处盖下两重旋转光印。','闪击引爆印记 → 近域冲击 44'],
  ['storm','万线风暴',0,'fan','iron','分弹枪每第三枪命中后再放出 58 点电弧，并在命中处爆开磁环。','分弹每第三枪命中 → 电弧 58'],
  ['steam','沸海',5,'frost','ember','近战击中带有减速的敌人时汽化盐霜，爆发 76 点范围伤害。','近战击中减速敌人 → 汽爆 76'],
  ['fault','坠星断层',3,'crater','sweep','钩索落地释放三道扩散光环与 95 点范围冲击。','钩索落地 → 三环冲击 95'],
  ['comet','彗尾',1,'wake','salvo','交替枪击触发爆破时，同时引发 62 点电弧。','交替枪击爆破 → 电弧 62'],
  ['aegis','不落的灯',2,'ward','dash','闪避时再恢复 12 护盾，同时放出 28 点近身冲击。','闪避 → 额外回盾 12 · 冲击 28'],
  ['harpoon','捕鲸信号',4,'relay','haul','刀后接枪命中时将敌人拉近，并在命中处释放 70 点冲击。','刀后接枪命中 → 牵引 · 冲击 70'],
];
type SignatureRow=[string,Pulse,number,number];
const SIGNATURES:SignatureRow[]=[
 ['跳塞','conduit',26,3],['退潮回声','pressure',28,3],['穿甲冷铆','frost',2.6,2],['双簧聚束','draw',3.4,3],['海缆闪络','conduit',42,3],['浮冰破片','pressure',31,3],
 ['盐锅沸点','pressure',46,2],['飞轮过载','conduit',45,6],['静脉冷缩','frost',3.8,2],['涌浪弹托','pressure',34,2],['熔断回路','conduit',55,2],['低压钟鸣','draw',4.8,2],
 ['霜火交击','pressure',48,2],['分流泄放','conduit',58,2],['深锚回收','draw',6,1],['潮叉霜笼','frost',3.5,2],['碎晶爆震','pressure',46,3],['晨线闪爆','conduit',83,2],
 ['跳火触头','conduit',31,2],['回港暗流','draw',3.7,2],['棘轮崩解','pressure',45,2],['倒钩凝霜','frost',2.5,1],['弯月放电','conduit',36,2],['接地回响','pressure',39,2],
 ['盐晶回刃','pressure',47,2],['锤底沉雷','pressure',64,2],['缠根收网','draw',5.2,1],['冷礁跃弧','conduit',53,2],['灼印牵引','draw',5.5,2],['断浪冰葬','frost',4,1],
];
const PULSE_TEXT:Record<Pulse,string>={pressure:'范围爆破',conduit:'邻敌电弧',frost:'范围减速',draw:'牵引一名邻敌'};
export const BOONS:readonly Boon[]=[
 ...GIFTS.map(([id,name,god,text,brief]):Boon=>({id,name,god,text,brief,type:'gift'})),
 ...DUOS.map(([id,name,god,a,b,text,brief]):Boon=>({id,name,god,text,brief,type:'duo',requires:[a,b]})),
 ...ARSENAL.map((weapon,index):Boon=>{
   const [name,pulse,amount,cadence]=SIGNATURES[index]!;
   const value=pulse==='frost'?amount+' 秒':pulse==='draw'?'牵引强度 '+amount:amount+' 点';
   return {id:'arm/'+weapon.id,name,god:4,type:'weapon',weapon:weapon.id,pulse,amount,cadence,
     brief:weapon.name+' · 每 '+cadence+' 次命中 → '+PULSE_TEXT[pulse]+' '+value,
     text:'获得并装备'+weapon.name+'。每 '+cadence+' 次有效攻击命中，触发'+PULSE_TEXT[pulse]+'（'+value+'）。'};
 }),
];
export const BOON_BY_ID=new Map(BOONS.map(boon=>[boon.id,boon]));
/** 找出当前组合已满足条件的双神祝福。 */
export function eligibleDuos(owned:readonly string[]):readonly Boon[]{
 return BOONS.filter(boon=>boon.requires?.every(id=>owned.includes(id))&&!owned.includes(boon.id));
}

export const DUO_BOONS=BOONS.filter(card=>card.type==='duo');

/** 显示候选签能推进的合签，已完成的路线不再占据选签提示。 */
export function branchesFor(id:string,owned:readonly string[]):Boon[]{
 return DUO_BOONS.filter(duo=>duo.requires?.includes(id)&&!owned.includes(duo.id));
}

export interface Mastery{title:string;effect:Pulse|'hook'|'heal'|'shield';amount:number;text:string}
export const MASTERIES:Record<string,Mastery>={
 glassWake:{title:'折光回填',effect:'shield',amount:8,text:'擦身弹撞墙触发碎镜时，恢复 8 护盾。'},
 palimpsest:{title:'覆印倒卷',effect:'draw',amount:3.2,text:'闪击引爆双印时，把附近一名轻敌拉向自己。'},
 storm:{title:'磁芯过载',effect:'pressure',amount:24,text:'每次引爆万线风暴时，命中点追加 24 点范围震波。'},
 steam:{title:'盐雾回凝',effect:'frost',amount:1.5,text:'汽化后附近敌人重新减速 1.5 秒，可衔接下一次挥击。'},
 fault:{title:'回收绞盘',effect:'hook',amount:.55,text:'钩索落地引发断层时，返还 0.55 秒钩索冷却。'},
 comet:{title:'追星分流',effect:'conduit',amount:31,text:'交替枪击引出彗尾时，命中点再释放一道 31 点电弧。'},
 aegis:{title:'余灯续命',effect:'heal',amount:4,text:'闪避点亮护灯时，额外回复 4 生命。'},
 harpoon:{title:'压舱霜锁',effect:'frost',amount:2,text:'刀后接枪收缆时，命中点周围的敌人减速 2 秒。'},
};
