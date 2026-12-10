import { SOUTH_COAST,NORTH_COAST,SOUTH_HUB,REGION_DEPTH } from './island/regions';
import { Box3, Ray, Vector3 } from './native/math';
import { COURIER_SCALE,COURIER_STANCE } from './courierDimensions';
import type { Point } from './rules';

export interface Collider {
  bounds: Box3;
  enabled: boolean;
  kind: 'solid' | 'gate' | 'scan' | 'breakable';
  onShot?: (damage: number) => void;
}

const RAY = new Ray();
const HIT = new Vector3();
// 前后偏移、平面半径、下缘均为骨架单位，墙体和弹道在世界米制下检测。
const COURIER_FOOTPRINT = [[0,.49,0],[-.23,.21,.68],[.10,.24,1.60]] as const;
const COURIER_HIT_VOLUMES = [[0,.27,.23],[0,.67,.33],[0,1.02,.46],[.005,1.43,.32],[.085,1.81,.235]] as const;
const CELL_SIZE = 1.5;
const NAV_WIDTH = 128;
const NAV_HALF = NAV_WIDTH / 2;
const NAV_ORIGIN_Z=Math.floor(NORTH_COAST/CELL_SIZE)-2;
const NAV_HEIGHT=Math.ceil(SOUTH_COAST/CELL_SIZE)-NAV_ORIGIN_Z+3;
const MOVES = [[1,0],[-1,0],[0,1],[0,-1]] as const;

// 从南向北记录两侧岸宽；相邻省域共用同一个河口或山口截面。
const BANKS= [[41,44],[63,69],[34,31],[45,55],[32,42],[68,58],[30,27],[57,46],[32,37],[58,64],[39,33],[51,69],[27,34],[54,43],[38,41],[61,64],[44,40]] as const;
/** 西岸与东岸各自插值，形成盐田扇、沼泽湾、峡口和极地冰架。 */
export function islandHalfWidth(z:number,side=1):number{
  const t=Math.max(0,Math.min(16,(SOUTH_HUB+REGION_DEPTH*.5-z)/(REGION_DEPTH*.5)));
  const i=Math.floor(t),k=side<0?0:1,f=t-i,s=f*f*(3-2*f);
  const width=BANKS[i][k]+(BANKS[Math.min(16,i+1)][k]-BANKS[i][k])*s+1.3*Math.sin(z*.24+k);
  return width*Math.sqrt(Math.max(0,Math.min(1,Math.min(SOUTH_COAST-z,z-NORTH_COAST)/15)));
}

/** 管理独立碰撞层，供角色、相机、弹道和导航共用。 */
export class Physics {
  readonly colliders: Collider[] = [];
  private readonly nav = new Uint8Array(NAV_WIDTH * NAV_HEIGHT);
  private dirty = true;

  /** 设施可以提供自己的建筑边界，地表继续使用海岸线。 */
  constructor(private readonly floorDomain?:(x:number,z:number)=>boolean){}

  /** 根据中心和尺寸添加轴对齐代理。 */
  add(center: Point, size: Point, kind: Collider['kind'] = 'solid'): Collider {
    const half = new Vector3(...size).multiplyScalar(.5);
    const origin = new Vector3(...center);
    const collider = { bounds: new Box3(origin.clone().sub(half), origin.add(half)), enabled:true, kind };
    this.colliders.push(collider);
    this.dirty = true;
    return collider;
  }

  /** 切换代理并使导航数据失效。 */
  enable(collider: Collider, enabled: boolean): void {
    if (collider.enabled !== enabled) {
      collider.enabled = enabled;
      this.dirty = true;
    }
  }

  /** 检查垂直角色体是否可以占用某个位置。 */
  blocked(x: number, z: number, y: number, radius: number, height: number): boolean {
    for (const {bounds, enabled} of this.colliders) {
      if (!enabled || y + .11 >= bounds.max.y || y + height <= bounds.min.y) continue;
      if (x > bounds.min.x - radius && x < bounds.max.x + radius &&
          z > bounds.min.z - radius && z < bounds.max.z + radius) return true;
    }
    return false;
  }

