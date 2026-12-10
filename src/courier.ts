import type {CircuitPose} from './combat/circuitMotion';
import type {Collider,Physics} from './physics';
import { Bone,Group,Mesh,Matrix4,Vector3,CylinderGeometry,SphereGeometry,SurfaceMaterial } from './native';
import { COURIER_SCALE } from './courierDimensions';
import {BUTTER,OLIVE,IRIS,INK,NECK_Y,NECK_Z,makeFrogSkin,poseFrogSkin,makeLegSkin,poseLegSkin,type LegSkin,type FrogSkin} from './island/pelt';
import { makeStride,advanceStride,placePaws,type PawRig,type Stride } from './island/stride';
import { piece } from './island/builder';
import { getGun,STARTING_LOADOUT,type WeaponSpec } from './loadout/arsenal';
import { shapeWeapon } from './post/models';
import { HAND_FORMS } from './combat/counterplay';
import type { strikePose } from './combatMotion';

type Strike=ReturnType<typeof strikePose>;
interface Grasp {side:number;palm:Group;wrist:Vector3;rest:Vector3}
interface HeldTool {root:Group;tip:Group;spec:WeaponSpec;tipLocal:Vector3;hands:readonly Grasp[];magazine:Vector3;contact:{at:Vector3;collider:Collider}|null}
interface ArmRig {shoulder:Bone;upper:Mesh;lower:Mesh;restPalm:Bone;elbow:Vector3;wrist:Vector3}
export interface Courier {
  root:Group;body:Bone;head:Bone;jaw:Bone;harness:Bone;eyeRims:Bone[];arms:ArmRig[];legs:Bone[];paws:PawRig[];stride:Stride;
  skin:FrogSkin;legSkins:LegSkin[];receiver:Mesh;gunMount:Bone;tool:HeldTool;tools:Map<string,HeldTool>;
}
export interface CourierMotion {
  circuit?:CircuitPose;
  signal?:number;floorAt?:(x:number,z:number)=>number;speed?:number;airborne?:boolean;slide?:boolean;dash?:boolean;grapple?:boolean;landing?:number;
  recoil?:number;twist?:number;load?:number;pitch?:number;aimOffset?:number;strike?:Strike|null;tier?:number;
}

/** 将活动部位放在真正的连接点，使眼睛、肩、髋与面部各自运动。 */
function joint(parent:Group,x:number,y:number,z:number):Bone{
  const result=new Bone();result.position.set(x,y,z);parent.add(result);return result;
}

/** 手持装备使用枪灰色阶，开火时才显现兵装的元素色。 */
function gunmetal(color:number):number{
  const gray=Math.round(((color>>16)&255)*.23+((color>>8)&255)*.62+(color&255)*.15);
  const channel=(shift:number)=>Math.round(gray*.59+((color>>shift)&255)*.41);
  return (channel(16)<<16)|(channel(8)<<8)|channel(0);
}

