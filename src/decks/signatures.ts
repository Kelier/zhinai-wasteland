import {Vector3} from '../native/math';
import type {Beat,Telegraph} from '../threats/choreography';
import {MACHINES} from './machinery';

/** 锁点随起手冻结，图鉴、落区预警、碰撞均取同一组世界坐标。 */
export function signaturePlan(index:number,origin:Vector3,target:Vector3):Telegraph{
  const axis=target.clone().sub(origin).setY(0).normalize();
  if(axis.lengthSq()<.1)axis.set(0,0,1);
  const side=new Vector3(axis.z,0,-axis.x),up=new Vector3(0,1,0),beats:Beat[]=[];
  /** 以锁点为中心安放一块定时压力印。 */
  function pool(x:number,z:number,width:number,delay:number):void{
    beats.push({type:'pool',start:origin.clone(),end:target.clone().addScaledVector(side,x).addScaledVector(axis,z),width,delay});
  }
  /** 在给定侧向偏移处发射，aim 是射到锁点纵深时的横向位置。 */
  function lane(x:number,aim:number,width:number,delay:number,type:Beat['type']='line'):void{
    const start=origin.clone().addScaledVector(side,x),dir=target.clone().addScaledVector(side,aim).sub(start);
    if(dir.lengthSq()<.001)dir.copy(axis);
    beats.push({type,start,end:start.clone().addScaledVector(dir.normalize(),12),width,delay});
  }
  /** 旋转瞄准方向形成带固定射程的延迟扇面。 */
  function burst(count:number,spread:number,offset:number,delay:number):void{
    for(let i=0;i<count;i++){
      const dir=axis.clone().applyAxisAngle(up,i*spread+offset);
      beats.push({type:'bolt',start:origin.clone(),end:origin.clone().addScaledVector(dir,12).setY(target.y),width:.16,delay});
    }
  }
  switch(index){
    case 0:pool(-2,0,1.45,0);pool(2,0,1.45,.22);pool(0,0,1.78,.67);break;
    case 1:pool(-1.8,-.8,1.25,0);pool(1.8,1,1.65,.4);pool(0,0,1.12,.86);break;
    case 2:for(const x of [-2.6,2.6,-1.3,1.3,0])lane(x,x,.28,(2.6-Math.abs(x))*.23);break;
    case 3:for(let i=0;i<4;i++)pool(Math.sin(i*Math.PI/2)*2.2,Math.cos(i*Math.PI/2)*2.2,1.16,.12*(i%2));pool(0,0,1.48,.73);break;
    case 4:lane(-2.6,1.9,.32,0);lane(2.6,-1.9,.32,.26);lane(0,0,.47,.75);break;
    case 5:for(let i=0;i<5;i++)pool(0,i*1.28-2.56,1.05,.19*i);break;
    case 6:for(const x of [-2,2])lane(x,x,.56,0);lane(0,0,.66,.74);break;
    case 7:for(let i=0;i<6;i++)pool(Math.cos(i*Math.PI/3)*2.5,Math.sin(i*Math.PI/3)*2.5,1.24,i%2*.53);break;
    case 8:lane(-1.8,1.7,.2,0,'bolt');lane(1.8,-1.7,.2,0,'bolt');burst(4,.22,-.24,.53);break;
    case 9:lane(0,0,.39,0,'hook');for(let i=0;i<3;i++)pool(0,i*1.4-1.4,1.22,.46+i*.21);break;
    case 10:for(const x of [-1.8,1.8])for(const z of [-1.8,1.8])pool(x,z,1.2,0);for(const x of [-1.8,1.8])lane(x,x,.37,.74);break;
    case 11:lane(-2,-2,.46,0);lane(2,2,.46,.29);beats.push({type:'line',start:target.clone().addScaledVector(side,-5),end:target.clone().addScaledVector(side,5),width:.44,delay:.86});break;
    case 12:for(let i=0;i<7;i++){const a=i*1.36,r=2.9-i*.45;pool(Math.cos(a)*r,Math.sin(a)*r,1.12,i*.14);}break;
    case 13:lane(-2,2,.26,0);lane(2,-2,.26,.47);lane(0,0,.30,.94);break;
    case 14:pool(-1.7,-1.35,1.25,0);pool(1.7,1.35,1.25,.32);pool(0,0,2.24,.89);break;
    case 15:for(let row=0;row<3;row++)for(const x of [-1.6,1.6])pool(x,2.35-row*2.35,1.38,row*.29);pool(0,0,1.58,1.04);break;
    case 16:for(let k=0;k<4;k++)pool(k%2?1.22:-1.22,k*1.19-1.78,.99,k*.15);lane(-2,1,.35,.91);break;
    case 17:burst(8,Math.PI/4,0,0);burst(8,Math.PI/4,Math.PI/8,.46);pool(0,0,1.65,1.03);break;
    default:throw new RangeError('无此舱层');
  }
  beats.sort((a,b)=>a.delay-b.delay);
  return {move:{name:MACHINES[index].shot,pattern:'well'},tier:0,windup:.86,rest:1.38,beats,elapsed:0,cursor:0,damage:14+index*.25,speed:9.7};
}
