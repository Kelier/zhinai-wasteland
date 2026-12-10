import {bladeSample,type SwingMotion} from './combat/strokes';
export const STRIKE_CHAIN=[
  {name:'横切', windup:.108, duration:.39, arc:1.82, reach:1, force:1, lift:.07, side:1},
  {name:'回锋', windup:.116, duration:.43, arc:2.08, reach:1.08, force:1.12, lift:.20, side:-1},
  {name:'下劈', windup:.166, duration:.55, arc:1.4, reach:1.15, force:1.39, lift:.59, side:1},
] as const;
export interface StrikeProfile{motion?:SwingMotion;name:string;windup:number;duration:number;arc:number;reach:number;force:number;lift:number;side:number}

/** 蓄势后提前送出武器，让刃口经过中线、手腕前伸的时刻对齐实际命中时钟。 */
export function strikePose(profile:StrikeProfile,elapsed:number){
  const t=Math.max(0,Math.min(profile.duration,elapsed));
  if(profile.motion){
    const m=profile.motion,u=Math.min(1,Math.max(0,(t-profile.windup)/m.active));
    const sample=bladeSample(profile,u);
    const loaded=Math.min(1,t/profile.windup),end=profile.windup+m.active;
    const recover=Math.max(0,Math.min(1,(t-end)/(profile.duration-end)));
    const weight=loaded*(1-recover*recover*(3-2*recover));
    const drive=(m.kind==='point'||m.kind==='jab'?u:m.kind==='draw'?1-u:Math.sin(Math.PI*u))*weight;
    return {kind:m.kind,turn:-sample.angle*weight,lean:(-.22+.48*u)*weight*m.inertia,
      raise:sample.height*weight,drive,weight};
  }
  const recovery=Math.max(0,(t-profile.windup)/(profile.duration-profile.windup));
  const release=profile.windup*.56;
  const draw=Math.sin(Math.min(1,t/release)*Math.PI*.5);
  // 命中恰好位于出刃弧的中点，后半段保留惯性并逐渐卸力。
  const phase=Math.min(1,Math.max(0,(t-release)/(2*(profile.windup-release))));
  const sweep=phase*phase*(3-2*phase);
  const weight=draw*(1-recovery*recovery);
  const drive=Math.sin(Math.PI*sweep)*weight;
  return {turn:(-.93+1.86*sweep)*profile.side*weight,
    lean:(-.24+.43*sweep)*weight,raise:(profile.lift+.29)*weight*(1-sweep)**3,
    drive,weight};
}