/** 以真实握柄为武器原点，握点和刃口一起跟随出招。 */
function buildTool(spec:WeaponSpec):HeldTool{
  const root=new Group(),frame=new Group(),model=new Group(),tip=new Group();
  const melee=spec.slot==='melee',scale=melee?.103:.069;
  root.add(frame);frame.add(model);
  frame.rotation.y=Math.PI/2;
  frame.rotation.z=melee?-Math.atan2(.55,.83):0;
  frame.scale.setScalar(scale);
  // 图鉴模型沿 +X 指向枪口；框架的四分之一转将其换到角色前方 −Z。
  const gripX=-3.26,gripY=-.72;
  model.position.set(...(melee?[4.45,1.24,0]:[-gripX,-gripY,0]) as [number,number,number]);
  const end=shapeWeapon({
    drum(x,y,z,bottom,top,height,color){
      const drum=new Mesh(new CylinderGeometry(top,bottom,height,12),new SurfaceMaterial({color:gunmetal(color),roughness:.58,metalness:.34}));
      drum.position.set(x,y+height*.5,z);model.add(drum);
    },
    box(x,y,z,w,h,d,color){piece(model,gunmetal(color),[x,y,z],[w,h,d]);},
    bar(a,b,w,d,color){
      const diff=new Vector3(...b).sub(new Vector3(...a));
      const part=piece(model,gunmetal(color),[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5],[diff.length(),w,d]);
      part.quaternion.setFromUnitVectors(new Vector3(1,0,0),diff.normalize());
    },
  },spec);
  tip.position.set(...end);model.add(tip);root.updateMatrixWorld();
  const hands:Grasp[]=[];
  const magazine=new Vector3();
  if(melee){
    const style=HAND_FORMS[spec.id].style;
    const pole=['brine-saw','fishing-hook','kelp-pole','tidebreaker'].includes(spec.id);
    if(pole||style==='impact'){
      // 两手沿木柄前后分开，短锤的辅手止于护手之前。
      hands.push(makeGrasp(root,new Vector3(0,0,pole?-.21:-.13),-1,.038,true));
    }
    hands.push(makeGrasp(root,new Vector3(),1,.042,true));
  }else{
    const pistol=spec.art==='pistol',shotgun=spec.art==='scatter';
    // 手枪的辅手包住握把下缘；长枪按护木、下挂泵柄或机匣前缘选择着力面。
    const supportX=pistol?-2.62:shotgun?1.40:spec.art==='carbine'?1.15:.82;
    const supportY=pistol?-1.11:shotgun?.52:1.02;
    const foreWidth=(pistol?.83:shotgun?.86:1.04)*scale;
    hands.push(makeGrasp(root,model.localToWorld(new Vector3(supportX,supportY,0)),-1,foreWidth,!pistol),
      makeGrasp(root,new Vector3(),1,.66*scale,false));
    magazine.copy(model.localToWorld(new Vector3(-.28,-1.24,0)));
  }
  return {root,tip,spec,hands,magazine,tipLocal:tip.localToWorld(new Vector3()),contact:null};
}

const ROUND=new SphereGeometry(1,24,16,'outward');
const SKIN_MATERIALS=new Map<number,SurfaceMaterial>();

/** 构造柔和的关节和小部件，让虹膜、掌缘及脚趾保留各自的色相。 */
function oval(parent:Group,color:number,at:[number,number,number],radii:[number,number,number]):Mesh{
  let material=SKIN_MATERIALS.get(color);
  if(!material){
    material=new SurfaceMaterial({color,roughness:color===IRIS?.39:.77,metalness:0,tile:-24});
    SKIN_MATERIALS.set(color,material);
  }
  const mesh=new Mesh(ROUND,material);mesh.position.set(...at);mesh.scale.set(...radii);parent.add(mesh);return mesh;
}

type Point=[number,number,number];

/** 让椭圆体沿两端间的骨轴排列，重叠部分构成连续的肘弯和趾节。 */
function limb(parent:Group,color:number,a:Point,b:Point,width:number,depth:number):Mesh{
  const axis=new Vector3(...b).sub(new Vector3(...a)),center=new Vector3(...a).lerp(new Vector3(...b),.5);
  const mesh=oval(parent,color,center.toArray(),[width,axis.length()*.5+width*.45,depth]);
  mesh.quaternion.setFromUnitVectors(new Vector3(0,1,0),axis.normalize());return mesh;
}

/** 掌缘切入握柄表面，指尖绕过柄前侧或护木下沿。腕点供手臂反解。 */
function makeGrasp(root:Group,at:Vector3,side:number,halfWidth:number,underhand:boolean):Grasp{
  const palm=joint(root,at.x,at.y,at.z),pad=halfWidth+.021;
  const support=underhand;
  oval(palm,OLIVE,[side*pad,support?-.018:0,.008],[.049,.080,.068]);
  for(let digit=0;digit<3;digit++){
    if(support){
      const z=.056-digit*.047;
      limb(palm,OLIVE,[side*pad,-.041,z],[side*(halfWidth-.002),-.083,z-.012],.023,.022);
      limb(palm,OLIVE,[side*(halfWidth-.002),-.083,z-.012],[-side*.002,-.083,z-.019],.020,.021);
    }else{
      const y=.049-digit*.044;
      limb(palm,OLIVE,[side*pad,y,-.015],[side*(halfWidth+.002),y-.003,-.061],.024,.022);
      limb(palm,OLIVE,[side*(halfWidth+.002),y-.003,-.061],[side*.003,y-.014,-.069],.020,.021);
    }
  }
  limb(palm,OLIVE,[side*pad,.041,.038],[side*(halfWidth-.004),.079,.060],.026,.025);
  return {side,palm,wrist:new Vector3(side*(pad+.035),-.027,.047),rest:at.clone()};
}

