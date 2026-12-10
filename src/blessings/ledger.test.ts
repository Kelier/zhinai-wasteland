import { beforeEach,expect,test } from '@jest/globals';
import { ARSENAL,STARTING_LOADOUT } from '../loadout/arsenal';
import { BOONS,BOON_BY_ID,eligibleDuos } from './catalog';
import { acceptBoon,claimReward,deal,emptyLedger,endRun,openRun,readLedger,RESPEC_COST,respec,storeLedger,trackBranch,attuneBranch } from './ledger';

const memory=new Map<string,string>();
beforeEach(()=>{
 memory.clear();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>memory.get(key)??null,setItem:(key:string,value:string)=>memory.set(key,value)}});
});
test('六神、三十种独立兵装签与八对双神均有完整定义',()=>{
 expect(BOONS.filter(card=>card.type==='gift')).toHaveLength(28);
 expect(new Set(BOONS.map(card=>card.id)).size).toBe(66);
 expect(BOONS.filter(card=>card.type==='duo')).toHaveLength(8);
 expect(ARSENAL.map(item=>BOON_BY_ID.get('arm/'+item.id)?.weapon)).toEqual(ARSENAL.map(item=>item.id));
 expect(BOONS.filter(card=>card.type==='duo').every(card=>new Set(card.requires?.map(id=>BOON_BY_ID.get(id)?.god)).size===2)).toBe(true);
 expect(BOONS.filter(card=>card.type==='duo').every(card=>card.requires?.every(id=>BOON_BY_ID.get(id)?.type==='gift'))).toBe(true);
});
test('签面来自远征种子，刷新保留选项，领取幂等',()=>{
 const ledger=emptyLedger(),run=openRun(ledger,'normal',42);
 const hand=[...run.hand];
 expect(hand).toEqual(openRun(emptyLedger(),'pressure',42).hand);
 expect(new Set(Array.from({length:20},(_,i)=>openRun(emptyLedger(),'normal',i).hand.join('/'))).size).toBeGreaterThan(12);
 expect(new Set(hand).size).toBe(3);expect(hand.some(id=>id.startsWith('arm/'))).toBe(true);
 expect(acceptBoon(run,'storm')).toBe(false);
 storeLedger(ledger);expect(readLedger().run?.hand).toEqual(hand);
 expect(acceptBoon(run,hand[0]!)).toBe(true);expect(acceptBoon(run,hand[0]!)).toBe(false);
});
test('普通敌人累计印，十枚兑签，重甲提高赏金，守卫单签，材料另结，重复索赔无效',()=>{
 const ledger=emptyLedger(),run=openRun(ledger,'pressure',11);acceptBoon(run,run.hand[0]!);
 for(let i=0;i<9;i++)expect(claimReward(ledger,'m/'+i,'normal')).toBe(4);
 expect(run.queue).toEqual([]);expect(run.marks).toBe(9);
 expect(claimReward(ledger,'m/9','heavy')).toBe(8);expect(run.queue).toEqual(['hunt']);
 expect(claimReward(ledger,'b','boss')).toBe(32);expect(claimReward(ledger,'r','material')).toBe(12);
 expect(claimReward(ledger,'','normal')).toBe(0);expect(claimReward(ledger,'b','boss')).toBe(0);
 expect(run.queue).toEqual(['hunt','guardian','material']);expect(run.earned).toBe(88);expect(run.kills).toBe(11);
});
test('拥有前置时金签出现双神；无法越过前置领取',()=>{
 const ledger=emptyLedger(),run=openRun(ledger,'assist',33);
 run.owned=['ember'];expect(eligibleDuos(run.owned)).toHaveLength(0);
 run.owned.push('frost');run.queue=['guardian'];run.hand=[];deal(run);
 expect(run.hand).toContain('steam');expect(run.hand.some(id=>id.startsWith('arm/'))).toBe(true);
 expect(acceptBoon(run,'steam')).toBe(true);
});
test('重铸保留武器本体、旧签与跑图收益，准确返回已投选点',()=>{
 const ledger=emptyLedger(),run=openRun(ledger,'normal',255);
 const arm=run.hand.find(id=>id.startsWith('arm/'))!;acceptBoon(run,arm);
 claimReward(ledger,'material','material');acceptBoon(run,run.hand[0]!);
 expect(respec(ledger)).toBe(false);
 claimReward(ledger,'guardian','guardian');
 const balance=ledger.balance;
 expect(respec(ledger)).toBe(true);
 expect(ledger.balance).toBe(balance-RESPEC_COST);expect(run.queue).toEqual(['respec','respec','guardian']);
 expect(run.owned).toEqual([]);expect(run.arsenal).toEqual([BOON_BY_ID.get(arm)!.weapon]);expect(run.claims).toHaveLength(2);
 storeLedger(ledger);expect(readLedger()).toEqual(ledger);
});
test('死亡后不能从钱包复活技能；下一轮重新接受契约并可领取新一轮赏金',()=>{
 const ledger=emptyLedger(),run=openRun(ledger,'assist',321);acceptBoon(run,run.hand[0]!);
 claimReward(ledger,'material/0','material');endRun(ledger);
 const restored=readLedger();expect(restored.run).toBeNull();expect(restored.balance).toBe(6);expect(restored.last?.picks).toBe(1);
 const next=openRun(restored,'pressure',322);expect(next.owned).toHaveLength(0);expect(next.claims).toHaveLength(0);
 expect(claimReward(restored,'material/0','material')).toBe(12);expect(restored.balance).toBe(18);
});

