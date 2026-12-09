import {Vector3} from '../native';
import {finaleFor,type Move,type Rank,type Species} from './fieldGuide';

export interface Beat {type:'bolt'|'line'|'hook'|'pool'|'rush';start:Vector3;end:Vector3;delay:number;width:number}
export interface Telegraph {move:Move;tier:number;windup:number;rest:number;beats:Beat[];elapsed:number;cursor:number;damage:number;speed:number}
const UP=new Vector3(0,1,0);
const ROTATION=[0,1,0,2,1,0] as const;

/** 小兵会按固定节拍使出绝招，守卫在损失生命后提前进入强招。 */
export function threatTier(rank:Rank,sequence:number,health:number):number{
  if(rank==='warden'&&health<.34)return [2,0,1,2][sequence%4];
  if(rank==='warden'&&health<.67)return [1,0,2][sequence%3];
  return ROTATION[sequence%ROTATION.length];
}

/** 战场和图鉴共用从锁定到第一击的时间。 */
export function windupSeconds(tier:number,rank:Rank):number{return [.54,.81,1.17][tier]+(rank==='warden'?.12:0);}

/** 一次出招只锁定一次世界坐标。预警和判定都读取这份节拍表。 */
export function prepareAttack(spec:Species,sequence:number,health:number,origin:Vector3,target:Vector3):Telegraph{
  const tier=threatTier(spec.rank,sequence,health),move=spec.moves[tier],boss=spec.rank==='warden';
  const axis=target.clone().sub(origin).setY(0).normalize();if(axis.lengthSq()<.1)axis.set(0,0,1);
  const side=new Vector3(axis.z,0,-axis.x),beats:Beat[]=[];
  const reach=spec.rank==='brute'?13:18;
  /** 构造有飞行时间的弹丸或瞬发通道，并使瞄准高度穿过目标中心。 */
  function shot(type:Beat['type'],angle:number,shift=0,delay=0,width=.18,cross=0):void{
    const start=origin.clone().addScaledVector(side,shift);
    const dir=target.clone().addScaledVector(side,cross+shift).sub(start).normalize().applyAxisAngle(UP,angle);
    beats.push({type,start,end:start.clone().addScaledVector(dir,reach),delay,width});
  }
  /** 地面落点按锁定时的纵横轴排列，离开地面或移动到圆外即可避开。 */
  function pool(x:number,z:number,r:number,delay:number):void{
    const end=target.clone().addScaledVector(side,x).addScaledVector(axis,z);
    beats.push({type:'pool',start:origin.clone(),end,delay,width:r});
  }
  switch(move.pattern){
    case 'dart':shot('bolt',0);break;
    case 'fork':for(const s of [-1,1])shot('bolt',s*.16);break;
    case 'fan':for(const a of [-.46,-.23,0,.23,.46])shot('bolt',a);break;
    case 'comb':for(const s of [-1,0,1])shot('line',0,s*2.30,.11*Math.abs(s),.33);break;
    case 'spiral':for(let j=0;j<3;j++)for(let i=0;i<5;i++)shot('bolt',i*Math.PI*.4+j*.26,0,j*.25);break;
    case 'crown':for(let i=0;i<10;i++)shot('bolt',i*Math.PI*.2);break;
    case 'rush':beats.push({type:'rush',start:origin.clone(),end:origin.clone().addScaledVector(axis,Math.min(10,origin.distanceTo(target)+1.15)),width:.78,delay:0});break;
    case 'hook':shot('hook',0,0,0,.42);break;
    case 'rail':shot('line',0,0,0,.54);break;
    case 'scissors':for(const s of [-1,1])shot('line',0,s*1.46,(s+1)*.085,.35,-s*1.46);break;
    case 'well':pool(0,0,1.67,0);break;
    case 'steps':for(let i=0;i<3;i++)pool(0,2.35*(i-1),1.28,i*.24);break;
    case 'islands':for(let i=0;i<3;i++)pool(Math.sin(i*2.094)*2.05,Math.cos(i*2.094)*2.05,1.35,i*.16);break;
    case 'tide':pool(-2.36,0,1.86,0);pool(2.36,0,1.86,0);pool(0,0,1.67,.65);break;
  }
  const finale=boss&&tier===2?finaleFor(move)?.score:undefined;
  switch(finale){
    case 'undertow':beats[1].delay=.29;break;
    case 'evacuate':for(const s of [-1,1])shot('line',0,s*2.34,.78,.42);break;
    case 'vents':
      beats.length=0;
      for(let i=0;i<6;i++)pool(Math.cos(i*Math.PI/3)*2.65,Math.sin(i*Math.PI/3)*2.65,1.12,(i%3)*.18);
      pool(0,0,1.48,.81);break;
    case 'eyewall':beats.push({type:'rush',start:origin.clone(),end:origin.clone().addScaledVector(axis,Math.min(9,origin.distanceTo(target)+.72)),width:.77,delay:.94});break;
    case 'closedbook':
      beats.length=0;
      for(let row=0;row<3;row++)for(const s of [-1,1])pool(s*1.86,(row-1)*2.10,1.04,row*.24);
      shot('line',0,0,.94,.49);break;
    case 'crucible':for(let i=0;i<10;i++)shot('bolt',(i+.5)*Math.PI*.2,0,.60);break;
    case 'switchyard':for(const s of [-1,1])shot('line',0,s*2.30,.67,.43);break;
    case 'whiteout':pool(0,-2.62,1.54,.99);pool(0,2.62,1.54,1.18);break;
  }
  beats.sort((a,b)=>a.delay-b.delay);
  return {move,tier,beats,elapsed:0,cursor:0,windup:windupSeconds(tier,spec.rank),rest:[1.46,1.86,2.48][tier]+(boss?0:.46),
    damage:(boss?13:spec.rank==='brute'?10:6)+tier*2,speed:boss?11.4:9.8};
}
