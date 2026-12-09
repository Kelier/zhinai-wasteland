import {Vector3} from '../native';
import type {Physics,Collider} from '../physics';
import type {Gun} from '../loadout/arsenal';
import {pelletDirection} from './trajectory';

type Bore='bank'|'bud'|'cross'|'comb'|'drill'|'spiral'|'relayFork'|'shear';
interface Chamber{bore:Bore;every:number;detail:string;pitch:number}
export const CHAMBERS:Record<string,Chamber>={
  fizz:{bore:'bank',every:3,pitch:1,detail:'每第三颗瓶盖弹可沿硬表面反弹一次。'},
  deckhand:{bore:'cross',every:1,pitch:.36,detail:'双侧火线在四米处交汇，近距离交点能吃满两束。'},
  riveter:{bore:'drill',every:2,pitch:2,detail:'偶数铆钉增加两层贯穿，适合逼敌人排队。'},
  splitter:{bore:'bud',every:2,pitch:3.2,detail:'偶数次击发的首束行进 3.2 米后裂成三叉。'},
  coil:{bore:'spiral',every:1,pitch:.12,detail:'中央导流束两侧的副束左右交替换角。'},
  floe:{bore:'bank',every:2,pitch:2,detail:'每第二发冰芯最多折射两次，保留减速。'},
  brackish:{bore:'bud',every:1,pitch:4.8,detail:'盐焰先飞 4.8 米，再分出三股有溅射的火种。'},
  tug:{bore:'comb',every:4,pitch:.51,detail:'飞轮每第四拍排出三条平行火线。'},
  capillary:{bore:'cross',every:2,pitch:.76,detail:'偶数次击发生成宽距交叉的两条贯穿束。'},
  soda:{bore:'bank',every:2,pitch:1,detail:'每第二次击发的六粒弹丸均可反弹一次。'},
  'cutter-round':{bore:'drill',every:1,pitch:2,detail:'断钢芯额外贯穿两层目标，后排仍受衰减伤害。'},
  'foam-bell':{bore:'bud',every:1,pitch:2.8,detail:'离膛 2.8 米裂成三枚减速泡，贴脸时保留整团压力。'},
  'cold-flare':{bore:'comb',every:1,pitch:.64,detail:'三束冻结线平行飞行，适合横向封路。'},
  'short-circuit':{bore:'cross',every:1,pitch:.58,detail:'两极电极交汇，后续电弧从实际命中的机体发生。'},
  'anchor-bolt':{bore:'bank',every:1,pitch:1,detail:'锚芯可借一道墙转向并制动命中者。'},
  tidefork:{bore:'relayFork',every:1,pitch:3.5,detail:'中束在 3.5 米处分成三股，两翼在 6 米处再各自分流。'},
  'glass-saw':{bore:'shear',every:1,pitch:.14,detail:'五片玻屑先张开，外侧四片飞过 3.2 米后折向中轴，形成第二个交点。'},
  daybreak:{bore:'drill',every:1,pitch:3,detail:'储压束能穿透三层机体；等候 1.75 秒再打可蓄满。'},
};
const UP=new Vector3(0,1,0);
export interface Flight{origin:Vector3;dir:Vector3;range:number;power:number;banks:number;split:number;pierce:number;secondary:boolean;turn?:number;childPower?:number}