/** 将上臂和前臂的末端分别对准肘、腕，与手掌始终重叠一小段。 */
function placeLimb(mesh:Mesh,a:Vector3,b:Vector3,width:number):void{
  const axis=b.clone().sub(a);
  mesh.position.copy(a).addScaledVector(axis,.5);
  mesh.scale.y=axis.length()*.5+width*.45;
  mesh.quaternion.setFromUnitVectors(UP_AXIS,axis.normalize());
}
const UP_AXIS=new Vector3(0,1,0);
const ARM_ORIGIN=new Vector3();

/** 枪和手掌共用刚性变换，肩肘在躯干坐标中向实际腕点求解。 */
function poseArms(c:Courier):void{
  const tool=c.tool;
  c.gunMount.updateMatrix();tool.root.updateMatrix();
  const weaponToBody=new Matrix4().multiplyMatrices(c.gunMount.matrix,tool.root.matrix);
  for(const [i,arm] of c.arms.entries()){
    const side=i===0?-1:1;
    arm.shoulder.position.set(side*.326,1.435,-.016);
    const hand=tool.hands.find(grasp=>grasp.side===side);
    arm.restPalm.visible=!hand;
    if(!hand){
      placeLimb(arm.upper,ARM_ORIGIN,arm.elbow,.098);placeLimb(arm.lower,arm.elbow,arm.wrist,.105);continue;
    }
    arm.shoulder.rotation.set(0,0,0);
    const target=hand.wrist.clone().add(hand.palm.position).applyMatrix4(weaponToBody).sub(arm.shoulder.position);
    // 锁骨在接近臂展末端时前送，腕点仍锁在握柄上。
    const reach=target.length(),travel=Math.min(.105,Math.max(0,reach-.72));
    if(travel>0){
      const advance=target.clone().multiplyScalar(travel/reach);
      arm.shoulder.position.add(advance);target.sub(advance);
    }
    const distance=Math.max(.001,target.length()),axis=target.clone().multiplyScalar(1/distance);
    // 固定外肘方向，接近伸直时两段连续过渡，避免翻肘。
    const pole=new Vector3(side*.93,-1,.34);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const upper=.345,lower=.397,along=Math.min(distance*.5,(upper*upper-lower*lower+distance*distance)/(2*distance));
    const elbow=axis.multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
    placeLimb(arm.upper,ARM_ORIGIN,elbow,.098);placeLimb(arm.lower,elbow,target,.105);
  }
}

