import {SCAN_SEED} from './scanModel';
import {VALVES} from './blueprints';
import {objectiveRoute,pendingStations} from './layout';
import {swingMobility,sweepEnd,sweepHit,SwingWindow,SWEEP_STEPS} from '../combat/strokes';
import { rankAttack, type ThreatClass } from '../threats/encounter';
import type { ArtFilter } from '../native/artFilters';
import {HandheldInput} from '../input/handheld';
import {signaturePlan} from './signatures';
import {pixelBolt,pixelLane,pixelPool} from './pixelMarks';
import {CircuitTheatre} from '../combat/circuitTheatre';
import {insideField,circuitYaw} from '../combat/circuitMotion';
import {currentOutfit,watchOutfit,type OutfitId} from '../loadout/wardrobe';
import {DEFAULT_FRAMING,type Framing} from '../island/framing';
import { COURIER_SCALE,COURIER_STANCE } from '../courierDimensions';
import {overpressure} from './overpressure';
import {Tracers} from '../combat/tracers';
import { DetailZoom } from '../native/detailZoom';
import { SealEffects,type Resonance } from '../blessings/resonance';
import { attuneBranch,acceptBoon, claimReward, emptyLedger, endRun, openRun, readLedger, respec, trackBranch, storeLedger, type Ledger } from '../blessings/ledger';
import { MASTERIES, BOON_BY_ID } from '../blessings/catalog';
import { restartExpedition } from '../expedition';
import { DIFFICULTY } from '../rules';
import {cartridge,continuations,mirrorFlanks} from '../combat/ballistics';
import {Counterplay,crossfire,crossfirePulse,drawWake,drawHand,handStrike,HAND_FORMS,MARKS,drawPrimer,type Primer} from '../combat/counterplay';
import { ElementField,deckSites,type FieldReadout } from '../combat/field';
import { GunCycle,kickProfile,Recoil,weaponPhase,type Phase } from '../combat/ordnance';
import { CIRCUIT_PHASE,type Reaction } from '../combat/reactions';
import { createCourier,sizeCourier,animateCourier,equipTool,braceMuzzle,toolTip,inspectGrip } from '../courier';
import {actorShadow} from '../actors';
import {prepareAttack,type Telegraph,type Beat} from '../threats/choreography';
import {speciesFor} from '../threats/fieldGuide';
import {createThreat,type EnemyRig} from '../threats/models';
import { Mesh, MeshBasicMaterial, IsometricCamera,PointLight,Vector3,pointerOn,type Atmosphere,type PointerPosition } from '../native';
import { createRenderer,projectHud,type PixelRenderer } from '../render';
import { BOX } from '../world';
import { DECK_CHECKPOINT_KEY, depthEquipment, EXPEDITION_SEED, type DescentRecord } from '../expedition';
import { makeDeck,ROOM_SIZE,roomCenter,seedFromString,seeded,THEMES,type BossMove,type DeckLayout,type MonsterRole,type Room } from './layout';
import { CourierEquipment } from './rig';
import { DeckScore } from './score';
import { getGun,getHandWeapon,restoreLoadout,weaponSpec,type Loadout } from '../loadout/arsenal';
import { ACTIVE_SKILL_SLOTS,restoreSkills,skillSpec,waitsForContact,type SkillRecord,type Trigger } from '../loadout/skills';
import type { WeaponIndex } from '../rules';
import { assembleColossus,BOSS_TELLS } from './colossus';
import { STRIKE_CHAIN,strikePose,type StrikeProfile } from '../combatMotion';
import {SplatMist} from '../island/splatMist';
import { buildDeck, type DeckSpace } from './world';

type Mode='blessing'|'brief'|'play'|'pause'|'dead'|'finish'|'transit';
type ThreatState='chase'|'windup'|'recover'|'stagger';
interface Threat {
  primer?:Primer;plan:Telegraph|null;rushLeft:number;rushAxis:Vector3;rushHit:boolean;bounty:string;paid:boolean;
  threatClass:ThreatClass;unit:EnemyRig;position:Vector3;shadow:Mesh;room:number;role:MonsterRole|'colossus';hp:number;max:number;
  state:ThreatState;timer:number;path:Vector3[];pathTime:number;age:number;pattern:number;
  charge:Vector3;light:number;flash:number;knock:Vector3;planned:BossMove|null;slow:number;
}
interface Warning { center:Vector3;radius:number;delay:number;damage:number;ring:Mesh;linger:number;vent?:Vector3; }
interface Bolt {body:Mesh;speed:Vector3;damage:number;remaining:number;radius:number;}

export interface DeckSnapshot {
  outfit:OutfitId;
  ledger:Ledger;
  field:FieldReadout|null;kick:number;mode:Mode;seed:string;index:number;title:string;boss:string;phase:string;health:number;maxHealth:number;kit:number;stamina:number;
  objective:string;key:boolean;prompt:string;loadout:Loadout;skills:SkillRecord;caps:number;gearStation:boolean;
  gun:WeaponIndex|null;ammo:number;reserve:number;reload:number;skillPulse:string;message:string;tier:number;action:string;bossTell:string;shot:string;dissolve:number;
  well:DeckLayout['well'];route:number[];guide:{x:number;y:number;offscreen:boolean;angle:number;meters:number;label:string};rooms:{id:number;variant:number;x:number;z:number;phase:Phase;kind:Room['kind'];links:number[];seen:boolean}[];
  room:number;cleared:number;count:number;hits:number;kills:number;frameRate:number;draws:number;instances:number;lean:boolean;finished:boolean;
  captainMark:{x:number;y:number;shown:boolean}|null;threats:ThreatClass[];bossHealth:number;bossMaximum:number;impact:boolean;warning:boolean;seconds:number;hasSave:boolean;
}

const HABITAT={concrete:4,truss:6,basalt:5,canopy:2,copper:1,coolant:7} as const;
const FIXED_STEP=1/60;
const UP=new Vector3(0,1,0);
const FORWARD=new Vector3(0,0,-1);



const DECK_LOOK:Atmosphere={
  ao:true,reflections:true,volume:true,tilt:true,bloom:true,grain:true,
  pixelInk:true,focus:36,wet:.64,exposure:1.25,dither:true,tint:[.97,1,1.015],
};

interface DeckSave {seed:string;index:number;elapsed:number;kills:number;hits:number;completed?:boolean;loadout?:Loadout;skills?:SkillRecord;caps?:number;}

/** 从独立的地下战役存储读出进度。 */
export function readSavedDeck():DeckSave|null {
  try{
    const value=localStorage.getItem(DECK_CHECKPOINT_KEY);
    const entry=value?JSON.parse(value) as DeckSave:null;
    if(entry&&typeof entry.seed==='string'&&Number.isInteger(entry.index)&&entry.index>=0&&entry.index<THEMES.length)return entry;
  }catch { /* 文件模式可不开放本地存储。 */ }
  return null;
}

/** 驱动原生引擎的种子地下行动，绘制与 React 状态独立。 */
export class DeckRun {
  private ledger=readLedger();
  private readonly rounds=new Tracers();
  private readonly sealEffects=new SealEffects();
  private readonly circuitTheatre=new CircuitTheatre();
  private lastGun:{slot:number;time:number}|null=null;
  private relayUntil=-1;
  private ambushUntil=-1;
  private readonly counter=new Counterplay();
  private riposte={dash:false,perfect:false};
  private shots=0;
  private hookReady=0;
  private signatureHits=new Map<string,number>();
  /** 单层下潜的赏金、签与进度只保存在本次试验内。 */
  private writeLedger():void{if(this.record.practiceFloor===undefined)storeLedger(this.ledger);}

  /** 查询整轮签收的祝福，包括海岸与深井两段。 */
  private blessed(id:string):boolean{return this.ledger.run?.owned.includes(id)??false;}
  /** 由基础装备和签收的生命神赐决定上限。 */
  private get healthLimit():number{return this.equipment.health+(this.blessed('heart')?40:0);}
  /** 地下金签同样直接装配签发的原型兵装。 */
  chooseBlessing(id:string):void{
    const run=this.ledger.run;if(this.mode!=='blessing'||!run||!acceptBoon(run,id))return;
    const card=BOON_BY_ID.get(id)!;
    if(card.weapon){
      const item=weaponSpec(card.weapon)!;
      if(!this.loadout.owned.includes(item.id))this.loadout.owned.push(item.id);
      this.loadout[item.slot]=item.id;
      if(item.slot!=='melee'){this.selectedGun=item.slot==='primary'?0:1;this.ammo[this.selectedGun]=item.capacity;this.reload=0;this.recoil.clear();}
    }
    this.sealEffects.acquire(card,this.position,this.courier.root.rotation.y);
    this.notice(card.name+' · '+card.text,3.8);
    if(id==='heart')this.hp=Math.min(this.healthLimit,this.hp+40);
    if(id==='ward')this.ward+=32;
    this.writeLedger();this.persist();this.score.cue('pickup');
    if(run.queue[0]==='respec')this.snapshot();else this.resume();
  }
  /** 将一条已签收的路线接入本轮主印插槽。 */
  attuneBlessing(id:string):void{
    if(this.mode==='pause'&&this.ledger.run&&attuneBranch(this.ledger.run,id)){this.writeLedger();this.snapshot();}
  }

  /** 在暂停页记录目标合签，通知签谱和后续发牌共用这次选择。 */
  trackBlessing(id:string|null):void{
    if(this.mode==='pause'&&this.ledger.run&&trackBranch(this.ledger.run,id)){this.writeLedger();this.snapshot();}
  }

  /** 按投入的点数重开对应数量的签。 */
  reforge():void{
    if(this.mode!=='pause'||!respec(this.ledger))return;
    this.hp=Math.min(this.hp,this.healthLimit);this.ward=Math.min(50,this.ward);
    this.lastGun=null;this.relayUntil=-1;this.ambushUntil=-1;this.signatureHits.clear();
    this.writeLedger();this.switchMode('blessing');
  }
  /** 使用同一组空间描边标出深井里的双神反应。 */
  private resonance(kind:Resonance,point:Vector3):void{
    const master=this.ledger.run?.attuned===kind?MASTERIES[kind]:undefined;
    if(master){
      if(master.effect==='hook')this.hookReady=Math.max(this.spent,this.hookReady-master.amount);
      else if(master.effect==='heal')this.hp=Math.min(this.healthLimit,this.hp+master.amount);
      else if(master.effect==='shield')this.ward=Math.min(this.blessed('ward')?82:50,this.ward+master.amount);
      else this.deckImpact(master.effect,master.amount,point);
    }
    const color=this.sealEffects.emit(kind,point,this.position,master?1.12:1);
    this.impactLamp.position.copy(point);this.impactLamp.color.setHex(color);this.impactLamp.intensity=22;
    this.notice(BOON_BY_ID.get(kind)!.name,1.5);
  }
  /** 装配对应兵装时才累计有效命中。 */
  private signature(id:string,point:Vector3,enemy:Threat):void{
    if(!this.blessed('arm/'+id))return;
    const card=BOON_BY_ID.get('arm/'+id)!;
    const n=(this.signatureHits.get(id)??0)+1;this.signatureHits.set(id,n);
    if(n%card.cadence!)return;
    this.deckImpact(card.pulse!,card.amount!,point,card.pulse==='conduit'?enemy:undefined);
    this.sealEffects.emit(card.pulse!,point,this.position);this.notice(card.name,1.2);
  }
  private readonly pixel:PixelRenderer;
  private readonly camera=new IsometricCamera();
  private readonly courier=createCourier();
  private readonly floorShadow=actorShadow(.48*COURIER_SCALE,.44*COURIER_SCALE);
  private readonly kit=new CourierEquipment();
  private readonly score=new DeckScore();
  private readonly position=new Vector3();
  private readonly velocity=new Vector3();
  readonly touch=new HandheldInput();
  private readonly held=new Set<string>();
  private readonly tapped=new Set<string>();
  private readonly mobs:Threat[]=[];
  private readonly warnings:Warning[]=[];
  private readonly cooledVents=new Map<Vector3,number>();
  private readonly bolts:Bolt[]=[];
  private readonly slashEffects:{mesh:Mesh;life:number}[]=[];
  private readonly seen=new Set<number>();
  private readonly activated=new Set<number>();
  private readonly fought=new Set<number>();
  private readonly resolved=new Set<number>();
  private activeLayout:DeckLayout;
  private space:DeckSpace;
  private random:()=>number;
  private seedText=EXPEDITION_SEED;
  private equipment=depthEquipment(0,{upgrades:[],salvage:0});
  private record:DescentRecord={upgrades:[],salvage:0};
  private loadout=restoreLoadout();
  private skills=restoreSkills();
  private caps=0;
  private selectedGun:WeaponIndex|null=null;
  private fireTimer=0;
  private readonly recoil=new Recoil();
  private readonly cycle=new GunCycle();
  private readonly field:ElementField;
  private reload=0;
  private ammo:[number,number]=[24,6];
  private reserve=24;
  private readonly skillAt=new Map<string,number>();
  private skillPulse={name:'',until:0};
  private overdrive=0;
  private fastReload=0;
  private haste=0;
  private ward=0;
  private protectedEffect=false;
  private shot:{label:string;start:number;duration:number;kind:'arrival'|'descent'|'boss'|'gate'|'exit';anchor:Vector3}|null=null;
  private index=0;
  private mode:Mode='brief';
  private room=0;
  private hp=100;
  private med=2;
  private stamina=1;
  private key=false;
  private bossDead=false;
  private dying=false;
  private pointer:PointerPosition|null=null;
  private assistPoint:PointerPosition|null=null;
  private setCameraOnce=true;
  private yaw=0;
  private swing=0;
  private readonly swingWindow=new SwingWindow<Threat>();
  private swingProfile:StrikeProfile=STRIKE_CHAIN[0];
  private swingIndex=0;
  private swingYaw=0;
  private chainUntil=0;
  private footfall=0;
  private readonly impactLamp=new PointLight(0xffd088,0,5.4);
  private readonly navLamp=new PointLight(0x87e6b6,0,5.1);
  private bladeBuffer=0;
  private contact=0;
  private pauseUntil=0;
  private kick=0;
  private dash=0;
  private currentHazard=0;
  private hitInvulnerable=0;
  private readonly attackButtons=new Set<number>();
  private frame=0;
  private last=0;
  private tick=0;
  private wallClock=0;
  private spent=0;
  private fps=60;
  private strikes=0;
  private kills=0;
  private status='';
  private statusEnd=0;
  private healthTint=0;
  private lastPublish=0;
  private readonly zoom=new DetailZoom();
  private framing:Framing={...DEFAULT_FRAMING};

