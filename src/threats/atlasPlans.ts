import {signaturePlan} from '../decks/signatures';
import {Vector3} from '../native';
import type {DeckTheme} from '../decks/layout';
import {overpressure} from '../decks/overpressure';
import {prepareAttack,type Beat} from './choreography';
import type {Species} from './fieldGuide';

export const ATLAS_ORIGIN=new Vector3(-3,0,0);
export const ATLAS_TARGET=new Vector3(2.5,0,0);

/** 直接从行动序列选中三个招式，保留首领特有的第二段。 */
export function surfaceBeats(spec:Species,tier:number):Beat[]{
 return prepareAttack(spec,[0,1,3][tier],1,ATLAS_ORIGIN,ATLAS_TARGET).beats;
}

/** 深井过压复用实战编排，常规招式取俯视教学用的同层弹数与落区。 */
export function shaftBeats(theme:DeckTheme,tier:number):Beat[]{
 if(tier===0)return signaturePlan(theme.arena,ATLAS_ORIGIN,ATLAS_TARGET).beats;
 if(tier===2)return overpressure(theme.arena,ATLAS_ORIGIN,ATLAS_TARGET).beats;
 const move=theme.patterns[tier],start=ATLAS_ORIGIN,end=ATLAS_TARGET;
 if(move==='wave'||move==='leap')return [{type:'pool',start,end,width:move==='wave'?3:2.1,delay:0}];
 if(move==='cross')return [[0,0],[-1,0],[1,0],[0,-1],[0,1]].map(([x,z])=>({type:'pool',start,end:end.clone().add(new Vector3(x*2.3,0,z*2.3)),width:1.19,delay:0}));
 const count=move==='fan'?5+theme.arena%3:move==='summon'?2:8+theme.arena%4;
 return Array.from({length:count},(_,i)=>{
  const angle=move==='fan'?(i-(count-1)*.5)*.14*(1+theme.arena%4*.14):move==='summon'?(i*2-1)*.10:i/count*Math.PI*2;
  return {type:'bolt',start,end:start.clone().add(new Vector3(Math.cos(angle)*12,0,-Math.sin(angle)*12)),width:.18,delay:0};
 });
}
