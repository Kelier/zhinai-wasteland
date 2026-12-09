import type { WeaponSpec } from '../loadout/arsenal';

export type Phase='metal'|'wood'|'water'|'fire'|'earth';
export const PHASES={
  metal:{name:'金',site:'磁轨',color:0xffdf8d},wood:{name:'木',site:'芽床',color:0x9fe080},
  water:{name:'水',site:'潮眼',color:0x6ddfff},fire:{name:'火',site:'炉口',color:0xff9362},
  earth:{name:'土',site:'晶脊',color:0xd4a2ed},
} as const;
export interface KickProfile {impulse:number;recovery:number;drift:number;retreat:number;label:string;phase:Phase;}
type Specification=readonly [Phase,string,number,number,number,number];
// 回正率按每秒衰减计，偏摆为连续射击时的横向弧度系数，退距使用世界单位。
const TUNING:Readonly<Record<string,Specification>>={
  fizz:['fire','短促上跳',.33,9,.045,.032],deckhand:['metal','利落点头',.50,17,.023,.042],
  riveter:['metal','直线后撞',.77,9,.017,.13],splitter:['wood','双簧摆动',.42,8,.095,.050],
  coil:['metal','微幅颤动',.14,18,.017,.011],floe:['water','轻抬快收',.32,13,.030,.025],
  brackish:['fire','慢推重压',1.02,5.8,.065,.19],tug:['earth','持续爬升',.51,5.2,.11,.065],
  capillary:['wood','细束直退',.21,16,.014,.018],soda:['water','扇面重挫',1.24,6.2,.083,.24],
  'cutter-round':['metal','贯穿顿挫',1.33,6.8,.030,.27],'foam-bell':['wood','钟摆回压',1.12,4.8,.14,.21],
  'cold-flare':['water','三束脉冲',.81,8.4,.074,.135],'short-circuit':['metal','电容弹跳',.67,12,.062,.085],
  'anchor-bolt':['earth','锚机沉降',1.68,4.6,.045,.37],tidefork:['water','潮头反推',1.08,6.9,.098,.20],
  'glass-saw':['earth','锯齿横摆',.74,7.6,.17,.105],daybreak:['fire','蓄压重击',1.85,4.1,.053,.43],
};
const HAND_PHASE:Readonly<Record<string,Phase>>={ 'shock-tool':'metal','quay-knife':'metal',ratchet:'earth','fishing-hook':'water',sickle:'wood','ground-rod':'metal','brine-saw':'water','slug-hammer':'earth','kelp-pole':'wood','lithic-blade':'earth','heat-stamp':'fire',tidebreaker:'water' };
const PROFILES=new Map(Object.entries(TUNING).map(([id,[phase,label,impulse,recovery,drift,retreat]])=>[id,{phase,label,impulse,recovery,drift,retreat}]));

/** 查找档案、弹道与颌骨共同使用的枪械调校。 */
export function kickProfile(id:string):KickProfile {
  const profile=PROFILES.get(id);
  if(!profile)throw new Error('未知枪械 '+id);
  return profile;
}
/** 返回枪弹或刃具能够注入现场的元素。 */
export function weaponPhase(item:WeaponSpec):Phase{return item.slot==='melee'?HAND_PHASE[item.id]!:kickProfile(item.id).phase;}

/** 保存前一发留下的偏移。每次发射先读余量，再叠加下一拍的冲量。 */
export class Recoil {
  rise=0;side=0;private sequence=0;private recovery=10;
  /** 等步长恢复，单点与持续扫射自然形成不同散布。 */
  step(dt:number):void{const carry=Math.exp(-dt*this.recovery);this.rise*=carry;this.side*=carry;}
  /** 可重复的左右扭矩使扫射轨迹可学习。 */
  fire(profile:KickProfile):void{
    this.recovery=profile.recovery;
    this.rise=Math.min(2.35,this.rise+profile.impulse);
    this.side=Math.max(-.19,Math.min(.19,this.side+profile.drift*Math.sin(++this.sequence*1.82)));
  }
  /** 新出生和换枪时消除上一件装备的余力。 */
  clear():void{this.rise=0;this.side=0;this.sequence=0;}
}

/** 记录各枪自身的射击间隔，切槽不会为同一门储压炮立即充满能量。 */
export class GunCycle {
  private readonly history=new Map<string,{time:number;streak:number}>();
  /** 死亡重试时恢复初始枪况。 */
  clear():void{this.history.clear();}
  /** 只有实际消耗弹药才推进双簧拍点、飞轮转速和储压计时。 */
  discharge(gun:Extract<WeaponSpec,{slot:'primary'|'special'}>,now:number){
    const last=this.history.get(gun.id),gap=last?now-last.time:Infinity;
    const streak=last&&gap<.48?last.streak+1:0;
    this.history.set(gun.id,{time:now,streak});
    let interval=1/gun.rate,power=1;
    if(gun.id==='splitter')interval=streak%2===0?.065:.25;
    if(gun.id==='tug')interval=1/(4.8+Math.min(7,streak)*1.15);
    if(gun.id==='daybreak'&&gap>=1.75)power=1.55;
    return {interval,power};
  }
}

/** 按武器结构合成瞬态、基音和余响，两处场景使用同一个音色表。 */
export function weaponReport(audio:AudioContext|null,bus:AudioNode|null,gun:Extract<WeaponSpec,{slot:'primary'|'special'}>,wet?:AudioNode|null):void{
  if(!audio||!bus)return;
  const profile=kickProfile(gun.id),start=audio.currentTime;
  const beam=gun.art==='beam',heavy=profile.impulse>.95;
  const base=beam?480+gun.damage*2:heavy?114+gun.rate*13:215+gun.rate*9;
  const tail=.054+profile.impulse*.105;
  const notes:readonly [number,number,number,OscillatorType,number][]=[
    [base,beam?base*.47:heavy?37:69,tail,beam?'sine':heavy?'triangle':'sawtooth',.115],
    [base*(gun.mode==='arc'?2.99:1.51),base*(beam?.78:.48),tail*.51,gun.art==='lance'?'sine':'square',.034],
  ];
  for(const [from,to,length,kind,level] of notes){
    const voice=audio.createOscillator(),gain=audio.createGain();voice.type=kind;
    voice.frequency.setValueAtTime(from,start);voice.frequency.exponentialRampToValueAtTime(to,start+length);
    gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(level,start+.005);gain.gain.exponentialRampToValueAtTime(.0001,start+length);
    voice.connect(gain).connect(bus);if(wet)gain.connect(wet);
    voice.onended=()=>{voice.disconnect();gain.disconnect();};voice.start(start);voice.stop(start+length+.005);
  }
}
