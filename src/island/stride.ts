import {COURIER_SCALE,COURIER_STANCE} from '../courierDimensions';
import {Bone,Group,Matrix4,Vector3} from '../native';

export interface PawRig {hip:Bone;shin:Bone;pad:Bone;anchor:Vector3;toe:Vector3;from:Vector3;rest:Vector3;swing:boolean}
export interface Stride {last:number;phase:number;speed:number;turn:number;yaw:number;dt:number;reset:boolean;position:Vector3;inverse:Matrix4;moving:boolean;previousAir:boolean}
const DOWN=new Vector3(0,-1,0);
const UPPER=.365,LOWER=.359;

/** 每只蛙独立记录足印和步态时钟，切场时重新放下双脚。 */
export function makeStride():Stride{
  return {last:NaN,phase:0,speed:0,turn:0,yaw:0,dt:0,reset:true,position:new Vector3(),inverse:new Matrix4(),moving:false,previousAir:false};
}

/** 按骨架身长计算步频，限幅防止高速冲刺出现过密的踏步。 */
function strideRate(speed:number):number {
  return Math.min(6.2,speed/(.73+.14*Math.min(4,speed)));
}

/** 按实际位移累积节拍，转身时允许外侧脚迈步，时钟切换时清除旧脚印。 */
export function advanceStride(state:Stride,root:Group,time:number,requested:number):Stride{
  const delta=time-state.last,travel=Math.hypot(root.position.x-state.position.x,root.position.z-state.position.z);
  const angle=root.rotation.y-state.yaw,turn=Math.atan2(Math.sin(angle),Math.cos(angle));
  state.reset=!Number.isFinite(delta)||delta<0||delta>.34||travel>2;
  const dt=state.reset?0:Math.max(0,delta);
  const speed=dt>0?(travel/root.scale.x+Math.abs(turn)*.33)/dt:0;
  const blend=1-Math.exp(-dt*13);
  state.turn=state.reset?0:state.turn+((dt?Math.max(-2,Math.min(2,turn/dt)):0)-state.turn)*blend;
  state.speed=state.reset?Math.min(requested/root.scale.x,2):state.speed+(Math.min(24,speed)-state.speed)*blend;
  if(state.reset)state.phase=0;
  state.moving=!state.reset&&speed>(state.moving?.045:.10);
  // 步长来自位移；特别慢的起步不会在几厘米内踩完一拍。
  if(state.moving)state.phase+=strideRate(speed)*dt;
  state.dt=dt;state.last=time;state.yaw=root.rotation.y;state.position.copy(root.position);
  return state;
}

/** 在足端目标和髋部之间解析求膝位，双膝向行进方向折叠。 */
function solve(paw:PawRig,target:Vector3):void{
  const hip=paw.hip.position,line=target.clone().sub(hip);
  const reach=Math.max(.001,line.length());line.multiplyScalar(1/reach);
  const dist=Math.min(UPPER+LOWER-.001,Math.max(.09,reach));
  const along=(UPPER*UPPER-LOWER*LOWER+dist*dist)/(2*dist);
  const pole=new Vector3(0,0,-1);
  pole.addScaledVector(line,-pole.dot(line)).normalize();
  const knee=hip.clone().addScaledVector(line,along).addScaledVector(pole,Math.sqrt(Math.max(0,UPPER*UPPER-along*along)));
  const end=hip.clone().addScaledVector(line,dist);
  paw.hip.quaternion.setFromUnitVectors(DOWN,knee.clone().sub(hip).normalize());
  paw.shin.position.copy(knee);paw.shin.quaternion.setFromUnitVectors(DOWN,end.clone().sub(knee).normalize());
  paw.pad.position.copy(end);
}

/** 支撑足锁在地面；摆动足沿平滑弧线前移，着地后重新建立接触。 */
export function placePaws(paws:PawRig[],root:Group,body:Bone,s:Stride,air:boolean,crouch:boolean,floorAt?:((x:number,z:number)=>number)):void{
  root.updateMatrix();body.updateMatrix();
  const world=new Matrix4().multiplyMatrices(root.matrix,body.matrix);
  s.inverse.copy(world).invert();
  const trot=Math.min(1,Math.max(0,(s.speed-.65)/2.3)),duty=.68-.17*trot;
  const sole=COURIER_STANCE.sole*root.scale.y/COURIER_SCALE;
  const cadence=Math.max(.18,strideRate(s.speed));
  for(const [i,paw] of paws.entries()){
    const neutral=new Vector3(paw.hip.position.x*1.04,COURIER_STANCE.sole/COURIER_SCALE,paw.hip.position.z+.012).applyMatrix4(root.matrix);
    const velocity=s.dt>0&&!s.reset?neutral.clone().sub(paw.rest).multiplyScalar(1/s.dt):new Vector3();
    // 两脚始终相隔半拍，步速只改变支撑时长。
    const cycle=(s.phase+i*.5)%1,swing=cycle>=duty;
    const floor=()=>floorAt?.(neutral.x,neutral.z)??root.position.y;
    if(s.reset||s.previousAir&&!(air||crouch)){paw.anchor.copy(neutral).setY(floor()+sole);paw.toe.copy(paw.anchor);paw.swing=false;}
    if(air||crouch){
      const tucked=new Vector3(paw.hip.position.x,air?.23:.075,paw.hip.position.z-.08).applyMatrix4(root.matrix);
      paw.toe.lerp(tucked,s.reset?1:1-Math.exp(-s.dt*19));paw.swing=false;paw.anchor.copy(paw.toe);
    }else if(!s.moving){
      // 收回最后一只摆动脚；支撑足从此保持世界坐标，呼吸仅作用于躯干。
      if(paw.swing){
        paw.toe.lerp(paw.anchor,1-Math.exp(-s.dt*25));
        if(paw.toe.distanceTo(paw.anchor)<.002){paw.toe.copy(paw.anchor);paw.swing=false;}
      }
    }else if(swing){
      if(!paw.swing){paw.from.copy(paw.toe);paw.swing=true;}
      const u=(cycle-duty)/(1-duty),ease=u*u*(3-2*u);
      const lead=velocity.multiplyScalar(duty/(2*cadence));
      if(lead.length()>.37*root.scale.x)lead.normalize().multiplyScalar(.37*root.scale.x);
      const land=neutral.clone().add(lead);land.y=(floorAt?.(land.x,land.z)??root.position.y)+sole;
      paw.toe.copy(paw.from).lerp(land,ease);paw.toe.y+=Math.sin(Math.PI*u)*(.068+.11*trot)*root.scale.y;
      paw.anchor.copy(land);
    }else{
      if(paw.swing){paw.toe.copy(paw.anchor);paw.swing=false;}
    }
    paw.rest.copy(neutral);solve(paw,paw.toe.clone().applyMatrix4(s.inverse));
    paw.pad.rotation.x=-body.rotation.x+(s.moving&&paw.swing?Math.sin((cycle-duty)/(1-duty)*Math.PI*2)*.14:0);
  }
  s.previousAir=air||crouch;
}
