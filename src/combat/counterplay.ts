import {weaponCut} from './edgePrint';
import {pairFor,type Reaction} from './reactions';
import type {HandWeapon} from '../loadout/arsenal';
import {Vector3} from '../native';
import {bladeSample,composeSwing,SWEEP_STEPS} from './strokes';
import {type StrikeProfile} from '../combatMotion';
import type {Phase} from './ordnance';

export type Style='thrust'|'crescent'|'impact'|'reel'|'pulse';
interface HandForm{style:Style;title:string;arc:number;reach:number;lag:number}
export const HAND_FORMS:Record<string,HandForm>={
  'shock-tool':{style:'pulse',title:'跨接放电',arc:1.86,reach:1,lag:.90},'quay-knife':{style:'thrust',title:'燕尾穿刺',arc:.94,reach:1.34,lag:.76},
  ratchet:{style:'impact',title:'落齿震环',arc:2.42,reach:.90,lag:1.13},'fishing-hook':{style:'reel',title:'回卷收缆',arc:1.72,reach:1.21,lag:.94},
  sickle:{style:'crescent',title:'满弦割潮',arc:2.70,reach:1.04,lag:.96},'ground-rod':{style:'pulse',title:'双极跨步',arc:1.56,reach:1.15,lag:.89},
  'brine-saw':{style:'thrust',title:'盐牙贯冰',arc:1.14,reach:1.20,lag:.83},'slug-hammer':{style:'impact',title:'落渣断层',arc:2.80,reach:1.03,lag:1.19},
  'kelp-pole':{style:'reel',title:'藻绳绞盘',arc:2.12,reach:1.23,lag:.98},'lithic-blade':{style:'crescent',title:'冷礁月蚀',arc:2.57,reach:1.10,lag:1.03},
  'heat-stamp':{style:'pulse',title:'红章双押',arc:1.38,reach:1.06,lag:.79},tidebreaker:{style:'impact',title:'断浪落闸',arc:2.93,reach:1.12,lag:1.18},
};
export const MARKS:Record<Phase,{name:string;color:number;effect:'pressure'|'frost'|'conduit'|'draw';amount:number}>={
  fire:{name:'沸芯爆裂',color:0xffa367,effect:'pressure',amount:30},water:{name:'碎冰滞流',color:0x96f4ff,effect:'frost',amount:1.8},
  wood:{name:'回根缠绞',color:0xb1ec87,effect:'draw',amount:2.6},metal:{name:'导轨跳弧',color:0xffdd86,effect:'conduit',amount:30},
  earth:{name:'碎层震波',color:0xd9acd9,effect:'pressure',amount:38},
};
export interface Primer{phase:Phase;until:number}
export interface Riposte{dash:boolean;perfect:boolean}

/** 只奖励在闪避期间确实穿过伤害判定的玩家；同一次闪避至多取得一次回响。 */
export class Counterplay{
  private dashAt=-Infinity;private echoUntil=-Infinity;private earned=false;
  /** 新出发时清除短时连段。 */
  clear():void{this.dashAt=-Infinity;this.echoUntil=-Infinity;this.earned=false;}
  /** 闪避的输入缓冲和回响各自计时。 */
  dash(time:number):void{this.dashAt=time;this.earned=false;}
  /** 由碰撞确认擦弹，连续危险区不会反复授予。 */
  graze(time:number):boolean{if(this.earned||time-this.dashAt>.295)return false;this.earned=true;this.echoUntil=time+2.6;return true;}
  /** 当前强化由下一次实际开火或出刃消费。 */
  consume(time:number,melee:boolean):Riposte{
    const result={dash:melee&&time-this.dashAt<=.83,perfect:time<=this.echoUntil};
    this.echoUntil=-Infinity;if(melee)this.dashAt=-Infinity;return result;
  }
}