test('追踪合签跨刷新生效，两次补前置后才发结果，已翻开的签保持原样',()=>{
 const ledger=emptyLedger(),run=openRun(ledger,'normal',181),initial=[...run.hand];
 expect(trackBranch(run,'heart')).toBe(false);expect(trackBranch(run,'fault')).toBe(true);expect(run.hand).toEqual(initial);
 storeLedger(ledger);expect(readLedger().run?.tracked).toBe('fault');
 run.hand=[];run.queue=['guardian','material','guardian'];deal(run);
 const needed=BOON_BY_ID.get('fault')!.requires!;
 for(let i=0;i<2;i++){
   const next=run.hand.find(id=>needed.includes(id));expect(next).toBeDefined();
   expect(run.hand).not.toContain('fault');expect(acceptBoon(run,next!)).toBe(true);
 }
 expect(run.hand).toContain('fault');expect(run.hand.some(id=>id.startsWith('arm/'))).toBe(true);
 expect(acceptBoon(run,'fault')).toBe(true);expect(run.tracked).toBeUndefined();expect(trackBranch(run,'fault')).toBe(false);
});

test('只可用已签收合签作主印，换印、刷新、重铸和阵亡保持单槽状态',()=>{
 const ledger=emptyLedger(),run=openRun(ledger,'assist',12);
 run.owned=['aegis','ward','dash','fault','sweep','crater'];
 expect(attuneBranch(run,'ward')).toBe(false);expect(attuneBranch(run,'storm')).toBe(false);
 expect(attuneBranch(run,'fault')).toBe(true);expect(attuneBranch(run,'aegis')).toBe(true);
 storeLedger(ledger);expect(readLedger().run?.attuned).toBe('aegis');
 ledger.balance=RESPEC_COST;expect(respec(ledger)).toBe(true);expect(run.attuned).toBeUndefined();
 endRun(ledger);expect(openRun(ledger,'normal',14).attuned).toBeUndefined();
});

test('启程三选一保证含一件起始装备之外的武器，兵装签立即登记本轮归属',()=>{
 for(let seed=0;seed<128;seed++){
  const run=openRun(emptyLedger(),'normal',seed);
  const pick=run.hand.map(id=>BOON_BY_ID.get(id)!).find(card=>card.weapon&&!STARTING_LOADOUT.owned.includes(card.weapon));
  expect(pick?.weapon).toBeDefined();
  expect(acceptBoon(run,pick!.id)).toBe(true);
  expect(run.arsenal).toContain(pick!.weapon);
 }
});
