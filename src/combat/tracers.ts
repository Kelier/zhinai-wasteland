import {BoxGeometry,BufferGeometry,mergeGeometries,Group,Mesh,MeshBasicMaterial,Vector3} from '../native';
import type {Gun} from '../loadout/arsenal';

const UP=new Vector3(0,1,0);
/** 在一倍长的轨迹内拼接像素节片；各枪使用相同池化路径、不同头型。 */
function stepped(parts:readonly (readonly [number,number,number,number,number,number])[]):BufferGeometry{
  return mergeGeometries(parts.map(([x,y,z,w,h,d])=>new BoxGeometry(w,h,d).translate(x,y,z)));
}
const STEM=stepped([[0,-.43,0,.20,.14,.20],[0,-.24,0,.32,.19,.32],[0,.02,0,.52,.23,.52],[0,.31,0,.80,.29,.80]]);
const CORE=stepped([[0,-.24,0,.62,.45,.62],[0,.25,0,.89,.48,.89]]);
const POINT=stepped([[0,-.16,0,1,.68,.80],[0,.25,0,.58,.16,.52],[0,.415,0,.27,.17,.23]]);
const BUBBLE=stepped([[0,0,0,1,.52,.65],[0,0,0,.65,.52,1],[0,0,0,.63,.95,.63]]);
const NEEDLE=stepped([[0,-.32,0,.83,.33,.83],[0,0,0,.38,.35,.38],[0,.33,0,.17,.31,.17]]);
const WEDGE=stepped([[-.38,-.14,0,.22,.34,.32],[.38,-.14,0,.22,.34,.32],[0,.11,0,.57,.26,.32],[0,.33,0,.25,.24,.32]]);
const SLUG=stepped([[0,-.06,0,.78,.81,.78],[0,.40,0,.57,.14,.57]]);
const LENS=stepped([[0,0,0,1,.25,.5],[0,0,0,.5,.25,1],[0,0,0,.61,.80,.61]]);
const SIGNATURES={
 soda:{head:SLUG,width:.12,tail:1.2},'cutter-round':{head:WEDGE,width:.27,tail:4.8},
 'foam-bell':{head:BUBBLE,width:.47,tail:1.25},'cold-flare':{head:NEEDLE,width:.18,tail:3.7},
 'short-circuit':{head:NEEDLE,width:.19,tail:5.1},'anchor-bolt':{head:SLUG,width:.34,tail:2.4},
 tidefork:{head:NEEDLE,width:.22,tail:2.2},'glass-saw':{head:WEDGE,width:.22,tail:1.35},
 daybreak:{head:LENS,width:.39,tail:7},
} as const;
const MAX_TRACERS=72;
interface Packet{
  root:Group;wake:Mesh;head:Mesh;core:Mesh;length:number;width:number;life:number;age:number;tail:number;beam:boolean;
}

/** 从命中段内部求出弹头和尾迹的位置，近墙射击同样会裁剪到撞击面。 */
export function tracerEnvelope(length:number,progress:number,tail:number,beam:boolean):[number,number]{
  const head=Math.min(length,(.12+Math.min(1,progress/.67)*.88)*length);
  const fade=Math.max(0,(progress-.67)/.33);
  const back=beam?head*fade:Math.max(0,head-tail*(1-fade));
  return [Math.min(back,head),head];
}

/** 池化的弹头、亮芯和有体积的渐细尾焰，同类弹头共享几何。 */
export class Tracers{
  private readonly active:Packet[]=[];
  private readonly spare:Packet[]=[];

  /** 装填一束实际射线。散弹、步枪、贯穿弹和能量束使用不同口径与留迹。 */
  launch(scene:Group,from:Vector3,to:Vector3,spec:Gun,color:number):void{
    const delta=to.clone().sub(from),length=delta.length();
    if(length<.025)return;
    const p=this.spare.pop()??(this.active.length>=MAX_TRACERS?this.active.shift()!:this.make());
    p.beam=spec.art==='beam';p.length=length;p.age=0;
    p.width=p.beam?.29:spec.art==='lance'?.22:spec.pellets>=3?.12:.19;
    p.tail=p.beam?length:spec.art==='lance'?5.6:spec.pellets>=3?1.75:3.55;
    const signature=SIGNATURES[spec.id as keyof typeof SIGNATURES];
    p.head.geometry=signature?.head??POINT;
    if(signature){p.width=signature.width*1.18;p.tail=p.beam?length:signature.tail;}
    p.life=Math.min(.25,.11+length*.0025);
    p.root.position.copy(from);p.root.quaternion.setFromUnitVectors(UP,delta.normalize());
    p.wake.material.color.setHex(color);p.wake.material.emissive.setHex(color);
    p.core.material.color.setHex(0xfff3cc);p.head.material.color.setHex(color);
    p.head.material.emissive.setHex(color);p.root.visible=true;scene.add(p.root);
    this.active.push(p);this.pose(p);
  }

  /** 视觉弹道与物理命中分离，命中停顿时仍完成尾焰消散。 */
  update(dt:number):void{
    for(let i=this.active.length-1;i>=0;i--){
      const p=this.active[i];p.age+=dt;
      if(p.age>=p.life){this.recycle(p);this.active.splice(i,1);}else this.pose(p);
    }
  }

  /** 切场立即回收旧场景中的可见弹件。 */
  clear():void{while(this.active.length)this.recycle(this.active.pop()!);}

  /** 从场景摘除，保留已经编译过的几何和材质。 */
  private recycle(p:Packet):void{p.root.parent?.remove(p.root);p.root.visible=false;this.spare.push(p);}

  /** 每束弹只创建三份独立材质，让同帧多种枪弹可分别染色。 */
  private make():Packet{
    const root=new Group(),wake=new Mesh(STEM,new MeshBasicMaterial({transparent:true,depthWrite:false})),
      core=new Mesh(CORE,new MeshBasicMaterial({emissive:0xfff1cb})),head=new Mesh(POINT,new MeshBasicMaterial({}));
    root.add(wake,core,head);return {root,wake,core,head,length:0,width:0,tail:0,age:0,life:1,beam:false};
  }

  /** 粗头在前，尾锥留在其后；缩短最后一帧避免射穿掩体。 */
  private pose(p:Packet):void{
    const t=p.age/p.life,[back,front]=tracerEnvelope(p.length,t,p.tail,p.beam);
    const span=Math.max(.001,front-back),tip=Math.min(span,p.width*(p.head.geometry===BUBBLE?1:2.15)),width=p.width*Math.min(1,(1-t)*5);
    p.wake.scale.set(width*1.7,span,width*1.7);p.wake.position.y=(back+front)*.5;
    p.wake.material.opacity=(1-t)*.53;
    p.core.scale.set(width*.64,span*.93,width*.64);p.core.position.y=front-span*.465;
    p.head.scale.set(width,tip,width);p.head.position.y=front-tip*.5;
  }
}
