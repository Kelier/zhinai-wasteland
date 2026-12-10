import {BufferAttribute,BufferGeometry,CylinderGeometry,SurfaceMaterial,Color,InstancedMesh,Matrix4,MeshBasicMaterial,Quaternion,Vector3} from '../native';
import {EFFECT_DESIGN} from '../loadout/circuitDesign';
import {skillSpec,type Skill,type Trigger} from '../loadout/skills';
import {blendPoses,circuitPose,fieldRadius,preparationPose,scoreFor,type CircuitPose} from './circuitMotion';

import type {ArcSegment} from './circuitArc';

type Point=readonly [number,number,number];
type Stroke=(a:Point,b:Point,width:number,tone?:number)=>void;
const TAU=Math.PI*2,UP=new Vector3(0,1,0),CAPACITY=1152;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
interface Cast{ignite:boolean;arcs:readonly ArcSegment[];skill:Skill;start:Vector3;point:Vector3;contact?:Vector3;hero:Vector3;yaw:number;age:number;length:number;ground:number}
/** 六面棱体的每个切面都有独立明暗，可作冰片、铜壳尖与脱落甲片。 */
function cutGlass():BufferGeometry{
 const vertices:number[]=[],colors:number[]=[],bands=[.92,.70,.42,.49,.68,1.00];
 for(let i=0;i<6;i++){
  const a=TAU*i/6,b=TAU*(i+1)/6,left=[.5*Math.cos(a),-.16,.5*Math.sin(a)],right=[.5*Math.cos(b),-.16,.5*Math.sin(b)];
  vertices.push(...left,.05,.5,0,...right,...right,0,-.5,0,...left);
  for(let j=0;j<6;j++){const shade=bands[i]*(j<3?1:.69);colors.push(shade,shade,shade);}
 }
 const geometry=new BufferGeometry().setAttribute('position',new BufferAttribute(Float32Array.from(vertices),3)).setAttribute('color',new BufferAttribute(Float32Array.from(colors),3));
 geometry.computeVertexNormals();return geometry;
}
/** 在轨道或开放曲线上绘制有体积的小段，可画出回卷、封口或拖尾。 */
function curve(draw:Stroke,n:number,point:(u:number)=>Point,width:number,tone:number):void{
 let prev=point(0);
 for(let i=1;i<=n;i++){const next=point(i/n);draw(prev,next,width,tone);prev=next;}
}
/** 回路释放源的八种动作笔迹。笔迹坐标以角色脚底为原点。 */
function ignition(c:Cast,t:number,draw:Stroke):void{
 const w=.047*(1-t),fade=Math.sin(Math.PI*t),reach=.14+.66*t;
 switch(c.skill.trigger){
  case 'hit':for(const s of [-1,1])draw([s*.08,.72,.44],[s*(.10+.23*t),.62+.16*fade,.46-reach],w,1);break;
  case 'critical':for(const s of [-1,1])draw([s*(.02+.26*(1-t)),.84,.48],[s*(.02+.26*(1-t)),.84,.76+reach],w,1);break;
  case 'melee':curve(draw,13,u=>{const a=-1.55+u*(.41+2.55*t);return [Math.sin(a)*.85,.35+.49*u,Math.cos(a)*.92];},w*1.6,1);break;
  case 'kill':for(let k=0;k<6;k++){const a=k*TAU/6;draw([Math.cos(a)*(.66-.40*t),.84+.22*fade,Math.sin(a)*.52],[Math.cos(a)*(.56-.38*t),.89+.24*fade,Math.sin(a)*.44],w*1.4,1);}break;
  case 'reload':curve(draw,12,u=>[.17+.25*Math.cos(u*TAU*t),.62+.20*Math.sin(u*TAU*t),.39+.1*u],w,1);break;
  case 'dash':for(const s of [-1,1])draw([s*.18,.11,.20],[s*(.29+.15*t),.08,-.38-1.10*t],w*1.4,1);break;
  case 'hurt':for(let k=0;k<5;k++){const a=k*1.27;draw([Math.cos(a)*.30,.62+Math.sin(a)*.25,0],[Math.cos(a)*(.36+.39*t),.62+Math.sin(a)*(.31+.35*t),-.07],w*1.2,1);}break;
  case 'secure':for(const s of [-1,1])draw([s*.31,.98-.42*t,.26],[s*.31,.98-.42*t,-.26],w*1.7,1);break;
 }
}
/** 八种触发动词在前半拍留下不同的实物碎片，结果层再沿原有效果的真实落点展开。 */
function actionDebris(c:Cast,t:number,facet:Stroke):void{
 const v=1-(1-t)**2,jump=Math.sin(Math.PI*t);
 for(let k=0;k<4;k++){
  const s=k%2===0?-1:1,u=.20+Math.floor(k/2)*.38,a=k*TAU/4;
  let base:Point,tip:Point;
  switch(c.skill.trigger){
   case 'hit':base=[s*(.12+.29*v),.65+u*jump,.25-.37*v];tip=[base[0]+s*.12,base[1]+.08,.18-.50*v];break;
   case 'critical':base=[s*(.28-.19*v),.79+u*.33,.38+v*.32];tip=[s*.035,.83+u*.31,.59+v*.32];break;
   case 'melee':base=[Math.sin(a+2*v)*.74,.22+u*.49,Math.cos(a+2*v)*.78];tip=[Math.sin(a+2*v+.22)*.98,base[1]+.16,Math.cos(a+2*v+.22)*.98];break;
   case 'kill':base=[s*(.79-.54*v),.24+u*.4,.33-u];tip=[s*(.59-.43*v),base[1]+.31*jump,.24-u];break;
   case 'reload':base=[.17+s*.21,.48+v*.5,-.17+u*.52];tip=[base[0]+.07,.66+v*.5,base[2]-.06];break;
   case 'dash':base=[s*.23,.10+u*.13,-.2-v*(1+u)];tip=[s*(.32+.1*v),.13+u*.25,base[2]-.33];break;
   case 'hurt':base=[Math.cos(a)*(.31+.35*v),.48+u*.25,Math.sin(a)*(.31+.35*v)];tip=[base[0]*1.28,base[1]+.25*jump,base[2]*1.28];break;
   case 'secure':base=[s*(.28-.08*v),.22+u*.66+v*.39,.21];tip=[base[0],base[1]+.23,.21];break;
  }
  facet(base,tip,(.065+.055*jump)*(1-t*.65),k%2);
 }
}
/** 三维结果直接绘在受益者或受击点，电弧与钩缆连接实际结算的目标。 */
function outcome(c:Cast,t:number,draw:Stroke,facet:Stroke):void{
 const {effect,trigger}=c.skill,fade=Math.min(1,(1-t)*5),w=.040*fade,pop=Math.sin(Math.PI*t),growth=1-(1-t)**2;
 if(effect==='pressure'||effect==='frost'){
  const radius=(u:number)=>fieldRadius(trigger,u*TAU);
  if(effect==='pressure'){
   for(let wave=0;wave<2;wave++){
    const u=clamp((t-wave*.18)*1.35);if(u<=0||u>=1)continue;
    curve(draw,48,a=>{const r=radius(a)*(.12+.88*(1-(1-u)**2));return [Math.sin(a*TAU)*r,.07+.12*Math.sin(Math.PI*u),Math.cos(a*TAU)*r];},w*(wave?.82:1.5)*(1-u*.55),wave);
   }
   for(let i=0;i<8;i++){const a=i/8,r=radius(a)*growth*.84,x=Math.sin(a*TAU),z=Math.cos(a*TAU);facet([x*r,.08,z*r],[x*(r+.17),.10+.47*pop,z*(r+.17)],.17*pop,1);}
  }else{
   for(let k=0;k<12;k++){const a=k/12,r=radius(a)*(.64+.22*(k%2)),x=Math.sin(a*TAU),z=Math.cos(a*TAU);
    const u=clamp(t*2.6-(k%3)*.25),h=(.48+.33*(k%2))*u*fade;
    draw([x*r*u*.38,.06,z*r*u*.38],[x*r*u,.08,z*r*u],w*.56,0);
    if(u>.15){
     facet([x*r*u,.03,z*r*u],[x*(r*u+.21),h+.14*u*fade,z*(r*u+.21)],(.14+.11*(k%2))*u*fade,0);
     facet([x*r*u,.07,z*r*u],[x*(r*u+.22)+z*.16,h*.63,z*(r*u+.22)-x*.16],.12*u*fade,1);
    }
   }
  }
  return;
 }
 if(effect==='conduit'||effect==='draw'){
  if(!c.contact){for(let k=0;k<4;k++){const x=Math.cos(k*1.57),z=Math.sin(k*1.57);draw([0,.06,0],[x*.25*pop,.2*pop,z*.25*pop],w,0);}return;}
  // 将实际端点投进本地坐标，线条止于命中点。
  const origin=effect==='draw'?c.hero:c.point,delta=c.contact.clone().sub(origin),cs=Math.cos(c.yaw),sn=Math.sin(c.yaw);
  const endX=delta.x*cs-delta.z*sn,endZ=-delta.x*sn-delta.z*cs,base=effect==='draw'?.61:0;
  const h=delta.y,dist=Math.max(.01,Math.hypot(endX,endZ)),sideX=endZ/dist,sideZ=-endX/dist;
  for(let j=0;j<2;j++)curve(draw,14,u=>{
   const travel=effect==='draw'?clamp(t*7)*(1-.49*clamp((t-.25)/.75)):1,v=u*travel,arch=Math.sin(Math.PI*v);
   const kink=effect==='conduit'&&trigger==='critical'?(j?-.041:.041):effect==='draw'?Math.sin(v*TAU*3.2-t*12+j*Math.PI)*.11*(1-t):Math.sin(Math.round(v*14)*12.3+Math.floor(t*14)*1.7+j)*.24;
   return [endX*v+kink*arch*sideX,base+(h-base)*v+arch*(effect==='draw'?.23*(1-t):.12*Math.sin(v*14+j)),endZ*v+kink*arch*sideZ];
  },w*(effect==='draw'?1.28:.89),j);
  if(effect==='conduit'){facet([endX,h-.19*pop,endZ],[endX,h+.31*pop,endZ],.24*pop,1);}
  if(effect==='draw'&&t>.15){const v=1-.49*clamp((t-.25)/.75),y=base+(h-base)*v;
   facet([endX*(v-.12),y+.01,endZ*(v-.12)],[endX*v,y,endZ*v],.12*fade,0);
   for(const s of [-1,1])draw([endX*v,y,endZ*v],[endX*(v-.12)+sideX*.19*s,y+.14,endZ*(v-.12)+sideZ*.19*s],w*1.9,1);}
  return;
 }
 switch(effect){
  case 'shield':for(let k=0;k<4;k++){const a=(k+.5)*TAU/4,r=.47+.27*(1-growth);
   facet([Math.sin(a)*r,.31,Math.cos(a)*r],[Math.sin(a)*r,1.08,Math.cos(a)*r],.32*pop,0);
   for(const s of [-1,1]){const side=a+s*.44,x=Math.sin(side)*r,z=Math.cos(side)*r;
    draw([Math.sin(a)*r,1.08,Math.cos(a)*r*.75],[x,.92,z],w*1.25,1);draw([x,.92,z],[x*.94,.47,z*.94],w*1.45,0);
    draw([x*.94,.47,z*.94],[Math.sin(a)*r*.70,.33,Math.cos(a)*r*.70],w*1.5,0);}
  }break;
  case 'repair':for(let k=0;k<3;k++){const f=clamp(t*1.6-k*.21),a=k*TAU/3+f*3.2,r=.48*(1-f)+.08,x=Math.sin(a)*r,z=Math.cos(a)*r,y=.13+.53*f;
   draw([x-.12*pop,y,z],[x+.12*pop,y,z],w*1.5,1);draw([x,y-.13*pop,z],[x,y+.13*pop,z],w*1.5,0);
   curve(draw,6,u=>{const b=a-u*.9;return [Math.sin(b)*(r+.08*u),y-.18*u,Math.cos(b)*(r+.08*u)];},w*.62,0);
  }break;
  case 'overdrive':for(const s of [-1,1])for(let j=0;j<3;j++){const v=(t*1.7+j/3)%1;
   facet([s*.23,.59+v*.34,-.15-v*.32],[s*(.31+.10*v),.85+v*.54,-.32-v*.44],w*(3.4-v),0);
   draw([s*.22,.57+v*.34,-.14-v*.32],[s*(.32+.11*v),.69+v*.48,-.24-v*.40],w*(2-v),j%2);
  }break;
  case 'stride':for(const s of [-1,1])for(let j=0;j<3;j++){const v=(t+j/3)%1,z=-v*1.65;
   facet([s*.21,.08,z],[s*.32,.11,z-.35],w*2.3,1);
   draw([s*(.19+.13*v),.09,z],[s*(.29+.14*v),.13,z-.27],w*(1.8-v),j%2);
  }break;
  case 'reserve':for(let j=0;j<3;j++){const v=clamp(t*1.62-j*.24),s=j%2?-1:1,x=s*.67*(1-v),y=.18+.65*v+.55*Math.sin(v*Math.PI),z=.14-.47*v,tilt=.14*Math.cos(v*3+j);
   draw([x,y,z],[x+tilt,y+.18,z-.06],w*2.2,0);facet([x+tilt,y+.16,z-.06],[x+tilt*1.22,y+.26,z-.08],w*2.2,1);draw([x+tilt*.86,y+.15,z-.05],[x+tilt,y+.20,z-.06],w*2.6,1);
  }break;
  case 'recycle':for(let k=0;k<8;k++){const a=k*TAU/8+t*TAU;
   draw([.12+.32*Math.cos(a),.65+.32*Math.sin(a),.28],[.12+.40*Math.cos(a),.65+.40*Math.sin(a),.28],w*1.6,0);}
   for(let j=0;j<2;j++)curve(draw,22,u=>{const a=(u*.80+t*(j?-1.2:1.2))*TAU,r=j?.22:.36;
   return [.12+r*Math.cos(a),.65+r*Math.sin(a),.28+j*.16];},w*(j?1:1.5),j);break;
  case 'reset':for(let j=0;j<3;j++){const v=clamp(t*1.62-j*.20),z=-1.12*(1-v),y=.11+.30*Math.sin(v*Math.PI);
   for(const s of [-1,1])draw([0,y,z+.18],[s*(.26-.10*v),y+.09,z-.10],w*1.6,j%2);
  }break;
 }
}