  /** 用连续区间求两轴同时进入膨胀盒的时间，斜向冲刺也会命中细立柱。 */
  private sweep(position:Vector3,dx:number,dz:number,parts:number[][],height:number,lift:number):{time:number;axis:'x'|'z'}{
    let first=1,axis:'x'|'z'='x';
    for(const [ox,oz,r,h] of parts){
      const x=position.x+ox,z=position.z+oz,y=position.y+lift;
      for(const {bounds,enabled} of this.colliders){
        if(!enabled||y+h+.11>=bounds.max.y||y+height<=bounds.min.y)continue;
        const left=bounds.min.x-r-x,right=bounds.max.x+r-x,near=bounds.min.z-r-z,far=bounds.max.z+r-z;
        if((!dx&&(left>=-1e-8||right<=1e-8))||(!dz&&(near>=-1e-8||far<=1e-8)))continue;
        const tx=dx?(dx>0?left:right)/dx:-Infinity,tz=dz?(dz>0?near:far)/dz:-Infinity;
        const outX=dx?(dx>0?right:left)/dx:Infinity,outZ=dz?(dz>0?far:near)/dz:Infinity;
        const enter=Math.max(tx,tz),exit=Math.min(outX,outZ);
        if(exit<=1e-8||enter>exit||enter>=first)continue;
        // 初始重叠可沿最近出口退出，贴面移动也不会重复阻塞切向分量。
        if(enter< -1e-7){
          const xDepth=Math.min(-left,right),zDepth=Math.min(-near,far);
          const side=xDepth<zDepth?'x':'z';
          if(side==='x'?dx*(left+right)<=0:dz*(near+far)<=0)continue;
          first=0;axis=side;
        }else{first=Math.max(0,enter);axis=tx>=tz?'x':'z';}
      }
    }
    return {time:first,axis};
  }

  /** 通用角色沿墙滑行，高速侧移同样检验中途经过的薄墙。 */
  move(position:Vector3,dx:number,dz:number,radius=.31,height=1.4,step=.28):void{
    this.translate(position,dx,dz,[[0,0,radius,0]],height,step);
  }

  /** 按站姿覆盖双脚、肚腹和头部，用腹部半径检查窄通道。 */
  private footprint(yaw:number):number[][]{
    const x=Math.sin(yaw),z=-Math.cos(yaw);
    return COURIER_FOOTPRINT.map(([offset,radius,bottom])=>[x*offset*COURIER_SCALE,z*offset*COURIER_SCALE,radius*COURIER_SCALE,bottom*COURIER_SCALE]);
  }

  /** 对所有部位取相同的最大安全位移，防止长身穿进拐角。 */
  moveCourier(position:Vector3,dx:number,dz:number,yaw:number,height:number=COURIER_STANCE.height,step=.26):void{
    this.translate(position,dx,dz,this.footprint(yaw),height,step);
  }

  /** 检查指定高度的整副身体，用于跳跃时的顶棚碰撞。 */
  courierBlocked(position:Vector3,yaw:number,height:number):boolean{
    return this.footprint(yaw).some(([x,z,r,h])=>this.blocked(position.x+x,position.z+z,position.y+h,r,height-h));
  }

  /** 横移货柜先推开蛙身，蛙被另一面墙夹住时让货柜停在接触处。 */
  pushCourierX(position:Vector3,yaw:number,wall:Collider,dx:number):number{
    if(!dx)return 0;
    const box=wall.bounds,sign=Math.sign(dx),travel=Math.abs(dx);
    let clearance=travel;
    for(const [x,z,r,h] of this.footprint(yaw)){
      if(position.y+h+.11>=box.max.y||position.y+COURIER_STANCE.height<=box.min.y||
        position.z+z+r<=box.min.z||position.z+z-r>=box.max.z)continue;
      const center=position.x+x;
      if(sign*(center-(box.min.x+box.max.x)/2)<=0)continue;
      const gap=sign>0?center-r-box.max.x:box.min.x-center-r;
      clearance=Math.min(clearance,Math.max(0,gap));
    }
    if(clearance>=travel)return dx;
    const before=position.x;
    this.moveCourier(position,sign*(travel-clearance),0,yaw,COURIER_STANCE.height,0);
    return sign*clearance+position.x-before;
  }

  /** 扇形分段检验身体旋转，鼻尖或臀部触墙时保留最后一个安全方位。 */
  turnCourier(position:Vector3,yaw:number,turn:number,height:number):number{
    const steps=Math.ceil(Math.abs(turn)/.07);
    for(let i=1;i<=steps;i++){
      const next=yaw+turn*i/steps;
      if(this.courierBlocked(position,next,height)){
        return yaw+turn*(i-1)/steps;
      }
    }
    return yaw+turn;
  }