  /** 基础取景倍率与滚轮近景共用同一正交投影。 */
  private get viewZoom():number{return this.zoom.factor*this.framing.viewScale;}

  /** 刷新井下骨架、灯带及视口，不重新载入当前楼层。 */
  configureFraming(settings:Framing):void{
    this.framing={heroScale:settings.heroScale,viewScale:settings.viewScale,projectionAngle:settings.projectionAngle};
    sizeCourier(this.courier,this.floorShadow,settings.heroScale);
    this.kit.update(this.courier,this.yaw,this.spent,this.velocity,FIXED_STEP);
    this.resize();
  }
  private lite=false;
  private save=readSavedDeck();

  private readonly stopOutfit:()=>void;
  constructor(private readonly canvas:HTMLCanvasElement,private readonly publish:(snapshot:DeckSnapshot)=>void){
    this.pixel=createRenderer(canvas);
    this.stopOutfit=watchOutfit(this.courier);
    sizeCourier(this.courier,this.floorShadow,this.framing.heroScale);
    this.activeLayout=makeDeck(seedFromString(this.seedText),0);
    this.random=seeded(this.activeLayout.seed);
    this.rounds.clear();this.sealEffects.clear();this.circuitTheatre.clear();this.space=buildDeck(this.activeLayout);
    this.field=new ElementField(this.space.scene,this.space.physics,deckSites(this.activeLayout));
    this.deploy();
    window.addEventListener('resize',this.resize);
    window.addEventListener('keydown',this.keyDown);
    window.addEventListener('keyup',this.keyUp);
    window.addEventListener('mouseup',this.handlerUp);
    window.addEventListener('blur',this.blur);
    document.addEventListener('mousemove',this.mouseLook);
    canvas.addEventListener('mousedown',this.handlerDown);
    canvas.addEventListener('wheel',this.changeZoom,{passive:false});
    canvas.addEventListener('contextmenu',this.context);
    this.resize();
    this.frame=requestAnimationFrame(this.animate);
    this.snapshot();
  }

  /** 从升降入口创建远征，或加载已通过关卡的检查点。 */
  start(record:DescentRecord,useSave=false,volume=.53):void{
    this.score.volume=volume;
    this.record=record;
    const practice=record.practiceFloor!==undefined;
    if(practice){
      if(!Number.isInteger(record.practiceFloor)||!THEMES[record.practiceFloor!])throw new RangeError('无效的试验楼层。');
      this.ledger=emptyLedger();this.save=null;
    }
    if(!this.ledger.run){openRun(this.ledger,record.practiceGrade??'normal',crypto.getRandomValues(new Uint32Array(1))[0]!);this.writeLedger();}
    const saved=useSave?this.save:null;
    this.loadout=restoreLoadout(saved?.loadout??record.loadout);
    // 从地表再次下潜时保留井下装配与库存，只合并已解锁的武器图纸。
    if(saved&&record.loadout)this.loadout.owned=[...new Set([...this.loadout.owned,...restoreLoadout(record.loadout).owned])];
    this.skills=restoreSkills(saved?.skills??record.skills);
    this.caps=saved?.caps??record.salvage;
    this.seedText=practice?SCAN_SEED:saved?.seed??(EXPEDITION_SEED+'-'+this.ledger.run!.seed.toString(36));
    this.index=record.practiceFloor??saved?.index??0;
    this.spent=saved?.elapsed??0;this.strikes=saved?.hits??0;this.kills=saved?.kills??0;
    if(saved?.completed){
      this.switchMode('finish');
      return;
    }
    this.nextLevel();
    this.revealFloor();
    this.resume();
    if(!practice&&(this.ledger.run?.queue[0]==='departure'||this.ledger.run?.queue[0]==='respec'))this.openBlessings();
  }

  /** 保留当前已解锁层和种子，重试不重复获得跨层升级。 */


  /** 舱门打开后显示新层层号和名字。 */
  private revealFloor():void{
    const text=String(this.index+1).padStart(2,'0')+' · '+this.activeLayout.theme.title;
    const calibrate=this.index>0&&this.index%3===0;
    this.cinematic('arrival',this.position,calibrate?text+' · 刃具校准':text,1.9);
    if(calibrate)this.notice('刃具 '+(this.equipment.tier+1)+' 级 · 攻击距离、伤害与生命上限提升',5);
    this.score.cue(calibrate?'pickup':'gate');
  }

  /** 在音画帧共用的时钟上启动连续镜头。 */
  private cinematic(kind:NonNullable<DeckRun['shot']>['kind'],anchor:Vector3,label:string,duration:number):void{
    this.shot={kind,anchor:anchor.clone(),label,start:this.wallClock,duration};
  }

  /** 暂停时学习或切换回路，更新当前层存档。 */
  configureSkill(id:string):void {
    const school=skillSpec(id);
    if(this.mode!=='pause'||!school)return;
    if(!this.skills.known.includes(id)){
      if(this.skills.credits<school.cost)return;
      this.skills.credits-=school.cost;this.skills.known.push(id);
    }
    const active=this.skills.active.indexOf(id);
    if(active>=0)this.skills.active.splice(active,1);
    else if(this.skills.active.length<ACTIVE_SKILL_SLOTS){
      this.skills.active.push(id);
      this.circuitTheatre.play(school,this.position,this.courier.root.rotation.y,this.position);
      this.sealEffects.circuit(school.effect,this.position);
    }
    this.persist();this.snapshot();
  }

  /** 维护间可以用地表与深井的瓶盖换装，其他位置只切换已有武器。 */
  configureWeapon(id:string):void {
    const item=weaponSpec(id);
    if(this.mode!=='pause'||!item)return;
    if(!this.loadout.owned.includes(id)){
      if(!this.atWorkshop()||this.caps<item.price)return;
      this.caps-=item.price;this.loadout.owned.push(id);
    }
    this.loadout[item.slot]=id;
    if(item.slot!=='melee'){
      const slot=item.slot==='primary'?0:1;
      this.ammo[slot]=Math.min(this.ammo[slot],item.capacity);
      if(slot===this.selectedGun){this.reload=0;this.recoil.clear();}
    }
    this.score.cue('pickup');this.persist();this.snapshot();
  }

  /** 暂停时也能实时比较当前舱室的画面风格。 */
  configureArtFilter(filter: ArtFilter, compare: boolean): void {
    this.pixel.renderer.configureArtFilter(filter, compare);
  }

  /** 实时调整后处理开关。 */
  lowCost(enabled:boolean):void{
    this.lite=enabled;
    Object.assign(this.pixel.atmosphere,DECK_LOOK,{
      reflections:!enabled,volume:!enabled,tilt:!enabled,grain:!enabled,
    });
    this.resize();this.snapshot();
  }

  /** 恢复普通键鼠操作。 */
  resume():void{
    this.switchMode('play');
    void this.score.start(this.activeLayout.theme).catch(()=>{});
  }

  /** 仅响应玩家的取签操作；同室仍有敌人时保留待签。 */
  openBlessings():void {
    if((this.mode==='play'||this.mode==='pause')&&this.ledger.run?.hand.length&&!this.mobs.some(mob=>mob.room===this.room&&mob.hp>0))this.switchMode('blessing');
  }

  /** 停止逻辑时钟并交还指针。 */
  pause():void{if(this.mode==='play')this.switchMode('pause');}

  /** 提供只读的测试与调试状态。 */
  inspect(){
    return {outfit:currentOutfit(this.courier),zoom:this.viewZoom,heroRatio:this.courier.root.scale.x/COURIER_SCALE,elevation:-Math.asin(this.camera.ray({x:.5,y:.5}).direction.y)*180/Math.PI,renderSize:[this.pixel.width,this.pixel.height],cooledVents:[...this.cooledVents.values()].filter(time=>time>this.spent).length,field:this.field.inspect(this.camera),recoil:this.recoil.rise,bite:inspectGrip(this.courier),position:this.position.toArray(),yaw:this.yaw,layout:this.activeLayout,projection:this.camera.projectionMatrix.elements[15],
      targets:this.mobs.filter(mob=>mob.hp>0&&mob.room===this.room).map(mob=>{
        const center=mob.position.clone().addScaledVector(UP,mob.role==='colossus'?1.65:mob.role==='scout'?0:.76);
        return {role:mob.role,point:mob.position.toArray(),hp:mob.hp,screen:projectHud(this.camera,center)};
      }),gpu:this.pixel.renderer.gl.getError(),
    };
  }

  /** 释放页面输入、音频和原生 GPU 资源。 */
  dispose():void {
    cancelAnimationFrame(this.frame);
    this.field.dispose();this.score.close();
    window.removeEventListener('resize',this.resize);
    window.removeEventListener('keydown',this.keyDown);
    window.removeEventListener('keyup',this.keyUp);
    window.removeEventListener('mouseup',this.handlerUp);
    window.removeEventListener('blur',this.blur);
    document.removeEventListener('mousemove',this.mouseLook);
    this.canvas.removeEventListener('mousedown',this.handlerDown);
    this.canvas.removeEventListener('wheel',this.changeZoom);
    this.canvas.removeEventListener('contextmenu',this.context);
    this.stopOutfit();this.pixel.renderer.dispose();
  }

  /** 建立或重建一层，清除所有跨层的临时效果。 */
  private nextLevel():void {
    for(const batch of this.space.batches)this.pixel.renderer.releaseGeometry(batch);
    this.activeLayout=makeDeck(seedFromString(this.seedText),this.index);
    this.random=seeded(this.activeLayout.seed^this.index);
    this.rounds.clear();this.sealEffects.clear();this.circuitTheatre.clear();this.space=buildDeck(this.activeLayout);
    this.field.resetLayout(this.space.scene,this.space.physics,deckSites(this.activeLayout));
    this.equipment=depthEquipment(this.index,this.record);
    this.score.change(this.activeLayout.theme);
    this.deploy();
    this.persist();
  }

  private readonly splatMist=new SplatMist();

