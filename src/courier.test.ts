import {handStrike} from './combat/counterplay';
import { expect,test } from '@jest/globals';
import { createCourier,animateCourier,inspectGrip,braceMuzzle,equipTool } from './courier';
import {Physics} from './physics';
import {Vector3,Matrix4,Mesh} from './native';
import { ARSENAL,getGun,STARTING_LOADOUT } from './loadout/arsenal';
import { strikePose,STRIKE_CHAIN } from './combatMotion';

test('30 件装具在转身、换弹、闪避与挥击时各自固定在唯一的持械点',()=>{
  const dog=createCourier();
  expect(dog.legs).toHaveLength(2);expect(dog.arms).toHaveLength(2);expect(dog.eyeRims).toHaveLength(2);
  dog.root.position.set(4,1,-7);dog.root.rotation.y=.83;
  for(const weapon of ARSENAL){
    animateCourier(dog,2.4,{speed:5,recoil:.3,load:.5,dash:true,strike:weapon.slot==='melee'?strikePose(STRIKE_CHAIN[1],.16):null},weapon);
    const pose=inspectGrip(dog);
    expect(pose.weapon).toBe(weapon.id);expect(pose.held).toBe(1);expect(pose.grip).toEqual(pose.mount);expect(pose.hands).toHaveLength(weapon.slot==='melee'&&!['ratchet','fishing-hook','brine-saw','slug-hammer','kelp-pole','tidebreaker'].includes(weapon.id)?1:2);
    expect(dog.tool.tip.parent?.parent?.parent).toBe(dog.tool.root);
    const grip=new Vector3(...pose.grip as [number,number,number]);
    const tip=new Vector3(...pose.tip as [number,number,number]);
    expect(grip.distanceTo(tip)).toBeGreaterThan(.16);
    expect(grip.distanceTo(tip)).toBeLessThan(.95);
  }
  const rifle=ARSENAL[0];
  animateCourier(dog,4,{},rifle);const still=inspectGrip(dog);
  animateCourier(dog,4,{recoil:.8},rifle);const fired=inspectGrip(dog);
  expect(fired.tip).not.toEqual(still.tip);expect(fired.grip).toEqual(fired.mount);
});

test('贴墙抬起长枪，离开后回落；持握点不跳动',()=>{
  const dog=createCourier(),gun=getGun(STARTING_LOADOUT,0),physics=new Physics();
  animateCourier(dog,0,{},gun);dog.root.updateMatrixWorld();
  const before=inspectGrip(dog),tip=new Vector3(...before.tip as [number,number,number]);
  const jaw=dog.gunMount.localToWorld(new Vector3());
  const aim=tip.clone().sub(jaw).normalize(),at=jaw.clone().lerp(tip,.75);
  const wall=physics.add([at.x,at.y,at.z],[2.4,.48,.085]);
  braceMuzzle(dog,physics,1/60);
  expect(dog.tool.contact?.collider).toBe(wall);expect(dog.tool.root.rotation.x).toBeGreaterThan(.2);
  expect(inspectGrip(dog).grip).toEqual(before.grip);
  const end=dog.tool.tip.localToWorld(new Vector3()).sub(jaw);
  expect(physics.cast(jaw,end.clone().normalize(),end.length(),.04,true).collider).toBeNull();
  expect(physics.cast(jaw,aim,tip.distanceTo(jaw),.04,true).collider).toBe(wall);
  physics.enable(wall,false);
  for(let i=0;i<24;i++)braceMuzzle(dog,physics,1/60);
  expect(dog.tool.contact).toBeNull();expect(dog.tool.root.rotation.x).toBeLessThan(.002);
});


test('直立奶蛙头窄腹宽，双足落地，枪柄位于胸前且低于嘴部',()=>{
  const frog=createCourier();
  animateCourier(frog,1.5,{},getGun(STARTING_LOADOUT,0));frog.root.updateMatrixWorld();
  const points=frog.skin.positions;
  let bellyWidth=0,headWidth=0;
  for(let i=0;i<points.length;i+=3){
    const y=points[i+1],x=Math.abs(points[i]);
    if(y>.9&&y<1.2)bellyWidth=Math.max(bellyWidth,x);
    if(y>1.78)headWidth=Math.max(headWidth,x);
  }
  expect(bellyWidth/headWidth).toBeGreaterThan(1.9);
  const jaw=frog.jaw.localToWorld(new Vector3());
  expect(jaw.y).toBeGreaterThan(.92);expect(jaw.y).toBeLessThan(.96);
  expect(frog.gunMount.localToWorld(new Vector3()).y).toBeLessThan(jaw.y-.18);
  for(const paw of frog.paws)expect(paw.pad.localToWorld(new Vector3()).y).toBeCloseTo(.0244,3);
});

/** 在可见掌指椭球上采样，检查真实表面是否切入某块枪件。 */
function touchesWeapon(c:ReturnType<typeof createCourier>,side:number):boolean{
  const parts=c.tool.tip.parent!.children.filter((node):node is Mesh=>node instanceof Mesh);
  const frames=parts.map(part=>new Matrix4().copy(part.matrixWorld).invert());
  const pad=c.tool.hands[side].palm;
  for(const finger of pad.children){
    if(!(finger instanceof Mesh))continue;
    for(const [x,y,z] of [[0,0,0],[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,1],[0,0,-1]]){
      const point=finger.localToWorld(new Vector3(x,y,z));
      if(frames.some(frame=>{const p=point.clone().applyMatrix4(frame);return Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=.505;}))return true;
    }
  }
  return false;
}