/** 建立直立回收员，武器座、肩和髋相对躯干运动。 */
export function createCourier():Courier{
  const root=new Group(),body=joint(root,0,0,0);root.scale.setScalar(COURIER_SCALE);
  const skin=makeFrogSkin(body),head=joint(body,0,NECK_Y,NECK_Z),eyeRims:Bone[]=[];
  const jaw=joint(head,0,.251,-.244);
  const seam=oval(head,INK,[0,.251,-.229],[.113,.008,.019]);
  seam.rotation.x=.03;
  for(const side of [-1,1]){
    const socket=joint(head,side*.158,.325,-.173);socket.rotation.y=-side*.73;
    const lid=joint(socket,0,0,0);eyeRims.push(lid);
    oval(lid,0xad923e,[0,0,0],[.072,.078,.032]);
    oval(lid,IRIS,[0,.001,-.018],[.063,.067,.036]);
    oval(lid,INK,[0,.001,-.046],[.034,.039,.010]);
    oval(lid,0xfff1cd,[-.013,.016,-.055],[.007,.008,.004]);
  }
  const arms:ArmRig[]=[],legSkins:LegSkin[]=[],legs:Bone[]=[],paws:PawRig[]=[];
  for(const side of [-1,1]){
    const arm=joint(body,side*.326,1.435,-.016);
    const elbow:Point=[side*.104,-.267,-.074],wrist:Point=[-side*.058,-.376,-.392];
    const upper=limb(arm,BUTTER,[0,0,0],elbow,.098,.102);
    const lower=limb(arm,BUTTER,elbow,wrist,.105,.097);
    const palm=joint(arm,...wrist);palm.rotation.y=-side*.33;
    oval(palm,OLIVE,[-side*.025,0,-.012],[.079,.083,.042]);
    for(let digit=0;digit<3;digit++){
      const y=.036-.043*digit,reach=.132-Math.abs(digit-1)*.014;
      limb(palm,OLIVE,[-side*.044,y,-.018],[-side*reach,y-.012,-.041],.020,.021);
    }
    limb(palm,OLIVE,[side*.022,.031,0],[side*.035,.087,-.027],.024,.022);
    arms.push({shoulder:arm,upper,lower,restPalm:palm,elbow:new Vector3(...elbow),wrist:new Vector3(...wrist)});
    const hip=joint(body,side*.224,.706,.056),shin=joint(body,0,0,0),pad=joint(body,0,0,0);
    legSkins.push(makeLegSkin(body));
    oval(pad,OLIVE,[0,.012,-.065],[.105,.058,.170]);
    for(let i=-1;i<=1;i++)oval(pad,OLIVE,[i*.062,-.003,-.173+.020*Math.abs(i)],[.045,.041,.099-.015*Math.abs(i)]);
    legs.push(hip);paws.push({hip,shin,pad,anchor:new Vector3(),toe:new Vector3(),from:new Vector3(),rest:new Vector3(),swing:false});
  }
  const harness=joint(body,0,1.15,.383);
  // 贴背的接收器通过两条短扣带固定，保留角色正面的整块浅色腹斑。
  for(const side of [-1,1])limb(harness,OLIVE,[side*.13,-.078,-.01],[side*.13,.151,-.048],.024,.024);
  piece(harness,0x354447,[0,.025,.001],[.306,.184,.093],'case');
  piece(harness,0xa08045,[0,.032,.051],[.257,.132,.020],'case');
  const receiver=piece(harness,0xf3d58c,[.048,.052,.063],[.075,.025,.012],'case',true);
  for(const x of [-.088,-.065,-.042])piece(harness,0x374345,[x,.025,.065],[.010,.060,.012]);
  const gunMount=joint(body,.25,1.43-.082,-.35-.223),tool=buildTool(getGun(STARTING_LOADOUT,0));gunMount.add(tool.root);
  const courier={root,body,head,jaw,gunMount,harness,eyeRims,arms,legs,paws,stride:makeStride(),skin,legSkins,receiver,tool,tools:new Map([[tool.spec.id,tool]])};
  poseArms(courier);return courier;
}

/** 更换装具，同时切换受力骨链与实际手掌，避免换装帧残留另一把武器。 */
export function equipTool(c:Courier,spec:WeaponSpec,tier=0):void{
  if(c.tool.spec.id!==spec.id){
    c.tool.root.parent?.remove(c.tool.root);
    let next=c.tools.get(spec.id);
    if(!next){next=buildTool(spec);c.tools.set(spec.id,next);}
    next.root.rotation.x=0;next.contact=null;
    for(const hand of next.hands)hand.palm.position.copy(hand.rest);
    c.gunMount.add(next.root);c.tool=next;
    poseArms(c);
  }
  c.tool.root.scale.setScalar(spec.slot==='melee'?1+tier*.045:1);
}