  /** 在每层复用同一个雾核与角色资源。 */
  private deploy():void {
    this.space.scene.add(this.splatMist.mesh,this.sealEffects.mesh,this.circuitTheatre.mesh,this.courier.root,this.floorShadow,this.kit.group,this.impactLamp,this.navLamp);
    const spawn=this.activeLayout.rooms[this.activeLayout.start];
    const [x,z]=roomCenter(spawn);
    this.position.set(x,0,z);this.velocity.set(0,0,0);
    this.courier.root.position.copy(this.position);
    this.yaw=.52;this.pointer=null;this.setCameraOnce=true;
    this.mobs.length=0;this.warnings.length=0;this.cooledVents.clear();this.bolts.length=0;this.slashEffects.length=0;
    this.room=spawn.id;this.hp=this.healthLimit;this.med=this.equipment.kit;this.stamina=1;this.key=false;this.bossDead=false;this.dying=false;
    this.hitInvulnerable=0;this.dash=0;this.swing=0;this.currentHazard=5;this.activated.clear();this.fought.clear();this.resolved.clear();this.seen.clear();
    this.seen.add(spawn.id);
    this.shot=null;this.contact=0;this.kick=0;this.pauseUntil=0;this.chainUntil=0;this.footfall=0;this.impactLamp.intensity=0;
    this.ammo=[getGun(this.loadout,0).capacity,getGun(this.loadout,1).capacity];this.reserve=24;
    this.selectedGun=null;this.recoil.clear();this.cycle.clear();this.counter.clear();this.fireTimer=0;this.reload=0;this.haste=0;this.ward=this.blessed('ward')?32:0;this.overdrive=0;this.fastReload=0;
    this.skillAt.clear();this.skillPulse={name:'',until:0};
    this.courier.root.rotation.y=-this.yaw;
    animateCourier(this.courier,this.spent,{tier:this.equipment.tier},getHandWeapon(this.loadout));
    this.courier.root.updateMatrixWorld();this.kit.update(this.courier,this.yaw,this.spent,this.velocity,FIXED_STEP);
    this.notice(this.activeLayout.theme.description,5);
    this.lowCost(this.lite);
  }

  /** 保存单层入口进度，续玩时再次生成相同布局。 */
  private persist(completed=false):void{
    if(this.dying||this.record.practiceFloor!==undefined)return;
    this.save={seed:this.seedText,index:this.index,elapsed:this.spent,kills:this.kills,hits:this.strikes,completed,
      loadout:restoreLoadout(this.loadout),skills:restoreSkills(this.skills),caps:this.caps};
    try{localStorage.setItem(DECK_CHECKPOINT_KEY,JSON.stringify(this.save));}catch{ /* 当前会话仍可续玩。 */ }
  }

  /** 控制状态切换时统一释放按键。 */
  private switchMode(mode:Mode):void{
    this.mode=mode;
    this.blur();
    this.snapshot();
  }

  /** 视口改变时重建内部像幅。 */
  private resize=():void=>{
    const width=this.canvas.clientWidth||window.innerWidth,height=this.canvas.clientHeight||window.innerHeight;
    this.camera.aspect=width/Math.max(1,height);this.camera.updateProjectionMatrix();
    this.pixel.resize(width,height,this.lite?480:640,this.lite?1:this.viewZoom);
  };

  /** 深井同样按档改变视野，轻量模式始终采用固定的像素预算。 */
  private changeZoom=(event:WheelEvent):void=>{
    if(this.mode==='play'&&this.zoom.wheel(event)){this.resize();this.notice('取景 ×'+Number(this.viewZoom.toFixed(2)),1.15);}
  };