/** 角色动作与特效共享同一释放记录，多槽同时触发时保留全部轨迹。 */
export class CircuitTheatre{
 readonly mesh=new InstancedMesh(new CylinderGeometry(.36,.51,1,7),new MeshBasicMaterial({color:0xf8faf3,emissive:0x13150f}),CAPACITY);
 private readonly facets=new InstancedMesh(cutGlass(),new SurfaceMaterial({color:0xffffff,vertexColors:true,tile:-24,metalness:.26,roughness:.35,emissive:0x0a1119}),320);
 private active:Cast[]=[];
 private count=0;
 private readonly matrix=new Matrix4();
 private readonly a=new Vector3();private readonly b=new Vector3();private readonly size=new Vector3();private readonly rotation=new Quaternion();
 private readonly palette=new Map<number,Color>();
 /** 建立共享笔迹与棱面两个批次，两者复用所有实例。 */
 constructor(){this.mesh.count=0;this.mesh.visible=false;this.mesh.frustumCulled=false;this.facets.count=0;this.facets.frustumCulled=false;this.mesh.add(this.facets);}
 /** 记录技能真正的释放点和目标，运动增益会持续跟随玩家。 */
 play(skill:Skill,hero:Vector3,yaw:number,point:Vector3,contact?:Vector3,ground=hero.y,arcs:readonly ArcSegment[]=[]):void{
  if(this.active.length>=9)this.active.shift();
  const ignite=!this.active.some(c=>c.age===0&&c.skill.trigger===skill.trigger);
  this.active.push({ignite,arcs,skill,hero,start:hero.clone(),point:point.clone(),contact:contact?.clone(),yaw,ground,age:0,length:scoreFor(skill).length});
 }
 /** 同时触发的姿态取尚未结束的最近一次，分别保留各回路的特效。 */
 get trigger(){return this.active.at(-1)?.skill.trigger;}
 /** 读取当前身体骨架的动作采样。 */
 get pose():CircuitPose|undefined{
  if(this.active.length===1){const c=this.active[0];return circuitPose(c.skill,c.age);}
  let current:CircuitPose|undefined,total=0;
  for(const c of this.active){
   const w=Math.min(1,c.age/.10,(c.length-c.age)/.12);if(w<=0)continue;
   total+=w;const pose=circuitPose(c.skill,c.age);current=current?blendPoses(current,pose,w/total):pose;
  }
  return current;
 }
 /** 装填和近战使用实际动作进度，优先响应已经释放的回路。 */
 performing(ids:readonly string[],cooldowns:ReadonlyMap<string,number>,now:number,trigger:Trigger,u:number){
  const live=this.pose;if(live||u<=0||u>=1)return live;
  for(const id of ids){const skill=skillSpec(id);if(skill?.trigger===trigger&&(cooldowns.get(id)??0)<=now)return preparationPose(skill,u);}
 }
 /** 切场时释放运动记录和待绘实例。 */
 clear():void{this.active=[];this.mesh.count=0;this.mesh.visible=false;this.facets.count=0;this.facets.visible=false;}
 /** 按秒推进所有回路，在一次实例绘制中输出地面、立体部件和真实连接。 */
 update(dt:number):void{
  if(!this.active.length&&!this.mesh.visible)return;
  this.count=0;this.facets.count=0;
  for(const c of this.active){
   c.age+=dt;const t=c.age/c.length;if(t>=1)continue;
   const ink=EFFECT_DESIGN[c.skill.effect],cs=Math.cos(c.yaw),sn=Math.sin(c.yaw);
   let origin=c.hero,level=0;
   const instance=(batch:InstancedMesh,p:Point,q:Point,width:number,tone:number)=>{
    const facet=batch===this.facets,index=facet?batch.count:this.count;
    if(width<.003||index>=batch.capacity)return;
    const a=this.a.set(origin.x+p[0]*cs-p[2]*sn,origin.y+level+p[1],origin.z-p[0]*sn-p[2]*cs);
    const b=this.b.set(origin.x+q[0]*cs-q[2]*sn,origin.y+level+q[1],origin.z-q[0]*sn-q[2]*cs).sub(a);
    const length=b.length();if(length<.004)return;
    a.addScaledVector(b,.5);this.rotation.setFromUnitVectors(UP,b.multiplyScalar(1/length));
    const hex=tone?ink.foil:ink.ink;let color=this.palette.get(hex);if(!color){color=new Color(hex);this.palette.set(hex,color);}
    this.matrix.compose(a,this.rotation,this.size.set(width,length+width*.23,width));batch.setMatrixAt(index,this.matrix);batch.setColorAt(index,color);
    if(facet)batch.count++;else this.count++;
   };
   const draw:Stroke=(a,b,w,tone=0)=>instance(this.mesh,a,b,w,tone);
   const facet:Stroke=(a,b,w,tone=0)=>instance(this.facets,a,b,w,tone);
   if(c.ignite&&t<.42){origin=c.skill.trigger==='dash'?c.start:c.hero;ignition(c,t/.42,draw);actionDebris(c,t/.42,facet);}
   origin=c.hero;const effect=c.skill.effect;
   if(effect==='pressure'||effect==='frost'){origin=c.point;level=c.ground-c.point.y;}
   if(effect==='conduit'||(effect==='draw'&&!c.contact))origin=c.point;
   if(c.arcs.length){
    for(const [index,arc] of c.arcs.entries()){
     // 跳链逐段亮起，直贯只画相邻两点之间的针锋，避免重复叠亮。
     const delay=c.skill.trigger==='kill'?index*.13:0;
     if(t<delay)continue;
     origin=c.skill.trigger==='critical'&&index>0?c.arcs[index-1]!.to:arc.from;
     outcome({...c,point:origin,contact:arc.to},(t-delay)/(1-delay),draw,facet);
    }
   }else outcome(c,t,draw,facet);
  }
  this.active=this.active.filter(c=>c.age<c.length);
  this.mesh.count=this.count;this.mesh.visible=this.count+this.facets.count>0;this.facets.visible=this.facets.count>0;
  this.facets.instanceMatrix.needsUpdate=true;if(this.facets.instanceColor)this.facets.instanceColor.needsUpdate=true;
  this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
 }
}
