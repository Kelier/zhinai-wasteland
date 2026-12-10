import {STARTING_LOADOUT} from '../loadout/arsenal';
import type { Grade } from '../rules';
import { BOONS, BOON_BY_ID, eligibleDuos, type Boon } from './catalog';

export const LEDGER_KEY='onlydog-sixdog-ledger-v1';
export const RESPEC_COST=12;
export const HUNT_THRESHOLD=10;
export const CONTRACTS:Record<Grade,{name:string;income:number}>={assist:{name:'寻路',income:1},normal:{name:'远征',income:1.5},pressure:{name:'死线',income:2}};
export type Seal='departure'|'hunt'|'guardian'|'material'|'respec';
export const SEALS:Record<Seal,string>={departure:'启程签',hunt:'猎获签',guardian:'守卫金签',material:'原料回执',respec:'重铸签'};
export interface Run { id:string; tracked?:string; attuned?:string; seed:number; grade:Grade; earned:number; marks:number; kills:number; guardians:number; owned:string[]; arsenal:string[]; claims:string[]; queue:Seal[]; hand:string[]; draw:number; }
export interface Ledger {balance:number; run:Run|null; last:{earned:number;kills:number;guardians:number;picks:number}|null;}
let sessionLedger:Ledger|undefined;
export type RewardKind='normal'|'heavy'|'guardian'|'boss'|'material';
/** 未开局时仅持有跨轮钱包。 */
export function emptyLedger():Ledger{return {balance:0,run:null,last:null};}
/** 恢复钱包和当前抽签，未知或残缺的远征不会恢复技能。 */
export function readLedger():Ledger{
 try{
  const raw=localStorage.getItem(LEDGER_KEY);if(!raw)return emptyLedger();
  const data=JSON.parse(raw) as Ledger;
  if(!Number.isSafeInteger(data.balance)||data.balance<0)return emptyLedger();
  const run=data.run;
  if(run){
   const unsigned=(v:number):boolean=>Number.isSafeInteger(v)&&v>=0;
   const ids=(v:string[]):boolean=>Array.isArray(v)&&v.every(id=>typeof id==='string'&&BOON_BY_ID.has(id));
   if(typeof run.id!=='string'||!Object.hasOwn(CONTRACTS,run.grade)||![run.seed,run.draw,run.kills,run.guardians,run.marks,run.earned].every(unsigned)
     ||!Array.isArray(run.claims)||!Array.isArray(run.arsenal)||!ids(run.owned)||!ids(run.hand)
     ||!Array.isArray(run.queue)||!run.queue.every(seal=>Object.hasOwn(SEALS,seal)))data.run=null;
  }
  if(data.run?.tracked&&(BOON_BY_ID.get(data.run.tracked)?.type!=='duo'||data.run.owned.includes(data.run.tracked)))delete data.run.tracked;
  if(data.run?.attuned&&(!data.run.owned.includes(data.run.attuned)||BOON_BY_ID.get(data.run.attuned)?.type!=='duo'))delete data.run.attuned;
  return data;
 }catch{return sessionLedger?structuredClone(sessionLedger):emptyLedger();}
}
/** 钱包、领取凭证和待选卡牌使用一次写入，重载不会重复发放。 */
export function storeLedger(ledger:Ledger):void{
 sessionLedger=ledger;
 try{localStorage.setItem(LEDGER_KEY,JSON.stringify(ledger));}catch{/* 禁用存储时由内存账户维持地表与深井间的转场。 */}
}
/** 建立新一轮；保留账户余额，清除上一轮的祝福。 */
export function openRun(ledger:Ledger,grade:Grade,seed:number):Run{
 const run:Run={id:seed.toString(36)+'-'+Date.now().toString(36),seed,grade,earned:0,marks:0,kills:0,guardians:0,owned:[],arsenal:[],claims:[],queue:['departure'],hand:[],draw:0};
 ledger.run=run;deal(run);return run;
}
/** 用本轮种子与签序洗牌，让当前三张卡可以精确恢复。 */
function shuffled<T>(source:readonly T[],seed:number):T[]{
 const cards=[...source];let state=seed>>>0;
 for(let i=cards.length-1;i>0;i--){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  const j=Math.floor((state/4294967296)*(i+1));
  [cards[i],cards[j]]=[cards[j]!,cards[i]!];
 }
 return cards;
}
/** 金签至少含一件兵装；符合双神条件时优先展示。普通签也可能出现兵装。 */
export function deal(run:Run):void{
 if(run.hand.length||!run.queue.length)return;
 const cards=shuffled(BOONS.filter(card=>!run.owned.includes(card.id)),run.seed+Math.imul(++run.draw,0x9e3779b9));
 const hand:Boon[]=[];
 const add=(card:Boon|undefined):void=>{if(card&&!hand.includes(card)&&hand.length<3)hand.push(card);};
 const duoIds=eligibleDuos(run.owned).map(card=>card.id);
 const kind=run.queue[0];
 const target=run.tracked?BOON_BY_ID.get(run.tracked):undefined;
 // 只对尚未发出的金签和原料回执定向。抽中的三张会原样存档。
 if(target&&(kind==='guardian'||kind==='material')){
   add(duoIds.includes(target.id)?target:cards.find(card=>target.requires?.includes(card.id)));
 }
 add(cards.find(card=>duoIds.includes(card.id)));
 if(kind==='guardian'||kind==='departure'||run.draw%3===0){
   // 启程保证看得到一件起始装备之外的新兵装，后续金签优先补图鉴。
   const ownedWeapons=new Set([...STARTING_LOADOUT.owned,...run.arsenal]);
   add(cards.find(card=>card.weapon&&!ownedWeapons.has(card.weapon))??cards.find(card=>card.type==='weapon'));
 }
 // 优先展示可接续已有神系的另一半，仍为独立的三选一。
 const links=BOONS.flatMap(card=>card.requires?.some(id=>run.owned.includes(id))?card.requires:[]);
 if(run.draw%2===0||kind==='guardian')add(cards.find(card=>links.includes(card.id)));
 for(const card of cards)if(card.type==='gift'&&!hand.some(pick=>pick.god===card.god))add(card);
 for(const card of cards)if(card.type==='gift')add(card);
 for(const card of cards)if(card.type==='weapon'||duoIds.includes(card.id))add(card);
 run.hand=shuffled(hand.map(card=>card.id),run.seed^Math.imul(run.draw,2246822519));
 if(!run.hand.length)run.queue.length=0;
}
/** 仅当前签中的卡可领取；兵装的武器本体可以留到本轮结束。 */
export function acceptBoon(run:Run,id:string):boolean{
 const card=BOON_BY_ID.get(id);
 if(!card||!run.hand.includes(id)||run.owned.includes(id)||card.requires?.some(prerequisite=>!run.owned.includes(prerequisite)))return false;
 run.owned.push(id);if(run.tracked===id)delete run.tracked;
 const weapon=BOON_BY_ID.get(id)?.weapon;
 if(weapon&&!run.arsenal.includes(weapon))run.arsenal.push(weapon);
 run.queue.shift();run.hand=[];deal(run);return true;
}
/** 同一关、同一波、同一槽位仅核销一次，召唤物不产生结算。 */
export function claimReward(ledger:Ledger,key:string,kind:RewardKind):number{
 const run=ledger.run;if(!run||!key||run.claims.includes(key))return 0;
 const base={normal:2,heavy:4,guardian:8,boss:16,material:6}[kind];
 const amount=Math.ceil(base*CONTRACTS[run.grade].income);
 run.claims.push(key);ledger.balance+=amount;run.earned+=amount;
 if(kind==='material')run.queue.push('material');
 else{
  run.kills++;
  if(kind==='boss'||kind==='guardian'){run.guardians++;run.queue.push('guardian');}
  else if(++run.marks>=HUNT_THRESHOLD){run.marks-=HUNT_THRESHOLD;run.queue.push('hunt');}
 }
 deal(run);return amount;
}
/** 按已选卡数退还相同数量的选点；尚未领取的签也保留。 */
export function respec(ledger:Ledger):boolean{
 const run=ledger.run;if(!run||!run.owned.length||ledger.balance<RESPEC_COST)return false;
 ledger.balance-=RESPEC_COST;
 const count=run.owned.length;delete run.attuned;run.owned=[];run.hand=[];
 run.queue.unshift(...Array<Seal>(count).fill('respec'));deal(run);return true;
}
/** 死亡时仅保留收支与战绩，局内技能、签、武器和认领记录全部作废。 */
export function endRun(ledger:Ledger,persist=true):void{
 const run=ledger.run;if(run)ledger.last={earned:run.earned,kills:run.kills,guardians:run.guardians,picks:run.owned.length};
 ledger.run=null;if(persist)storeLedger(ledger);
}

/** 一轮只追踪一条尚未完成的合签，不改变当前签面或账户余额。 */
export function trackBranch(run:Run,id:string|null):boolean{
 if(id===null){delete run.tracked;return true;}
 if(BOON_BY_ID.get(id)?.type!=='duo'||run.owned.includes(id))return false;
 run.tracked=id;return true;
}

/** 在已持有的双神合签中选择唯一主印，替换后旧印立即恢复基础效果。 */
export function attuneBranch(run:Run,id:string):boolean{
 if(!run.owned.includes(id)||BOON_BY_ID.get(id)?.type!=='duo')return false;
 run.attuned=id;return true;
}