/** 前臂端部包住跟随枪身的实际腕点，控制换手时可见的最大误差。 */
function expectWrists(c:ReturnType<typeof createCourier>):void{
 c.root.updateMatrixWorld();
 c.tool.hands.forEach(cuff=>{
   const arm=c.arms[cuff.side<0?0:1],actual=cuff.palm.localToWorld(cuff.wrist.clone());
   const end=arm.lower.localToWorld(new Vector3(0,1,0));
   expect(end.distanceTo(actual)).toBeLessThan(.028);
 });
}

test('十八把枪在待机、强后坐、换弹到位和转身闪避时，手部实体均接触枪件且前臂连续',()=>{
 const frog=createCourier();
 frog.root.position.set(2,1,-3);frog.root.rotation.y=1.83;
 for(const weapon of ARSENAL.filter(item=>item.slot!=='melee')){
   for(const motion of [{},{recoil:2.15,pitch:.32},{load:.5},{speed:5,dash:true,aimOffset:-.58}]){
     animateCourier(frog,.47,motion,weapon);
     expectWrists(frog);
     for(const side of [0,1])expect(touchesWeapon(frog,side)?null:[frog.tool.spec.id,side]).toBeNull();
   }
 }
});

test('抬枪避墙后同帧更新双腕，切换到短兵后仅主手持柄，切回枪可立即握稳',()=>{
 const frog=createCourier(),physics=new Physics(),gun=ARSENAL[0];
 animateCourier(frog,0,{},gun);frog.root.updateMatrixWorld();
 const grip=frog.gunMount.localToWorld(new Vector3());
 const point=grip.clone().lerp(frog.tool.tip.localToWorld(new Vector3()),.75);
 physics.add(point.toArray(),[1,.35,.08]);
 braceMuzzle(frog,physics,1/60);expect(frog.tool.root.rotation.x).toBeGreaterThan(.2);expectWrists(frog);
 for(const side of [0,1])expect(touchesWeapon(frog,side)?null:[frog.tool.spec.id,side]).toBeNull();
 const blade=ARSENAL.find(s=>s.slot==='melee')!;
 equipTool(frog,blade);expect(frog.arms.map(arm=>arm.restPalm.visible)).toEqual([true,false]);
 equipTool(frog,gun);expect(frog.arms.every(arm=>!arm.restPalm.visible)).toBe(true);
 expectWrists(frog);expect(frog.tool.contact).toBeNull();
});

test('短兵与长柄在蓄势、出击和收势时均以掌指接触握把',()=>{
 const frog=createCourier();
 for(const weapon of ARSENAL){
   if(weapon.slot!=='melee')continue;
   for(const i of [0,1,2]){
     const chain=handStrike(weapon,i,{dash:false,perfect:false});
     for(const t of [0,chain.windup,chain.windup+chain.motion!.active/2,chain.duration*.85]){
       animateCourier(frog,t,{strike:strikePose(chain,t),tier:3},weapon);
       expectWrists(frog);
       frog.tool.hands.forEach((_,i)=>expect(touchesWeapon(frog,i)).toBe(true));
     }
   }
 }
});

test('仰瞄重炮贴墙时，后坐与收枪的总仰角不会将枪管折回脸前',()=>{
 const frog=createCourier(),gun=ARSENAL.find(w=>w.id==='anchor-bolt')!;
 animateCourier(frog,1,{pitch:.72,recoil:2.1},gun);frog.root.updateMatrixWorld();
 const grip=frog.gunMount.localToWorld(new Vector3()),wall=new Physics();
 wall.add(grip.toArray(),[.6,.8,.5]);
 braceMuzzle(frog,wall,1/60);
 expect(frog.tool.contact).not.toBeNull();
 expect(frog.gunMount.rotation.x+frog.tool.root.rotation.x).toBeLessThanOrEqual(Math.PI/2);
 expectWrists(frog);
});

test('伤害判定时锤头低于手腕，枪尖经过中线，并且刺击伸展达到峰值',()=>{
 const frog=createCourier(),chain=STRIKE_CHAIN[2];
 const hammer=ARSENAL.find(item=>item.id==='slug-hammer')!;
 animateCourier(frog,.2,{strike:strikePose(chain,chain.windup)},hammer);frog.root.updateMatrixWorld();
 expect(frog.tool.tip.localToWorld(new Vector3()).y).toBeLessThan(frog.gunMount.localToWorld(new Vector3()).y);
 const pike=ARSENAL.find(item=>item.id==='brine-saw')!;
 const positions=[chain.windup*.56,chain.windup,chain.duration].map(t=>{
   animateCourier(frog,t,{strike:strikePose(chain,t)},pike);
   if(t===chain.windup)expect(frog.gunMount.rotation.y).toBeCloseTo(0);
   return frog.gunMount.position.z;
 });
 expect(positions[1]).toBeLessThan(Math.min(positions[0],positions[2])-.15);
 expect(strikePose(chain,chain.windup).turn).toBeCloseTo(0);
});
