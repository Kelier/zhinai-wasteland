import { COURIER_SCALE } from '../courierDimensions';
import { Group, Mesh, PointLight,Vector3 } from '../native';
import { piece } from '../world';
import type { Courier } from '../courier';

const UP=new Vector3(0,1,0);
const TETHER=.23*COURIER_SCALE;

/** 保存当前与上一步的粒子位置，用距离约束实现 Verlet 拖尾。 */
class Tail {
  readonly current:Vector3[];
  private readonly previous:Vector3[];
  private anchor=new Vector3();
  private initialized=false;
  private lastScale=0;

  constructor(count:number,private readonly localSegment:number){
    this.current=Array.from({length:count},()=>new Vector3());
    this.previous=this.current.map(point=>point.clone());
  }

  /** 插入新帧时将绳索铺在锚点下方。 */
  reset(anchor:Vector3,segment:number):void{
    this.anchor.copy(anchor);this.initialized=true;
    for(const [i,point] of this.current.entries()){
      point.copy(anchor).addScaledVector(UP,-i*segment);
      this.previous[i].copy(point);
    }
  }

  /** 对点积分并迭代约束，第一点固定在骨骼。 */
  solve(anchor:Vector3,drag:Vector3,dt:number,floor:number,scale:number):void{
    const segment=this.localSegment*scale;
    if(!this.initialized||this.anchor.distanceToSquared(anchor)>18||this.lastScale!==scale)this.reset(anchor,segment);
    this.lastScale=scale;
    this.anchor.copy(anchor);
    this.current[0].copy(anchor);
    for(let i=1;i<this.current.length;i++){
      const point=this.current[i],previous=this.previous[i];
      const speed=point.clone().sub(previous).multiplyScalar(.91);
      previous.copy(point);
      point.add(speed).addScaledVector(UP,-12*dt*dt).addScaledVector(drag,dt*dt*6);
    }
    for(let attempt=0;attempt<6;attempt++){
      this.current[0].copy(anchor);
      for(let i=1;i<this.current.length;i++){
        const a=this.current[i-1],b=this.current[i],offset=b.clone().sub(a);
        const distance=offset.length();
        const excess=offset.multiplyScalar((distance-segment)/(distance||1));
        if(i===1)b.sub(excess);
        else {a.addScaledVector(excess,.5);b.addScaledVector(excess,-.5);}
        b.y=Math.max(floor+.19*scale,b.y);
      }
    }
  }
}

/** 快递员的胸背灯与侧面短斗篷。 */
export class CourierEquipment {
  readonly group=new Group();
  private readonly cape=new Tail(6,.079);
  private readonly tether=new Tail(2,.23);
  private readonly panels:Mesh[]=[];
  private readonly lantern=new Group();
  private readonly rope:Mesh;

  constructor(){
    for(let i=0;i<5;i++)this.panels.push(piece(this.group,i%2?0x9f5d3b:0xac6542,[0,0,0],[.48,.27,.038]));
    this.rope=piece(this.group,0x968c72,[0,0,0],[.020*COURIER_SCALE,TETHER,.020*COURIER_SCALE]);
    piece(this.lantern,0xb8935b,[0,.12,0],[.25,.08,.23]);
    piece(this.lantern,0xf9be72,[0,-.065,0],[.22,.28,.23],'box',true);
    piece(this.lantern,0x5c6150,[0,-.24,0],[.29,.08,.29]);
    const light=new PointLight(0xffce86,8.7,7.4);this.lantern.add(light);
    this.lantern.scale.setScalar(.75*COURIER_SCALE);
    this.group.add(this.lantern);
  }

  /** 根据胸背带的当前世界姿势悬挂侧灯和短布片，躯干起伏时一起运动。 */
  update(courier:Courier,yaw:number,time:number,velocity:Vector3,dt:number):void{
    const position=courier.root.position,scale=courier.root.scale.x;
    const back=new Vector3(-Math.sin(yaw),0,Math.cos(yaw));
    const right=new Vector3(Math.cos(yaw),0,Math.sin(yaw));
    const capeAnchor=courier.harness.localToWorld(new Vector3(.35,.012,.14));
    const clothForce=back.clone().multiplyScalar(1.84+velocity.length()*.5).addScaledVector(right,Math.sin(time*3.7)*1.5);
    this.cape.solve(capeAnchor,clothForce,dt,position.y,scale);
    const lampAnchor=courier.harness.localToWorld(new Vector3(-.37,.02,-.055));
    this.tether.solve(lampAnchor,velocity.clone().multiplyScalar(-2.1),dt,position.y,scale);
    for(const [i,panel] of this.panels.entries()){
      const a=this.cape.current[i],b=this.cape.current[i+1],direction=b.clone().sub(a);
      panel.position.copy(a).lerp(b,.5);
      panel.scale.set((.17-i*.017)*scale,direction.length()*1.17,.024*scale);
      panel.quaternion.setFromUnitVectors(UP,direction.normalize().multiplyScalar(-1));

    }
    const lamp=this.tether.current[1];
    this.lantern.scale.setScalar(.75*scale);
    this.lantern.position.copy(lamp);
    this.lantern.rotation.set((lamp.z-lampAnchor.z)*1.2,0,-(lamp.x-lampAnchor.x)*1.2);
    this.rope.scale.set(.020*scale,lampAnchor.distanceTo(lamp),.020*scale);
    this.rope.position.copy(lampAnchor).lerp(lamp,.5);
    this.rope.quaternion.setFromUnitVectors(UP,lampAnchor.clone().sub(lamp).normalize());
  }
}