  /** 走到最早接触点，把剩余位移投影到墙面；另一面墙可在第二次扫描封住拐角。 */
  private translate(position:Vector3,dx:number,dz:number,parts:number[][],height:number,step:number):void{
    if(this.floorDomain){
      if(!this.floorDomain(position.x,position.z+dz))dz=0;
      if(!this.floorDomain(position.x+dx,position.z+dz))dx=0;
    }else{
      if(position.z+dz<NORTH_COAST+1||position.z+dz>SOUTH_COAST-1)dz=0;
      const nextX=position.x+dx,nextZ=position.z+dz;
      if(Math.abs(nextX)>islandHalfWidth(nextZ,nextX)-1){
        if(Math.abs(position.x)>islandHalfWidth(nextZ,position.x)-1)dz=0;
        if(Math.abs(nextX)>islandHalfWidth(position.z+dz,nextX)-1)dx=0;
      }
    }
    for(let pass=0;pass<2&&(dx||dz);pass++){
      const hit=this.sweep(position,dx,dz,parts,height,0);
      if(hit.time<1&&step>0){
        const top=this.floor(position.x+dx,position.z+dz,position.y+step+.001);
        if(top>position.y&&top<=position.y+step&&this.sweep(position,dx,dz,parts,height,top-position.y).time===1){
          position.y=top;position.x+=dx;position.z+=dz;return;
        }
      }
      position.x+=dx*hit.time;position.z+=dz*hit.time;
      if(hit.time>=1)return;
      dx=hit.axis==='x'?0:dx*(1-hit.time);
      dz=hit.axis==='z'?0:dz*(1-hit.time);
    }
  }

  /** 找出地面敌人与蛙身胶囊之间的交叠，为两侧提供分离方向。 */
  courierContact(position:Vector3,yaw:number,other:Vector3,radius:number):Vector3|null{
    if(other.y-position.y>COURIER_STANCE.height||position.y-other.y>radius*2)return null;
    const forward=new Vector3(Math.sin(yaw),0,-Math.cos(yaw));
    const along=Math.max(-.035*COURIER_SCALE,Math.min(.035*COURIER_SCALE,other.clone().sub(position).dot(forward)));
    const normal=position.clone().addScaledVector(forward,along).sub(other).setY(0);
    const distance=normal.length(),gap=COURIER_STANCE.radius+radius-distance;
    if(gap<=0)return null;
    if(distance<.0001)normal.set(-forward.z,0,forward.x);
    return normal.normalize().multiplyScalar(gap+.001);
  }

  /** 对敌方弹道逐段检验臀、胸和头；用最近点处理弹头已经在体内的情况。 */
  hitsCourier(position:Vector3,yaw:number,start:Vector3,direction:Vector3,travel:number,padding:number,tucked=false):boolean{
    const forwardX=Math.sin(yaw),forwardZ=-Math.cos(yaw);
    return COURIER_HIT_VOLUMES.some(([offset,height,radius])=>{
      const x=position.x+forwardX*offset*COURIER_SCALE-start.x;
      const y=position.y+(height-(tucked?Math.min(.37,height*.20):0))*COURIER_SCALE-start.y;
      const z=position.z+forwardZ*offset*COURIER_SCALE-start.z;
      const along=Math.max(0,Math.min(travel,x*direction.x+y*direction.y+z*direction.z));
      return (x-direction.x*along)**2+(y-direction.y*along)**2+(z-direction.z*along)**2<=(radius*COURIER_SCALE+padding)**2;
    });
  }

  /** 获取当前脚下最高可落地表面。 */
  floor(x: number, z: number, limit: number, radius = .28): number {
    let height = 0;
    for (const {bounds, enabled} of this.colliders) {
      if (!enabled || bounds.max.y <= height || bounds.max.y > limit) continue;
      if (x > bounds.min.x - radius && x < bounds.max.x + radius &&
          z > bounds.min.z - radius && z < bounds.max.z + radius) height = bounds.max.y;
    }
    return height;
  }

  /** 测试墙体遮挡，膨胀代理时用于近似球形镜头碰撞。 */
  cast(origin: Vector3, direction: Vector3, range: number, padding = 0, stopInside = false): { distance: number; collider: Collider | null } {
    RAY.set(origin,direction);
    let distance = range;
    let collider: Collider | null = null;
    const expanded = padding ? new Box3() : null;
    for (const candidate of this.colliders) {
      if (!candidate.enabled) continue;
      const bounds = expanded ? expanded.copy(candidate.bounds).expandByScalar(padding) : candidate.bounds;
      if(bounds.containsPoint(origin)){
        if(stopInside)return {distance:0,collider:candidate};
        continue;
      }
      const impact = RAY.intersectBox(bounds, HIT);
      if (!impact) continue;
      const hitDistance = impact.distanceTo(origin);
      if (hitDistance < distance) { distance = hitDistance; collider = candidate; }
    }
    return { distance, collider };
  }

