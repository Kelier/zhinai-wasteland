import { groundPoint, REGION_SEAMS, relocateZ, PROVINCES } from './island/regions';
import { readLedger } from './blessings/ledger';
import { ZONES, type Point, type UpgradeId } from './rules';

import type { Loadout } from './loadout/arsenal';
import type { SkillRecord } from './loadout/skills';

const DESCENT_KEY='onlydog-worldlab-trial-v1';
export const EXPEDITION_SEED='极昼-2707';
export const WORLDLAB_ENTRY:Point=groundPoint(7,[0,-27]);
export const SYNTHESIS_BAY:Point=groundPoint(7,[0,-34]);
export const WRECK_CACHE:Point=[6.8,1.45,relocateZ(55.4,1)];
export const ISLAND_GATES=[...REGION_SEAMS,groundPoint(7,[0,-30.7])[2]];
export const LAB_GATE=ISLAND_GATES.length-1;
export const ZONE_REWARDS=[
  {id:'reload',salvage:4},
  {id:'arc',salvage:6},
  {id:'guard',salvage:8},
  {id:'dash',salvage:10},
  {id:'damage',salvage:12},{id:'rate',salvage:12},{id:'shield',salvage:14},{id:'heal',salvage:18},
] as const satisfies readonly {id:UpgradeId;salvage:number}[];

export const WORKSHOP_OFFERS=[
  {id:'rate',cost:9},
  {id:'dash',cost:10},
  {id:'shield',cost:12},
  {id:'heal',cost:8},
] as const satisfies readonly {id:UpgradeId;cost:number}[];
export const WORKSHOP_POINTS:readonly Point[]=ISLAND_GATES.slice(0,-1).map(z=>[-3.8,0,z+2]);

/** 只接受按路线顺序封存的样本，以免损坏的存档跳过守卫或提早解锁调制。 */
export function restoreRecipe(materials:unknown,finished:unknown):{stage:number;ready:boolean;complete:boolean}|null{
  if(!Array.isArray(materials)||materials.length>ZONES.length||!materials.every((id,i)=>id===ZONES[i].specimen))return null;
  const ready=materials.length===ZONES.length;
  return {stage:Math.min(materials.length,ZONES.length-1),ready,complete:ready&&finished===true};
}

export interface DescentRecord {
  practiceFloor?:number;practiceGrade?:import('./rules').Grade;
  runId?:string;
  upgrades:UpgradeId[];
  salvage:number;
  loadout?:Loadout;
  skills?:SkillRecord;
  shore?: {seconds:number;kills:number;deaths:number;discoveries:number;earned?:number};
}

/** 恢复已踏入升降机的远征记录，旧版独立深井存档无法开启新战役入口。 */
export function readDescent():DescentRecord|null{
  try{
    const value=localStorage.getItem(DESCENT_KEY);
    const record=value?JSON.parse(value) as DescentRecord:null;
    const ledger=readLedger();
    if(record?.runId?record.runId!==ledger.run?.id:ledger.last&&!ledger.run)return null;
    if(record&&Array.isArray(record.upgrades)&&Number.isFinite(record.salvage)&&record.salvage>=0)return record;
  }catch{ /* 浏览器可禁用离线文件的存储。 */ }
  return null;
}

/** 在跨场景之前落盘，首次到达时不会被旧版的楼层选择覆盖。 */
export function saveDescent(record:DescentRecord|null):void{
  try{
    if(record)localStorage.setItem(DESCENT_KEY,JSON.stringify(record));
    else localStorage.removeItem(DESCENT_KEY);
  }catch{ /* 当前游玩仍保留内存远征记录。 */ }
}

/** 区域奖励和补给都只有在任务推进时才授予，避免反复退回刷取。 */
export function regionReward(stage:number,installed:readonly UpgradeId[]):UpgradeId|null{
  const preferred=ZONE_REWARDS[stage]?.id;
  if(preferred&&!installed.includes(preferred))return preferred;
  return (['dash','shield','rate','heal'] as const).find(id=>!installed.includes(id))??null;
}

/** 寻路入口、当前目标和名称使用同一份世界坐标。 */
export function islandDestination(stage:number,z:number,cleared:boolean,coreOff:boolean):{point:Point;label:string}{
  if(coreOff)return {point:SYNTHESIS_BAY,label:'可乐调制台'};
  if(cleared)return {point:ZONES[stage].sample,label:ZONES[stage].material};
  const zone=ZONES[stage]!;
  const gate=ISLAND_GATES[stage-1];
  return gate!==undefined&&z>gate+1.8
    ?{point:[0,0,gate-1.2],label:zone.name+' · 闸门'}
    :{point:groundPoint(stage,PROVINCES[stage].nodes.arena),label:zone.name};
}

/** 地下战斗按入口装备及已取得的楼层进度提升，重试不重复奖励。 */
export function depthEquipment(index:number,record:DescentRecord){
  const tier=Math.floor(index/3);
  const powered=record.upgrades.includes('damage');
  const tuning=Math.min(3,Math.floor(record.salvage/24));
  return {tier,health:100+8*tier,blade:1+(powered?.14:0)+tuning*.035+tier*.075,
    kit:2+Number(tier>=2),bladeRange:3.06+tier*.115};
}

export const ISLAND_CHECKPOINT_KEY='onlydog-recipe-campaign-v1';
export const DECK_CHECKPOINT_KEY='onlydog-worldlab-deck-v1';

/** 完成战役后可显式开启新远征，旧版独立深井记录保留。 */
export function restartExpedition():void{
  saveDescent(null);
  try{localStorage.removeItem(ISLAND_CHECKPOINT_KEY);localStorage.removeItem(DECK_CHECKPOINT_KEY);}
  catch{ /* 禁用持久化时无文件需要清除。 */ }
}
