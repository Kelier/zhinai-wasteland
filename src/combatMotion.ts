export const STRIKE_CHAIN=[
  {name:'横切', windup:.108, duration:.39, arc:1.82, reach:1, force:1, lift:.07, side:1},
  {name:'回锋', windup:.116, duration:.43, arc:2.08, reach:1.08, force:1.12, lift:.20, side:-1},
  {name:'下劈', windup:.166, duration:.55, arc:1.4, reach:1.15, force:1.39, lift:.59, side:1},
] as const;
export interface StrikeProfile{name:string;windup:number;duration:number;arc:number;reach:number;force:number;lift:number;side:number}

/** 将蓄势、出刃和回收变成共享的可读动作曲线。 */
export function strikePose(profile:StrikeProfile,elapsed:number){
  const t=Math.max(0,Math.min(profile.duration,elapsed));
  const recovery=Math.max(0,(t-profile.windup)/(profile.duration-profile.windup));
  const wind=Math.min(1,t/profile.windup);
  const draw=Math.sin(wind*Math.PI*.5);
  const contact=Math.min(1,recovery*4.5);
  const ease=contact*contact*(3-2*contact);
  const weight=t<profile.windup?draw:1-recovery*recovery;
  return {turn:(-.93*draw+2.0*ease)*profile.side*weight,lean:(-.24*draw+.43*ease)*weight,
    raise:profile.lift*weight+draw*.29*(1-ease),drive:Math.sin(Math.PI*recovery)*weight,weight};
}