/** 改变每种近战动作的真实扇角、蓄势、触达及伤害，闪后技可单独触发。 */
export function handStrike(grip:HandWeapon,chain:number,bonus:Riposte):StrikeProfile{
  const stroke=composeSwing(grip.id,chain,grip.tempo,bonus);
  return {...stroke,name:bonus.dash?HAND_FORMS[grip.id].title:stroke.name};
}

export type Stroke=(from:Vector3,to:Vector3,hue:number,width:number,life:number)=>void;
/** 刺、月弧、落锤、卷钩和电击分别占据不同空间，刀光沿真正的攻击角与触达绘制。 */
export function drawHand(style:Style,origin:Vector3,yaw:number,profile:StrikeProfile,radius:number,color:number,accent:boolean,draw:Stroke,from=0,to=SWEEP_STEPS,id?:string,socket?:Vector3):void{
  if(id&&profile.motion){weaponCut(id,origin,yaw,profile,radius,color,accent,draw,from,to,socket);return;}
  const f=new Vector3(Math.sin(yaw),0,-Math.cos(yaw)),side=new Vector3(-f.z,0,f.x);
  if(profile.motion){
    /** 将活动刃尖和刃根的本地轨迹转换成与碰撞一致的世界位置。 */
    function edge(i:number,inner:boolean):Vector3{
      const p=bladeSample(profile,i/SWEEP_STEPS),r=radius*(inner?p.inner:1);
      const v=origin.clone().addScaledVector(f,p.z*r).addScaledVector(side,p.x*r);
      v.y+=p.height;return v;
    }
    for(let i=Math.max(1,from);i<=to;i++){
      const u=i/SWEEP_STEPS,width=(accent?.115:.082)*(.7+.45*Math.sin(Math.PI*u));
      draw(edge(i-1,false),edge(i,false),color,width,.13);
      if(i%3===0)draw(edge(i,true),edge(i,false),accent?0xffe5ad:color,width*.62,.086);
    }
    return;
  }
  const n=style==='impact'?16:10,thick=accent?.13:.083;
  for(let layer=0;layer<(accent?2:1);layer++){
    let previous:Vector3|null=null;
    for(let i=0;i<=n;i++){
      const u=i/n,angle=(u-.5)*profile.arc*profile.side,y=layer*.095;
      let p=origin.clone();
      if(style==='thrust')p.addScaledVector(f,radius*u).addScaledVector(side,Math.sin(Math.PI*u)*(.25-layer*.42)).y+=y-.07;
      else if(style==='impact'){
        p.addScaledVector(f,radius*.47).add(new Vector3(Math.cos(u*Math.PI*2)*radius*.49,0,Math.sin(u*Math.PI*2)*radius*.49));p.y-=.70-y;
      }else if(style==='pulse')p.addScaledVector(f,radius*u).addScaledVector(side,(i%2?1:-1)*Math.sin(u*Math.PI)*(.23+.11*layer)).y+=y;
      else{
        const r=radius*(style==='reel'?1-.67*u:1-layer*.13),a=style==='reel'?angle*1.84:angle;
        p.addScaledVector(f,Math.cos(a)*r).addScaledVector(side,Math.sin(a)*r);p.y+=Math.sin(u*Math.PI)*.20+y;
      }
      if(previous)draw(previous,p,layer?0xffedbf:color,thick*(.45+.55*Math.sin(Math.PI*u)),accent?.24:.155);
      previous=p;
    }
  }
}

