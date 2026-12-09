import { IsometricCamera,MAP_RIGHT,Vector3 } from '../native';
import { ZONES,type Point } from '../rules';

export const QUAY_RUNNER:Point=[-2.6,0,79.12];
export const ISLAND_STOPS=ZONES.map((zone,i)=>({
  name:zone.name,code:zone.tag,focus:i===0?[-3.45,1.13,77.05] as Point:[1.1,1.1,zone.position[2]] as Point,
  actor:i===0?QUAY_RUNNER:[i===6?-1.4:1.1,0,zone.position[2]+2.4] as Point,
}));
const FOCUS=new Vector3();
const WALK_START=2.4,WALK_TIME=5.4;

/** 平滑启停；端点的一阶导数为零。 */
function ease(value:number):number{
  const u=Math.max(0,Math.min(1,value));
  return u*u*(3-2*u);
}

/** 标题摄影机、邮票和存档回执共享真实重生点。 */
export function checkpointStop(stage:number|undefined):number{return stage===undefined||stage===0?0:Math.min(ISLAND_STOPS.length-1,stage);}

/** 码头接令、背离泵房起步、抵达出发线后停住。朝向来自路径切线。 */
export function dispatchCourier(index:number,clock:number){
  const u=Math.max(0,Math.min(1,(clock-WALK_START)/WALK_TIME)),p=ease(u);
  const at=new Vector3(...ISLAND_STOPS[index].actor);
  at.x+=3.95*p;at.z+=1.03*p+.39*Math.sin(Math.PI*p);
  const dz=1.03+.39*Math.PI*Math.cos(Math.PI*p);
  const yaw=Math.atan2(3.95,-dz),speed=Math.hypot(3.95,dz)*6*u*(1-u)/WALK_TIME;
  const listen=ease((clock-.32)/.74)*(1-ease((clock-1.60)/.92));
  const ready=ease((clock-7.45)/1.05);
  return {at,yaw,speed,pitch:.16*listen+.065*ready,look:-.34*listen+.24*ready,listen,progress:p};
}

/** 首镜留出泵房和角色的空间，起步后横移跟拍，抵达时推近到待命姿态。 */
export function frameDispatch(camera:IsometricCamera,index:number,clock:number,dt:number,snap:boolean):void{
  const take=dispatchCourier(index,clock),ready=ease((clock-6.85)/2.4);
  const wide=camera.aspect>1.05;
  const span=Math.max((index===0?6.4:7.4)-.66*ready,wide?0:4.6/camera.aspect);
  FOCUS.copy(take.at).addScaledVector(MAP_RIGHT,-span*camera.aspect*(wide?.225:-.06));
  FOCUS.y=wide?.87:.68+span*.192;
  FOCUS.z-=.52*(1-take.progress);
  camera.follow(FOCUS,span,dt,snap);
}
