import {CHAMBERS} from '../combat/ballistics';
import {HAND_FORMS} from '../combat/counterplay';
import { WEAPONS } from '../rules';

export type FireMode='standard'|'fan'|'pierce'|'pulse'|'frost'|'arc';
export type WeaponArt='carbine'|'pistol'|'repeater'|'lance'|'scatter'|'launcher'|'beam'|'blade'|'sabre'|'maul'|'hook'|'gauntlet';

interface WeaponBase { id:string; name:string; art:WeaponArt; rank:number; price:number; tint:number; summary:string; }
export interface Gun extends WeaponBase {
  slot:'primary'|'special'; mode:FireMode; capacity:number; rate:number; damage:number; pellets:number; range:number; spread:number; reload:number;
}
export interface HandWeapon extends WeaponBase {
  slot:'melee'; form:'edge'|'heavy'|'pull'|'shock'|'frost'; reach:number; power:number; tempo:number; cleave:number;
}
export type WeaponSpec=Gun|HandWeapon;
export type Loadout={ primary:string; special:string; melee:string; owned:string[] };

type GunData=[string,string,Gun['slot'],WeaponArt,FireMode,number,number,number,number,number,number,number,number,number,number,string];
type HandData=[string,string,WeaponArt,HandWeapon['form'],number,number,number,number,number,number,number,string];

/** 将作者为各武器写下的数值应用于实际弹仓、射线与反馈。 */
function gun(data:GunData):Gun {
  const [id,name,slot,art,mode,rank,price,capacity,rate,damage,pellets,range,spread,reload,tint,summary]=data;
  return {id,name,slot,art,mode,rank,price,capacity,rate,damage,pellets,range,spread,reload,tint,summary};
}

/** 近战的动作、触达、伤害范围和击中附加效果共享同一份定义。 */
function hand(data:HandData):HandWeapon{
  const [id,name,art,form,rank,price,reach,power,tempo,cleave,tint,summary]=data;
  return {id,name,art,form,slot:'melee',rank,price,reach,power,tempo,cleave,tint,summary};
}