/** 五相底漆有不同空间轮廓，触发时才铺展开，不遮盖下一轮敌方预警。 */
export function drawPrimer(phase:Phase,point:Vector3,draw:Stroke):void{
  const hue=MARKS[phase].color;
  for(let i=0;i<6;i++){
    const theta=i*Math.PI/3,dir=new Vector3(Math.cos(theta),0,Math.sin(theta));
    const right=new Vector3(-dir.z,0,dir.x),base=point.clone().addScaledVector(dir,.25);
    const tip=point.clone().addScaledVector(dir,phase==='earth'?2.35:1.55);
    if(phase==='water'){tip.y+=.9;draw(base,tip,hue,.10,.27);draw(tip,base.clone().addScaledVector(right,.40),0xe2fffd,.055,.27);}
    if(phase==='metal'){const bend=base.clone().lerp(tip,.52).addScaledVector(right,.32);draw(base,bend,hue,.09,.20);draw(bend,tip,0xffeed1,.065,.23);}
    if(phase==='wood'){const curl=tip.clone().addScaledVector(right,.58);curl.y+=.51;draw(tip,curl,hue,.11,.32);draw(curl,base,hue,.059,.30);}
    if(phase==='fire'){tip.y+=.37;const next=point.clone().add(new Vector3(Math.cos(theta+Math.PI/3)*1.55,.37,Math.sin(theta+Math.PI/3)*1.55));draw(tip,next,hue,.14,.24);draw(base,tip,0xffeb9d,.067,.17);}
    if(phase==='earth'){const crack=base.clone().lerp(tip,.48).addScaledVector(right,-.31);draw(base,crack,hue,.145,.31);draw(crack,tip,hue,.072,.34);}
  }
}

/** 在同一目标上接续异相枪弹；成功后消耗两枚印记，重复同相则续写四秒。 */
export function crossfire(previous:Primer|undefined,phase:Phase,now:number){
  const recipe=previous&&previous.until>=now&&previous.phase!==phase?pairFor(previous.phase,phase):undefined;
  const primer:Primer|undefined=recipe?undefined:{phase,until:now+4};
  return {recipe,primer};
}

/** 双枪与环境共用配方名；射中标记时只在弹着附近引发较小的连携。 */
export function crossfirePulse(recipe:Reaction):{effect:'pressure'|'conduit'|'draw'|'frost';amount:number}{
  switch(recipe.motif){
    case 'arc':return {effect:'conduit',amount:recipe.damage*.62};
    case 'bloom':return {effect:'draw',amount:3.3};
    case 'geyser':return {effect:'frost',amount:1.55};
    default:return {effect:'pressure',amount:recipe.damage*.5};
  }
}

/** 贴地的双线爪迹按真实位移方向绘制，前缘有亮点，末端逐渐收束。 */
export function drawWake(origin:Vector3,heading:Vector3,draw:Stroke):void{
  const forward=heading.clone().setY(0).normalize(),side=new Vector3(forward.z,0,-forward.x);
  for(const sign of [-1,1]){
    const heel=origin.clone().addScaledVector(side,sign*.19);heel.y+=.12;
    const bend=heel.clone().addScaledVector(forward,-.46).addScaledVector(side,sign*.11);
    draw(heel,bend,0xfde8a0,.082,.17);draw(bend,bend.clone().addScaledVector(forward,-.58),0x67d9cd,.045,.22);
  }
}

/** 将目标中心投到出刃的局部平面。锤头查圆盘，枪刺查狭长通道，其余刃形沿扇面或电极结算。 */
export function handContact(style:Style,offset:Vector3,facing:Vector3,reach:number,halfAngle:number,padding:number):boolean{
  if(offset.length()>reach+padding)return false;
  const along=offset.x*facing.x+offset.z*facing.z;
  const side=Math.abs(offset.x*facing.z-offset.z*facing.x);
  const flat=Math.hypot(along,side);
  if(flat<.57+padding*.46)return true;
  if(style==='impact')return Math.hypot(along-reach*.46,side)<=reach*.54+padding;
  if(along<0&&Math.atan2(side,along)>halfAngle)return false;
  if(style==='thrust'||style==='pulse'){
    const width=(style==='thrust'?.22:.39)+reach*.11*Math.sin(halfAngle);
    return along>=-.12-padding&&side<width+padding;
  }
  return Math.atan2(side,along)<=halfAngle+Math.asin(Math.min(.85,padding/Math.max(.2,flat)));
}
