import {Vector3} from '../native';
import type {Trigger} from '../loadout/skills';

const ARC_REACH = 5.6;
const SPEAR_REACH = 7;
const SPEAR_WIDTH = 1.05;
const FORK_FACTOR = 0.70;
const CHAIN_DECAY = 0.72;
export interface ArcSegment {from:Vector3;to:Vector3}
interface Candidate<T> {target:T;point:Vector3}
interface ArcHit<T> extends ArcSegment {target:T;factor:number}

export const ARC_GUIDE:Partial<Record<Trigger,string>>={
 hit:'双岔电弧 · 同时击中至多两名邻敌，双目标各承受 70% 威力。',
 critical:'直贯电针 · 沿子弹方向穿过弱点后方 7 米，最多命中两名排成一线的敌人。',
 kill:'余电跳链 · 从倒下的敌人起跳，最多转击三名不同敌人，每跳保留上一跳 72% 威力。',
};

/** 用同一路径驱动伤害与画面，每一段都单独检查掩体。 */
export function planArc<T>(trigger:Trigger,origin:Vector3,yaw:number,candidates:readonly Candidate<T>[],
 visible:(from:Vector3,to:Vector3)=>boolean):ArcHit<T>[] {
 const hits:ArcHit<T>[]=[];
 const remaining=new Set(candidates);
 const forward=new Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
 const maxHits=trigger==='kill'?3:trigger==='hit'||trigger==='critical'?2:1;
 for(let index=0;index<maxHits;index++){
  const from=trigger==='kill'&&index>0?hits[index-1]!.to:origin;
  let nearest:Candidate<T>|undefined,best=Infinity;
  for(const candidate of remaining){
   const delta=candidate.point.clone().sub(from);
   let distance=delta.lengthSq();
   if(trigger==='critical'){
    const along=delta.dot(forward);
    if(along<=0||along>SPEAR_REACH||distance-along*along>SPEAR_WIDTH*SPEAR_WIDTH)continue;
    distance=along;
   }else if(distance>ARC_REACH*ARC_REACH)continue;
   if(distance<best&&visible(from,candidate.point)&&
      (trigger!=='critical'||index===0||visible(hits[index-1]!.to,candidate.point))){best=distance;nearest=candidate;}
  }
  if(!nearest)break;
  remaining.delete(nearest);
  hits.push({from,to:nearest.point,target:nearest.target,factor:trigger==='kill'?CHAIN_DECAY**index:1});
 }
 if(trigger==='hit'&&hits.length===2)for(const hit of hits)hit.factor=FORK_FACTOR;
 return hits;
}
