import { chromium } from '@playwright/test';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run=promisify(execFile);
const root=fileURLToPath(new URL('../',import.meta.url));
const storage=await mkdtemp(join(tmpdir(),'onlymilk-circuits-'));
const output=join(root,'src/assets/circuit-reels');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:480,height:220}});
 await page.route('**/circuit-stage',r=>r.fulfill({contentType:'text/html',body:'<style>*{margin:0}canvas{display:block}</style><canvas></canvas>'}));
 await page.goto((process.env.GAME_URL??'http://127.0.0.1:4672')+'/circuit-stage');
 const ids=await page.evaluate(async()=>{
  const [n,{DistrictBuilder,piece},{Physics},{createRenderer},{createCourier,animateCourier},{createThreat},
   {CircuitTheatre},{scoreFor,preparationPose,insideField,circuitYaw},ars,{SKILLS,waitsForContact},{strikePose,STRIKE_CHAIN},{Tracers}]=await Promise.all([
   import('/src/native/index.ts'),import('/src/island/builder.ts'),import('/src/physics.ts'),import('/src/render.ts'),import('/src/courier.ts'),import('/src/threats/models.ts'),import('/src/combat/circuitTheatre.ts'),import('/src/combat/circuitMotion.ts'),import('/src/loadout/arsenal.ts'),import('/src/loadout/skills.ts'),import('/src/combatMotion.ts'),import('/src/combat/tracers.ts')]);
  const {planArc}=await import('/src/combat/circuitArc.ts');
  const canvas=document.querySelector('canvas'),engine=createRenderer(canvas),scene=new n.Scene(),cam=new n.IsometricCamera();
  engine.resize(480,220,480);cam.aspect=480/220;
  Object.assign(engine.atmosphere,{volume:false,reflections:false,tilt:false,bloom:true,grain:false,dither:false,pixelInk:false,ao:true,exposure:1.16});
  scene.background.setHex(0x172936);
  const art=new DistrictBuilder(scene,new Physics()),hero=createCourier(),lead=createThreat('can',0),other=createThreat('can',4),rear=createThreat('can',2),tail=createThreat('can',3);
  const fx=new CircuitTheatre(),rounds=new Tracers(),v=(x,y,z)=>new n.Vector3(x,y,z);
  /** 让舞台水平轴与镜头平行，动作、环绕和受击点始终落在画幅内。 */
  function at(x,z=0,h=0){return v((x+z)*Math.SQRT1_2,h,(z-x)*Math.SQRT1_2);}
  for(let x=-5;x<=5;x++)for(let z=-4;z<=4;z++){
    const c=at(x*1.15,z*1.12);
    art.block(((x-z)%3===0?0x425252:0x39494c),[c.x,-.07,c.z],[1.135,.13,1.105],1,[0,Math.PI/4,0]);
    if(z===2&&x%2===0)art.block(0xd5b77f,[c.x,.012,c.z],[.55,.026,.055],4,[0,Math.PI/4,0]);
  }
  for(let x=-5;x<6;x++){const c=at(x*1.10,-2.48);
    art.block(0x314650,[c.x,.30,c.z],[1.09,.62,.5],1,[0,Math.PI/4,0]);
    art.block(0x818d83,[c.x,.64,c.z],[1.09,.06,.52],1,[0,Math.PI/4,0]);
    if(x%2===0)art.tube(0x79b5a5,[c.x,.43,c.z+.20],[.27,.045,.10]);
  }
  art.commit();scene.add(hero.root,lead.root,other.root,rear.root,tail.root,fx.mesh);
  for(const actor of [lead,other,rear,tail])actor.root.scale.set(.53,.53,.53);
  const kit=ars.getGun(ars.STARTING_LOADOUT,0);
  const lamp=new n.DirectionalLight(0xffe3bf,1.49);lamp.position.set(5,8,2);scene.add(new n.HemisphereLight(0xd8edee,0x88947e,1.03),lamp);
  cam.follow(at(0,.1,.55),3.78,1,true,0,27,45);
  const beacon=new n.Group();piece(beacon,0x6c816f,[0,.19,0],[.68,.38,.6],'case');
  piece(beacon,0xf0c07e,[0,.56,0],[.25,.44,.25],'cylinder',true);scene.add(beacon);
  const sight=new n.Mesh(new n.RingGeometry(.90,1,16),new n.MeshBasicMaterial({color:0xffca79}));scene.add(sight);
  const marker=at(0,-.05,.60),second=at(2.55,-.15,.62);
  /** 先表演真实触发动作，再从实际受益者或相邻目标播放战斗着色器。 */
  window.renderCircuit=id=>{
   const skill=SKILLS.find(x=>x.id===id),trigger=skill.trigger,effect=skill.effect;
   const offensive=['pressure','conduit','frost','draw'].includes(effect);
   const primed=waitsForContact(skill),discharge=primed?13:8,dt=1/18,score=scoreFor(skill);
   const frames=[],poses=[],keys=[Math.round(discharge*.62),discharge+Math.round(score.length*.65/dt),discharge+Math.round(score.length*.87/dt)];
   fx.clear();rounds.clear();hero.stride.last=NaN;
   const meleeIds={pressure:'slug-hammer',conduit:'ground-rod',frost:'brine-saw',draw:'fishing-hook',shield:'lithic-blade',repair:'quay-knife',overdrive:'tidebreaker',stride:'sickle',reserve:'shock-tool',recycle:'heat-stamp',reset:'kelp-pole'};
   const blade=ars.weaponSpec(meleeIds[effect]);
   const area=effect==='frost'||effect==='pressure';
   const closeAtSelf=!offensive||trigger==='dash'||trigger==='hurt'||trigger==='reload';
   const lens=closeAtSelf?2.22:2.81,targetX=closeAtSelf?-.82:-.04,firstMark=area&&trigger==='dash'?at(-2.27,-.27,.43):at(.22,-.28,.43);
   const nextMark=area&&trigger==='critical'?at(1.41,-1.92,.46):at(1.62,-.24,.46);
   const routing=effect==='conduit'&&['hit','critical','kill'].includes(trigger);
   const rearMark=trigger==='critical'?at(2.16,-.84,.45):at(.87,1.22,.45),tailMark=at(2.34,1.12,.46);
   rear.root.visible=routing;tail.root.visible=routing&&trigger==='kill';
   rear.root.position.copy(rearMark).setY(0);tail.root.position.copy(tailMark).setY(0);
   let paths=[];
   let fieldHeading=hero.root.rotation.y,fieldOrigin;
   let primaryAffected=false,neighborAffected=false;
   for(let frame=0;frame<37;frame++){
    const t=frame*dt,u=Math.min(1,frame/discharge),age=Math.max(0,(frame-discharge)*dt);
    let lane=trigger==='melee'?-1.02:-1.58;
    if(trigger==='dash')lane=-1.9+1.01*Math.sin(u*Math.PI/2);
    if(effect==='stride')lane+=Math.min(.73,age*1.18);
    if(trigger==='hurt')lane-=.14*Math.sin(Math.PI*u);
    hero.root.position.copy(at(lane,.22));hero.root.rotation.y=-Math.PI/4;
    const first=firstMark.clone().setY(0),next=nextMark.clone().setY(0);
    const impactAtSelf=['dash','reload','hurt'].includes(trigger)||trigger==='secure'&&!primed;
    const fieldPoint=impactAtSelf?hero.root.position:firstMark;
    if(frame===discharge){
     fieldOrigin=fieldPoint.clone();fieldHeading=circuitYaw(trigger,hero.root.rotation.y,hero.root.position,fieldOrigin);
     const covered=target=>insideField(trigger,target.x-fieldOrigin.x,target.y-fieldOrigin.y,target.z-fieldOrigin.z,fieldHeading);
     primaryAffected=area&&covered(firstMark)&&!(effect==='pressure'&&['hit','critical','melee','kill'].includes(trigger));
     neighborAffected=area&&covered(nextMark);
    }
    if(effect==='draw'&&age>0){const pulled=trigger==='kill'?next:first;pulled.lerp(hero.root.position,Math.min(.43,age*.71));}
    lead.root.position.copy(first);other.root.position.copy(next);lead.root.rotation.y=1.85;other.root.rotation.y=2.27;
    other.root.visible=offensive&&(effect==='conduit'||effect==='pressure'||effect==='frost'||trigger==='kill');
    lead.root.visible=(offensive||['hit','critical','melee','kill','hurt'].includes(trigger)||primed)&&(trigger!=='kill'||frame<discharge+2);lead.root.rotation.z=trigger==='kill'&&frame>=discharge?-.65:0;
    const struck=['hit','critical','melee','kill'].includes(trigger)||primed;
    lead.setFlash(frame===discharge&&struck||frame===discharge+1&&(primaryAffected||effect==='conduit'&&impactAtSelf));
    const receiving=effect==='conduit'&&!impactAtSelf||effect==='pressure'&&neighborAffected;
    other.setFlash(frame===discharge+1&&receiving);
    const response=receiving&&age>0?Math.sin(Math.min(1,age/.24)*Math.PI):0;
    other.root.rotation.z=response*.17;
    lead.posture?.(effect==='frost'&&primaryAffected&&age>0?discharge*dt+age*.19:t,.16,0,0);other.posture?.(effect==='frost'&&neighborAffected&&age>0?discharge*dt+age*.19:t,.20,0,0);
    beacon.visible=trigger==='secure'&&frame<8;beacon.position.copy(at(-1.48,.76));
    sight.visible=trigger==='critical'&&frame>2&&frame<=discharge;sight.position.copy(firstMark);sight.scale.setScalar(.26-.08*u);sight.rotation.set(-.46,.78,0);
    const shoot=['hit','critical','kill'].includes(trigger)||primed;
    if(frame===discharge){
     const contact=effect==='conduit'?(impactAtSelf?firstMark:nextMark):effect==='draw'?(trigger==='kill'?nextMark:firstMark):undefined;
     const targets=[{target:other,point:nextMark},{target:rear,point:rearMark}];
     if(trigger==='kill')targets.push({target:tail,point:tailMark});
     paths=routing?planArc(trigger,fieldPoint,fieldHeading,targets,()=>true):[];
     fx.play(skill,hero.root.position,fieldHeading,fieldPoint,contact,hero.root.position.y,paths);
    }
    if(routing){
     for(const actor of [other,rear,tail])actor.setFlash(frame===discharge+1&&paths.some(leg=>leg.target===actor));
    }
    fx.update(dt);
    animateCourier(hero,t,{circuit:fx.pose??(frame<discharge&&(trigger==='melee'||trigger==='reload')?preparationPose(skill,u):undefined),recoil:shoot?Math.max(0,1.32-Math.abs(frame-discharge+1)*.58):0,load:trigger==='reload'&&frame<=discharge?u:0,
      dash:trigger==='dash'&&frame<discharge,speed:trigger==='dash'?.8:0,landing:trigger==='hurt'&&frame>=5&&frame<10?.85:0,
      strike:trigger==='melee'&&frame<11?strikePose(STRIKE_CHAIN[0],u*STRIKE_CHAIN[0].duration):null},trigger==='melee'?blade:kit);
    hero.root.updateMatrixWorld(true);
    if(frame===discharge-1&&shoot)rounds.launch(scene,hero.tool.tip.localToWorld(v(0,0,0)),firstMark,kit,0xf7bd77);
    if(trigger==='hurt'&&frame===discharge-2)rounds.launch(scene,firstMark,hero.root.position.clone().setY(.55),kit,0xf7a385);
    rounds.update(dt*.55);
    const center=at(targetX,0,.50);cam.follow(center,lens,1,true,0,23,57);engine.draw(scene,cam,t,center);
    frames.push(canvas.toDataURL('image/png').split(',')[1]);
    if(keys.includes(frame)){
     const focus=at(lane+.09,.20,.53);cam.follow(focus,1.43,1,true,0,12,60);
     engine.draw(scene,cam,t,focus);poses.push(canvas.toDataURL('image/png').split(',')[1]);
    }
   }
   return {frames,poses,poster:discharge+Math.max(3,Math.round(score.length*.33/dt))};
  };
  return SKILLS.map(s=>s.id);
 });
 for(const id of ids.filter(id=>!process.env.CIRCUIT_IDS||process.env.CIRCUIT_IDS.split(',').includes(id))){
   const {frames,poses,poster}=await page.evaluate(id=>window.renderCircuit(id),id);
   await Promise.all([...frames,...poses].map((bytes,i)=>writeFile(join(storage,i+'.png'),Buffer.from(bytes,'base64'))));
   await run('python3',['-c',`from PIL import Image
from pathlib import Path
import sys
source,dest,id,poster=sys.argv[1:]
im=[Image.open(Path(source)/(str(i)+'.png')).convert('RGB') for i in range(37)]
for i,key in enumerate(['start','accent','finish']):
 Image.open(Path(source)/(str(37+i)+'.png')).convert('RGB').save(Path(dest)/(id+'-'+key+'.webp'),quality=86,method=4)
im[int(poster)].save(Path(dest)/(id+'-still.webp'),quality=85,method=4)
im[0].save(Path(dest)/(id+'.webp'),save_all=True,append_images=im[1:],duration=[55]*36+[120],loop=1,quality=72,method=3)`,storage,output,id,String(poster)]);
   if(id.endsWith('-reset'))console.log(id.split('-')[0]+' 11 项已录制');
 }
}finally{await browser.close();await rm(storage,{recursive:true,force:true});}