/** 脚底锁地，武器带动手腕，肩肘随刺、扫、砸和后坐解算。 */
export function animateCourier(c:Courier,time:number,m:CourierMotion,spec:WeaponSpec):void{
  equipTool(c,spec,m.tier);
  const signal=m.signal??0;
  c.receiver.material.emissive.setHex(signal>.4?0xf5ebe3:0x4e5050);
  const gait=advanceStride(c.stride,c.root,time,m.speed??0);
  const pace=Math.min(1,gait.speed/5.3),phase=gait.phase*Math.PI*2,beat=Math.sin(phase);
  const crouch=m.dash||m.slide,air=m.airborne||m.grapple,hit=m.strike;
  const recoil=Math.min(2.35,m.recoil??0),reload=Math.sin(Math.PI*Math.max(0,Math.min(1,m.load??0)));
  const hop=air?.032:crouch?-.24:Math.cos(phase*2)*pace*.026;
  c.body.position.z=recoil*.145-(hit?.drive??0)*.13;
  c.body.position.y=hop-recoil*.047-(m.landing??0)*.055+Math.sin(time*3)*.009;
  c.body.rotation.set((crouch?-.055:air?.085:0)+(hit?.lean??0)*.20+recoil*.108,(hit?.turn??0)*.22,Math.sin(phase)*pace*.025+gait.turn*.026);
  c.head.rotation.set((m.pitch??0)+recoil*.32-reload*.30+(hit?.raise??0)*.64-(hit?.drive??0)*.19,
    (m.aimOffset??0)+(m.twist??0)+(hit?.turn??0)*.77,reload*.15+(hit?.turn??0)*.10);
  c.head.position.y=NECK_Y+pace*beat*.006-(crouch?.13:0);
  const cast=m.circuit;
  if(cast){
    c.body.position.x=cast.shift;c.body.position.y+=cast.knee;
    c.body.rotation.x+=cast.lean;c.body.rotation.y+=cast.turn;c.body.rotation.z+=cast.roll;
    c.head.rotation.x+=cast.neck;c.head.rotation.y-=cast.turn*.35;
  }else c.body.position.x=0;
  const shoulderTurn=spec.slot==='melee'?0:(m.aimOffset??0)*.64;
  c.body.rotation.y+=shoulderTurn;c.head.rotation.y-=shoulderTurn;
  poseFrogSkin(c.skin,c.head);
  placePaws(c.paws,c.root,c.body,gait,Boolean(air),Boolean(crouch),m.floorAt);
  for(const [i,paw] of c.paws.entries())poseLegSkin(c.legSkins[i],paw.hip,paw.shin);
  c.harness.rotation.z=-gait.turn*.034+Math.sin(phase-.63)*pace*.024;
  c.harness.position.y=1.15-Math.cos(phase*2-.60)*pace*.008;
  const blink=time%4.1;
  const openness=blink<.15?.12+.88*Math.abs(blink/.075-1):1;
  for(const lids of c.eyeRims)lids.scale.y=openness;
  const mount=c.gunMount;
  if(spec.slot==='melee'){
    const style=HAND_FORMS[spec.id].style;
    const turn=hit?.turn??0,drive=hit?.drive??0,raise=hit?.raise??0;
    // 刺击沿中线送柄，横扫绕身前交叉，砸击先抬柄再压低手腕。
    const kind=hit?.kind;
    const thrust=kind?kind==='point'||kind==='jab':style==='thrust',impact=kind?kind==='fall':style==='impact';
    const sweep=kind?1:thrust?.28:impact?.55:style==='pulse'?.76:1.12;
    mount.position.set(.12-turn*.12,1.31+(impact?.27:.14)*raise-drive*.07,-.53-(thrust?.21:.09)*drive);
    mount.rotation.set(.27+(impact?1.04:.54)*raise-drive*(impact?.76:.28),-.30*(1-drive)+turn*sweep,-.08-turn*.09);
    for(const [i,arm] of c.arms.entries()){
      // 单手兵器的辅臂抬在腹侧作平衡，另一只手由握柄反解。
      if(!c.tool.hands.some(hand=>hand.side===(i===0?-1:1)))arm.shoulder.rotation.set(.18+drive*.19,-.23,-.12);
    }
  }else{
    const yaw=(m.aimOffset??0)-shoulderTurn+(m.twist??0);
    const pitch=(m.pitch??0)+recoil*.24-reload*.24;
    mount.rotation.set(pitch,yaw,reload*.22);
    if(cast){mount.rotation.x+=cast.lift;mount.rotation.z+=cast.cant;}
    // 让枪托在右肩前旋转，侧瞄和后坐时都绕开胸口。
    mount.position.set(0,0,0);mount.updateMatrix();
    const stock=new Vector3(0,.082,.223).applyMatrix4(mount.matrix);
    // 紧凑型双手握把需要离胸更远，给横过腹前的辅臂留出空间。
    const pistol=spec.art==='pistol';
    mount.position.set(pistol?.19:.25,1.43-(crouch?.056:0)+reload*.032,pistol?-.43:-.35).sub(stock);
    const support=c.tool.hands[0];
    support.palm.position.copy(support.rest).lerp(c.tool.magazine,Math.max(reload,cast?.feed??0));
  }
  if(cast&&spec.slot==='melee'){mount.rotation.x+=cast.lift*.42;mount.rotation.z+=cast.cant*.60;}
  poseArms(c);
}