/** 由真实剩余弹数决定弹仓相位。侧管先检查口部净空，避免隔着墙生成子弹。 */
export function cartridge(gun:Gun,origin:Vector3,aim:Vector3,range:number,remaining:number,fan:boolean,charged:boolean,spread:number,rng:()=>number,physics:Physics):Flight[]{
  const chamber=CHAMBERS[gun.id],ordinal=gun.capacity-remaining,active=charged||ordinal%chamber.every===0;
  const bore=active?chamber.bore:null,side=new Vector3(-aim.z,0,aim.x).normalize(),out:Flight[]=[];
  const count=bore==='cross'?2:bore==='comb'?Math.max(3,gun.pellets):bore==='spiral'?Math.max(3,gun.pellets):gun.pellets;
  for(let i=0;i<count+Number(fan)*2;i++){
    const extra=i>=count,v=extra?(i===count?-1:1):(i-(count-1)/2);
    const offset=extra?0:bore==='comb'||bore==='cross'?v*chamber.pitch:0;
    const start=origin.clone().addScaledVector(side,offset);
    if(offset&&physics.cast(origin,side.clone().multiplyScalar(Math.sign(offset)),Math.abs(offset),.035,true).collider)continue;
    let dir=pelletDirection(aim,i,Math.max(1,count),spread,rng);
    if(extra)dir=aim.clone().applyAxisAngle(UP,v*.14);
    else if(bore==='cross')dir=origin.clone().addScaledVector(aim,4).sub(start).normalize();
    else if(bore==='comb')dir=aim.clone();
    else if(bore==='shear')dir=aim.clone().applyAxisAngle(UP,v*chamber.pitch);
    else if(bore==='relayFork')dir=aim.clone().applyAxisAngle(UP,v*.15);
    else if(bore==='spiral')dir=aim.clone().applyAxisAngle(UP,v*chamber.pitch*(ordinal%2?1:-1)+(v===0?0:Math.sin(ordinal*.9)*.085));
    const power=extra?.42:Math.min(1,gun.pellets/count)*(charged?1.30:1);
    out.push({origin:start,dir,range,power,banks:charged?Math.max(1,bore==='bank'?chamber.pitch:0):bore==='bank'?chamber.pitch:0,
      split:extra?0:bore==='relayFork'?(v===0?chamber.pitch:6):bore==='shear'&&v!==0?3.2:bore==='bud'&&i===Math.floor(count/2)?chamber.pitch:0,
      turn:!extra&&bore==='shear'?-v*.32:undefined,childPower:bore==='relayFork'?.42:undefined,pierce:bore==='drill'?chamber.pitch:0,secondary:extra||charged});
  }
  return out;
}

/** 根据第一段的真实命中截断分裂，反弹从碰撞面的外侧起步并消耗剩余射程。 */
export function continuations(f:Flight,point:Vector3,distance:number,wall:Collider|null,hit:boolean):Flight[]{
  const left=f.range-distance;if(hit||left<.14)return [];
  if(!wall&&f.split>0&&Math.abs(distance-f.split)<.015){
    if(f.turn)return [{...f,origin:point.clone(),dir:f.dir.clone().applyAxisAngle(UP,f.turn),range:left,power:f.power*.90,split:0,turn:undefined,secondary:true}];
    return [-.26,0,.26].map(angle=>({...f,origin:point.clone(),dir:f.dir.clone().applyAxisAngle(UP,angle),range:left,power:f.power*(f.childPower??.56),split:0,secondary:true}));
  }
  if(!wall||f.banks<=0||distance<.04)return [];
  const bounds=wall.bounds,faces:{gap:number;axis:'x'|'y'|'z';sign:number}[]=[];
  for(const axis of ['x','y','z'] as const)for(const sign of [-1,1]){
    if(f.dir[axis]*sign>=0)continue;
    faces.push({axis,sign,gap:Math.abs(point[axis]-(sign<0?bounds.min[axis]:bounds.max[axis]))});
  }
  faces.sort((a,b)=>a.gap-b.gap);const face=faces[0];if(!face)return [];
  const dir=f.dir.clone();dir[face.axis]*=-1;
  const start=point.clone();start[face.axis]+=face.sign*.012;
  return [{...f,origin:start,dir,range:left-.012,power:f.power*.75,banks:f.banks-1,split:0,secondary:true}];
}

/** 镜背签在一次真实反弹后额外折出两束短线，副束没有再次分裂或反弹的权限。 */
export function mirrorFlanks(reflected:Flight):Flight[]{
  return [-.19,.19].map(angle=>({...reflected,dir:reflected.dir.clone().applyAxisAngle(UP,angle),
    power:reflected.power*.40,range:Math.min(9,reflected.range),banks:0,split:0,pierce:0,secondary:true}));
}