  /** 更新按下边沿，保留横摇和攻击的连续输入。 */
  private keyDown=(event:KeyboardEvent):void=>{
    if(this.mode!=='play')return;
    if(this.zoom.key(event)){event.preventDefault();this.resize();this.notice('取景 ×'+Number(this.viewZoom.toFixed(2)),1.15);return;}
    if(event.code==='Escape'){this.pause();return;}
    if(event.code==='KeyB'&&!event.repeat){this.openBlessings();return;}
    if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.code))event.preventDefault();
    this.held.add(event.code);
    if(!event.repeat){
      this.tapped.add(event.code);
      if(['KeyJ','KeyK','Space'].includes(event.code))this.bladeBuffer=.24;
      if(event.code==='KeyJ'||event.code==='KeyK')this.pointer=null;
    }
  };
  /** 移除已抬起的按键。 */ private keyUp=(event:KeyboardEvent):void=>{this.held.delete(event.code);};
  /** 避免窗口切换后保留移动和挥击。 */ private blur=():void=>{this.touch.clear();this.held.clear();this.tapped.clear();this.attackButtons.clear();this.bladeBuffer=0;};
  /** 鼠标指向可见舱室中的挥击方向。 */
  private mouseLook=(event:MouseEvent):void=>{
    if(this.mode!=='play')return;
    this.pointer=pointerOn(this.canvas,{x:event.clientX,y:event.clientY});
    const style=this.canvas.parentElement?.style;
    style?.setProperty('--aim-x',`${this.pointer.x*100}%`);
    style?.setProperty('--aim-y',`${this.pointer.y*100}%`);
  };
  /** 左键可单击，也可按住连续攻击。 */
  private handlerDown=(event:MouseEvent):void=>{
    if(this.mode!=='play')return;
    event.preventDefault();this.mouseLook(event);
    if(event.button===0||event.button===2){this.attackButtons.add(event.button);this.bladeBuffer=.24;}
  };
  /** 在画布外释放左键也结束挥击。 */
  private handlerUp=(event:MouseEvent):void=>{this.attackButtons.delete(event.button);};
  /** 避免系统菜单遮住游戏。 */ private context=(event:Event):void=>event.preventDefault();

  /** 固定步长更新游戏，按浏览器刷新率合成画面。 */
  private animate=(timestamp:number):void=>{
    this.frame=requestAnimationFrame(this.animate);
    const elapsed=this.last?Math.min(.09,(timestamp-this.last)/1000):FIXED_STEP;
    this.last=timestamp;this.wallClock+=elapsed;this.rounds.update(elapsed);if(this.mode==='play'){this.sealEffects.update(elapsed);this.circuitTheatre.update(elapsed);}this.fps+=(1/Math.max(.001,elapsed)-this.fps)*.056;
    if(this.mode==='transit'&&this.shot&&this.wallClock-this.shot.start>=this.shot.duration){
      const ending=this.shot.kind==='exit';
      if(ending){this.persist(true);this.shot=null;this.switchMode('finish');}
      else{this.index++;this.skills.credits+=this.index%3===0?2:1;
        this.deckProc('secure',this.position);this.nextLevel();this.revealFloor();this.resume();}
    }
    if(this.mode==='play'){
      if(this.wallClock>=this.pauseUntil)this.tick+=elapsed;
      while(this.tick>=FIXED_STEP&&this.mode==='play'){
        this.update(FIXED_STEP);this.tick-=FIXED_STEP;
        if(this.wallClock<this.pauseUntil){this.tick=0;break;}
      }
      const boss=this.mobs.some(enemy=>enemy.role==='colossus'&&enemy.hp>0);
      this.score.update(this.mobs.some(enemy=>enemy.hp>0&&enemy.room===this.room),boss);
    }else this.tick=0;
    this.impactLamp.intensity*=Math.exp(-elapsed*18);
    this.updateCamera(elapsed);
    this.splatMist.update(this.wallClock,this.position,this.activeLayout.theme.light,this.pixel.atmosphere.volume);
    if(this.mode==='play'||Math.floor(this.wallClock*18)!==Math.floor((this.wallClock-elapsed)*18))
      this.pixel.draw(this.space.scene,this.camera,this.wallClock,this.position);
    if(timestamp-this.lastPublish>83){this.lastPublish=timestamp;this.snapshot();}
  };

  /** 运行当前层的动作、实体和进度条件。 */
  private update(dt:number):void {
    if(this.pointer===this.assistPoint)this.pointer=null;
    this.assistPoint=null;
    const firstShot=this.touch.pressed.has('fire');
    this.pointer=this.touch.resolveAim(this.pointer);
    this.touch.queueActions(this.tapped,true,this.selectedGun);
    if(firstShot)this.bladeBuffer=.24;

    this.spent+=dt;this.recoil.step(dt);
    this.bladeBuffer=Math.max(0,this.bladeBuffer-dt);this.contact=Math.max(0,this.contact-dt);
    this.kick*=Math.exp(-dt*16);
    this.fireTimer=Math.max(0,this.fireTimer-dt);
    if(this.tapped.has('Digit1')||this.tapped.has('Digit2')){
      const next=this.tapped.has('Digit1')?0:1;if(next!==this.selectedGun)this.recoil.clear();this.selectedGun=next;this.reload=0;this.swing=0;
    }else if(this.tapped.has('Digit3')){this.selectedGun=null;this.reload=0;}
    this.hitInvulnerable=Math.max(0,this.hitInvulnerable-dt);this.healthTint=Math.max(0,this.healthTint-dt);
    this.stamina=Math.min(1,this.stamina+dt*.40);

    this.movePlayer(dt);
    this.walkingGun(dt);
    this.enterRoom();
    if(this.tapped.has('KeyF'))this.interact();
    if(this.tapped.has('KeyE')&&this.med>0&&this.hp<this.healthLimit){
      this.med--;this.hp=Math.min(this.healthLimit,this.hp+38);this.score.cue('pickup');this.notice('冷却汽水 · 生命 +38');
    }
    if(this.dash<=0&&this.swing<=0&&(this.touch.striking||this.touch.pressed.has('melee')||this.attackButtons.has(2)||this.held.has('Space')||this.held.has('KeyK')
      ||this.selectedGun===null&&(this.touch.firing||this.attackButtons.has(0)||this.bladeBuffer>0||this.held.has('KeyJ')))&&this.stamina>.14){
      this.swingIndex=this.wallClock<this.chainUntil?(this.swingIndex+1)%STRIKE_CHAIN.length:0;
      const grip=getHandWeapon(this.loadout);
      this.riposte=this.counter.consume(this.spent,true);this.swingProfile=handStrike(grip,this.swingIndex,this.riposte);
      if(this.riposte.dash)this.notice(this.swingProfile.name,1.0);
      this.bladeBuffer=0;this.stamina-=.13;this.swing=this.swingProfile.duration;this.swingWindow.reset();
      equipTool(this.courier,grip,this.equipment.tier);this.swingYaw=this.yaw;this.chainUntil=this.wallClock+this.swingProfile.duration+.36;
    }
    if(this.swing>0){
      this.swing=Math.max(0,this.swing-dt);
      const end=sweepEnd(this.swingProfile.duration-this.swing,this.swingProfile.windup,this.swingProfile.motion!.active);
      if(end>this.swingWindow.end){
        if(this.swingWindow.end<0)this.score.cue(this.swingIndex===2?'cleave':'blade');
        this.strike(this.swingWindow.end+1,end);this.swingWindow.end=end;
      }
    }
    this.field.update(dt,this.spent,this.position,()=>this.mobs.filter(e=>e.hp>0&&e.room===this.room).map(enemy=>({
      position:enemy.position.clone().addScaledVector(UP,enemy.role==='scout'?0:.86),hit:(amount,control,motif,from)=>{
        if(enemy.hp<=0)return;
        enemy.slow=Math.max(enemy.slow,control);
        if(enemy.role!=='colossus'){
          if(motif==='bloom'||motif==='geyser')enemy.knock.copy(enemy.position).sub(from).setY(0).normalize().multiplyScalar(motif==='bloom'?-5.5:6);
          if(motif==='fault'){enemy.state='stagger';enemy.timer=Math.max(enemy.timer,.42+control*.27);}
        }
        const previous=this.protectedEffect;this.protectedEffect=true;
        try{this.applyDeckDamage(enemy,amount);}finally{this.protectedEffect=previous;}
      },
    })),(reaction,center)=>this.reactTerrain(reaction,center));
    this.updateThreats(dt);
    this.updateHazards(dt);
    this.updateBolts(dt);
    this.visuals(dt);
    this.tapped.clear();this.touch.pressed.clear();
  }

  /** 按键移动、弹性脚步和带无敌时间的短闪避。 */
  private movePlayer(dt:number):void{
    const wish=this.touch.movement(this.held);
    // 指向场景时使用精确的屏幕落点，按住攻击键时优先锁住当前房间内可见的近敌。
    if(!this.pointer&&(this.touch.firing||this.touch.striking||this.touch.pressed.has('fire')||this.touch.pressed.has('melee'))){
      let nearest=14;
      const origin=this.position.clone().addScaledVector(UP,.75);
      for(const enemy of this.mobs){
        if(enemy.room!==this.room||enemy.hp<=0)continue;
        const point=enemy.position.clone().addScaledVector(UP,enemy.role==='scout'?0:.8);
        const delta=point.clone().sub(origin),distance=delta.length();
        const projected=projectHud(this.camera,point);
        if(distance>=nearest||!projected.shown||projected.x<0||projected.x>100||projected.y<0||projected.y>100)continue;
        if(this.space.physics.cast(origin,delta.normalize(),Math.max(0,distance-.22)).collider)continue;
        nearest=distance;this.pointer={x:projected.x/100,y:projected.y/100};this.assistPoint=this.pointer;
      }
    }
    if(this.pointer){
      const floor=this.camera.pointAtHeight(this.pointer,this.position.y+COURIER_STANCE.muzzle*this.framing.heroScale);
      let closest=.046;
      let unit:Threat|null=null;
      for(const enemy of this.mobs){
        if(enemy.hp<=0||enemy.room!==this.room)continue;
        const point=projectHud(this.camera,enemy.position.clone().addScaledVector(UP,enemy.role==='colossus'?1.65:enemy.role==='scout'?0:.76));
        const gap=Math.hypot(point.x/100-this.pointer.x,(point.y/100-this.pointer.y)/this.camera.aspect);
        if(point.shown&&gap<closest){closest=gap;unit=enemy;}
      }
      const direction=(unit?.position??floor).clone().sub(this.position);
      if(Math.hypot(direction.x,direction.z)>.25)this.yaw=Math.atan2(direction.x,-direction.z);
    }else if(wish.lengthSq()>.01)this.yaw=Math.atan2(wish.x,-wish.z);
    const ahead=new Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw));
    if((this.tapped.has('KeyQ')||this.tapped.has('ShiftLeft')||this.tapped.has('ShiftRight'))&&this.stamina>=(this.blessed('dash')?.179:.28)){
      if(wish.lengthSq()<.01)wish.copy(ahead);
      this.counter.dash(this.spent);drawWake(this.position,wish,(a,b,c,w,l)=>this.bladeTrace(a,b,c,w,l));this.stamina-=this.blessed('dash')?.179:.28;
      if(this.blessed('ward'))this.ward=Math.min(82,this.ward+6);
      if(this.blessed('aegis')){this.ward=Math.min(82,this.ward+12);this.deckImpact('pressure',28,this.position);this.resonance('aegis',this.position);}
      if(this.blessed('ambush'))this.ambushUntil=this.spent+2;
      if(this.blessed('wake')){this.sealEffects.emit('conduit',this.position,this.position,.72);this.deckImpact('conduit',24,this.position);}
      this.dash=.23;this.hitInvulnerable=.31;
      this.swing=0;this.chainUntil=0;this.score.cue('dash');this.deckProc('dash',this.position,undefined,wish);
      this.velocity.copy(wish).normalize().multiplyScalar(13.2);
    }
    if(this.tapped.has('KeyG')&&this.spent>=this.hookReady){
      const dir=new Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw));
      const origin=this.position.clone().addScaledVector(UP,COURIER_STANCE.center);
      const wall=this.space.physics.cast(origin,dir,8);
      const length=Math.max(0,Math.min(8,wall.distance)-.55);
      if(length>1){
        this.hookReady=this.spent+(this.blessed('winch')?.605:1.1);
        const end=origin.clone().addScaledVector(dir,length);this.bladeTrace(origin,end,0xb6adeb,.065,.30);
        if(this.blessed('tether'))this.deckImpact('conduit',36,end);
        if(this.blessed('vine')){this.field.touch(end,'wood',this.spent);this.deckImpact('frost',2.4,end);}
        this.space.physics.moveCourier(this.position,dir.x*length,dir.z*length,-this.courier.root.rotation.y,COURIER_STANCE.height,0);
        const land=this.position.clone().addScaledVector(UP,COURIER_STANCE.center);
        if(this.blessed('haul'))this.deckImpact('draw',4,land);
        if(this.blessed('crater'))this.deckImpact('pressure',42,land);
        if(this.blessed('fault')){this.deckImpact('pressure',95,land);this.field.touch(land,'earth',this.spent);this.resonance('fault',land);}
      }
    }
    if(this.dash>0)this.dash=Math.max(0,this.dash-dt);
    else this.velocity.lerp(wish.multiplyScalar((this.swing>0?5.45*swingMobility(this.swingProfile.motion):5.45)*(this.blessed('stride')?1.24:1)*(this.wallClock<this.haste?1.28:1)),Math.min(1,dt*15));
    const from=this.position.clone();
    this.space.physics.moveCourier(this.position,this.velocity.x*dt,this.velocity.z*dt,-this.courier.root.rotation.y,COURIER_STANCE.height,0);
    this.separatePlayer();
    this.footfall+=this.position.distanceTo(from);
    if(this.dash<=0&&this.footfall>=1.24){this.footfall=0;this.score.cue('step');}
    const bodyYaw=this.swing>0?this.swingYaw:this.yaw;
    const turn=Math.atan2(Math.sin(-bodyYaw-this.courier.root.rotation.y),Math.cos(-bodyYaw-this.courier.root.rotation.y));
    this.courier.root.position.copy(this.position);this.courier.root.rotation.y=-this.space.physics.turnCourier(this.position,-this.courier.root.rotation.y,-turn*(1-Math.exp(-dt*17)),COURIER_STANCE.height);
    const strike=this.swing>0?strikePose(this.swingProfile,this.swingProfile.duration-this.swing):null;
    const gun=this.selectedGun===null?null:getGun(this.loadout,this.selectedGun);
    animateCourier(this.courier,this.spent,{circuit:this.circuitTheatre.performing(this.skills.active,this.skillAt,this.wallClock,strike?'melee':'reload',strike?1-this.swing/this.swingProfile.duration:gun?this.reload/gun.reload:0),speed:this.velocity.length(),aimOffset:Math.max(-.63,Math.min(.63,Math.atan2(Math.sin(-bodyYaw-this.courier.root.rotation.y),Math.cos(-bodyYaw-this.courier.root.rotation.y)))),dash:this.dash>0,strike,tier:this.equipment.tier,
      load:gun?this.reload/gun.reload:0,recoil:gun?this.recoil.rise:0,twist:gun?this.recoil.side:0},
      strike||!gun||this.circuitTheatre.trigger==='melee'&&this.courier.tool.spec.slot==='melee'&&this.reload<=0?getHandWeapon(this.loadout):gun);
    this.courier.root.updateMatrixWorld();braceMuzzle(this.courier,this.space.physics,dt);
    this.floorShadow.position.copy(this.position).setY(this.position.y+COURIER_STANCE.shadowLift);this.floorShadow.rotation.z=-bodyYaw;
    this.kit.update(this.courier,bodyYaw,this.spent,this.velocity,dt);
  }

  /** 用角色实体半径阻止玩家穿过地面机械和巨像。 */
  private separatePlayer():void {
    for(const enemy of this.mobs){
      if(enemy.hp<=0||enemy.role==='scout'||enemy.room!==this.room)continue;
      const radius=enemy.role==='colossus'?1.17:enemy.role==='rammer'?.54:.37;
      const correction=this.space.physics.courierContact(this.position,-this.courier.root.rotation.y,enemy.position,radius);
      if(!correction)continue;
      const from=this.position.clone();
      this.space.physics.moveCourier(this.position,correction.x,correction.z,-this.courier.root.rotation.y,COURIER_STANCE.height,0);
      const residue=correction.sub(this.position.clone().sub(from));
      this.space.physics.move(enemy.position,-residue.x,-residue.z,radius,1.35,0);
    }
  }

  /** 固定正交等轴镜头，淡出实际挡住玩家的上半截墙面。 */
  private updateCamera(dt:number):void{
    const target=this.position.clone().addScaledVector(this.velocity,.11).addScaledVector(UP,.40);
    if(this.mode==='brief'){
      target.x+=Math.sin(this.wallClock*.44)*.85;
      target.z-=2.75;
      target.y+=.34;
    }
    const shot=this.shot;
    const t=shot?(this.wallClock-shot.start)/shot.duration:1;
    const eased=Math.min(1,Math.max(0,t));
    const drive=t>=1?0:shot?.kind==='descent'||shot?.kind==='exit'?eased:Math.sin(eased*Math.PI)**1.4;
    if(shot&&t<=1)target.lerp(shot.anchor.clone().add(new Vector3(drive*.72,.52,-.42)),drive*.69);
    const framing=shot?.kind==='boss'?4.2:shot?.kind==='arrival'?2.7:-3.4;
    this.camera.follow(target,(19.34+drive*framing)/this.viewZoom,dt,this.setCameraOnce,Math.sin(this.wallClock*75)*this.kick,this.framing.projectionAngle??15);
    if(this.mode==='transit'){
      this.space.exit.position.y=-1.60*eased*eased;
      this.courier.root.position.y=this.space.exit.position.y;
    }
    this.space.scene.roofFocus=this.mode==='brief'?null:this.position.clone().addScaledVector(UP,COURIER_STANCE.center);
    this.setCameraOnce=false;
  }

  /** 房间首次进入时部署对应威胁和空间音频。 */
  private enterRoom():void{
    const current=this.space.roomAt(this.position.x,this.position.z);
    if(!current||current.id===this.room)return;
    this.room=current.id;
    this.seen.add(current.id);this.currentHazard=3.4;
    this.score.setRoom(current.kind==='arena'?15:current.meterHeight+current.exits.size*1.4);
    if(current.kind==='supply'&&!this.fought.has(current.id)){
      this.hp=Math.min(this.healthLimit,this.hp+37);this.med=Math.min(4,this.med+1);
      this.score.cue('pickup');this.notice('维护站 · 回复生命并补充一瓶冷却汽水');
    }
    if(this.fought.has(current.id))return;
    this.fought.add(current.id);
    const [x,z]=roomCenter(current);
    if(current.kind==='arena'){
      this.spawn(current,'colossus',x,z);
      this.cinematic('boss',new Vector3(x,1.12,z),this.activeLayout.theme.colossus,2.0);
      this.notice(this.activeLayout.theme.colossus+' · 巨像已苏醒',4.4);
    }else if(current.kind==='key'||current.kind==='path'){
      const candidates=[[-1.65,-1.5],[1.85,1.6],[-1.6,1.55]];
      const n=current.kind==='key'?3:current.props%2+1;
      const theme=this.activeLayout.theme;
      for(let i=0;i<n;i++){
        const point=candidates[i];
        this.spawn(current,theme.roles[i%2],x+point[0],z+point[1]);
      }
      if(current.kind==='key')this.notice('清除工位守卫 · '+this.stationName(current.id));
    }
  }

  /** 以角色状态和主题配色部署不同敌人。 */
  private spawn(room:Room,role:Threat['role'],x:number,z:number,summoned=false):void {
    const color=this.activeLayout.theme.light;
    const unit=role==='colossus'?assembleColossus(this.activeLayout.theme):createThreat(role==='rammer'?'heavy':role==='scout'?'drone':'can',HABITAT[this.activeLayout.theme.architecture]);
    const position=new Vector3(x,role==='scout'?1.65:0,z);
    const slot=this.mobs.filter(mob=>mob.room===room.id).length;
    const threatClass:ThreatClass=role==='colossus'?'boss':room.kind==='key'&&slot===0&&!summoned?'captain':role==='rammer'?'elite':'trooper';
    const baseHp=role==='colossus'?280+this.index*11:role==='rammer'?96:role==='scout'?43:57;
    const max=threatClass==='captain'?Math.round(baseHp*1.55):baseHp;
    if(threatClass==='captain')unit.root.scale.multiplyScalar(1.16);
    const shadow=actorShadow(role==='colossus'?1.48:.5);
    for(const lamp of unit.lamps)(lamp.material as MeshBasicMaterial).color.setHex(color);
    unit.root.position.copy(position);
    this.space.scene.add(unit.root,shadow);
    const bounty=summoned?'':['deck',this.index,room.id,slot].join('/');
    this.mobs.push({threatClass,unit,position,shadow,bounty,plan:null,rushLeft:0,rushAxis:new Vector3(),rushHit:false,paid:false,room:room.id,role,hp:max,max,state:'recover',timer:role==='colossus'?1.0:.38+this.random()*.43,
      path:[],pathTime:0,age:0,pattern:0,charge:new Vector3(),light:color,flash:0,knock:new Vector3(),planned:null,slow:0});
  }

  /** 开火或装填在不同装备槽中共用当前可用的库存。 */
  private walkingGun(dt:number):void{
    const slot=this.selectedGun;
    if(slot===null||this.swing>0||this.dash>0)return;
    const gun=getGun(this.loadout,slot);
    if(this.reload>0){
      this.reload=Math.max(0,this.reload-dt);
      if(this.reload===0){
        const missing=gun.capacity-this.ammo[slot];
        const count=slot===0?missing:Math.min(missing,this.reserve);
        this.ammo[slot]+=count;
        if(slot===1)this.reserve-=count;
        this.score.cue('reload');this.deckProc('reload',this.position);
      }
      return;
    }
    const firing=this.touch.firing||this.attackButtons.has(0)||this.held.has('KeyJ')||this.bladeBuffer>0;
    if((this.tapped.has('KeyR')||this.ammo[slot]<=0&&firing)&&this.ammo[slot]<gun.capacity&&(slot===0||this.reserve>0)){
      this.reload=gun.reload*(this.wallClock<this.fastReload?.66:1);
      return;
    }
    if(firing&&slot===1&&this.ammo[1]===0&&this.reserve===0){
      this.selectedGun=0;this.notice('特种弹药用尽 · 已切回主武器',2.1);
      return;
    }
    if(!firing||this.fireTimer>0||this.ammo[slot]<=0)return;
    const shotCycle=this.cycle.discharge(gun,this.spent);
    const reach=gun.range*(this.blessed('reach')?1.45:1),relay=this.relayUntil>=this.spent;
    const salvo=this.blessed('salvo')&&this.lastGun!==null&&this.lastGun.slot!==slot&&this.spent-this.lastGun.time<=3;
    this.lastGun={slot,time:this.spent};this.relayUntil=-1;this.shots++;
    this.bladeBuffer=0;this.fireTimer=shotCycle.interval/(this.blessed('tempo')?1.22:1);this.ammo[slot]--;
    const profile=kickProfile(gun.id),rise=this.recoil.rise,side=this.recoil.side;
    this.recoil.fire(profile);this.kick=Math.max(this.kick,profile.impulse*.24);
    this.score.shot(gun);
    const origin=toolTip(this.courier);
    const shoulder=this.position.clone().setY(origin.y),barrel=origin.clone().sub(shoulder);
    const block=this.space.physics.cast(shoulder,barrel.clone().normalize(),barrel.length(),.035,true);
    this.impactLamp.position.copy(origin);this.impactLamp.color.setHex(gun.tint);this.impactLamp.intensity=(5+profile.impulse*9)*shotCycle.power;
    const direction=new Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw));
    this.space.physics.moveCourier(this.position,-direction.x*profile.retreat,-direction.z*profile.retreat,-this.courier.root.rotation.y,COURIER_STANCE.height,0);
    if(this.courier.tool.contact||block.collider)return;
    const target=this.pointer?this.camera.pointAtHeight(this.pointer,origin.y):origin.clone().addScaledVector(direction,reach);
    const units=this.mobs.filter(unit=>unit.room===this.room&&unit.hp>0).map(unit=>({unit,
      point:unit.position.clone().addScaledVector(UP,unit.role==='scout'?0:unit.role==='colossus'?1.53:.79),
      radius:unit.role==='colossus'?1.28:unit.role==='rammer'?.65:.52,
    }));
    // 小幅瞄准吸附发生在后坐与散布之前，最终命中仍须经过每束弹道的实测。
    const preferred=target.clone().sub(origin).setY(0).normalize();
    let best=.12;
    for(const {point} of units){
      const delta=point.clone().sub(origin),range=delta.length();
      const screen=projectHud(this.camera,point);
      const gap=this.pointer?Math.hypot((screen.x/100-this.pointer.x)*this.camera.aspect,screen.y/100-this.pointer.y)*2.8
        :1-preferred.dot(delta.clone().setY(0).normalize())+range*.0029;
      if(gap>=best||!screen.shown||range>reach||this.space.physics.cast(origin,delta.normalize(),range-.2).collider)continue;
      best=gap;target.copy(point);
    }
    if(this.pointer){const ray=this.camera.ray(this.pointer),pick=this.field.ray(ray.origin,ray.direction,160);if(pick)target.copy(pick.center);}
    const facing=target.sub(origin).normalize().applyAxisAngle(UP,side);facing.y+=rise*.031;facing.normalize();
    const phase=weaponPhase(gun);
    const contacts=new Map<Threat,{damage:number;point:Vector3;tight:boolean}>();
    const bonus=this.counter.consume(this.spent,false);
    const flights=cartridge(gun,origin,facing,reach,this.ammo[slot],this.blessed('fan'),bonus.perfect,gun.spread*(this.blessed('focus')?.55:1),this.random,this.space.physics);
    let mirrorBurst=false;
    for(const flight of flights){
      const origin=flight.origin,ray=flight.dir,extra=flight.secondary;
      const wall=this.space.physics.cast(origin,ray,flight.split?Math.min(flight.range,flight.split):flight.range,.038,true);
      const site=this.field.ray(origin,ray,wall.distance),stop=site?.distance??wall.distance;
      const hits=units.flatMap(entry=>{
        const delta=entry.point.clone().sub(origin),along=delta.dot(ray),gap=delta.lengthSq()-along*along;
        if(along<=0||gap>entry.radius**2)return [];
        const range=Math.max(.01,along-Math.sqrt(Math.max(0,entry.radius**2-gap)));
        return range<stop?[{entry,range,tight:gap<entry.radius**2*.25&&range<14}]:[];
      }).sort((a,b)=>a.range-b.range).slice(0,1+flight.pierce+Number(gun.mode==='pierce')+Number(this.blessed('pierce')));
      for(const [order,hit] of hits.entries()){
        const {unit}=hit.entry,point=origin.clone().addScaledVector(ray,hit.range);
        const damage=gun.damage*flight.power*(relay?1.65:1)*(this.blessed('focus')?1.15:1)*shotCycle.power*(.74**order)*(hit.tight?1.18:1)*(gun.pellets>=3&&hit.range>13?.58:1)*(this.wallClock<this.overdrive?1.22:1);
        const known=contacts.get(unit);if(known){known.damage+=damage;known.tight||=hit.tight;}
        else contacts.set(unit,{damage,point,tight:hit.tight});
      }
      const last=hits.at(-1),end=origin.clone().addScaledVector(ray,last?.range??stop);
      const branches=continuations(flight,end,last?.range??stop,wall.collider,Boolean(last||site));
      flights.push(...branches);
      if(wall.collider&&flight.banks>0&&branches.length===1&&this.blessed('facets')){
        flights.push(...mirrorFlanks(branches[0]));
        if(!mirrorBurst&&bonus.perfect&&this.blessed('glassWake')){
          mirrorBurst=true;this.deckImpact('pressure',42,end);this.resonance('glassWake',end);
        }
      }
      this.rounds.launch(this.space.scene,origin,end,gun,extra?0x91e9dd:gun.tint);
      if(!last&&(site||wall.collider))this.field.touch(end,phase,this.spent);
    }
    let first=true;
    for(const [enemy,hit] of contacts){
      const mix=crossfire(enemy.primer,phase,this.spent);enemy.primer=mix.recipe&&this.blessed('fixative')?{phase,until:this.spent+4}:mix.primer;
      if(mix.recipe){
        const pulse=crossfirePulse(mix.recipe);
        this.deckImpact(pulse.effect,pulse.amount,hit.point,pulse.effect==='conduit'?enemy:undefined);
        for(const element of mix.recipe.phases)drawPrimer(element,hit.point,(a,b,c,w,l)=>this.bladeTrace(a,b,c,w,l));
        this.notice(mix.recipe.name,1.2);
      }
      this.field.touch(hit.point,phase,this.spent);this.applyDeckDamage(enemy,hit.damage);
      if(this.blessed('frost')){enemy.slow=Math.max(enemy.slow,1.8);this.field.touch(hit.point,'water',this.spent);}
      if(first){
        first=false;this.signature(gun.id,hit.point,enemy);
        if(salvo){this.deckImpact('pressure',30,hit.point);if(this.blessed('comet')){this.deckImpact('conduit',62,hit.point,enemy);this.resonance('comet',hit.point);}}
        if(relay&&this.blessed('harpoon')){this.deckImpact('draw',5,hit.point);this.deckImpact('pressure',70,hit.point);this.resonance('harpoon',hit.point);}
        if(this.shots%3===0&&this.blessed('iron')){this.field.touch(hit.point,'metal',this.spent);this.deckImpact('conduit',26,hit.point,enemy);if(this.blessed('storm')){this.deckImpact('conduit',58,hit.point,enemy);this.resonance('storm',hit.point);}}
      }
      if(gun.mode==='frost'||gun.id==='anchor-bolt')enemy.slow=Math.max(enemy.slow,gun.id==='anchor-bolt'?2.4:1.35);
      if(gun.id==='foam-bell')this.deckImpact('frost',1.6,hit.point);
      if(gun.mode==='arc')this.deckImpact('conduit',hit.damage*.59,hit.point,enemy);
      if(gun.mode==='pulse')this.deckImpact('pressure',hit.damage*.38,hit.point,enemy);
      this.dischargePrepared(hit.point);this.deckProc('hit',hit.point,enemy);if(hit.tight)this.deckProc('critical',hit.point,enemy);
    }
  }

  /** 只有站在地下维护间工作区内才提供兑换。 */
  private atWorkshop():boolean{
    const room=this.activeLayout.rooms[this.room]!;
    if(room.kind!=='supply')return false;
    const [x,z]=roomCenter(room);
    return Math.hypot(x-this.position.x,z-this.position.z)<2.1;
  }

  /** 远程与回路追加伤害都走同一套受击与击毁流程。 */
  private applyDeckDamage(enemy:Threat,amount:number):void {
    if(enemy.hp<=0)return;
    enemy.hp=Math.max(0,enemy.hp-amount);enemy.flash=.11;this.strikes++;this.contact=.17;
    this.impactLamp.position.copy(enemy.position).y+=.95;this.impactLamp.intensity=13.5;
    if(enemy.hp===0)this.defeat(enemy);
  }

  /** 签收准备的区域效果在下一舱的第一击释放。 */
  private dischargePrepared(point:Vector3):void {
    const ready=this.skills.ready??[];
    if(!ready.length)return;
    this.skills.ready=[];
    for(const id of ready){
      const skill=this.skills.active.includes(id)?skillSpec(id):undefined;
      if(!skill||skill.effect!=='pressure'&&skill.effect!=='conduit'&&skill.effect!=='frost'&&skill.effect!=='draw')continue;
      const phase=CIRCUIT_PHASE[skill.effect];if(phase)this.field.touch(point,phase,this.spent);
      const heading=circuitYaw(skill.trigger,this.courier.root.rotation.y,this.position,point);
      const contact=this.deckImpact(skill.effect,skill.amount,point,undefined,skill.trigger,heading);
      this.circuitTheatre.play(skill,this.position,heading,point,contact,
          skill.effect==='pressure'||skill.effect==='frost'?this.space.physics.floor(point.x,point.z,point.y+.1,.05):this.position.y);
      this.skillPulse={name:skill.name,until:this.wallClock+1.15};
    }
  }

  /** 读取装配回路并执行局部事件，避免技能伤害再次触发技能。 */
  private deckProc(trigger:Trigger,point:Vector3,source?:Threat,direction?:Vector3):void{
    if(this.protectedEffect||!this.skills.active.length)return;
    const heading=circuitYaw(trigger,this.courier.root.rotation.y,this.position,point,direction);
    const picks=this.skills.active.map(skillSpec).filter(skill=>skill?.trigger===trigger);
    this.protectedEffect=true;
    try{
      for(const skill of picks){
        if(!skill||(this.skillAt.get(skill.id)??0)>this.wallClock)continue;
        this.skillAt.set(skill.id,this.wallClock+skill.cooldown);
        if(waitsForContact(skill)){
          this.skills.ready=Array.from(new Set([...(this.skills.ready??[]),skill.id]));
          continue;
        }
        const phase=CIRCUIT_PHASE[skill.effect];if(phase)this.field.touch(point,phase,this.spent);
        let contact:Vector3|undefined;
        switch(skill.effect){
          case 'shield':this.ward=Math.min(50,this.ward+skill.amount);break;
          case 'repair':this.hp=Math.min(this.healthLimit,this.hp+skill.amount);break;
          case 'overdrive':this.overdrive=Math.max(this.overdrive,this.wallClock+skill.amount);break;
          case 'stride':this.haste=Math.max(this.haste,this.wallClock+skill.amount);break;
          case 'reserve':this.reserve=Math.min(44,this.reserve+Math.round(skill.amount));break;
          case 'recycle':this.fastReload=Math.max(this.fastReload,this.wallClock+skill.amount);break;
          case 'reset':this.stamina=Math.min(1,this.stamina+skill.amount*.31);break;
          default:contact=this.deckImpact(skill.effect,skill.amount,point,source,skill.trigger,heading);break;
        }
        this.circuitTheatre.play(skill,this.position,heading,point,contact,
          skill.effect==='pressure'||skill.effect==='frost'?this.space.physics.floor(point.x,point.z,point.y+.1,.05):this.position.y);
        this.skillPulse={name:skill.name,until:this.wallClock+1.15};
      }
    }finally{this.protectedEffect=false;}
  }

  /** 对附近舱室内无遮挡的机体计算控场与区域影响。 */
  private deckImpact(effect:'pressure'|'conduit'|'frost'|'draw',amount:number,point:Vector3,source?:Threat,trigger?:Trigger,heading=this.courier.root.rotation.y):Vector3|undefined{
    const previous=this.protectedEffect;this.protectedEffect=true;
    try{
      const singles=effect==='draw'||effect==='conduit';
      const candidates=singles?[...this.mobs].sort((a,b)=>a.position.distanceToSquared(point)-b.position.distanceToSquared(point)):this.mobs;
      for(const enemy of candidates){
        if(effect==='draw'&&enemy.role==='colossus')continue;
        if(enemy.hp<=0||enemy.room!==this.room||enemy===source&&(effect==='pressure'||effect==='conduit'))continue;
        const target=enemy.position.clone().addScaledVector(UP,enemy.role==='scout'?0:.7);
        const delta=target.clone().sub(point);
        const distance=delta.length();
        const inRange=trigger&&(effect==='pressure'||effect==='frost')?insideField(trigger,delta.x,delta.y,delta.z,heading):distance<=(effect==='conduit'?5.5:3.3);
        if(!inRange||distance>.24&&this.space.physics.cast(point,delta.normalize(),distance-.16).collider)continue;
        if(effect==='frost')enemy.slow=Math.max(enemy.slow,amount);
        else if(effect==='draw'){if(enemy.role!=='colossus')enemy.knock.copy(this.position).sub(enemy.position).setY(0).normalize().multiplyScalar(amount*4);}
        else this.applyDeckDamage(enemy,amount);
        this.bladeTrace(point.clone().addScaledVector(UP,.11),target,0x9ae6cd,.055,.11);
        if(singles)return target;
      }
    }finally{this.protectedEffect=previous;}
  }

  /** 刀具采用前向扇形、触达距离与墙壁遮挡判定。 */
  private strike(from=0,to=SWEEP_STEPS):void{
    const profile=this.blessed('sweep')?{...this.swingProfile,arc:this.swingProfile.arc*1.44}:this.swingProfile;
    const grip=getHandWeapon(this.loadout);
    const facing=new Vector3(Math.sin(this.swingYaw),0,-Math.cos(this.swingYaw));
    const origin=this.position.clone().addScaledVector(UP,COURIER_STANCE.mouth);
    const strikeNode=this.field.ray(origin,facing,this.space.physics.cast(origin,facing,grip.reach*profile.reach).distance);
    if(from===0&&strikeNode)this.field.touch(strikeNode.point,weaponPhase(grip),this.spent);
    const hue=this.swingIndex===2?0xffd08b:grip.tint;
    const style=HAND_FORMS[grip.id].style;
    drawHand(style,origin,this.swingYaw,profile,(grip.reach+this.equipment.tier*.115)*profile.reach*(this.blessed('sweep')?1.38:1),hue,
      this.riposte.dash||this.swingIndex===2,(a,b,c,w,l)=>this.bladeTrace(a,b,c,w,l),from,to);
    if(from===0&&this.riposte.dash&&style==='impact')this.deckImpact('pressure',22,this.position);
    let landed=false;
    let heavyStrike=false;
    let defeated=false;
    let first=this.swingWindow.hit.size===0;
    let remaining=grip.cleave+(this.blessed('sweep')?2:0)-this.swingWindow.hit.size;
    for(const enemy of this.mobs){
      if(enemy.hp<=0||enemy.room!==this.room||this.swingWindow.hit.has(enemy))continue;
      const target=enemy.position.clone().addScaledVector(UP,enemy.role==='colossus'?1.11:enemy.role==='scout'?0:.73);
      const offset=target.sub(origin);
      const distance=offset.length();
      const flat=offset.clone().setY(0).normalize();
      const range=(grip.reach+this.equipment.tier*.115)*profile.reach*(this.blessed('sweep')?1.38:1);
      const contact=sweepHit(profile,offset.z*facing.x-offset.x*facing.z,offset.dot(facing),offset.y,range,enemy.role==='colossus'?1.29:.31,from,to);
      if(!contact||this.space.physics.cast(origin,offset.normalize(),Math.max(0,distance-.12)).collider)continue;
      const big=enemy.role==='colossus';
      const open=enemy.state==='recover'||enemy.state==='stagger';
      const result=big?(open?48:28):(enemy.role==='rammer'?36:41);
      if(remaining--<=0)break;
      this.swingWindow.hit.add(enemy);
      this.field.touch(enemy.position,weaponPhase(grip),this.spent);
      const cold=enemy.slow>0;
      if(this.riposte.dash&&style==='pulse')this.deckImpact('conduit',22,enemy.position,enemy);
      if(this.riposte.dash&&style==='crescent')enemy.slow=Math.max(enemy.slow,1.05);
      const mark=enemy.primer;enemy.primer=undefined;
      if(this.riposte.dash&&(!mark||mark.until<this.spent)&&this.blessed('etching')){
        enemy.primer={phase:weaponPhase(grip),until:this.spent+4};
        drawPrimer(weaponPhase(grip),enemy.position,(a,b,c,w,l)=>this.bladeTrace(a,b,c,w*.55,l*.68));
      }
      if(mark&&mark.until>=this.spent){
        const reaction=MARKS[mark.phase];
        if(this.riposte.dash&&this.blessed('palimpsest')){this.deckImpact('pressure',44,enemy.position);this.resonance('palimpsest',enemy.position);}
        drawPrimer(mark.phase,enemy.position.clone().addScaledVector(UP,.8),(a,b,c,w,l)=>this.bladeTrace(a,b,c,w,l));
        this.deckImpact(reaction.effect,reaction.amount*(this.riposte.perfect?1.5:1),enemy.position,reaction.effect==='conduit'?enemy:undefined);
        this.notice(reaction.name,1.0);
        if(enemy.hp<=0)continue;
      }
      const strength=result*(this.ambushUntil>=this.spent?1.85:1)*this.equipment.blade*profile.force*contact.power*(grip.power/45)*(this.wallClock<this.overdrive?1.22:1);
      enemy.hp=Math.max(0,enemy.hp-strength);
      if(grip.form==='frost')enemy.slow=Math.max(enemy.slow,1.3);
      if(grip.form==='pull')this.deckImpact('draw',2.5,enemy.position,enemy);
      if(grip.form==='shock')this.deckImpact('conduit',strength*.34,enemy.position,enemy);
      this.dischargePrepared(enemy.position);
      this.deckProc('melee',enemy.position,enemy);
      enemy.flash=.16;
      this.impactLamp.position.copy(origin).addScaledVector(offset,distance);
      this.impactLamp.color.setHex(hue);this.impactLamp.intensity=this.swingIndex===2?21:13;
      if(!big){
        const resistance=enemy.role==='rammer'?.66:1;
        enemy.knock.copy(facing).multiplyScalar(contact.forward).addScaledVector(new Vector3(-facing.z,0,facing.x),contact.side).multiplyScalar(resistance);
        enemy.state='stagger';enemy.timer=contact.stagger+(this.riposte.perfect?.12:0);
      }
      this.strikes++;this.stamina=Math.min(1,this.stamina+.085);
      landed=true;heavyStrike=heavyStrike||big;
      for(let i=0;i<7;i++){
        const spread=new Vector3(this.random()-.5,this.random()*.8,this.random()-.5).addScaledVector(flat,.46);
        const end=origin.clone().addScaledVector(offset,distance).addScaledVector(spread,1.5);
        this.bladeTrace(end.clone().addScaledVector(spread,-.42),end,i%2?0xffe5a3:0xb8ffe3,.066,.18+this.random()*.10);
      }
      if(enemy.hp===0){defeated=true;this.defeat(enemy);}
      this.ambushUntil=-1;if(this.blessed('relay'))this.relayUntil=this.spent+3;
      if(first){
        first=false;this.signature(grip.id,enemy.position,enemy);
        if(this.blessed('ember')){this.field.touch(enemy.position,'fire',this.spent);this.deckImpact('pressure',16,enemy.position);}
      }
      if(!this.swingWindow.vaporized&&cold&&this.blessed('steam')){
        this.swingWindow.vaporized=true;this.deckImpact('pressure',76,enemy.position);this.resonance('steam',enemy.position);
      }
    }
    if(landed){
      this.contact=.23;
      const heft=profile.motion?.inertia??1;
      this.kick=(defeated?.24:heavyStrike?.19:.12)*Math.sqrt(heft);
      this.pauseUntil=this.wallClock+(defeated?.058:heavyStrike||this.swingIndex===2?.046:.032)*Math.sqrt(heft);
      this.score.cue(defeated?'shatter':'hit');
      this.snapshot();
    }
  }

  /** 在世界空间绘制朝向挥击方向的短光迹。 */
  private bladeTrace(from:Vector3,to:Vector3,color:number,width:number,life:number):void{
    const delta=to.clone().sub(from);
    const mesh=new Mesh(BOX,new MeshBasicMaterial({color,emissive:color,opacity:.88,transparent:true,depthWrite:false}));
    mesh.position.copy(from).lerp(to,.5);mesh.scale.set(width,delta.length(),width);
    mesh.quaternion.setFromUnitVectors(UP,delta.normalize());
    this.space.scene.add(mesh);this.slashEffects.push({mesh,life});
  }

  /** 结算敌人的状态与空间路线。 */
  private updateThreats(dt:number):void{
    for(const enemy of this.mobs){
      if(enemy.hp<=0||enemy.room!==this.room)continue;
      enemy.age+=dt;enemy.timer-=dt;enemy.pathTime-=dt;enemy.slow=Math.max(0,enemy.slow-dt);enemy.flash=Math.max(0,enemy.flash-dt);
      const active=enemy.position.distanceTo(this.position);
      const target=this.position.clone().sub(enemy.position).setY(0);
      const distance=target.length();
      const facing=target.clone().normalize();
      const eye=enemy.position.clone().addScaledVector(UP,enemy.role==='scout'?0:1.0);
      const look=this.position.clone().addScaledVector(UP,COURIER_STANCE.center).sub(eye);
      const blocked=this.space.physics.cast(eye,look.clone().normalize(),look.length()-.07).collider!==null;
      const boss=enemy.role==='colossus';
      if(enemy.state==='chase'){
        const attackRange=boss?6.8:enemy.role==='rammer'?6.2:enemy.role==='sentinel'?8.9:6.6;
        if(active<attackRange&&!blocked) {
          enemy.state='windup';enemy.timer=boss?.85-.11*(enemy.hp/enemy.max<.42?1:0):enemy.role==='rammer'?.56:.53;
          enemy.charge.copy(this.position);
          if(boss&&enemy.hp/enemy.max<.31&&enemy.pattern%3===2){
            enemy.plan=overpressure(this.activeLayout.theme.arena,eye,this.position.clone().addScaledVector(UP,COURIER_STANCE.center));
            enemy.pattern++;enemy.timer=enemy.plan.windup;this.forecast(enemy,enemy.plan);
          }else if(boss&&this.bossMove(enemy)===this.activeLayout.theme.patterns[0]){
            enemy.plan=signaturePlan(this.index,eye,this.position.clone().addScaledVector(UP,COURIER_STANCE.center));
            enemy.pattern++;enemy.timer=enemy.plan.windup;this.forecast(enemy,enemy.plan);
          }else if(boss)this.prepareBoss(enemy);
          else {
            const kind=enemy.role==='rammer'?'heavy':enemy.role==='scout'?'drone':'can';
            const species=speciesFor(HABITAT[this.activeLayout.theme.architecture],kind);
            const aim=this.position.clone().addScaledVector(UP,COURIER_STANCE.center);
            enemy.plan=prepareAttack(species,enemy.pattern++,enemy.hp/enemy.max,eye,aim);
            enemy.timer=enemy.plan.windup;
            this.forecast(enemy,enemy.plan);
          }
        }else{
          if(blocked&&enemy.pathTime<=0){
            enemy.path=this.space.physics.path(enemy.position,this.position);
            enemy.pathTime=.73+this.random()*.48;
          }
          if(enemy.path[0]&&enemy.position.distanceTo(enemy.path[0])<.7)enemy.path.shift();
          const route=blocked&&enemy.path[0]?enemy.path[0].clone().sub(enemy.position).setY(0).normalize():facing.clone();
          if(!blocked&&enemy.role==='scout'){
            const orbit=new Vector3(facing.z,0,-facing.x);
            route.addScaledVector(orbit,Math.sin(enemy.age*1.12)*.79).normalize();
          }
          const speed=boss?1.74:enemy.role==='rammer'?2.33:enemy.role==='scout'?2.75:1.9;
          this.space.physics.move(enemy.position,route.x*speed*dt*(enemy.slow>0?.45:1),route.z*speed*dt*(enemy.slow>0?.45:1),boss?.66:.39,1.35,0);
        }
      }else if(enemy.state==='windup'&&enemy.plan){
        const plan=enemy.plan;plan.elapsed+=dt;
        while(plan.cursor<plan.beats.length&&plan.elapsed>=plan.windup+plan.beats[plan.cursor].delay){
          this.releaseBeat(enemy,plan,plan.beats[plan.cursor++]);
        }
        if(plan.cursor===plan.beats.length){enemy.plan=null;enemy.state='recover';enemy.timer=plan.rest;}
      }else if(enemy.timer<=0){
        if(enemy.state==='windup'&&boss){this.attackBoss(enemy);enemy.state='recover';enemy.timer=enemy.hp/enemy.max<.42?.61:1.02;}
        else {enemy.state='chase';enemy.timer=0;}
      }
      if(enemy.state==='stagger'){enemy.plan=null;enemy.rushLeft=0;}
      if(enemy.rushLeft>0){
        const advance=Math.min(enemy.rushLeft,dt*13),before=enemy.position.clone();
        this.space.physics.move(enemy.position,enemy.rushAxis.x*advance,enemy.rushAxis.z*advance,.40,1.4,0);
        enemy.rushLeft-=advance;
        if(before.distanceTo(enemy.position)<advance*.55)enemy.rushLeft=0;
        if(!enemy.rushHit&&enemy.position.clone().setY(0).distanceTo(this.position.clone().setY(0))<.90&&this.position.y<1.2){
          enemy.rushHit=true;this.harm(13);
        }
      }
      if(enemy.knock.lengthSq()>.02){
        this.space.physics.move(enemy.position,enemy.knock.x*dt,enemy.knock.z*dt,.37,1.2,0);
        enemy.knock.multiplyScalar(Math.exp(-dt*13));
      }
      if(enemy.role==='scout')enemy.position.y=1.55+Math.sin(enemy.age*3.2)*.31;
      enemy.unit.root.position.copy(enemy.position);
      if(distance>.01)enemy.unit.root.rotation.y=Math.atan2(facing.x,facing.z);
      for(const [i,part] of enemy.unit.parts.entries()){
        if(enemy.role==='scout')part.rotation.y+=dt*17;
        else if(boss)part.rotation.x=enemy.state==='windup'?-1.22+enemy.timer*.8:Math.sin(enemy.age*2+i)*.18;
        else part.rotation.x=Math.sin(enemy.age*11+i*Math.PI)*(enemy.state==='chase'?.54:.11);
      }
      enemy.unit.body.rotation.z=enemy.flash>0?Math.sin(enemy.flash*23)*.17:0;
      enemy.unit.mark?.(enemy.primer&&enemy.primer.until>=this.spent?MARKS[enemy.primer.phase].color:null);
      enemy.unit.posture?.(this.spent,enemy.state==='chase'?2.2:0,enemy.state==='windup'?.85:0,enemy.flash);
      enemy.unit.setFlash(enemy.flash>0);
      for(const lamp of enemy.unit.lamps)(lamp.material as MeshBasicMaterial).color.setHex(enemy.state==='windup'?0xffa877:enemy.light);
      enemy.shadow.position.copy(enemy.position).setY(.026);
    }
    const live=this.mobs.filter(mob=>mob.hp>0&&mob.room===this.room);
    if(!live.length&&this.fought.has(this.room))this.resolved.add(this.room);
  }

  /** 把三段招式的真实落点投在舱板上；击倒或打断攻击者会撤去预警。 */
  private forecast(enemy:Threat,plan:Telegraph):void{
    const aim=this.position.clone().addScaledVector(UP,COURIER_STANCE.center);
    const origin=enemy.position.clone().addScaledVector(UP,enemy.role==='scout'?0:1);
    rankAttack(plan,enemy.threatClass,this.ledger.run?.grade??'normal',enemy.pattern-1,enemy.hp/enemy.max,origin,aim,this.velocity);
    const hue=enemy.light;
    if(plan.tier===2)this.notice(plan.move.name,plan.windup);
    this.score.signal(HABITAT[this.activeLayout.theme.architecture],plan.tier);
    for(const beat of plan.beats){
      let mesh:Mesh;
      const delta=beat.end.clone().sub(beat.start),length=delta.length(),ray=delta.normalize();
      const travel=this.space.physics.cast(beat.start,ray,length,beat.type==='bolt'?beat.width:.045,true).distance;
      if(beat.type==='pool'){
        if(travel<length-.24)continue;
        mesh=pixelPool(beat.end,beat.width,hue);
      }else{
        mesh=pixelLane(beat.start,beat.start.clone().addScaledVector(ray,travel),beat.width,hue,beat.type==='bolt');
      }
      mesh.userData.owner=enemy;mesh.userData.tel=plan;
      this.space.scene.add(mesh);this.slashEffects.push({mesh,life:plan.windup+beat.delay});
    }
  }

  /** 已锁定的舱内弹道在掩体处截断，散射弹和冲锋按步进碰撞。 */
  private releaseBeat(enemy:Threat,plan:Telegraph,beat:Beat):void{
    const ray=beat.end.clone().sub(beat.start),length=ray.length();ray.normalize();
    const travel=this.space.physics.cast(beat.start,ray,length,.045,true).distance;
    if(beat.type==='pool'){
      if(travel>=length-.24)this.warn(beat.end,beat.width,.016,plan.damage,.19);
    }else if(beat.type==='bolt'){this.launch(beat.start,ray,plan.speed,plan.damage,length,beat.width);}
    else if(beat.type==='rush'){enemy.rushAxis.copy(ray).setY(0).normalize();enemy.rushLeft=travel;enemy.rushHit=false;}
    else{
      const mesh=pixelLane(beat.start,beat.start.clone().addScaledVector(ray,travel),beat.width,enemy.light,false);
      this.space.scene.add(mesh);this.slashEffects.push({mesh,life:.20});
      const yaw=-this.courier.root.rotation.y;
      if(!this.space.physics.hitsCourier(this.position,yaw,beat.start,ray,travel,beat.width))return;
      if(beat.type==='hook'&&this.dash<=0)this.space.physics.moveCourier(this.position,-ray.x*1.16,-ray.z*1.16,yaw,COURIER_STANCE.height,0);
      this.harm(plan.damage);
    }
  }

  /** 获取当前主题与血量阶段指定的首领招式。 */
  private bossMove(enemy:Threat):BossMove {
    const pattern=this.activeLayout.theme.patterns;
    const fraction=enemy.hp/enemy.max;
    return pattern[(enemy.pattern+Number(fraction<.60))%2];
  }

  /** 首领先展示攻势，再给冲刺与贴近留下落点。 */
  private prepareBoss(enemy:Threat):void{
    const attack=this.bossMove(enemy);enemy.planned=attack;
    this.score.cue('danger');
    if(attack==='fan'||attack==='spiral'||attack==='summon'){
      const origin=enemy.position.clone().addScaledVector(UP,.84),ray=enemy.charge.clone().addScaledVector(UP,COURIER_STANCE.center).sub(origin).normalize();
      const theme=this.activeLayout.theme,scale=1+(theme.arena%4)*.14;
      const angles=attack==='summon'?[-.10,.10]:Array.from({length:attack==='fan'?5+theme.arena%3:8+theme.arena%4},(_,i)=>{
        const n=attack==='fan'?5+theme.arena%3:8+theme.arena%4;
        return attack==='spiral'?i/n*Math.PI*2+enemy.pattern*.17:(i-(n-1)*.5)*.14*scale;
      });
      for(const angle of angles){
        const heading=ray.clone().applyAxisAngle(UP,angle),distance=this.space.physics.cast(origin,heading,12,.16).distance;
        const mesh=pixelLane(origin,origin.clone().addScaledVector(heading,distance),.16,enemy.light,true);
        this.space.scene.add(mesh);this.slashEffects.push({mesh,life:enemy.timer});
      }
    }
    if(attack==='leap'||attack==='wave')this.warn(enemy.charge,attack==='leap'?2.1:3.0,enemy.timer,attack==='leap'?34:26,.28);
    if(attack==='cross'){
      for(const direction of [[-1,0],[0,0],[0,-1],[1,0],[0,1]]){
        this.warn(enemy.charge.clone().add(new Vector3(direction[0]*2.3,0,direction[1]*2.3)),1.19,enemy.timer+.11,22,.27);
      }
    }
  }

  /** 由每层的原创首领组合生成不同角度、节奏与召唤。 */
  private attackBoss(enemy:Threat):void {
    const attack=enemy.planned??this.bossMove(enemy),theme=this.activeLayout.theme;
    enemy.planned=null;
    const origin=enemy.position.clone().addScaledVector(UP,.84);
    const direction=enemy.charge.clone().addScaledVector(UP,COURIER_STANCE.center).sub(origin).normalize();
    const scale=1+(theme.arena%4)*.14;
    if(attack==='fan'||attack==='spiral'){
      const n=attack==='fan'?5+theme.arena%3:8+theme.arena%4;
      for(let i=0;i<n;i++){
        const angle=attack==='spiral'?i/n*Math.PI*2+enemy.pattern*.17:(i-(n-1)*.5)*.14*scale;
        this.launch(origin,direction.clone().applyAxisAngle(UP,angle),8.4+scale*1.7,14+this.index*.23);
      }
    }
    if(attack==='leap'){
      const displacement=enemy.charge.clone().sub(enemy.position).setY(0).multiplyScalar(.67);
      for(let i=0;i<8;i++)this.space.physics.move(enemy.position,displacement.x/8,displacement.z/8,.60,1.7,0);
    }else if(attack==='summon'){
      const live=this.mobs.filter(mob=>mob.room===this.room&&mob.role!=='colossus'&&mob.hp>0).length;
      if(live<=1){
        const room=this.activeLayout.rooms[this.room],center=roomCenter(room);
        this.spawn(room,theme.roles[0],center[0]-2.5,center[1]+1.8,true);
      }
      for(const sign of [-1,1])this.launch(origin,direction.clone().applyAxisAngle(UP,sign*.10),8,13);
    }
    enemy.pattern++;
  }

  /** 将击倒与掉落、竞技场完成条件绑定。 */
  private defeat(enemy:Threat):void{
    if(enemy.paid)return;enemy.paid=true;
    const reward=claimReward(this.ledger,enemy.bounty,enemy.role==='colossus'?'boss':enemy.threatClass==='captain'?'guardian':enemy.role==='rammer'?'heavy':'normal');
    if(reward){this.writeLedger();this.notice('击败赏金 +'+reward+' DogsCoke',2);if(this.blessed('siphon'))this.hp=Math.min(this.healthLimit,this.hp+4);}
    this.kills++;this.caps+=enemy.role==='colossus'?4:1;
    this.deckProc('kill',enemy.position,enemy);
    this.space.scene.remove(enemy.unit.root,enemy.shadow);
    if(enemy.role==='colossus'){
      this.bossDead=true;
      this.space.exit.visible=true;
      this.score.cue('victory');
      this.notice('巨像停机 · +'+reward+' DogsCoke · 守卫金签',5.5);
    }else if(this.random()<.18){
      this.hp=Math.min(this.healthLimit,this.hp+9);
    }
  }

  /** 增加有寿命和碰撞的抽象能量束。 */
  private launch(origin:Vector3,direction:Vector3,speed:number,damage:number,range=12,radius=.16):void {
    if(this.bolts.length>60)return;
    const body=pixelBolt(this.index);
    body.position.copy(origin);body.scale.set(radius*.46,.15,radius*.66);body.quaternion.setFromUnitVectors(FORWARD,direction);
    this.space.scene.add(body);
    this.bolts.push({body,speed:direction.clone().multiplyScalar(speed),damage,remaining:range,radius});
  }

  /** 在墙体前停止弹道并检查快递员受击体。 */
  private updateBolts(dt:number):void {
    for(let i=this.bolts.length-1;i>=0;i--){
      const item=this.bolts[i];
      const step=Math.min(item.remaining,item.speed.length()*dt),heading=item.speed.clone().normalize();
      const wall=this.space.physics.cast(item.body.position,heading,step,item.radius,true);
      const blocked=wall.collider!==null;
      const hit=this.space.physics.hitsCourier(this.position,-this.courier.root.rotation.y,item.body.position,heading,Math.min(step,wall.distance),item.radius);
      item.body.position.addScaledVector(heading,Math.min(step,wall.distance));
      if(hit)this.harm(item.damage);
      item.remaining-=step;
      if(blocked||hit||item.remaining<=0){this.space.scene.remove(item.body);this.bolts.splice(i,1);}
    }
  }

  /** 含水反应截停当前舱室的地面喷口。首领攻击没有喷口标记，保持原有预警节奏。 */
  private reactTerrain(reaction:Reaction,center:Vector3):void{
    this.score.cue(reaction.major?'blast':reaction.motif==='arc'?'shot':'shatter');
    if(!reaction.phases.includes('water'))return;
    for(const vent of this.space.vents.get(this.room)??[]){
      const target=vent.clone().addScaledVector(UP,.34),delta=target.sub(center),distance=delta.length();
      if(distance>reaction.radius||this.space.physics.cast(center,delta.normalize(),Math.max(0,distance-.2)).collider)continue;
      const seconds=reaction.major?7:3;
      this.cooledVents.set(vent,this.spent+seconds);
      const ring=pixelPool(vent,.77,0x7be3e4);
      this.space.scene.add(ring);this.slashEffects.push({mesh:ring,life:seconds});
    }
  }

  /** 将独立警示环与实际危险判定绑定。 */
  private warn(center:Vector3,radius:number,delay:number,damage:number,linger:number,vent?:Vector3):void{
    if(vent&&(this.cooledVents.get(vent)??0)>this.spent)return;
    const ring=pixelPool(center,radius,0xff965b);
    this.space.scene.add(ring);
    this.warnings.push({center:center.clone().setY(0),radius,delay,damage,ring,linger,vent});
  }

  /** 更新可预判的主题环境危险和首领警示。 */
  private updateHazards(dt:number):void{
    const room=this.activeLayout.rooms[this.room],theme=this.activeLayout.theme;
    this.currentHazard-=dt;
    if(this.currentHazard<=0&&room.kind!=='start'&&room.kind!=='arena'){
      this.currentHazard=5.8+(this.index%5)*.22;
      const candidates=this.space.vents.get(room.id)??[];
      const source=candidates[Math.floor(this.random()*candidates.length)];
      if(source){
        const byType={
          steam:[1.45,.65,16,.45],charge:[1.10,.49,19,.11],foam:[2.15,1.20,10,.70],
          brine:[1.74,.88,13,.62],surge:[2.37,1.07,17,.31],vent:[1.20,.57,22,.47],
        } as const;
        const [radius,delay,damage,linger]=byType[theme.hazard];
        this.warn(source,radius,delay,damage,linger,source);
        if(theme.hazard==='surge'&&candidates.length>2){const other=candidates[(candidates.indexOf(source)+2)%candidates.length]!;this.warn(other,1.62,1.44,16,.59,other);}
      }
    }
    for(let i=this.warnings.length-1;i>=0;i--){
      const item=this.warnings[i],before=item.delay;
      if(item.vent&&(this.cooledVents.get(item.vent)??0)>this.spent){this.space.scene.remove(item.ring);item.ring.material.dispose();this.warnings.splice(i,1);continue;}
      item.delay-=dt;
      (item.ring.material as MeshBasicMaterial).opacity=item.delay>0?.62+Math.max(0,Math.sin(before*22))*.27:.45;
      if(before>0&&item.delay<=0&&item.center.distanceTo(this.position)<item.radius)this.harm(item.damage);
      if(item.delay< -item.linger){
        this.space.scene.remove(item.ring);item.ring.material.dispose();this.warnings.splice(i,1);
      }
    }
  }

  /** 扣除实际伤害并让死亡界面可恢复。 */
  private harm(damage:number):void {
    if(this.dying)return;
    if(this.dash>0){if(this.counter.graze(this.spent)){
        if(this.blessed('returnStep')){this.deckImpact('frost',1.4,this.position);drawPrimer('water',this.position,(a,b,c,w,l)=>this.bladeTrace(a,b,c,w,l));}
        this.notice('擦身回响 · 2.6 秒内开火或反击',2.6);this.score.cue('pickup');}return;}
    if(this.hitInvulnerable>0)return;
    damage*=DIFFICULTY[this.ledger.run?.grade??'normal']*(this.blessed('shell')?.78:1);
    this.hitInvulnerable=.42;this.healthTint=.35;
    const soaked=Math.min(this.ward,damage);this.ward-=soaked;
    this.hp=Math.max(0,this.hp-(damage-soaked));this.score.cue('hurt');
    if(this.hp>0)this.deckProc('hurt',this.position);
    if(this.hp<=0){
      this.dying=true;const persistent=this.record.practiceFloor===undefined;
      endRun(this.ledger,persistent);if(persistent)restartExpedition();this.save=null;
      this.skills={known:[],active:[],credits:0};this.loadout=restoreLoadout();this.caps=0;
      this.switchMode('dead');
    }
  }

  /** 刷新轻量视觉效果并隐藏领取后的钥匙。 */
  private visuals(dt:number):void {
    const layout=this.activeLayout;
    const route=objectiveRoute(layout,this.room,this.activated);
    const next=route[1]===undefined?null:layout.rooms[route[1]]!;
    if(next){
      const here=layout.rooms[this.room]!;
      const [x,z]=roomCenter(here);
      this.navLamp.position.set(x+(next.x-here.x)*6.15,.55,z+(next.z-here.z)*6.15);
    }else this.navLamp.position.copy(this.key?this.space.exit.position:this.space.stations.get(route.at(-1)!)!.position).y+=.58;
    this.navLamp.intensity=this.mobs.some(enemy=>enemy.hp>0&&enemy.room===this.room)?0:3.5+Math.sin(this.spent*3.5)*.91;
    for(const [id,node] of this.space.stations){
      node.visible=!this.key&&!this.activated.has(id);
      if(this.activeLayout.stations.length===1){node.position.y=.59+Math.sin(this.spent*2.7)*.16;node.rotation.y+=dt*1.8;}
    }
    for(let i=this.slashEffects.length-1;i>=0;i--){
      const item=this.slashEffects[i];
      item.life-=dt;
      const owner=item.mesh.userData.owner as Threat|undefined;
      if(owner&&(owner.hp<=0||owner.plan!==item.mesh.userData.tel||owner.state==='stagger'))item.life=0;
      (item.mesh.material as MeshBasicMaterial).opacity=owner?.hp?(.72+.24*Math.sin(item.life*16)**2):Math.min(.85,item.life*6);
      if(item.life<=0){this.space.scene.remove(item.mesh);item.mesh.material.dispose();this.slashEffects.splice(i,1);}
    }
  }

  /** 从关卡工序表读取现场名称。 */
  private stationName(id:number):string{
    const rule=VALVES[this.index];return rule.stations[this.activeLayout.stations.indexOf(id)]??'控制站';
  }

  /** 同步 HUD、测绘图与场内交互所用的开闸条件。 */
  private objective():string{
    if(this.key)return '进入终端竞技场';
    const rule=VALVES[this.index],pending=pendingStations(this.activeLayout,this.activated);
    if(rule.mode==='single')return '取得'+rule.stations[0];
    if(rule.mode==='either')return '任选一处 · '+rule.stations.join('／');
    if(rule.mode==='ordered')return '依序操作 · '+this.stationName(pending[0]);
    return '接通两站 '+this.activated.size+'/2 · '+pending.map(id=>this.stationName(id)).join('／');
  }

  /** 当前可以确认的钥匙或升降操作。 */
  private interaction():string{
    if(this.atWorkshop())return '打开维护台';
    if(this.bossDead&&this.position.distanceTo(this.space.exit.position)<2.3)return this.record.practiceFloor!==undefined?'完成本层试玩':this.index===THEMES.length-1?'完成地下行动':'进入下一层';
    const node=this.space.stations.get(this.room);
    if(!this.key&&node&&this.resolved.has(this.room)&&pendingStations(this.activeLayout,this.activated).includes(this.room)&&this.position.distanceTo(node.position)<2.2)return this.stationName(this.room);
    return '';
  }

  /** 用真实室内位置开启闸门、下降或结算。 */
  private interact():void{
    const action=this.interaction();
    if(action==='打开维护台'){this.pause();return;}
    if(action&&this.space.stations.has(this.room)&&action===this.stationName(this.room)){
      this.activated.add(this.room);this.space.stations.get(this.room)!.visible=false;
      if(pendingStations(this.activeLayout,this.activated).length){this.score.cue('pickup');this.notice(this.objective());this.snapshot();return;}
      this.key=true;this.space.key.visible=false;
      if(this.space.gate){
        this.space.physics.enable(this.space.gate.proxy,false);this.space.gate.group.visible=false;
      }
      this.score.cue('gate');this.deckProc('secure',this.position);
      if(this.space.gate)this.cinematic('gate',this.space.gate.group.position,'竞技场闸门已解锁',1.55);
      this.notice('阀门已解锁 · 沿海图路线前往竞技场',4);
    }else if(action==='进入下一层'||action==='完成地下行动'||action==='完成本层试玩'){
      const ending=action!=='进入下一层';
      this.cinematic(ending?'exit':'descent',this.space.exit.position,ending?'备用电网 / 调压完成':'升降机 · 继续下行',1.38);
      this.score.cue('gate');
      this.switchMode('transit');
    }
  }

  /** 路径标出下一扇门，通过后自动指向新的连通舱。 */
  private guidance(route:number[]){
    const layout=this.activeLayout;
    const next=route[1]===undefined?null:layout.rooms[route[1]]!;
    const here=layout.rooms[this.room]!;
    const [x,z]=roomCenter(here);
    const point=next?new Vector3(x+(next.x-here.x)*(ROOM_SIZE*.56),.28,z+(next.z-here.z)*(ROOM_SIZE*.56)):
      (this.key?this.space.exit.position:this.space.stations.get(route.at(-1)!)!.position).clone().addScaledVector(UP,.55);
    const projected=projectHud(this.camera,point);
    const dx=projected.x-50,dy=projected.y-50,span=Math.max(1,Math.abs(dx)/40,Math.abs(dy)/36);
    return {x:50+dx/span,y:50+dy/span,angle:Math.atan2(dy,dx),offscreen:span>1||!projected.shown,
      meters:Math.round(this.position.distanceTo(point)),label:this.bossDead?'升降机':this.key?'竞技场':this.stationName(route.at(-1)!)};
  }

  /** 保留短期任务提示。 */
  private notice(text:string,seconds=2.7):void{this.status=text;this.statusEnd=this.wallClock+seconds;}

  /** 向 UI 传递必要的 HUD 数据。 */
  private snapshot():void {
    const boss=this.mobs.find(mob=>mob.role==='colossus'&&mob.hp>0);
    const captain=this.mobs.find(mob=>mob.room===this.room&&mob.hp>0&&mob.threatClass==='captain');
    const route=objectiveRoute(this.activeLayout,this.room,this.activated);
    const shot=this.shot&&this.wallClock-this.shot.start<this.shot.duration?this.shot:null;
    const ratio=shot?(this.wallClock-shot.start)/shot.duration:1;
    const dissolve=this.mode==='transit'?Math.min(1,Math.max(0,ratio*1.8-.8)):
      shot?.kind==='arrival'?Math.max(0,1-ratio*3):0;
    const state={outfit:currentOutfit(this.courier),ledger:this.ledger,field:this.field.readout(this.camera,this.position,this.spent),kick:this.recoil.rise,mode:this.mode,seed:this.seedText,index:this.index,title:this.activeLayout.theme.title,
      boss:this.activeLayout.theme.colossus,bossTell:boss?.state==='windup'?(boss.plan?.move.name??BOSS_TELLS[boss.planned??this.bossMove(boss)]):boss?.state==='recover'?'输出窗口':'',phase:boss?(boss.hp/boss.max>.65?'初压':boss.hp/boss.max>.40?'提压':'过压'):'',
      loadout:this.loadout,skills:this.skills,caps:this.caps,gearStation:this.atWorkshop(),gun:this.selectedGun,
      ammo:this.selectedGun===null?0:this.ammo[this.selectedGun],reserve:this.reserve,reload:this.reload,
      skillPulse:this.wallClock<this.skillPulse.until?this.skillPulse.name:'',health:Math.ceil(this.hp),maxHealth:this.healthLimit,kit:this.med,stamina:this.stamina,key:this.key,prompt:this.interaction(),
      route,guide:this.guidance(route),tier:this.equipment.tier,shot:shot?.label??'',dissolve,action:this.swing>0?this.swingProfile.name:'',
      message:this.statusEnd>this.wallClock?this.status:'',room:this.room,cleared:this.resolved.size,
      objective:this.objective(),well:this.activeLayout.well,rooms:this.activeLayout.rooms.map(room=>({id:room.id,variant:room.props%3,x:room.x,z:room.z,phase:this.field.phaseAt(room.id),kind:room.kind,links:[...room.exits.values()],seen:this.seen.has(room.id)})),
      captainMark:captain?projectHud(this.camera,captain.position.clone().addScaledVector(UP,captain.role==='scout'?.8:2)):null,
      threats:this.mobs.filter(mob=>mob.hp>0&&mob.room===this.room).map(mob=>mob.threatClass),
      count:this.mobs.filter(mob=>mob.hp>0&&mob.room===this.room).length,hits:this.strikes,kills:this.kills,
      frameRate:Math.round(this.fps),draws:this.pixel.drawCalls,instances:this.pixel.renderer.info.render.instances,
      lean:this.lite,finished:this.bossDead,bossHealth:boss?.hp??0,bossMaximum:boss?.max??1,
      impact:this.contact>0,warning:this.healthTint>0,seconds:this.spent,hasSave:this.save!==null,
    };
    this.publish(state);
  }
}