  /** 优先走直线，遇墙时查询基于代理的 A* 路径。 */
  path(from: Vector3, goal: Vector3): Vector3[] {
    if (this.dirty) this.rebuildNav();
    const sx = Math.round(from.x / CELL_SIZE) + NAV_HALF;
    const sz = Math.round(from.z / CELL_SIZE) - NAV_ORIGIN_Z;
    const gx = Math.round(goal.x / CELL_SIZE) + NAV_HALF;
    const gz = Math.round(goal.z / CELL_SIZE) - NAV_ORIGIN_Z;
    if ([sx,gx].some(value=>value<0||value>=NAV_WIDTH)||[sz,gz].some(value=>value<0||value>=NAV_HEIGHT)) return [];
    const start = sz * NAV_WIDTH + sx;
    const open = [{id:start, x:sx, z:sz, g:0, f:0}];
    const costs = new Map<number,number>([[start,0]]);
    const parents = new Map<number,number>();
    let nearest = start;
    let nearestDistance = Infinity;
    for (let attempts=0; open.length && attempts < 350; attempts++) {
      open.sort((a,b)=>b.f-a.f);
      const current = open.pop()!;
      if (current.g !== costs.get(current.id)) continue;
      const distance = Math.abs(gx-current.x) + Math.abs(gz-current.z);
      if (distance < nearestDistance) { nearest = current.id; nearestDistance = distance; }
      if (distance <= 1) break;
      for (const [dx,dz] of MOVES) {
        const x = current.x+dx;
        const z = current.z+dz;
        if (x < 0 || z < 0 || x >= NAV_WIDTH || z >= NAV_HEIGHT) continue;
        const id = z*NAV_WIDTH+x;
        const g = current.g+1;
        if (this.nav[id] || g >= (costs.get(id) ?? Infinity)) continue;
        costs.set(id,g);
        parents.set(id,current.id);
        open.push({id,x,z,g,f:g + Math.abs(gx-x) + Math.abs(gz-z)});
      }
    }
    const points: Vector3[] = [];
    for (let cursor = nearest; cursor !== start;) {
      points.push(new Vector3((cursor%NAV_WIDTH-NAV_HALF)*CELL_SIZE,0,(Math.floor(cursor/NAV_WIDTH)+NAV_ORIGIN_Z)*CELL_SIZE));
      cursor = parents.get(cursor) ?? start;
    }
    return points.reverse();
  }

  /** 从可走空间重建导航栅格。 */
  private rebuildNav(): void {
    // 先描海岸，再光栅化有效代理，避免每个导航格遍历整片大陆的设施。
    for(let zi=0;zi<NAV_HEIGHT;zi++){
      const z=(zi+NAV_ORIGIN_Z)*CELL_SIZE,west=islandHalfWidth(z,-1),east=islandHalfWidth(z);
      for(let xi=0;xi<NAV_WIDTH;xi++){
        const x=(xi-NAV_HALF)*CELL_SIZE;
        this.nav[zi*NAV_WIDTH+xi]=Number(!(this.floorDomain?this.floorDomain(x,z):z>=NORTH_COAST+1&&z<=SOUTH_COAST-1&&x>=1-west&&x<=east-1));
      }
    }
    for(const {enabled,bounds} of this.colliders){
      if(!enabled||bounds.max.y<=.11||bounds.min.y>=1.55)continue;
      const left=Math.max(0,Math.floor((bounds.min.x-.58)/CELL_SIZE)+1+NAV_HALF);
      const right=Math.min(NAV_WIDTH,Math.ceil((bounds.max.x+.58)/CELL_SIZE)+NAV_HALF);
      if(right<=left)continue;
      const top=Math.max(0,Math.floor((bounds.min.z-.58)/CELL_SIZE)+1-NAV_ORIGIN_Z);
      const bottom=Math.min(NAV_HEIGHT,Math.ceil((bounds.max.z+.58)/CELL_SIZE)-NAV_ORIGIN_Z);
      for(let row=top;row<bottom;row++)this.nav.fill(1,row*NAV_WIDTH+left,row*NAV_WIDTH+right);
    }
    this.dirty = false;
  }
}