/** 以脚底为缩放中心，换比例时重新采集落脚点，并同步地面投影。 */
export function sizeCourier(courier:Courier,shadow:Mesh,ratio:number):void{
  const scale=COURIER_SCALE*ratio;
  if(courier.root.scale.x!==scale)courier.stride.last=NaN;
  courier.root.scale.setScalar(scale);
  shadow.scale.set(.48*scale,.44*scale,1);
  courier.root.updateMatrixWorld();
}

const LOCAL_RIGHT=new Vector3(1,0,0);

/** 贴墙时绕实际握柄抬枪。沿原枪管的接触单独保存，紧贴可破坏掩体也能击中它。 */
export function braceMuzzle(c:Courier,physics:Physics,dt:number):void{
  const tool=c.tool;
  if(tool.spec.slot==='melee')return;
  const grip=c.gunMount.localToWorld(new Vector3());
  /** 沿握柄到枪口探测，收枪时双手与前臂一起移动。 */
  const cast=(angle:number)=>{
    const tip=tool.tipLocal.clone().applyAxisAngle(LOCAL_RIGHT,angle).applyMatrix4(c.gunMount.matrixWorld);
    const ray=tip.sub(grip),length=ray.length();ray.normalize();
    const hit=physics.cast(grip,ray,length,.045,true);
    return hit.collider?{at:grip.clone().addScaledVector(ray,hit.distance),collider:hit.collider}:null;
  };
  tool.contact=cast(0);
  const clearance=Math.max(0,1.57-c.gunMount.rotation.x);
  let pitch=0;
  if(tool.contact){
    // 仰瞄与后坐已占用部分抬腕角度，贴墙姿态止于朝上，防止枪管翻回面部。
    for(pitch=Math.min(.23,clearance);pitch<clearance&&cast(pitch);pitch=Math.min(clearance,pitch+.23)){ /* 试探到竖直上限。 */ }
  }
  const previous=tool.root.rotation.x;
  tool.root.rotation.x=Math.min(clearance,Math.max(pitch,previous*Math.exp(-dt*18)));
  if(tool.root.rotation.x!==previous){poseArms(c);tool.root.updateMatrixWorld();for(const arm of c.arms)arm.shoulder.updateMatrixWorld();}
}

/** 当前枪口或近战端点的世界位置，和当前可见器材使用相同的变换。 */
export function toolTip(c:Courier):Vector3{return c.tool.tip.localToWorld(new Vector3());}

/** 在开发模式检查嘴部、手持挂点及枪口的真实世界位置。 */
export function inspectGrip(c:Courier){
  c.root.updateMatrixWorld();
  return {weapon:c.tool.spec.id,slot:c.tool.spec.slot,held:c.jaw.children.length+c.gunMount.children.length,jaw:c.jaw.localToWorld(new Vector3()).toArray(),
    mount:c.tool.root.parent!.localToWorld(new Vector3()).toArray(),hands:c.tool.hands.map(h=>h.palm.localToWorld(new Vector3()).toArray()),
    grip:c.tool.root.localToWorld(new Vector3()).toArray(),tip:toolTip(c).toArray()};
}
