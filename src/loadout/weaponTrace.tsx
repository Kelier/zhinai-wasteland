import {useMemo,useState} from 'react';
import {Vector3} from '../native';
import {SWEEP_STEPS} from '../combat/strokes';
import {Physics} from '../physics';
import {cartridge,CHAMBERS,continuations} from '../combat/ballistics';
import {drawHand,HAND_FORMS,handStrike} from '../combat/counterplay';
import type {WeaponSpec} from './arsenal';

interface Mark{a:Vector3;b:Vector3;second:boolean;color?:string;width?:number}
const START=new Vector3(0,1,0),AIM=new Vector3(0,0,-1);
/** 直接记录游戏的枪管续段和近战划痕，首段与衍生段分色。 */
function sample(item:WeaponSpec,beat:number):Mark[]{
 const marks:Mark[]=[];
 if(item.slot==='melee'){
  const strike=handStrike(item,(beat-1)%3,{dash:beat===4,perfect:false});
  drawHand(HAND_FORMS[item.id].style,START,0,strike,item.reach*strike.reach,item.tint,beat>=3,
   (a,b,hue,width)=>marks.push({a,b,second:hue!==item.tint,color:'#'+hue.toString(16).padStart(6,'0'),width:Math.max(.75,width*14)}),0,SWEEP_STEPS,item.id);
  return marks;
 }
 const space=new Physics(),bore=CHAMBERS[item.id].bore;
 if(bore==='bank')space.add([1.15,1,-5.7],[5,2,.22]);
 const aim=bore==='bank'?new Vector3(.26,0,-1).normalize():AIM;
 let seed=2453;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const flights=cartridge(item,START,aim,10.6,item.capacity-beat,false,false,item.spread,random,space);
 for(const flight of flights){
  const stop=space.cast(flight.origin,flight.dir,flight.split?Math.min(flight.range,flight.split):flight.range,.038,true);
  const b=flight.origin.clone().addScaledVector(flight.dir,stop.distance);
  marks.push({a:flight.origin,b,second:flight.secondary});flights.push(...continuations(flight,b,stop.distance,stop.collider,false));
 }
 return marks;
}
/** 可切换弹仓节拍或闪后技的俯视检验图，静态状态也能看完整轨迹。 */
export function WeaponTrace({item}:{item:WeaponSpec}){
 const melee=item.slot==='melee',cycle=melee?4:CHAMBERS[item.id].every;
 const [beat,setBeat]=useState(melee?1:cycle);
 const marks=useMemo(()=>sample(item,beat),[item,beat]);
 const move=melee?handStrike(item,(beat-1)%3,{dash:beat===4,perfect:false}):null;
 const points=[START,...marks.flatMap(m=>[m.a,m.b])];
 const side=(p:Vector3)=>-p.x+(p.y-1)*.48;
 const near=Math.min(0,...points.map(p=>-p.z)),far=Math.max(melee?3:10.6,...points.map(p=>-p.z));
 // 同一招式的所有点都保留在图内，回勾到身后的部分也可观察。
 const lateral=Math.max(melee?1.1:1.45,...points.map(p=>Math.abs(side(p))));
 const scale=Math.min(melee?34:17,184/(far-near)),px=(p:Vector3)=>20+(-p.z-near)*scale;
 const py=(p:Vector3)=>35+side(p)*Math.min(melee?22:11,30/lateral);
 const barrier=px(new Vector3(0,1,-5.59));
 return <div className="trace-card"><div className="trace-legend"><b className="hud-extra">{melee?'动作轨迹':'弹道轨迹'}</b>
  {cycle>1?<button type="button" onClick={()=>setBeat(beat%cycle+1)} aria-label={melee?'切换示范动作':'切换弹仓节拍'}>{melee?((beat===4?'闪后 · ':beat+' · ')+move!.name):'第 '+beat+' 发'}　↻</button>:null}</div>
  <svg shapeRendering={melee?'crispEdges':undefined} role="img" aria-label={melee?'动作轨迹':'弹道轨迹'} viewBox="0 0 218 70"><path d="M12 35H211" stroke="#51605a" strokeDasharray="2 5"/>
   {item.slot!=='melee'&&CHAMBERS[item.id].bore==='bank'&&<path d={'M'+barrier+' 4V55'} stroke="#988f73" strokeWidth="3" strokeDasharray="3 2"/>}
   <circle cx={px(START)} cy={py(START)} r="3.2" fill="#faf0c6"/>
   {marks.map((m,i)=><line key={i} x1={px(m.a)} y1={py(m.a)} x2={px(m.b)} y2={py(m.b)} stroke={m.color??(m.second?'#ffbc77':'#a9ddd0')} strokeWidth={m.width??1.6} strokeLinecap="round"/>)}
  </svg>
  {move?.motion&&<div className="swing-clock" aria-label="招式用时">
    {([['起手',move.windup],['接触',move.motion.active],['收势',move.duration-move.windup-move.motion.active]] as const).map(([label,seconds])=>
      <span key={label} style={{flexGrow:seconds}}><i/><small className="hud-extra">{label} {(seconds*1000).toFixed(0)} ms</small></span>)}
  </div>}</div>;
}