const GUNS:readonly Gun[]=[
  {...WEAPONS[0],id:'fizz',slot:'primary',art:'carbine',mode:'standard',rank:0,price:0},
  gun(['deckhand','甲板手枪','primary','pistol','standard',0,7,11,5.1,18,1,48,.010,.68,0xe2d39a,'敏捷的近中距离副握手枪，空仓恢复很快。']),
  gun(['riveter','长嘴铆钉机','primary','lance','pierce',1,11,14,3.6,23,1,72,.006,1.16,0xf4aa74,'细长弹道可穿过一台机体，再命中其后的敌人。']),
  gun(['splitter','双簧连射机','primary','repeater','fan',1,12,32,6.4,7,2,46,.026,1.13,0xf8be76,'每发分成两束。按住开火按短、长间隔交替击发，适合贴身扫过两个目标。']),
  gun(['coil','纤线导流器','primary','beam','arc',2,15,20,5.9,13,1,54,.014,1.06,0x83e6cd,'命中附近两台机器时，细电弧自动寻找另一台。']),
  gun(['floe','薄冰步枪','primary','carbine','frost',2,15,19,5.0,14,1,68,.012,1.12,0x97d6f7,'命中造成短暂减速，使高速机体更容易追踪。']),
  gun(['brackish','盐池点火器','primary','launcher','pulse',3,20,9,2.2,24,1,38,.013,1.24,0xff9d62,'每发在撞击处释放小范围压力，适合拥挤舱口。']),
  gun(['tug','拖船连射机','primary','repeater','standard',3,18,44,10.5,8,1,59,.028,1.33,0xe8ad64,'飞轮从每秒 4.8 发起转，连续第八发达到每秒 12.85 发。松开约半秒会重新起转。']),
  gun(['capillary','毛细管射线','primary','beam','pierce',4,24,12,3.8,22,1,79,.004,1.26,0xf3a3bc,'窄型高精度射线，排成一列的敌人会同时受击。']),
  {...WEAPONS[1],id:'soda',slot:'special',art:'scatter',mode:'fan',rank:0,price:0},
  gun(['cutter-round','断钢单发炮','special','lance','pierce',1,13,5,1.4,51,1,71,.007,1.45,0xf1c77b,'重型穿透弹对装甲造成稳定伤害。']),
  gun(['foam-bell','泡沫钟炮','special','launcher','pulse',1,14,4,1.05,48,1,30,.016,1.53,0xf6b295,'压力团在命中机体处扩散，泡沫将周围机体减速 1.6 秒。']),
  gun(['cold-flare','冷焰三连','special','scatter','frost',2,15,7,1.82,18,3,34,.091,1.45,0x9bc4ef,'三道冷束冻结移动节奏，横排覆盖近距离通道。']),
  gun(['short-circuit','断路电容枪','special','beam','arc',2,17,8,2.1,33,1,45,.019,1.47,0xa8ebaa,'低频重电弧跨越相邻机体。']),
  gun(['anchor-bolt','抛锚钉炮','special','launcher','pierce',3,20,3,.91,84,1,62,.006,1.77,0xecaf68,'重锚穿透前排，命中附带 2.4 秒制动。每发都将身体向后推 0.37 米。']),
  gun(['tidefork','潮汐叉炮','special','scatter','pulse',3,21,5,1.18,25,3,31,.065,1.68,0xf1bb74,'三束短程高压弹在命中点溅射。']),
  gun(['glass-saw','玻屑切割炮','special','repeater','fan',4,23,10,2.36,13,5,21,.107,1.71,0xc5e5be,'密集短锥压制，适合贴身转火。']),
  gun(['daybreak','破晓储压炮','special','beam','pulse',4,28,3,.82,89,1,43,.009,1.88,0xffd0a4,'停火满 1.75 秒，下一发直击伤害提高 55%。仓内还有弹药时也能等候储压。']),
];
const HANDS:readonly HandWeapon[]=[
  hand(['shock-tool','驿站节鞭','gauntlet','edge',0,0,2.85,45,1,3,0xa0edd5,'轻便的近战工具，可以稳定接上三段连击。']),
  hand(['quay-knife','燕纹短剑','blade','edge',0,7,2.47,40,.78,2,0xc7e5d0,'贴身回收快，适合闪避后补一次斩击。']),
  hand(['ratchet','铜瓣骨朵','maul','heavy',0,8,2.69,56,1.19,3,0xf2b67a,'重击能够更明显地打断普通机体。']),
  hand(['fishing-hook','回潮铜戈','hook','pull',1,11,3.34,41,.94,2,0xe8be89,'钩击可将轻型机器拉到下一击范围。']),
  hand(['sickle','柳叶潮刀','sabre','edge',1,12,3.23,45,.93,5,0xbedb83,'弯刃横扫身前，可同时命中贴近的目标。']),
  hand(['ground-rod','接地方锏','gauntlet','shock',1,13,2.83,49,1.07,3,0x89e9bf,'打中机器后电弧会跳到附近无遮挡的机体。']),
  hand(['brine-saw','霜缨长枪','blade','frost',2,15,2.91,46,.91,3,0x96d4ff,'前刺凝霜，受击目标会短暂制动。']),
  hand(['slug-hammer','窑心瓜锤','maul','heavy',2,17,3.05,68,1.29,4,0xe49a64,'较长的蓄势换取更高伤害和打断。']),
  hand(['kelp-pole','绞潮长戟','hook','pull',3,20,3.66,54,1.10,3,0xb2d998,'戟侧的钩援能把远一些的轻型单位拽回近身。']),
  hand(['lithic-blade','冷礁牛尾刀','sabre','frost',3,20,3.47,55,1.02,4,0xa0c4f3,'大幅扫过身前，留出更久的控场窗口。']),
  hand(['heat-stamp','烙印短棍','gauntlet','shock',4,22,2.72,65,.90,2,0xffb37c,'高速单目标猛击，制造短距火花和电弧。']),
  hand(['tidebreaker','断浪长钺','sabre','heavy',4,27,3.71,73,1.32,5,0xf5c78e,'宽广的下劈命中多台机体，有明显的蓄势。']),
];
export const ARSENAL:readonly WeaponSpec[]=[...GUNS.map(gun=>({...gun,summary:gun.summary+' '+CHAMBERS[gun.id].detail})),
  ...HANDS.map(hand=>({...hand,summary:hand.summary+' 闪避后接近战可使出「'+HAND_FORMS[hand.id].title+'」。'}))];
const LOOKUP=new Map(ARSENAL.map(item=>[item.id,item]));
export const STARTING_LOADOUT:Loadout={primary:'fizz',special:'soda',melee:'shock-tool',owned:['fizz','soda','shock-tool']};

/** 从装备档案获取已知武器。 */
export function weaponSpec(id:string):WeaponSpec|undefined{return LOOKUP.get(id);}

/** 兼容老存档的三格装备并约束已拥有的索引。 */
export function restoreLoadout(value?:Loadout):Loadout{
  const owned=Array.from(new Set([...STARTING_LOADOUT.owned,...(value?.owned??[]).filter(id=>LOOKUP.has(id))]));
  const slot=(key:WeaponSpec['slot'])=>{
    const id=value?.[key];
    return id&&owned.includes(id)&&LOOKUP.get(id)?.slot===key?id:STARTING_LOADOUT[key];
  };
  return {primary:slot('primary'),special:slot('special'),melee:slot('melee'),owned};
}

/** 武器槽决定备弹来源，装备档案决定弹道和动作。 */
export function getGun(loadout:Loadout,index:0|1):Gun {
  return LOOKUP.get(index===0?loadout.primary:loadout.special) as Gun;
}

/** 地下与地表使用同一近战装备记录。 */
export function getHandWeapon(loadout:Loadout):HandWeapon{return LOOKUP.get(loadout.melee) as HandWeapon;}
