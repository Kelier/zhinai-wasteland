import {ArenaInk,carriesEmblem} from './combat/arenaInk';
import {weaponContact} from './combat/edgePrint';
import {CONTACT_GRACE,absorbImpact,contactForce,dashImpact,surfaceHealth} from './combat/surfaceBalance';
import {arrive,operate,restoreJourney,validSamples,type TravelLog} from './world/routes';
import {swingMobility,sweepEnd,sweepHit,SwingWindow,SWEEP_STEPS} from './combat/strokes';
import { rankAttack, surfaceClass, THREAT_LABELS } from './threats/encounter';
import { DEFAULT_ART_FILTER, type ArtFilter } from './native/artFilters';
import {HandheldInput} from './input/handheld';
import {pixelPool,pixelLane,pixelBolt} from './decks/pixelMarks';
import {CircuitTheatre} from './combat/circuitTheatre';
import {planArc,type ArcSegment} from './combat/circuitArc';
import {insideField,circuitYaw} from './combat/circuitMotion';
import {currentOutfit,watchOutfit,type OutfitId} from './loadout/wardrobe';
import {SplatMist} from './island/splatMist';
import { Chambers,createHatch,nearestDoor } from './island/chambers';
import { CHAMBER_X,doorPoint,hatchPoint,restoreSurvey,roomCells,roomDoors,roomName,vaultParent,type RoomId,type SurveyLog } from './island/survey';
import { COURIER_SCALE,COURIER_STANCE } from './courierDimensions';
import { Tracers } from './combat/tracers';
import {COLONIES,speciesFor} from './threats/fieldGuide';
import {prepareAttack,type Telegraph,type Beat} from './threats/choreography';
import {createThreat,type EnemyRig} from './threats/models';
import { DetailZoom } from './native/detailZoom';
import { SealEffects,type Resonance } from './blessings/resonance';
import { attuneBranch,acceptBoon, claimReward, endRun, openRun, readLedger, respec, trackBranch, storeLedger, type Ledger } from './blessings/ledger';
import { MASTERIES, BOON_BY_ID } from './blessings/catalog';
import { restartExpedition } from './expedition';
import {cartridge,continuations,mirrorFlanks} from './combat/ballistics';
import {Counterplay,crossfire,crossfirePulse,drawWake,drawHand,handStrike,HAND_FORMS,MARKS,drawPrimer,type Primer} from './combat/counterplay';
import { ElementField,SHORE_SITES,type FieldReadout } from './combat/field';
import { GunCycle,kickProfile,Recoil,weaponPhase } from './combat/ordnance';
import { CIRCUIT_PHASE,fieldDamage,type Reaction } from './combat/reactions';
import { animateCourier,createCourier,sizeCourier,equipTool,braceMuzzle,toolTip,inspectGrip } from './courier';
import { chartFootprints,type Footprint } from './post/chart';
import { installLandmark } from './post/landmarks';
import { Box3, Color, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, IsometricCamera, PointLight,
  Ray, RingGeometry, Sphere, Vector3, pointerOn, type PointerPosition } from './native';
import { actorShadow } from './actors';
import { getGun,getHandWeapon,restoreLoadout,weaponSpec,type Loadout } from './loadout/arsenal';
import { ACTIVE_SKILL_SLOTS,restoreSkills,skillSpec,waitsForContact,type SkillRecord,type Trigger } from './loadout/skills';
import { AudioSystem } from './sound';
import { STRIKE_CHAIN,strikePose,type StrikeProfile } from './combatMotion';
import { createRenderer, loadFountain, projectHud, type SplatAsset } from './render';
import { bossPhase, DASH_COOLDOWN, DASH_SPEED, DIFFICULTY, GUARDIANS, isGuardian, JUMP_SPEED, PLAYER_START, REACTOR_STAGE,
  recoverShells, RUN_SPEED, SHELL_LIMIT, SPAWNS, WALK_SPEED, WRECK_STAGE, ZONES,
  type EnemyKind, type Grade, type Mode,
  type Point, type UpgradeId, type WeaponIndex } from './rules';
import { BOX, createWorld, piece, randomFrom } from './world';
import { WORLDLAB_ENTRY, ISLAND_CHECKPOINT_KEY, ISLAND_GATES, islandDestination, LAB_GATE, regionReward, restoreRecipe, SYNTHESIS_BAY, WORKSHOP_OFFERS, WRECK_CACHE, ZONE_REWARDS } from './expedition';
import { ISLAND_LOOK } from './island/weather';
import { checkpointStop,dispatchCourier,frameDispatch } from './island/camera';

import {DEFAULT_FRAMING,type Framing} from './island/framing';
import { PLAY_VIEWS,type PlayView } from './island/playView';

export interface Settings extends Framing {
  playView:PlayView;
  volume: number;
  pixels: number;
  closeDetail:boolean;
  hudLabels:boolean;
  dither: boolean;
  palette: number;
  artFilter: ArtFilter;
  difficulty: Grade;
  shake: number;
  recoil: number;
  particles: number;
  hitPause: number;
  splats: boolean;
  proxies: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  ...DEFAULT_FRAMING,playView:'standard',volume:.53,pixels:800,hudLabels:false,closeDetail:true,dither:true,palette:0,artFilter:DEFAULT_ART_FILTER,difficulty:'normal',
  shake:.35,recoil:1.8,particles:16,hitPause:35,splats:true,proxies:false,
};

interface Enemy {
  id:number; bounty:string; kind: EnemyKind; model: EnemyRig; shadow: Mesh; position: Vector3; hp: number; max: number; attack: number; intent: number;
  primer?:Primer;plan:Telegraph|null;exposed:number;rush:number;rushHit:boolean;
  flash: number; flinch: number; tracked?:number; time: number; phase: number; path: Vector3[]; replan: number; knocked: Vector3; charge:Vector3; pattern:number; slow:number;
}
interface Projectile { mesh: Mesh; velocity: Vector3; life: number; radius:number; damage: number; pull?:boolean; }
interface Particle { position: Vector3; velocity: Vector3; life: number; age: number; size: number; hex: number; }
interface Effect { mesh: Mesh; age: number; life: number; }
interface Hazard { mesh: Mesh; timer: number; radius: number; damage: number; hue:number;pulses:number; }
interface Drop { mesh: Group; origin: Vector3; kind:'heal'|'shield'|'speed'|'battery'; }
type Impact = 'hit'|'crit'|'heavy'|'break';
interface Notice { id:number; value:string; tone:Impact|'supply'; position:Vector3; age:number; }
interface Stats { shots: number; hits: number; damage: number; kills: number; deaths: number; discoveries: number; }
interface FieldVitals {hp:number;shield:number;soda:number;primary:number;special:number;shells:number}
interface Checkpoint {vitals?:FieldVitals;journey?:TravelLog;survey?:SurveyLog; runId?:string; materials:string[]; secured:boolean; complete:boolean; stage: number; upgrades: UpgradeId[]; caps: number; weapon: WeaponIndex; stats: Stats; elapsed: number; coreOff?:boolean; earned?:number; routeRevision?:number; cacheFound?:boolean; loadout?:Loadout; skills?:SkillRecord; }
interface ActorMark { x:number; z:number; kind:EnemyKind; }

export interface Snapshot {
  journey?:TravelLog;canTravel:boolean;
  outfit:OutfitId;
  survey:SurveyLog;surveySeed:number;
  dispatchTime:number;
  ledger:Ledger;
  materials:readonly string[]; secured:boolean; complete:boolean; field:FieldReadout|null; kick:number; mode:Mode; hp:number; maxHp:number; shield:number; maxShield:number; stage:number; wave:number; totalWaves:number;
  remaining:number; started:boolean; seconds:number; weapon:WeaponIndex; ammo:number; reserve:number; reload:number;
  reloadProgress:number; melee:number; action:string; targeted:boolean; impact:Impact; recentUpgrade:UpgradeId|null;
  dash:number; grapple:number; grappleReady:boolean; hit:number; hurt:number; caps:number; soda:number; title:string;
  toast:string; prompt:string; target:{x:number;y:number;shown:boolean}; x:number; z:number; yaw:number;
  stats:Stats; enemies:ActorMark[]; boss:{ name:string; hp:number; max:number; phase:number; exposed:boolean; tells:string } | null;
  footprints:readonly Footprint[]; installed:UpgradeId[]; loadout:Loadout; skills:SkillRecord; skillPulse:string; fps:number; drawCalls:number; splatCount:number;
  guide:{x:number;y:number;offscreen:boolean;angle:number;meters:number;label:string;destination:Point};
  coreOff:boolean; shot:string; dissolve:number;
  injured:{key:number;x:number;y:number;fraction:number;rank:string}[];
  nearestHooks:{x:number;y:number;shown:boolean}|null; numbers:{key:string; value:string; tone:Notice['tone']; x:number;y:number;opacity:number}[];
  canContinue:boolean; tactical:boolean;
}

const FIXED_STEP = 1/60;
const MAX_PARTICLES = 1600;
const UP = new Vector3(0,1,0);
const FORWARD = new Vector3(0,0,-1);
const HIT_RAY = new Ray();
const HIT_POINT = new Vector3();
const HIT_BALL = new Sphere();
const TEMP_OBJECT = new Object3D();
const EFFECT_MATERIAL = new MeshBasicMaterial({color:0xffffff});


const COLLIDER = new Box3();
const MARK_GEOMETRY = new RingGeometry(.88,1,40);

/** 创建零值战斗统计。 */
function emptyStats(): Stats { return {shots:0,hits:0,damage:0,kills:0,deaths:0,discoveries:0}; }

/** 从旧版或不完整的检查点恢复有界数值。 */
function restoreMeter(value:number,maximum:number,fallback:number,minimum=0):number{
  return Number.isFinite(value)?Math.max(minimum,Math.min(maximum,value)):fallback;
}

/** 加载上次已完成战区后的本地检查点。 */
function readCheckpoint(): Checkpoint | null {
  try {
    const raw = localStorage.getItem(ISLAND_CHECKPOINT_KEY);
    if(raw){
      const state=JSON.parse(raw) as Checkpoint;
      if(Number.isInteger(state.stage)&&state.stage>=0&&state.stage<=REACTOR_STAGE&&Array.isArray(state.upgrades)&&state.stats){
        const recipe=state.journey&&validSamples(state.materials)
          ?{stage:state.stage,ready:state.stage===7&&state.materials.length===8,complete:state.complete===true&&state.materials.length===8}
          :restoreRecipe(state.materials,state.complete);
        if(!recipe)return null;
        const account=readLedger();
        if(state.runId ? state.runId!==account.run?.id : account.last&&!account.run)return null;
        state.stage=recipe.stage;state.coreOff=recipe.ready;state.complete=recipe.complete;
        state.loadout=restoreLoadout(state.loadout);state.skills=state.skills?restoreSkills(state.skills):undefined;
        return state;
      }
    }
  } catch { /* 浏览器可能限制本地文件存储。 */ }
  return null;
}

const FIELD_PATROLS:readonly (readonly EnemyKind[])[]=[
 ['can'],['can','drone'],['drone','can'],['drone','drone'],['heavy','can'],['heavy','drone'],['can','heavy','can'],['heavy','drone','drone'],
];

/** 八站中远景雾层的环境反光色。 */
const MIST_COLORS=[0xb7d1c6,0x98c4bf,0xa5b984,0xa7d8da,0xc8bda8,0xd7a38d,0xb9c1b4,0xb6d6ea] as const;

/** 管理独立游戏循环、玩家动作与战区推进。 */
export class Game {
  private readonly splatMist=new SplatMist();
  readonly world = createWorld();
  private readonly shoreScene=this.world.scene;
  private readonly shorePhysics=this.world.physics;
  private chambers:Chambers|null=null;
  private readonly hatch=createHatch();
  private journey?:TravelLog;
  private readingWorld=false;
  private survey=restoreSurvey(undefined,0,false,0);
  private cells=roomCells(0,0);
  private doorEcho:RoomId|null=null;
  readonly courier = createCourier();
  private readonly rounds=new Tracers();
  private readonly sealEffects=new SealEffects();
  private readonly circuitTheatre=new CircuitTheatre();
  private readonly arenaInk=new ArenaInk();
  private readonly cameraKick=new Vector3();
  readonly camera = new IsometricCamera();
  readonly audio = new AudioSystem();
  readonly pixel;
  readonly position = new Vector3(...PLAYER_START);
  readonly settings: Settings;
  readonly scanReady: Promise<void>;
  private readonly footprints:Footprint[];
  private readonly postalLandmarks:SplatAsset[];
  private readonly colaBottle:SplatAsset;
  private splat: SplatAsset | null = null;
  private scanFailed = false;
  private readonly shadow = actorShadow(.48*COURIER_SCALE,.44*COURIER_SCALE);
  readonly touch=new HandheldInput();
  private readonly keys = new Set<string>();
  private readonly taps = new Set<string>();
  private readonly velocity = new Vector3();
  private readonly dashDir = new Vector3();
  private readonly hitParticles = new InstancedMesh(BOX,EFFECT_MATERIAL,MAX_PARTICLES);
  private readonly effects: Effect[] = [];
  private readonly particles: Particle[] = [];
  private readonly projectiles: Projectile[] = [];
  private readonly hazards: Hazard[] = [];
  private readonly drops: Drop[] = [];
  private readonly enemies: Enemy[] = [];
  private readonly numbers: Notice[] = [];
  private readonly scanProxies = new Group();
  private readonly courseLamp=new PointLight(0xffcc89,3.65,6.8,2);
  private readonly muzzleLight = new PointLight(0xffad61,0,4.8,2);
  private readonly contactLight=new PointLight(0xfad095,0,6.4,2);
  private readonly pathLight=new PointLight(0x91e7b7,0,5.4,2);
  private readonly rope = new Mesh(BOX,new MeshBasicMaterial({color:0xbdeacf}));
  private readonly random = randomFrom(Math.floor(Math.random()*0x7fffffff));
  private hook: Vector3 | null = null;
  private selectedHook: Vector3 | null = null;
  private pointer:PointerPosition|null=null;
  private aimedEnemy:Enemy|null=null;
  private impact:Impact='hit';
  private pauseUntil=0;
  private meleeCooldown=0;
  private meleeBuffer=0;
  private meleePose=0;
  private strikeProfile:StrikeProfile=STRIKE_CHAIN[0];
  private readonly swingWindow=new SwingWindow<Enemy>();
  private chainIndex=0;
  private chainUntil=0;
  private strikeYaw=0;
  private footfall=0;
  private landing=0;
  private fireBuffer=0;
  private nextNotice=0;
  private nextEnemy=0;
  private recentUpgrade:UpgradeId|null=null;
  private upgradeUntil=0;
  private reloadDuration=0;
  private cuttingToGame=true;
  private readonly focus=new Vector3();
  private attractTime=0;
  private fireHeld = false;
  private meleeHeld = false;
  private readonly zoom=new DetailZoom();
  private framingPreview=false;

  /** 快捷取景相对于玩家选定的基础倍率。 */
  private get viewZoom():number{return this.zoom.factor*this.settings.viewScale;}

  /** 在标题摄影与可交互的实战构图之间切换。 */
  previewFraming(active:boolean):void{
    if(this.framingPreview===active)return;
    this.framingPreview=active;
    if(this.mode==='menu')this.resize();
  }
  private retired=false;
  private yaw = 0;
  private pitch = -.065;
  private faceYaw = 0;
  private lastFrame = 0;
  private accumulator = 0;
  private lastPublish = 0;
  private renderFrame = 0;
  private hp = 100;
  private shield = 50;
  private prevDamage = -10;
  private nextContact=0;
  private dashHits:Map<number,number>|null=null;
  private dashTimer = 0;
  private dashInput = 0;
  private dashCd = 0;
  private slideTime = 0;
  private grappleCd = 0;
  private jumpCount = 0;
  private dashGhost = 0;
  private ammo: [number,number] = [24,6];
  private reserve: [number,number] = [0,SHELL_LIMIT];
  private reloadTimer = 0;
  private shotCd = 0;
  private weapon: WeaponIndex = 0;
  private readonly recoil=new Recoil();
  private readonly cycle=new GunCycle();
  private readonly field=new ElementField(this.world.scene,this.world.physics,SHORE_SITES);
  private bump = 0;
  private hit = 0;
  private hurt = 0;
  private boost = 0;
  private soda = 2;
  private caps = 0;
  private earned = 0;
  private toast = '';
  private toastTime = 0;
  private stage = 0;
  private wave = 0;
  private delay = 0;
  private mode:Mode = 'menu';
  private started = false;
  private cleared = false;
  private elapsed = 0;
  private clock = 0;
  private fps = 60;
  private stats:Stats = emptyStats();
  private installed:UpgradeId[] = [];
  private loadout=restoreLoadout();
  private skills=restoreSkills();
  private readonly skillClock=new Map<string,number>();
  private resolvingSkill=false;
  private overdriveUntil=0;
  private skillPulse={name:'',until:0};
  private acceleratedReloadUntil=0;
  private coreOff=false;
  private cacheFound=false;
  private shot:{name:string; anchor:Vector3; start:number; duration:number; kind:'gate'|'arrival'|'core'|'shaft'|'boss'}|null=null;
  private readonly gateHeight=ISLAND_GATES.map(()=>0);
  private materials:string[]=[];
  private complete=false;
  private visitedZones = new Set<number>();
  private ledger=readLedger();
  private signatureHits=new Map<string,number>();
  private ambushUntil=-1;
  private readonly counter=new Counterplay();
  private riposte={dash:false,perfect:false};
  private relayUntil=-1;
  private lastGun:{slot:number;time:number}|null=null;
  private checkpoint = readCheckpoint();

  /** 查询当前远征中已签收的神赐。 */
  private blessed(id:string):boolean{return this.ledger.run?.owned.includes(id)??false;}

  /** 在当前签中选定一个祝福，并立即重算生命、兵装与弹仓。 */
  chooseBlessing(id:string):void{
    const run=this.ledger.run;
    if(this.mode!=='blessing'||!run||!acceptBoon(run,id))return;
    const boon=BOON_BY_ID.get(id)!;
    if(boon.weapon){
      const item=weaponSpec(boon.weapon)!;
      if(!this.loadout.owned.includes(item.id))this.loadout.owned.push(item.id);
      this.loadout[item.slot]=item.id;
      if(item.slot!=='melee'){
        this.weapon=item.slot==='primary'?0:1;this.ammo[this.weapon]=item.capacity;
        this.reloadTimer=0;this.recoil.clear();
      }
    }
    if(id==='heart')this.hp=Math.min(this.maxHp,this.hp+40);
    if(id==='ward')this.shield=Math.min(this.maxShield,this.shield+32);
    storeLedger(this.ledger);this.saveEquipment();this.audio.play('upgrade');
    this.sealEffects.acquire(boon,this.position,this.courier.root.rotation.y);
    this.notify(boon.name+' · '+boon.text,3.8);
    if(run.queue[0]==='respec')this.publish();else this.resume();
  }

  /** 将一条已签收的路线接入本轮主印插槽。 */
  attuneBlessing(id:string):void{
    if((this.mode==='paused'||this.mode==='workshop')&&this.ledger.run&&attuneBranch(this.ledger.run,id)){storeLedger(this.ledger);this.publish();}
  }

  /** 在暂停页记录目标合签，通知签谱和后续发牌共用这次选择。 */
  trackBlessing(id:string|null):void{
    if((this.mode==='paused'||this.mode==='workshop')&&this.ledger.run&&trackBranch(this.ledger.run,id)){storeLedger(this.ledger);this.publish();}
  }

  /** 在安全界面花费账户余额，按已签收数重选本轮祝福。 */
  reforge():void{
    if((this.mode!=='paused'&&this.mode!=='workshop')||!respec(this.ledger))return;
    this.hp=Math.min(this.hp,this.maxHp);this.shield=Math.min(this.shield,this.maxShield);
    this.signatureHits.clear();this.ambushUntil=-1;this.relayUntil=-1;this.lastGun=null;
    storeLedger(this.ledger);this.setMode('blessing');
  }

  /** 双神命中沿世界空间绘制独有轨迹，并短暂照亮附近的地面和角色。 */
  private resonance(kind:Resonance,point:Vector3):void{
    const master=this.ledger.run?.attuned===kind?MASTERIES[kind]:undefined;
    if(master){
      if(master.effect==='hook')this.grappleCd=Math.max(0,this.grappleCd-master.amount);
      else if(master.effect==='heal')this.hp=Math.min(this.maxHp,this.hp+master.amount);
      else if(master.effect==='shield')this.shield=Math.min(this.maxShield,this.shield+master.amount);
      else this.skillImpact(master.effect,master.amount,point);
    }
    const hue=this.sealEffects.emit(kind,point,this.position,master?1.12:1);
    this.contactLight.position.copy(point);this.contactLight.color.setHex(hue);this.contactLight.intensity=22;
    this.floatLabel(BOON_BY_ID.get(kind)!.name,'crit',point);
  }

  /** 兵装衍生技按实际命中次数触发，一次攻击最多记一次。 */
  private signature(id:string,point:Vector3,enemy:Enemy):void{
    const key='arm/'+id;if(!this.blessed(key))return;
    const card=BOON_BY_ID.get(key)!;
    const count=(this.signatureHits.get(id)??0)+1;this.signatureHits.set(id,count);
    if(count%card.cadence!)return;
    this.skillImpact(card.pulse!,card.amount!,point,card.pulse==='conduit'?enemy:undefined);
    const color=weaponSpec(id)!.tint;
    this.sealEffects.emit(card.pulse!,point,this.position);this.burst(point,color,7,.30);
    this.floatLabel(card.name,'supply',point);
  }

  private readonly onSnapshot: (snapshot:Snapshot)=>void;
  private readonly canvas:HTMLCanvasElement;

  /** 挂接输入并准备教学区庭院的实景扫描。 */
  private readonly stopOutfit:()=>void;
  constructor(canvas: HTMLCanvasElement, settings: Settings, onSnapshot: (snapshot:Snapshot)=>void) {
    this.canvas=canvas; this.onSnapshot=onSnapshot;
    this.settings={...settings};
    this.pixel=createRenderer(canvas);
    this.stopOutfit=watchOutfit(this.courier);this.shoreScene.add(this.hatch);this.hatch.position.set(...hatchPoint(0));
    this.postalLandmarks=[
      installLandmark(this.pixel,'light',[8.8,.02,72.25],.47),
      installLandmark(this.pixel,'radio',[-7.8,3.35,70.8],.21),
      installLandmark(this.pixel,'parcel',[-6.45,2.42,60.3],.21),
      ...ZONES.map(zone=>installLandmark(this.pixel,zone.specimen,[zone.sample[0],1.08,zone.sample[2]],.14)),
    ];
    this.postalLandmarks[0]!.mesh.userData.cutaway=true;
    this.colaBottle=installLandmark(this.pixel,'cola',[0,.32,SYNTHESIS_BAY[2]-.45],.25);
    this.colaBottle.mesh.visible=false;this.world.scene.add(this.colaBottle.mesh);
    for(const landmark of this.postalLandmarks)this.world.scene.add(landmark.mesh);
    // 灯塔位于过道外，基座独立挡住玩家与弹道。邮票复用不参与碰撞。
    this.world.physics.add([8.8,1.05,72.25],[2.10,2.10,2.10]);
    this.footprints=chartFootprints(this.world.physics.colliders);
    Object.assign(this.pixel.atmosphere,ISLAND_LOOK);
    this.world.scene.add(this.splatMist.mesh,this.sealEffects.mesh,this.circuitTheatre.mesh,this.arenaInk.mesh,this.courier.root,this.shadow,this.hitParticles,this.muzzleLight,this.contactLight,this.pathLight,this.courseLamp,this.rope,this.scanProxies);
    this.hitParticles.instanceMatrix.setUsage(35048);
    this.hitParticles.frustumCulled=false; this.hitParticles.count=0;
    this.rope.visible=false;
    for(const entry of this.world.physics.colliders.filter(collider=>collider.kind==='scan')){
      const center=entry.bounds.getCenter(new Vector3());
      const size=entry.bounds.getSize(new Vector3());
      const box=piece(this.scanProxies,0x55ddab,center.toArray() as [number,number,number],size.toArray() as [number,number,number]);
      box.material=new MeshBasicMaterial({color:0x55ddab,wireframe:true});
    }
    for(const entry of this.world.breakables) entry.collider.onShot=(damage)=>this.breakItem(entry,damage);
    this.configure(settings);
    this.scanReady=this.prepareScan();
    window.addEventListener('resize',this.resize);
    window.addEventListener('keydown',this.keyDown);
    window.addEventListener('keyup',this.keyUp);
    window.addEventListener('blur',this.clearKeys);
    document.addEventListener('mousemove',this.look);
    window.addEventListener('mouseup',this.mouseUp);
    canvas.addEventListener('mousedown',this.mouseDown);
    canvas.addEventListener('wheel',this.changeZoom,{passive:false});
    canvas.addEventListener('contextmenu',this.noContext);
    this.resize();
    this.renderFrame=requestAnimationFrame(this.frame);
    this.publish();
  }

  /** 解码街区扫描，并避免入口切换时向已卸载的场景追加资源。 */
  private async prepareScan():Promise<void>{
    try {
      const asset=await loadFountain(this.pixel);
      if(this.retired){asset.mesh.geometry.dispose();asset.mesh.material.dispose();return;}
      asset.mesh.position.x-=12;asset.mesh.position.z-=19;this.splat=asset;asset.mesh.visible=this.settings.splats;this.shoreScene.add(asset.mesh);this.publish();
    }catch(error){
      if(this.retired)return;
      console.error(error);this.scanFailed=true;this.publish();
    }
  }

  /** 是否已加载真实扫描。 */
  get scanStatus(): 'ready'|'failed'|'loading' {
    return this.splat?'ready':this.scanFailed?'failed':'loading';
  }

  /** 更新与运行时共用的设置。 */
  configure(settings: Settings, compareFilter = false): void {
    if(this.settings.playView!==settings.playView&&this.mode==='play')this.notify(PLAY_VIEWS[settings.playView].label,1.15);
    Object.assign(this.settings,settings);
    sizeCourier(this.courier,this.shadow,settings.heroScale);
    this.audio.setVolume(settings.volume);
    this.pixel.dither(settings.dither);
    this.pixel.palette(settings.palette);
    this.pixel.renderer.configureArtFilter(settings.artFilter, compareFilter);
    this.scanProxies.visible=settings.proxies;
    if(this.splat) this.splat.mesh.visible=settings.splats;
    this.resize();
  }

  /** 开启新任务或从已保存的检查点继续。 */
  begin(useSave = false, movement?:string): void {
    if(this.world.scene!==this.shoreScene)this.switchRoomScene(false);
    useSave=useSave&&Boolean(this.checkpoint);
    if(!this.ledger.run||!useSave){
      if(!useSave)restartExpedition();
      openRun(this.ledger,this.settings.difficulty,crypto.getRandomValues(new Uint32Array(1))[0]!);
      storeLedger(this.ledger);
    }
    this.signatureHits.clear();this.ambushUntil=-1;this.relayUntil=-1;this.lastGun=null;
    this.stats=useSave&&this.checkpoint?{...this.checkpoint.stats}:emptyStats();
    this.installed=useSave&&this.checkpoint?[...this.checkpoint.upgrades]:[];
    this.loadout=restoreLoadout(useSave?this.checkpoint?.loadout:undefined);
    for(const id of this.ledger.run!.arsenal)if(!this.loadout.owned.includes(id))this.loadout.owned.push(id);
    this.skills=restoreSkills(useSave?this.checkpoint?.skills:undefined);
    if(useSave&&!this.checkpoint?.skills)this.skills.credits=Math.max(1,(this.checkpoint?.stage??0)+1);
    this.caps=useSave&&this.checkpoint?this.checkpoint.caps:0;
    this.earned=useSave&&this.checkpoint?this.checkpoint.earned??this.checkpoint.caps:0;
    this.weapon=useSave&&this.checkpoint?this.checkpoint.weapon:0;
    this.elapsed=useSave&&this.checkpoint?this.checkpoint.elapsed:0;
    this.stage=useSave&&this.checkpoint?this.checkpoint.stage:0;
    const storedJourney=useSave?this.checkpoint?.journey:undefined;
    this.journey=restoreJourney(storedJourney,this.stage);
    this.materials=useSave?[...(this.checkpoint?.materials??[])]:[];
    this.complete=Boolean(useSave&&this.checkpoint?.complete);
    this.visitedZones=new Set(Array.from({length:this.stage},(_,index)=>index));
    this.coreOff=Boolean(useSave&&this.checkpoint?.coreOff);
    this.cacheFound=Boolean(useSave&&this.checkpoint?.cacheFound);
    this.survey=restoreSurvey(useSave?this.checkpoint?.survey:undefined,this.stage,Boolean(useSave&&this.checkpoint?.secured),storedJourney?0:this.materials.length);
    this.syncStation();
    this.resetStage(this.stage===0);
    const vitals=useSave?this.checkpoint?.vitals:undefined;
    if(vitals){
      // 早期存档没有随身状态，沿用该站的常规初始装备。
      this.hp=restoreMeter(vitals.hp,this.maxHp,this.hp,1);
      this.shield=restoreMeter(vitals.shield,this.maxShield,this.shield);
      this.soda=Math.floor(restoreMeter(vitals.soda,3,this.soda));
      this.ammo=[Math.floor(restoreMeter(vitals.primary,getGun(this.loadout,0).capacity,this.ammo[0])),Math.floor(restoreMeter(vitals.special,getGun(this.loadout,1).capacity,this.ammo[1]))];
      this.reserve[1]=Math.floor(restoreMeter(vitals.shells,SHELL_LIMIT,this.reserve[1]));
    }
    if(useSave&&this.checkpoint?.secured){this.started=true;this.cleared=true;}
    if(this.survey.inside&&!this.coreOff)this.enterRoom(this.survey.inside);
    this.save();
    if(this.complete){this.setMode('complete');return;}
    this.resume();
    if(this.ledger.run?.queue[0]==='departure'||this.ledger.run?.queue[0]==='respec')this.openBlessings();
    if(!movement&&!this.survey.inside)this.cameraShot('arrival',this.position,ZONES[this.stage].name+' / 原料回收',1.85);
    if(movement)this.keys.add(movement);
    if(!useSave)this.notify('脚下是分区入口 · 按 F 进入，按 M 看群岛地图',5.2);
  }

  /** 打开可步行的群岛航图，并将旧站点进度映射为已踏足的支路。 */
  openSurfaceWorld():void{
    if(this.mode==='menu')this.begin(Boolean(this.checkpoint));
    if(!this.journey)this.journey=restoreJourney(undefined,this.stage);
    if(this.cleared&&!this.journey.cleared.includes(this.stage))this.journey.cleared.push(this.stage);
    if(this.mode!=='dead'&&this.mode!=='transit'){this.readingWorld=true;this.setMode('paused');this.save();this.publish();}
  }

  /** 交战和舱室内只允许查图，地表安全时可转移。 */
  private get canTravel():boolean{
    return !this.survey.inside&&(!this.started||this.cleared)&&!this.enemies.some(e=>e.hp>0);
  }
  /** 先走完一段实体道路，再提交目的地；拒绝跳站和未修复的边。 */
  finishRoad(to:number):boolean{
    if(this.mode!=='paused'||!this.journey||!this.canTravel)return false;
    const next=arrive(this.journey,to);if(!next)return false;
    this.journey=next;this.save();this.publish();return true;
  }
  /** 就地操作检修梯或道岔，允许反向折返。 */
  repairRoad():void{
    if(this.mode!=='paused'||!this.journey||!this.canTravel)return;
    this.journey=operate(this.journey);this.save();this.publish();
  }
  /** 从大地图进入抵达的实战箱庭，已封存样本和签收记录不重复发放。 */
  enterSurfaceSite():boolean{
    if(!this.journey||this.journey.at>=ZONES.length)return false;
    const target=this.journey.at;
    if(target!==this.stage){
      if(!this.canTravel)return false;
      const vitals=[this.hp,this.shield,this.soda],ammo=[...this.ammo],reserve=[...this.reserve];
      this.stage=target;this.coreOff=target===7&&this.materials.length===8;
      this.syncStation();this.resetStage(target===0);
      [this.hp,this.shield,this.soda]=vitals;[this.ammo[0],this.ammo[1]]=ammo;[this.reserve[0],this.reserve[1]]=reserve;
      this.cleared=this.materials.includes(ZONES[target].specimen)||this.journey.cleared.includes(target);
      this.started=this.cleared;this.activateGates();
    }
    this.save();this.resume();this.publish();return true;
  }

  /** 恢复控制并打开战斗音频。 */
  resume(): void {
    this.setMode('play');
    void this.audio.enable().catch(()=>{});
  }

  /** 待签保存在本轮账本。仅在玩家主动拆信且所在区域安全时暂停。 */
  openBlessings():void {
    if((this.mode==='play'||this.mode==='paused')&&this.ledger.run?.hand.length&&!this.enemies.some(enemy=>enemy.hp>0))this.setMode('blessing');
  }

  /** 暂停实时模拟。 */
  pause(): void { if(this.mode==='play'){this.save();this.setMode('paused');} }

  /** 返回档案标题页面。 */
  menu(): void { if(this.survey.inside){this.switchRoomScene(false);this.survey.inside=null;}this.replayDispatch();this.setMode('menu'); }

  /** 从接到电报的一刻重新播放标题镜头。 */
  replayDispatch():void {this.attractTime=0;this.courier.stride.last=NaN;this.audio.dispatch();}

  /** 主动收听时解锁浏览器音频，再让画面与电台共用起点。 */
  async listenDispatch():Promise<void>{
    try{await this.audio.enable();}catch{ /* 浏览器静音时仍能重看动作。 */ }
    if(this.mode==='menu'){this.replayDispatch();this.publish();}
  }

  /** 死亡后从沙滩签订新的远征。 */
  retry():void{if(this.mode==='dead')this.begin(false);}

  /** 自动签收现场奖励，在上一战区原地打开下一道闸门。 */
  private secureRegion():void {
    const zone=this.stage;
    if(!this.cleared||this.materials.includes(ZONES[zone].specimen)||(!this.journey&&this.materials.length!==zone))return;
    const payment=claimReward(this.ledger,'material/'+zone,'material');storeLedger(this.ledger);
    this.floatLabel('+'+payment+' DogsCoke','supply',this.position.clone().addScaledVector(UP,1.6));
    this.materials.push(ZONES[zone].specimen);
    this.world.relays[zone].visible=false;
    const id=regionReward(zone,this.installed);
    if(id)this.installed.push(id);
    this.earnCaps(ZONE_REWARDS[zone]!.salvage);
    this.hp=Math.min(this.maxHp,this.hp+(id==='heal'?60:30));
    this.shield=this.maxShield;this.refill();
    this.reloadTimer=0;this.soda=Math.min(3,this.soda+1);
    this.recentUpgrade=id;this.upgradeUntil=this.clock+2.0;
    if(id)this.sealEffects.install(id,this.position);
    this.audio.play('upgrade');
    this.skills.credits+=zone===REACTOR_STAGE?3:2;
    this.emitSkill('secure',this.position);
    if(this.journey){
      this.coreOff=zone===7&&this.materials.length===8;
      this.activateGates();this.save();this.notify(ZONES[zone].material+' 已封存 · M 返回群岛航图',5);this.publish();return;
    }
    if(zone<REACTOR_STAGE){
      this.stage++;this.wave=0;this.started=false;this.cleared=false;this.delay=0;
      this.syncStation();this.openGate(zone);
      this.cameraShot('gate',new Vector3(0,1,ISLAND_GATES[zone]),'通道开放 · '+ZONES[this.stage]!.name,2.15);
      this.notify(ZONES[zone].material+' 已封存　'+this.materials.length+'/8　下一站 '+ZONES[this.stage].name,4.8);
      this.save();
    }else{
      this.coreOff=true;this.hatch.visible=false;this.openGate(LAB_GATE);this.save();
      this.cameraShot('core',new Vector3(...SYNTHESIS_BAY),'八味齐备 / 调制台通电',2);
      this.notify('极冰母液已封存，去 Worldlab 调制台按 F 复原配方',5);
    }
    this.publish();
  }

  /** 记录场景内的拍摄对象，过场结束后恢复常规跟随。 */
  private cameraShot(kind:NonNullable<Game['shot']>['kind'],anchor:Vector3,name:string,duration:number):void {
    this.shot={kind,anchor:anchor.clone(),name,start:this.clock,duration};
  }

  /** 开启物理通道，同时为同一闸门的上升动画保留起点。 */
  private openGate(index:number):void{
    const gate=this.world.gates[index]!;
    this.world.physics.enable(gate.collider,false);
    this.gateSignal(index,false);
    this.world.relays.forEach((relay,i)=>{relay.visible=i===this.stage&&!this.coreOff;});
    this.world.workshops.forEach((bench,i)=>{bench.visible=i<this.stage;});
    this.audio.play('shutter');
  }

  /** 花费瓶盖永久购买芯片，并在恢复进度时保留已安装能力。 */
  purchase(id:UpgradeId):void{
    const offer=WORKSHOP_OFFERS.find(entry=>entry.id===id);
    if(this.mode!=='workshop'||!offer||this.installed.includes(id)||this.caps<offer.cost)return;
    this.caps-=offer.cost;this.installed.push(id);
    if(id==='heal')this.hp=Math.min(this.maxHp,this.hp+60);
    if(id==='shield')this.shield=this.maxShield;
    this.recentUpgrade=id;this.upgradeUntil=this.clock+2.0;
    this.sealEffects.install(id,this.position);
    this.audio.play('upgrade');
    this.save();this.publish();
  }

  /** 已研究的节点可以随时在安全界面配置，现场站点负责花费点数。 */
  configureSkill(id:string):void{
    const skill=skillSpec(id);
    if(!skill||(this.mode!=='workshop'&&this.mode!=='paused'))return;
    if(!this.skills.known.includes(id)){
      if(this.skills.credits<skill.cost)return;
      this.skills.credits-=skill.cost;this.skills.known.push(id);
      this.notify('技能已研究 · '+skill.name,2.8);
    }
    const active=this.skills.active.indexOf(id);
    if(active>=0)this.skills.active.splice(active,1);
    else if(this.skills.active.length<ACTIVE_SKILL_SLOTS){
      this.skills.active.push(id);
      this.circuitTheatre.play(skill,this.position,this.courier.root.rotation.y,this.position);
      this.sealEffects.circuit(skill.effect,this.position);
    }
    this.saveEquipment();this.publish();
  }

  /** 维修台兑换，暂停界面换装；新的弹仓不会凭空生成备弹。 */
  configureWeapon(id:string):void{
    const item=weaponSpec(id);
    if(!item||(this.mode!=='workshop'&&this.mode!=='paused'))return;
    if(!this.loadout.owned.includes(id)){
      if(this.mode!=='workshop'||this.materials.length<item.rank||this.caps<item.price)return;
      this.caps-=item.price;this.loadout.owned.push(id);
      const run=this.ledger.run;
      if(run&&!run.arsenal.includes(id)){run.arsenal.push(id);storeLedger(this.ledger);}
    }
    if(this.loadout[item.slot]===id){this.saveEquipment();this.publish();return;}
    this.loadout[item.slot]=id;
    if(item.slot!=='melee'){
      const slot=item.slot==='primary'?0:1;
      this.ammo[slot]=Math.min(this.ammo[slot],item.capacity);
      if(slot===this.weapon){this.reloadTimer=0;this.recoil.clear();}
    }
    this.audio.play('reload');this.notify('已装配 '+item.name,2.5);this.saveEquipment();this.publish();
  }

  /** 配装只更新档案，战斗中暂停不会提前把未签收的战利品存入检查点。 */
  private saveEquipment():void {
    if(!this.checkpoint){this.save();return;}
    this.checkpoint={...this.checkpoint,skills:restoreSkills(this.skills),loadout:restoreLoadout(this.loadout),
      caps:this.mode==='workshop'?this.caps:this.checkpoint.caps,weapon:this.weapon,
      vitals:{hp:this.hp,shield:this.shield,soda:this.soda,primary:this.ammo[0],special:this.ammo[1],shells:this.reserve[1]}};
    try{localStorage.setItem(ISLAND_CHECKPOINT_KEY,JSON.stringify(this.checkpoint));}
    catch{ /* 当前会话仍持有装备档案。 */ }
  }

  /** 根据装备规格补满两个弹仓，弹药类型由对应槽位决定。 */
  private refill():void{
    this.ammo=[getGun(this.loadout,0).capacity,getGun(this.loadout,1).capacity];
    this.reserve=[0,SHELL_LIMIT];
  }

  /** 计算实际装填的发数，主武器保留无限备弹。 */
  private pendingRounds():number{
    const capacity=getGun(this.loadout,this.weapon).capacity;
    const missing=Math.max(0,capacity-this.ammo[this.weapon]);
    return this.weapon===0?missing:Math.min(missing,this.reserve[1]);
  }

  /** 同时记录本轮收入和可用于兑换的余额。 */
  private earnCaps(amount:number):void{this.earned+=amount;this.caps+=amount;}

  /** 在调试面板试听已接入的战斗反馈。 */
  async previewFeedback(cue: 'hit'|'critical'|'blast'): Promise<void> {
    try{await this.audio.enable();this.audio.play(cue);}catch{ /* 无音频设备时仍可调试画面。 */ }
  }

  /** 释放事件、音画循环和指针占用。 */
  dispose(): void {
    this.retired=true;
    cancelAnimationFrame(this.renderFrame);
    window.removeEventListener('resize',this.resize);
    window.removeEventListener('keydown',this.keyDown);
    window.removeEventListener('keyup',this.keyUp);
    window.removeEventListener('blur',this.clearKeys);
    document.removeEventListener('mousemove',this.look);
    window.removeEventListener('mouseup',this.mouseUp);
    this.canvas.removeEventListener('mousedown',this.mouseDown);
    this.canvas.removeEventListener('wheel',this.changeZoom);
    this.canvas.removeEventListener('contextmenu',this.noContext);
    this.arenaInk.dispose();this.field.dispose();this.audio.close();
    this.stopOutfit();this.pixel.renderer.dispose();
  }

  /** 返回芯片生效后的生命上限。 */
  private get maxHp():number { return 100+(this.blessed('heart')?40:0)+(this.installed.includes('heal')?25:0); }
  /** 返回芯片生效后的护盾上限。 */
  private get maxShield():number { return 50+(this.blessed('ward')?32:0)+(this.installed.includes('shield')?35:0); }
  /** 返回冲刺的实际冷却时间。 */
  private get dashMax():number { return DASH_COOLDOWN*(this.blessed('dash')?.64:1)*(this.installed.includes('dash')?2/3:1); }

  /** 布局模式切换统一管理鼠标、菜单与模拟。 */
  private setMode(mode:Mode): void {
    if(mode!=='menu')this.audio.stopDispatch();
    if(this.mode==='menu'&&mode==='play')this.cuttingToGame=true;
    const titleChange=(this.mode==='menu')!==(mode==='menu');
    if(mode!=='paused')this.readingWorld=false;
    this.mode=mode;
    if(titleChange)this.resize();
    this.clearKeys();
    this.publish();
  }

  /** 清除可能残留的移动或射击输入。 */
  private clearKeys=():void=>{this.touch.clear();this.keys.clear();this.taps.clear();this.fireHeld=false;this.meleeHeld=false;this.fireBuffer=0;this.meleeBuffer=0;this.dashInput=0;};

  /** 滚轮只在可操纵角色时控制等轴镜头。 */
  private changeZoom=(event:WheelEvent):void=>{
    if(this.mode==='play'&&this.zoom.wheel(event))this.refreshZoom();
  };

  /** 在档位边界更新像素预算，平滑镜头移动过程中复用同一组附件。 */
  private refreshZoom():void{
    this.resize();this.notify('取景 ×'+Number(this.viewZoom.toFixed(2)),1.15);
  }

  /** 捕捉游戏键的按下边沿。 */
  private keyDown=(event:KeyboardEvent):void=>{
    if(this.mode!=='play') return;
    if(this.zoom.key(event)){event.preventDefault();this.refreshZoom();return;}
    if(event.code==='Escape'){this.pause();return;}
    if(event.code==='KeyB'&&!event.repeat){this.openBlessings();return;}
    if(['Space','ControlLeft','ControlRight','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.code)) event.preventDefault();
    this.keys.add(event.code);
    if(!event.repeat){
      this.taps.add(event.code);
      if(event.code==='KeyJ'){this.pointer=null;this.fireBuffer=.24;}
      if(event.code==='KeyK'){this.pointer=null;this.meleeBuffer=.25;}
      if(event.code==='KeyQ'||event.code==='ShiftLeft'||event.code==='ShiftRight')this.dashInput=.14;
    }
  };

  /** 更新按键持续状态。 */
  private keyUp=(event:KeyboardEvent):void=>{this.keys.delete(event.code);};

  /** 记录可见鼠标在画布上的位置，并更新屏幕准星。 */
  private look=(event:MouseEvent):void=>{
    if(this.mode!=='play')return;
    this.pointer=pointerOn(this.canvas,{x:event.clientX,y:event.clientY});
    const style=this.canvas.parentElement?.style;
    style?.setProperty('--aim-x',`${this.pointer.x*100}%`);
    style?.setProperty('--aim-y',`${this.pointer.y*100}%`);
  };

  /** 左键射击，右键近战，连续按住与短按均可。 */
  private mouseDown=(event:MouseEvent):void=>{
    if(this.mode!=='play')return;
    event.preventDefault();
    this.look(event);
    if(event.button===0){this.fireHeld=true;this.fireBuffer=.24;}
    if(event.button===2){this.meleeHeld=true;this.meleeBuffer=.25;}
  };

  /** 支持在画布外释放鼠标。 */
  private mouseUp=(event:MouseEvent):void=>{
    if(event.button===0) this.fireHeld=false;
    if(event.button===2) this.meleeHeld=false;
  };

  /** 保留右键作为近战输入。 */
  private noContext=(event:Event):void=>event.preventDefault();

  /** 同步画布内部像素与屏幕宽高比。 */
  private resize=():void=>{
    const w=this.canvas.clientWidth||window.innerWidth,h=this.canvas.clientHeight||window.innerHeight;
    this.camera.aspect=w/Math.max(1,h);
    this.camera.updateProjectionMatrix();
    const ink=this.mode!=='menu'&&this.settings.playView!=='standard';
    this.pixel.atmosphere.pixelInk=this.mode!=='menu';
    const budget=ink?this.settings.pixels*.78:this.settings.pixels;
    this.pixel.resize(w,h,budget,this.settings.closeDetail?(this.mode==='menu'&&!this.framingPreview?1.55:this.viewZoom):1,ink);
  };

  /** 保存已完成战区、成长和结算信息。 */
  private save():void {
    if(!this.ledger.run)return;
    this.checkpoint={ vitals:{hp:this.hp,shield:this.shield,soda:this.soda,primary:this.ammo[0],special:this.ammo[1],shells:this.reserve[1]},journey:this.journey?structuredClone(this.journey):undefined,survey:structuredClone(this.survey),runId:this.ledger.run?.id,stage:this.stage,upgrades:[...this.installed],caps:this.caps,weapon:this.weapon,
      stats:{...this.stats},elapsed:this.elapsed,materials:[...this.materials],secured:this.cleared,complete:this.complete,coreOff:this.coreOff,earned:this.earned,routeRevision:2,cacheFound:this.cacheFound,loadout:restoreLoadout(this.loadout),skills:restoreSkills(this.skills) };
    try{localStorage.setItem(ISLAND_CHECKPOINT_KEY,JSON.stringify(this.checkpoint));}catch{ /* 检查点仍保留在当前会话。 */ }
  }

  /** 清理临时实体与旧回合的碰撞状态。 */
  private resetStage(beach:boolean):void {
    this.rounds.clear();this.sealEffects.clear();this.circuitTheatre.clear();this.arenaInk.clear();this.cameraKick.set(0,0,0);
    const scene=this.world.scene;
    for(const enemy of this.enemies) scene.remove(enemy.model.root,enemy.shadow);
    for(const entries of [this.effects,this.projectiles,this.hazards,this.drops]) {
      for(const entry of entries){
        scene.remove(entry.mesh);
        if(entry.mesh instanceof Mesh&&!entry.mesh.userData.sharedShot) (entry.mesh.material as MeshBasicMaterial).dispose();
      }
      entries.length=0;
    }
    this.enemies.length=0;this.particles.length=0;this.numbers.length=0;
    for(const entry of this.world.breakables){
      entry.hp=entry.initialHp;entry.mesh.visible=true;this.world.physics.enable(entry.collider,true);
    }
    this.hitParticles.count=0;
    this.position.set(...(this.coreOff?WORLDLAB_ENTRY:beach?PLAYER_START:ZONES[this.stage]!.checkpoint));
    this.courier.root.position.copy(this.position);
    this.velocity.set(0,0,0);
    this.yaw=0;this.faceYaw=0;this.pitch=0;this.pointer=null;this.cuttingToGame=true;
    this.canvas.parentElement?.style.setProperty('--aim-x','50%');
    this.canvas.parentElement?.style.setProperty('--aim-y','46%');
    this.hp=this.maxHp;this.shield=this.maxShield;this.prevDamage=-10;this.nextContact=this.elapsed+.45;this.soda=2;
    this.refill();this.reloadTimer=0;this.shotCd=0;
    this.aimedEnemy=null;this.pointer=null;this.recentUpgrade=null;this.upgradeUntil=0;
    this.pauseUntil=0;this.hit=0;this.meleePose=0;this.meleeCooldown=0;this.chainUntil=0;
    this.footfall=0;this.landing=0;this.contactLight.intensity=0;
    this.skillClock.clear();this.overdriveUntil=0;this.acceleratedReloadUntil=0;this.skillPulse={name:'',until:0};
    this.dashTimer=0;this.dashCd=0;this.slideTime=0;this.grappleCd=0;this.hook=null;
    this.jumpCount=0;this.recoil.clear();this.cycle.clear();this.counter.clear();this.field.clear();this.bump=0;this.hit=0;this.hurt=0;this.boost=0;
    this.wave=0;this.started=this.coreOff;this.delay=0;this.cleared=this.coreOff;
    this.shot=null;this.rope.visible=false;this.world.shaft.platform.position.y=0;
    this.activateGates();
    this.notify(beach?'沙滩 / 夺回潮盐晶　F 使用补给站':'检查点恢复 · 前往 '+ZONES[this.stage]!.name,4);
  }

  /** 根据当前任务开启或关闭位于战区间的栅门。 */
  private activateGates(): void {
    for(const [i,gate] of this.world.gates.entries()){
      const closed=i===LAB_GATE?!this.coreOff:this.journey?i===this.stage||i===this.stage-1:i>=this.stage;
      this.gateHeight[i]=closed?0:5.34;
      gate.mesh.position.y=this.gateHeight[i]!;
      gate.mesh.visible=closed;
      this.world.physics.enable(gate.collider,closed);
      this.gateSignal(i,closed);
    }
    this.world.relays.forEach((relay,index)=>{relay.visible=index===this.stage&&!this.coreOff&&!this.materials.includes(ZONES[index].specimen);});
    this.world.workshops.forEach((bench,index)=>{bench.visible=index<this.stage;});
    this.cacheState();
  }

  /** 用灯色和饱和度标识当前闸门的实体状态。 */
  private gateSignal(index:number,closed:boolean):void{
    const gate=this.world.gates[index]!;
    const color=closed?0xff754a:0x82f1b5;
    gate.signal.color.setHex(color);
    (gate.indicator.material as MeshBasicMaterial).color.setHex(color);
  }

  /** 记录需要在 HUD 中短暂提示的事件。 */
  private notify(message:string,duration=2.5):void {this.toast=message;this.toastTime=this.clock+duration;}

  /** 驱动固定步长的逻辑，并在画布刷新时更新镜头。 */
  private frame=(time:number):void=>{
    this.renderFrame=requestAnimationFrame(this.frame);
    const delta=this.lastFrame?Math.max(0,(time-this.lastFrame)/1000):FIXED_STEP;
    const real=Math.min(.075,delta);
    this.lastFrame=time;
    if(this.readingWorld&&this.mode==='paused')return;
    this.fps+=(1/Math.max(.001,real)-this.fps)*.065;
    this.clock+=real;this.rounds.update(real);if(this.mode==='play'){this.sealEffects.update(real);this.circuitTheatre.update(real);this.arenaInk.update(real);}this.cameraKick.multiplyScalar(Math.exp(-real*11));
    if(this.mode==='menu')this.attractTime+=Math.min(.30,delta);
    if(this.mode==='play'){
      if(this.clock>=this.pauseUntil)this.accumulator+=real;
      else this.accumulator=0;
      while(this.accumulator>=FIXED_STEP){
        this.update(FIXED_STEP);
        this.accumulator-=FIXED_STEP;
        if(this.mode!=='play'||this.clock<this.pauseUntil){this.accumulator=0;break;}
      }
    }else this.accumulator=0;
    this.audio.music(this.mode==='play',this.started&&!this.cleared,this.enemies.some(enemy=>enemy.hp>0&&isGuardian(enemy.kind)),this.stage);
    const menu=this.mode==='menu';
    if(this.mode==='transit'&&this.shot&&this.clock-this.shot.start>=this.shot.duration){
      this.complete=true;this.save();this.shot=null;this.setMode('complete');

    }
    for(const [index,gate] of this.world.gates.entries()){
      if(gate.collider.enabled||!gate.mesh.visible)continue;
      const raised=Math.min(5.34,this.gateHeight[index]!+real*4.3);
      this.gateHeight[index]=raised;gate.mesh.position.y=raised;
      if(raised>=5.34)gate.mesh.visible=false;
    }
    this.updateCamera(real);
    const interest=menu?this.courier.root.position:this.position;
    this.splatMist.update(this.clock,interest,MIST_COLORS[this.stage],this.pixel.atmosphere.volume&&!menu);
    if(!this.survey.inside)this.world.habitat.update(this.clock,interest.z);
    if(!this.survey.inside)this.world.weather.update(this.clock,interest.z,this.camera.position,this.pixel.atmosphere,menu);
    this.courseLamp.position.copy(interest).add(menu?new Vector3(1.7,2.38,1.68):new Vector3(Math.sin(this.camera.heading)*.88,1.68,Math.cos(this.camera.heading)*.88));
    this.courseLamp.intensity=menu?3.05:2.65;
    const keyColor=menu?0xc9dfed:this.stage===1?0xf5d8aa:this.stage===REACTOR_STAGE?0xffb57a:0xffce94;
    this.courseLamp.color.setHex(keyColor);
    const destination=this.surveyDestination();
    const destinationPoint=new Vector3(...destination.point);
    const direction=destinationPoint.sub(this.position).setY(0);
    this.pathLight.position.copy(this.position).addScaledVector(direction.normalize(),Math.min(5,this.position.distanceTo(new Vector3(...destination.point)))).addScaledVector(UP,.82);
    this.pathLight.intensity=!menu&&!this.enemies.some(enemy=>enemy.hp>0)?.93+Math.sin(this.clock*2.7)*.24:0;
    this.contactLight.intensity*=Math.exp(-real*19);
    this.world.shaft.lamp.intensity=this.coreOff?8.6+Math.sin(this.clock*3.7)*1.2:0;
    const flow=this.complete?1:this.mode==='transit'&&this.shot?Math.min(1,(this.clock-this.shot.start)/this.shot.duration):0;
    this.world.shaft.circuits.forEach((line,i)=>{line.visible=flow>(i+.15)/8;});
    this.colaBottle.mesh.visible=flow>.16;
    this.colaBottle.mesh.position.y=.30+flow*.82;
    this.colaBottle.mesh.rotation.y=this.clock*.48;
    if(this.splat) this.splat.mesh.visible=this.settings.splats&&interest.z<16&&interest.z>-41;
    this.postalLandmarks.forEach(({mesh},i)=>{
      const active=i<3||i-3===this.stage&&!this.coreOff;
      mesh.visible=!(menu&&i===0)&&(i>=3||this.settings.splats)&&active&&Math.abs(interest.z-mesh.position.z)<28;
      if(i>=3){mesh.position.y=1.08+Math.sin(this.clock*2.7)*.09;mesh.rotation.y=this.clock*.47;}
    });
    if(this.cleared&&!this.coreOff)this.world.relays[this.stage].scale.y=1+.1*Math.sin(this.clock*3);

    this.pixel.draw(this.world.scene,this.camera,this.clock,interest);
    if(time-this.lastPublish>(this.mode==='play'?33:83)){this.lastPublish=time;this.publish();}
  };

  /** 处理输入、固定步长移动、攻击与实体。 */
  private update(dt:number):void {
    const firstShot=this.touch.pressed.has('fire');
    this.pointer=this.touch.resolveAim(this.pointer);
    this.touch.queueActions(this.taps,false,this.weapon);
    if(firstShot)this.fireBuffer=.24;
    if(this.touch.pressed.has('melee')){this.pointer=null;this.meleeBuffer=.25;}
    if(this.touch.pressed.has('dash'))this.dashInput=.14;

    this.elapsed+=dt;
    this.meleeCooldown=Math.max(0,this.meleeCooldown-dt);this.meleePose=Math.max(0,this.meleePose-dt);
    this.fireBuffer=Math.max(0,this.fireBuffer-dt);this.meleeBuffer=Math.max(0,this.meleeBuffer-dt);
    if(this.keys.has('KeyJ')||this.keys.has('KeyK'))this.pointer=null;
    this.aimedEnemy=this.findAimTarget();
    this.shotCd-=dt;this.dashCd=Math.max(0,this.dashCd-dt);this.grappleCd=Math.max(0,this.grappleCd-dt);
    this.hit=Math.max(0,this.hit-dt);this.hurt=Math.max(0,this.hurt-dt);this.boost=Math.max(0,this.boost-dt);
    this.recoil.step(dt);this.bump*=Math.exp(-dt*11);
    if(this.elapsed-this.prevDamage>4.5) this.shield=Math.min(this.maxShield,this.shield+dt*13);
    if(this.taps.has('Digit1')) this.changeWeapon(0);
    if(this.taps.has('Digit2')) this.changeWeapon(1);
    if(this.taps.has('Digit3')&&this.soda>0&&this.hp<this.maxHp){
      this.soda--;this.hp=Math.min(this.maxHp,this.hp+30);this.audio.play('pickup');this.notify('草莓汽水 · 生命 +30');
    }
    if(this.taps.has('KeyR')) this.reload();
    if(this.taps.has('KeyF')) this.interact();
    if(this.mode!=='play')return;
    const moving=this.touch.movement(this.keys,this.camera.heading);
    const aim=this.aimedEnemy?this.aimPoint(this.aimedEnemy).sub(this.position)
      :this.pointer?this.camera.pointAtHeight(this.pointer,this.position.y+COURIER_STANCE.muzzle*this.settings.heroScale).sub(this.position):moving;
    if(Math.hypot(aim.x,aim.z)>.29){this.yaw=Math.atan2(aim.x,-aim.z);this.pitch=0;}
    if(!this.survey.inside)this.updatePlatforms();
    this.moveCourier(dt);
    if(this.mode!=='play')return;
    if(this.survey.inside==='entry'){
      const near=nearestDoor(this.position.x,this.position.z,this.activeDoors())?.to??null;
      if(near!==this.doorEcho&&(near==='relay'||near==='watch'))this.audio.play(near==='relay'?'valveEcho':'watchEcho');
      this.doorEcho=near;
    }
    this.courier.root.updateMatrixWorld(true);braceMuzzle(this.courier,this.world.physics,dt);
    if(this.reloadTimer>0){
      this.reloadTimer-=dt;
      if(this.reloadTimer<=0){
        const count=this.pendingRounds();
        this.ammo[this.weapon]+=count;
        if(this.weapon===1)this.reserve[1]-=count;
        this.audio.play('chamber');
        this.reloadTimer=0;this.emitSkill('reload',this.position);
      }
    }
    if(this.meleePose>0&&this.strikeProfile.motion){
      const end=sweepEnd(this.strikeProfile.duration-this.meleePose,this.strikeProfile.windup,this.strikeProfile.motion.active);
      if(end>this.swingWindow.end){this.melee(this.swingWindow.end+1,end);this.swingWindow.end=end;}
    }
    if((this.meleeHeld||this.touch.striking||this.keys.has('KeyK')||this.meleeBuffer>0)&&this.meleeCooldown<=0)this.beginStrike();
    if((this.fireHeld||this.touch.firing||this.keys.has('KeyJ')||this.fireBuffer>0)&&this.shotCd<=0&&this.meleePose<.095)this.fire();
    if(!this.survey.inside)this.field.update(dt,this.elapsed,this.position,()=>this.enemies.filter(enemy=>enemy.hp>0).map(enemy=>({
      position:this.aimPoint(enemy),hit:(amount,control,motif,from)=>{
        if(enemy.hp<=0)return;
        enemy.slow=Math.max(enemy.slow,control);
        const direction=enemy.position.clone().sub(from).setY(0).normalize();
        if(!isGuardian(enemy.kind)){
          if(motif==='bloom')enemy.knocked.addScaledVector(direction,-6);
          if(motif==='geyser')enemy.knocked.addScaledVector(direction,6);
          if(motif==='fault')enemy.flinch=Math.max(enemy.flinch,.42+control*.27);
        }
        const previous=this.resolvingSkill;this.resolvingSkill=true;
        try{this.damageEnemy(enemy,amount,this.aimPoint(enemy),false,direction,true,false);}finally{this.resolvingSkill=previous;}
      },
    })),(reaction,center)=>this.reactTerrain(reaction,center));
    this.updateEncounter(dt);
    if(this.mode!=='play')return;
    for(const enemy of this.enemies) this.updateEnemy(enemy,dt);
    this.enemies.sort((a,b)=>b.hp-a.hp);
    for(let i=this.enemies.length-1;i>=0;i--){
      const dead=this.enemies[i]!;
      if(dead.hp>0) break;
      this.world.scene.remove(dead.model.root,dead.shadow);
      this.enemies.pop();
    }
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updateEffects(dt);
    this.taps.clear();this.touch.pressed.clear();
  }

  /** 推动升降台与侧向掩体，并带动站在台面上的玩家。 */
  private updatePlatforms():void {
    for(const platform of this.world.shuttles){
      const previous=platform.mesh.position[platform.axis];
      const passengers=platform.axis==='y'
        && Math.abs(this.position.y-platform.collider.bounds.max.y)<.09
        && this.position.x>platform.collider.bounds.min.x&&this.position.x<platform.collider.bounds.max.x
        && this.position.z>platform.collider.bounds.min.z&&this.position.z<platform.collider.bounds.max.z;
      const shift=platform.axis==='y'?(1+Math.sin(this.elapsed*1.12-1.57))*1.75:Math.sin(this.elapsed*.8)*2.8;
      const target=platform.base[platform.axis]+shift;
      platform.mesh.position[platform.axis]=platform.axis==='x'
        ?previous+this.world.physics.pushCourierX(this.position,this.faceYaw,platform.collider,target-previous):target;
      const half=new Vector3(...platform.size).multiplyScalar(.5);
      platform.collider.bounds.min.copy(platform.mesh.position).sub(half);
      platform.collider.bounds.max.copy(platform.mesh.position).add(half);
      if(passengers) this.position.y+=platform.mesh.position[platform.axis]-previous;
    }
  }

  /** 处理跳跃、冲刺、滑铲、墙面提拉与钩索。 */
  private moveCourier(dt:number):void {
    const physics=this.world.physics;
    const running=Math.hypot(this.touch.x,this.touch.y)>.95||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight');
    const forward=new Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw));
    const desired=this.touch.movement(this.keys,this.camera.heading);
    const stickSpeed=desired.length();
    const moving=stickSpeed>.06;
    desired.normalize();
    const floor=physics.floor(this.position.x,this.position.z,this.position.y+.07,COURIER_STANCE.radius);
    const grounded=this.position.y<=floor+.08&&this.velocity.y<=0;
    if(grounded){this.position.y=floor;this.jumpCount=0;}
    this.landing=Math.max(0,this.landing-dt*4.9);
    if(this.taps.has('Space')){
      const climbing=!grounded&&this.jumpCount>=2&&moving&&physics.blocked(
        this.position.x+desired.x*.48,this.position.z+desired.z*.48,this.position.y,COURIER_STANCE.radius,COURIER_STANCE.height);
      if(this.jumpCount<2||climbing){
        this.velocity.y=climbing?JUMP_SPEED*.72:JUMP_SPEED*(grounded?1:.88);
        if(climbing) this.jumpCount=2;
        else this.jumpCount++;
        this.hook=null;this.slideTime=0;this.audio.play('jump');
        this.burst(this.position,grounded?0xb7a17a:0xaad9c1,3,.26);
      }
    }
    this.dashInput=Math.max(0,this.dashInput-dt);
    if(this.dashInput>0&&this.dashCd<=0&&(moving||this.dashInput<.10)){
      this.dashInput=0;
      this.dashDir.copy(moving?desired:forward);
      this.counter.dash(this.elapsed);this.dashTimer=.235;this.dashCd=this.dashMax;this.hook=null;
      this.meleePose=0;this.chainUntil=0;
      this.dashGhost=0;this.bump+=.11;
      if(this.installed.includes('guard')){
        this.shield=Math.min(this.maxShield,this.shield+20);
        this.ring(this.position,1.3,0x6be4f4,.30);
        this.audio.play('shield');
      }
      this.audio.play('dash');
      this.dashHits=new Map();
      try{
        this.emitSkill('dash',this.position);
        if(this.blessed('ambush'))this.ambushUntil=this.elapsed+2;
        if(this.blessed('ward'))this.shield=Math.min(this.maxShield,this.shield+6);
        if(this.blessed('wake')){this.sealEffects.emit('conduit',this.position,this.position,.72);this.skillImpact('conduit',24,this.position);this.ring(this.position,1.9,0xe7c575,.3);}
        if(this.blessed('aegis')){this.shield=Math.min(this.maxShield,this.shield+12);this.skillImpact('pressure',28,this.position);this.ring(this.position,2.8,0xb2f3aa,.45);this.resonance('aegis',this.position);}
      }finally{this.dashHits=null;}
    }
    if((this.taps.has('ControlLeft')||this.taps.has('ControlRight'))&&grounded&&moving&&this.slideTime===0){
      this.dashDir.copy(desired);this.slideTime=.53;this.audio.play('dash');
    }
    this.selectedHook=this.survey.inside?null:this.findHook();
    if(this.taps.has('KeyE')&&this.selectedHook&&this.grappleCd<=0){
      this.hook=this.selectedHook;this.grappleCd=this.blessed('winch')?.605:1.1;
      if(this.blessed('tether')){this.trail(this.position,this.hook,0xc4baff,.085,.36);this.skillImpact('conduit',36,this.hook);}
      if(this.blessed('vine')){this.field.touch(this.hook,'wood',this.elapsed);this.skillImpact('frost',2.4,this.hook);this.ring(this.hook,2.8,0x97e3ae,.4);}this.audio.play('grapple');
    }
    const speed=(this.blessed('stride')?1.24:1)*(running?RUN_SPEED:WALK_SPEED)*(this.boost>0?1.28:1)*(this.meleePose>0?swingMobility(this.strikeProfile.motion):1)
      *(this.installed.includes('dash')?1.15:1);
    const planar=new Vector3(this.velocity.x,0,this.velocity.z);
    if(this.hook){
      const away=this.hook.clone().sub(this.position.clone().addScaledVector(UP,COURIER_STANCE.mouth));
      const distance=away.length();
      if(distance<1.35){
        this.hook=null;this.velocity.y=3;
        const point=this.position.clone().addScaledVector(UP,COURIER_STANCE.center);
        if(this.blessed('haul'))this.skillImpact('draw',4,point);
        if(this.blessed('crater'))this.skillImpact('pressure',42,point);
        if(this.blessed('fault')){
          this.field.touch(point,'earth',this.elapsed);this.skillImpact('pressure',95,point);
          for(let i=1;i<=3;i++)this.ring(point,i*1.55,0xc0bcff,.17+i*.16);
          this.resonance('fault',point);
        }
      }
      else{
        away.multiplyScalar(1/distance);
        planar.set(away.x,0,away.z).multiplyScalar(this.blessed('winch')?24.7:19);
        this.velocity.y=Math.max(-7,away.y*(this.blessed('winch')?23.4:18)+1.6);
      }
    }
    if(this.dashTimer>0){
      planar.copy(this.dashDir).multiplyScalar(DASH_SPEED);
      this.velocity.y=Math.max(this.velocity.y,-.6);
      this.dashTimer=Math.max(0,this.dashTimer-dt);
      this.dashGhost-=dt;
      if(this.dashGhost<=0){
        this.dashGhost=.065;
        drawWake(this.position,this.dashDir,(a,b,c,w,l)=>this.trail(a,b,c,w,l));
      }
    }else if(this.slideTime>0){
      planar.copy(this.dashDir).multiplyScalar(6+this.slideTime*14);
      this.slideTime=Math.max(0,this.slideTime-dt);
      if(this.random()<.35) this.burst(this.position,0xc7a77c,3,.21);
    }else if(!this.hook){
      planar.lerp(desired.multiplyScalar(speed*(this.touch.x||this.touch.y?stickSpeed:1)),1-Math.exp(-dt*(grounded?18:7)));
    }
    this.velocity.x=planar.x;this.velocity.z=planar.z;
    const origin=this.position.clone();
    const height=this.slideTime>0?COURIER_STANCE.tuckedHeight:COURIER_STANCE.height;
    physics.moveCourier(this.position,planar.x*dt,planar.z*dt,this.faceYaw,height,grounded?.26:0);
    const frontier=ISLAND_GATES[this.stage]!;
    if(!this.survey.inside&&!this.coreOff&&origin.z>frontier&&this.position.z<frontier+.29){
      this.position.z=frontier+.29;
      this.velocity.z=Math.max(0,this.velocity.z);this.hook=null;
    }
    if(this.hook&&origin.distanceToSquared(this.position)<.000015&&Math.abs(this.velocity.y)<.9) this.hook=null;
    const activeJump=this.taps.has('Space')&&this.velocity.y>0;
    if(!grounded||activeJump||this.hook) this.velocity.y-=22*dt;
    else this.velocity.y=Math.min(0,this.velocity.y);
    const targetY=this.position.y+this.velocity.y*dt;
    const support=physics.floor(this.position.x,this.position.z,this.position.y+.09,COURIER_STANCE.radius);
    if(this.velocity.y<=0&&targetY<support){
      if(this.velocity.y<-3.1){
        this.landing=Math.min(1,-this.velocity.y/9);
        this.burst(this.position.clone().setY(support+.02),0xc8ad78,7,.23);
        this.audio.play('land');
      }
      this.position.y=support;this.velocity.y=0;
    }
    else if(this.velocity.y>0&&physics.courierBlocked(this.position.clone().setY(targetY),this.faceYaw,height)){
      this.velocity.y=-.45;
    }else this.position.y=Math.max(0,targetY);

    const targetYaw=this.meleePose>0?this.strikeYaw:(this.pointer||this.fireHeld||this.touch.firing||this.keys.has('KeyJ')||this.recoil.rise>.06)?this.yaw:
      moving?Math.atan2(planar.x,-planar.z):this.faceYaw;
    const turn=Math.atan2(Math.sin(targetYaw-this.faceYaw),Math.cos(targetYaw-this.faceYaw))*(1-Math.exp(-dt*17));
    this.faceYaw=physics.turnCourier(this.position,this.faceYaw,turn,height);
    for(const enemy of this.enemies){
      if(enemy.hp<=0)continue;
      const radius=isGuardian(enemy.kind)?1.05:enemy.kind==='heavy'?.57:.39;
      const contact=physics.courierContact(this.position,this.faceYaw,enemy.position,radius);
      if(!contact)continue;
      if(this.dashTimer>0){this.damagePlayer(contactForce(enemy.kind),true);continue;}
      if(this.elapsed>=this.nextContact&&enemy.rush<=0&&this.damagePlayer(contactForce(enemy.kind),true)){
        // 全体敌人共用短保护，重叠时只算一次体撞。
        this.nextContact=this.elapsed+CONTACT_GRACE;
        this.floatLabel('碰撞','supply',this.position.clone().addScaledVector(UP,1.5));
        if(this.mode!=='play')return;
      }
      const previous=this.position.clone();
      physics.moveCourier(this.position,contact.x,contact.z,this.faceYaw,height,0);
      const remaining=contact.sub(this.position.clone().sub(previous));
      physics.move(enemy.position,-remaining.x,-remaining.z,radius,1.35,0);
    }
    this.courier.root.position.copy(this.position);
    this.courier.root.rotation.y=-this.faceYaw;
    this.shadow.position.set(this.position.x,support+COURIER_STANCE.shadowLift,this.position.z);this.shadow.rotation.z=-this.faceYaw;
    const strike=this.meleePose>0?strikePose(this.strikeProfile,this.strikeProfile.duration-this.meleePose):null;
    const gun=getGun(this.loadout,this.weapon);
    const headTurn=Math.atan2(Math.sin(this.faceYaw-targetYaw),Math.cos(this.faceYaw-targetYaw));
    const aim=this.aimedEnemy?this.aimPoint(this.aimedEnemy).sub(this.position):null;
    const pitch=aim?Math.atan2(aim.y-COURIER_STANCE.muzzle*this.settings.heroScale,Math.max(.3,Math.hypot(aim.x,aim.z))):this.pitch;
    animateCourier(this.courier,this.elapsed,{
      circuit:this.circuitTheatre.performing(this.skills.active,this.skillClock,this.clock,strike?'melee':'reload',strike?1-this.meleePose/this.strikeProfile.duration:this.reloadTimer/Math.max(.01,this.reloadDuration)),floorAt:(x,z)=>physics.floor(x,z,support+.25,.06),speed:planar.length(),airborne:Math.abs(this.position.y-support)>.13,slide:this.slideTime>0,
      grapple:this.hook!==null,dash:this.dashTimer>0,landing:this.landing,strike,recoil:this.recoil.rise*this.settings.recoil/1.8,twist:this.recoil.side,
      load:this.reloadTimer/Math.max(.01,this.reloadDuration),aimOffset:Math.max(-.60,Math.min(.60,headTurn)),pitch:Math.max(-.36,Math.min(.72,pitch)),
    },strike||this.circuitTheatre.trigger==='melee'&&this.courier.tool.spec.slot==='melee'&&this.reloadTimer<=0?getHandWeapon(this.loadout):gun);
    this.rope.visible=this.hook!==null;
    if(grounded&&!this.hook&&!this.dashTimer&&this.slideTime===0){
      this.footfall+=Math.hypot(this.position.x-origin.x,this.position.z-origin.z);
      if(this.footfall>=(running?1.68:1.38)){
        this.footfall=0;
        this.audio.play(this.position.z<11?'stepMetal':'stepStone');
      }
    }
    if(this.hook){
      this.courier.root.updateMatrixWorld();
      this.placeLine(this.rope,this.courier.harness.localToWorld(new Vector3(.25,.03,0)),this.hook,.028);
    }
  }

  /** 选取指针附近、距离足够且路径畅通的钩索节点。 */
  private findHook():Vector3|null {
    const origin=this.position.clone().addScaledVector(UP,COURIER_STANCE.mouth);
    let score=Infinity;
    let best:Vector3|null=null;
    for(const node of this.world.hooks){
      if(!this.coreOff&&node.z<ISLAND_GATES[this.stage]!)continue;
      const path=node.clone().sub(origin),distance=path.length();
      if(distance<1.8||distance>20)continue;
      const place=projectHud(this.camera,node);
      if(!place.shown)continue;
      const delta=this.pointer?Math.hypot(place.x/100-this.pointer.x,(place.y/100-this.pointer.y)/this.camera.aspect):0;
      if(this.pointer&&delta>.135&&distance>7.25)continue;
      if(this.world.physics.cast(origin,path.normalize(),distance-.43).collider)continue;
      const rank=delta*25+distance*.041;
      if(rank<score){score=rank;best=node;}
    }
    return best;
  }

  /** 维持等轴方位，切换预览时移动到关卡对应的真实场景。 */
  private updateCamera(dt:number):void {
    if(this.mode==='menu'){
      const stop=checkpointStop(this.checkpoint?.stage);
      this.courier.tool.root.rotation.x=0;this.courier.tool.contact=null;
      const weapon=getGun(this.checkpoint?.loadout??this.loadout,this.weapon);
      // 同一帧漏掉两三次足底接触时，按固定时距补算动作再取最后一帧渲染。
      const previous=this.courier.stride.last;
      const span=this.attractTime-previous;
      const count=span>0&&span<=.31?Math.max(1,Math.ceil(span*60)):1;
      for(let i=1;i<=count;i++){
        const at=i===count?this.attractTime:previous+span*i/count,pose=dispatchCourier(stop,at);
        this.courier.root.position.copy(pose.at);this.courier.root.rotation.y=-pose.yaw;
        animateCourier(this.courier,at,{speed:pose.speed,pitch:pose.pitch,aimOffset:pose.look,signal:pose.listen},weapon);
      }
      const patrol=dispatchCourier(stop,this.attractTime);
      this.shadow.position.copy(patrol.at).setY(patrol.at.y+COURIER_STANCE.shadowLift);this.shadow.rotation.z=-patrol.yaw;
      this.world.scene.roofFocus=null;
      if(this.framingPreview){
        const preset=PLAY_VIEWS[this.settings.playView];
        const focus=patrol.at.clone().addScaledVector(UP,.38+preset.footOffset*preset.span/this.viewZoom);
        this.camera.follow(focus,preset.span/this.viewZoom,dt,false,0,this.settings.projectionAngle??preset.elevation,preset.azimuth);
      }else frameDispatch(this.camera,stop,this.attractTime,dt,this.attractTime<=dt);
      return;
    }
    const view=PLAY_VIEWS[this.settings.playView];
    this.focus.copy(this.position).addScaledVector(this.velocity,.17);
    this.focus.y=this.position.y*.20+.38;
    this.focus.z-=1.1;this.focus.addScaledVector(this.cameraKick,this.settings.shake);
    const shake=Math.sin(this.clock*55)*this.settings.shake*this.bump*.28;
    const span=(view.span+(this.dashTimer>0?1.38:0))/this.viewZoom;
    this.focus.y+=span*view.footOffset;
    const shot=this.shot;
    const progress=shot?(this.clock-shot.start)/shot.duration:1;
    if(this.mode==='transit'){
      const lowering=.16*Math.sin(Math.PI*Math.min(1,progress));
      this.world.shaft.platform.position.y=lowering;
      this.courier.root.position.y=this.position.y+lowering;
    }
    const weight=progress<1?Math.sin(Math.PI*Math.max(0,progress))**1.4:0;
    if(shot){
      const anchor=shot.anchor.clone().add(new Vector3(1.7*weight,.55*weight,-.75*weight));
      this.focus.lerp(anchor,Math.min(shot.kind==='shaft'?1:.60,weight*(shot.kind==='shaft'?1.25:.70)));
    }
    const framing=shot?.kind==='arrival'?5:shot?.kind==='shaft'?-5:shot?.kind==='boss'?3.4:-2.3;
    this.camera.follow(this.focus,(this.survey.inside?Math.min(span,12.93/this.viewZoom):span)+framing*weight/this.viewZoom,dt,this.cuttingToGame,shake*(1-weight*.65),this.settings.projectionAngle??(this.survey.inside?Math.max(28,view.elevation):view.elevation),view.azimuth);
    this.cuttingToGame=false;
    this.world.scene.roofFocus=this.position.clone().addScaledVector(UP,COURIER_STANCE.center);
  }

  /** 装备切换取消未完成的装弹，但保留两把武器的弹药。 */
  private changeWeapon(weapon:WeaponIndex):void {
    if(this.weapon===weapon) return;
    this.weapon=weapon;this.recoil.clear();this.reloadTimer=0;this.shotCd=.13;
    this.audio.play('reload');
    this.notify(getGun(this.loadout,weapon).name,1.4);
  }

  /** 启动换弹，完整结束时才把备弹移入弹仓。 */
  private reload():void {
    if(this.reloadTimer>0||this.pendingRounds()===0)return;
    this.reloadDuration=getGun(this.loadout,this.weapon).reload*(this.installed.includes('reload')?.65:1)
      *(this.clock<this.acceleratedReloadUntil?.66:1);
    this.reloadTimer=this.reloadDuration;
    this.audio.play('reload');
  }

  /** 从准星确定目标，再由枪口重新测试掩体遮挡。 */
  private fire():void {
    if(this.reloadTimer>0) return;
    if(this.ammo[this.weapon]<=0){
      if(this.weapon===1&&this.reserve[1]===0){
        this.changeWeapon(0);
        this.notify('特种弹药用尽 · 已切回主武器');
      }else this.reload();
      return;
    }
    this.fireBuffer=0;
    const weapon=getGun(this.loadout,this.weapon);
    const reach=weapon.range*(this.blessed('reach')?1.45:1);
    const fork=this.blessed('fan'),relay=this.relayUntil>=this.elapsed;
    const salvo=this.blessed('salvo')&&this.lastGun!==null&&this.lastGun.slot!==this.weapon&&this.elapsed-this.lastGun.time<=3;
    this.relayUntil=-1;this.lastGun={slot:this.weapon,time:this.elapsed};
    this.ammo[this.weapon]--;this.stats.shots++;
    const shotCycle=this.cycle.discharge(weapon,this.elapsed);
    this.shotCd=shotCycle.interval/(this.blessed('tempo')?1.22:1)/(this.installed.includes('rate')?1.40:1);
    if(this.meleePose>0){this.meleePose=0;this.courier.head.rotation.set(0,0,0);this.courier.body.rotation.y=0;}
    equipTool(this.courier,weapon);this.courier.root.updateMatrixWorld();
    const muzzle=toolTip(this.courier);
    const target=this.shotTarget(muzzle,reach);
    const fireDirection=target.sub(muzzle).normalize();
    if(fireDirection.lengthSq()<.001)fireDirection.set(Math.sin(this.yaw),0,-Math.cos(this.yaw));
    const profile=kickProfile(weapon.id),lift=this.settings.recoil*Math.PI/180;
    fireDirection.applyAxisAngle(UP,this.recoil.side).y+=this.recoil.rise*lift;
    fireDirection.normalize();this.recoil.fire(profile);
    this.bump=Math.min(1.8,this.bump+profile.impulse*.80);
    this.cameraKick.addScaledVector(fireDirection,-profile.impulse*.24);
    this.world.physics.moveCourier(this.position,-fireDirection.x*profile.retreat,-fireDirection.z*profile.retreat,this.faceYaw,COURIER_STANCE.height,0);
    this.audio.shot(weapon);
    this.muzzleLight.position.copy(muzzle);
    const tint=this.installed.includes('rate')?0xffad51:weapon.tint;
    this.muzzleLight.color.setHex(tint);this.muzzleLight.intensity=(5+profile.impulse*9)*shotCycle.power;
    this.burst(muzzle,tint,this.weapon===0?4:9,.11);
    // 长枪管可能越过薄掩体，先检验身体到枪口的通道。
    const shoulder=this.position.clone().setY(muzzle.y),barrel=muzzle.clone().sub(shoulder);
    const block=this.world.physics.cast(shoulder,barrel.clone().normalize(),barrel.length(),.035,true);
    const obstruction=this.courier.tool.contact??(block.collider?{at:shoulder.addScaledVector(barrel.normalize(),block.distance),collider:block.collider}:null);
    if(obstruction){
      this.burst(obstruction.at,tint,5,.14);obstruction.collider.onShot?.(weapon.damage*weapon.pellets);
      return;
    }
    const phase=weaponPhase(weapon);
    const contacts=new Map<Enemy,{damage:number; point:Vector3; critical:boolean; direction:Vector3}>();
    const shotSpread=weapon.spread*(this.blessed('focus')?.55:1)*(this.aimedEnemy&&this.weapon===0?.74:1);
    const bonus=this.counter.consume(this.elapsed,false);
    const flights=cartridge(weapon,muzzle,fireDirection,reach,this.ammo[this.weapon],fork,bonus.perfect,shotSpread,this.random,this.world.physics);
    let mirrorBurst=false;
    for(const flight of flights){
      const muzzle=flight.origin,shot=flight.dir,extra=flight.secondary;
      const wall=this.world.physics.cast(muzzle,shot,flight.split?Math.min(flight.range,flight.split):flight.range,.038,true);
      let distance=wall.distance;
      let enemyHit:Enemy|null=null,critical=false;
      for(const enemy of this.enemies){
        if(enemy.hp<=0) continue;
        const hit=this.intersectEnemy(muzzle,shot,enemy);
        if(hit&&hit.distance<distance){distance=hit.distance;enemyHit=enemy;critical=hit.critical;}
      }
      const node=this.field.ray(muzzle,shot,distance);
      if(node){
        this.field.touch(node.point,phase,this.elapsed);
        this.rounds.launch(this.world.scene,muzzle,node.point,weapon,tint);continue;
      }
      const damage=weapon.damage*shotCycle.power*flight.power*(relay?1.65:1)*(this.blessed('focus')?1.15:1)*(this.installed.includes('damage')?1.30:1)*(weapon.pellets>=3&&distance>13?.58:1)*(this.clock<this.overdriveUntil?1.22:1);
      const point=muzzle.clone().addScaledVector(shot,distance);
      const trainer=new Sphere(new Vector3(3.5,1.37,65.13),.55);
      HIT_RAY.set(muzzle,shot);
      if(!enemyHit&&this.position.z>57&&HIT_RAY.intersectSphere(trainer,HIT_POINT)&&HIT_POINT.distanceTo(muzzle)<distance){
        point.copy(HIT_POINT);this.hit=.12;this.audio.play('hit');this.burst(point,0xffd19c,6,.21);
      }
      if(enemyHit){
        const amount=this.adjustDamage(enemyHit,damage,critical,this.weapon===1);
        const previous=contacts.get(enemyHit);
        if(previous){
          previous.damage+=amount;
          if(critical&&!previous.critical){previous.point=point;previous.critical=true;}
        }else contacts.set(enemyHit,{damage:amount,point,critical,direction:shot});
        const extraTargets=flight.pierce+Number(weapon.mode==='pierce')+Number(this.blessed('pierce'));
        if(extraTargets){
          // 原生穿透与神赐叠加；依射线距离取目标，并保留墙体的遮挡。
          const behind:{unit:Enemy;range:number}[]=[];
          for(const candidate of this.enemies){
            if(candidate===enemyHit||candidate.hp<=0)continue;
            const hit=this.intersectEnemy(muzzle,shot,candidate);
            if(hit&&hit.distance>distance+.33&&hit.distance<wall.distance)behind.push({unit:candidate,range:hit.distance});
          }
          let from=point;
          for(const [index,next] of behind.sort((left,right)=>left.range-right.range).slice(0,extraTargets).entries()){
            const end=muzzle.clone().addScaledVector(shot,next.range);
            const followDamage=damage*.74**(index+1);
            const previousHit=contacts.get(next.unit);
            if(previousHit)previousHit.damage+=followDamage;
            else contacts.set(next.unit,{damage:followDamage,point:end,critical:false,direction:shot});
            this.rounds.launch(this.world.scene,from,end,weapon,tint);from=end;
          }
        }
      }else if(wall.collider){
        this.field.touch(point,phase,this.elapsed);
        if(wall.collider.onShot) wall.collider.onShot(damage);
        this.burst(point,0xe4c49a,3,.24);
        if(weapon.mode==='pulse')this.skillImpact('pressure',weapon.damage*.38,point);
      }
      const branches=continuations(flight,point,distance,wall.collider,enemyHit!==null||point.distanceTo(muzzle)<distance-.015);
      flights.push(...branches);
      if(wall.collider&&flight.banks>0&&branches.length===1&&this.blessed('facets')){
        flights.push(...mirrorFlanks(branches[0]));
        if(!mirrorBurst&&bonus.perfect&&this.blessed('glassWake')){
          mirrorBurst=true;this.skillImpact('pressure',42,point);this.resonance('glassWake',point);
        }
      }
      this.rounds.launch(this.world.scene,muzzle,point,weapon,extra?0x89eee7:tint);
    }
    if(contacts.size)this.stats.hits++;
    let chain=true;
    let first=true;
    for(const [enemy,contact] of contacts){
      const mix=crossfire(enemy.primer,phase,this.elapsed);enemy.primer=mix.recipe&&this.blessed('fixative')?{phase,until:this.elapsed+4}:mix.primer;
      if(mix.recipe){
        const pulse=crossfirePulse(mix.recipe);
        this.skillImpact(pulse.effect,pulse.amount,contact.point,pulse.effect==='conduit'?enemy:undefined);
        for(const element of mix.recipe.phases)drawPrimer(element,contact.point,(a,b,c,w,l)=>this.trail(a,b,c,w,l));
        this.floatLabel(mix.recipe.name,'supply',contact.point);
      }
      this.field.touch(contact.point,phase,this.elapsed);
      if(weapon.id==='anchor-bolt')enemy.slow=Math.max(enemy.slow,2.4);
      if(weapon.id==='foam-bell')this.skillImpact('frost',1.6,contact.point);
      if(weapon.mode==='frost')enemy.slow=Math.max(enemy.slow,1.21);
      const used=this.damageEnemy(enemy,contact.damage,contact.point,contact.critical,contact.direction,this.weapon===1,chain);
      if(weapon.mode==='pulse')this.skillImpact('pressure',weapon.damage*.41,contact.point,enemy);
      if(weapon.mode==='arc')this.skillImpact('conduit',weapon.damage*.65,contact.point,enemy);
      if(this.blessed('frost')){enemy.slow=Math.max(enemy.slow,1.8);this.field.touch(contact.point,'water',this.elapsed);this.burst(contact.point,0x90d8f6,4,.19);}
      if(first){
        first=false;this.signature(weapon.id,contact.point,enemy);
        if(salvo){this.skillImpact('pressure',30,contact.point);if(this.blessed('comet')){this.skillImpact('conduit',62,contact.point,enemy);this.resonance('comet',contact.point);}}
        if(relay&&this.blessed('harpoon')){this.skillImpact('draw',5,contact.point);this.skillImpact('pressure',70,contact.point);this.resonance('harpoon',contact.point);}
        if(this.blessed('iron')&&this.stats.shots%3===0){
          this.field.touch(contact.point,'metal',this.elapsed);this.skillImpact('conduit',26,contact.point,enemy);
          if(this.blessed('storm')){this.skillImpact('conduit',58,contact.point,enemy);this.ring(contact.point,3.7,0x88ffdf,.46);this.resonance('storm',contact.point);}
        }
      }
      chain=chain&&!used;
    }
    if(this.ammo[this.weapon]===0)this.reload();
  }

  /** 用正交指针射线识别可见机体或点击的平面，枪口仍独立受物理遮挡约束。 */
  private shotTarget(muzzle:Vector3,range:number):Vector3 {
    if(!this.pointer)return this.aimedEnemy?this.aimPoint(this.aimedEnemy)
      :muzzle.clone().addScaledVector(new Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw)),range);
    const ray=this.camera.ray(this.pointer);
    let nearest=Infinity,point:Vector3|null=null;
    for(const enemy of this.enemies){
      if(enemy.hp<=0)continue;
      const candidate=this.intersectEnemy(ray.origin,ray.direction,enemy);
      if(candidate&&candidate.distance<nearest){
        nearest=candidate.distance;
        point=ray.origin.clone().addScaledVector(ray.direction,candidate.distance+.09);
      }
    }
    const site=this.field.ray(ray.origin,ray.direction,nearest);
    if(site){point=site.center;nearest=site.distance;}
    if(this.position.z>57){
      const target=new Sphere(new Vector3(3.5,1.37,65.13),.59);
      HIT_RAY.set(ray.origin,ray.direction);
      if(HIT_RAY.intersectSphere(target,HIT_POINT)&&HIT_POINT.distanceTo(ray.origin)<nearest)
        point=HIT_POINT.clone();
    }
    return point??(this.aimedEnemy?this.aimPoint(this.aimedEnemy):this.camera.pointAtHeight(this.pointer,muzzle.y));
  }

  /** 返回敌人的最近命中点，头部和反应堆核心有独立判定。 */
  private intersectEnemy(origin:Vector3,direction:Vector3,enemy:Enemy):{distance:number;critical:boolean}|null {
    HIT_RAY.set(origin,direction);
    if(isGuardian(enemy.kind)){
      const size=GUARDIANS[enemy.kind];
      const weak=enemy.model.body.localToWorld(new Vector3(0,size.weakY,size.weakZ));
      HIT_BALL.set(weak,enemy.kind==='boss'?.72:.46);
      if(HIT_RAY.intersectSphere(HIT_BALL,HIT_POINT))return {distance:HIT_POINT.distanceTo(origin),critical:true};
      COLLIDER.min.copy(enemy.position).add(new Vector3(-size.width,.13,-size.depth));
      COLLIDER.max.copy(enemy.position).add(new Vector3(size.width,size.height,size.depth));
      return HIT_RAY.intersectBox(COLLIDER,HIT_POINT)?{distance:HIT_POINT.distanceTo(origin),critical:false}:null;
    }
    if(enemy.kind==='drone'){
      HIT_BALL.set(enemy.position,.58);
      return HIT_RAY.intersectSphere(HIT_BALL,HIT_POINT)?{distance:HIT_POINT.distanceTo(origin),critical:false}:null;
    }
    const scale=enemy.kind==='heavy'?1.5:1;
    HIT_BALL.set(enemy.position.clone().add(new Vector3(0,1.25*scale,0)),.31*scale);
    if(HIT_RAY.intersectSphere(HIT_BALL,HIT_POINT)) return {distance:HIT_POINT.distanceTo(origin),critical:true};
    COLLIDER.min.copy(enemy.position).add(new Vector3(-.46*scale,.07,-.44*scale));
    COLLIDER.max.copy(enemy.position).add(new Vector3(.46*scale,1.43*scale,.44*scale));
    return HIT_RAY.intersectBox(COLLIDER,HIT_POINT)?{distance:HIT_POINT.distanceTo(origin),critical:false}:null;
  }

  /** 在蓄势阶段锁定方向，连按或长按顺序衔接三式。 */
  private beginStrike():void{
    if(this.dashTimer>0||this.hook)return;
    this.chainIndex=this.clock<this.chainUntil?(this.chainIndex+1)%STRIKE_CHAIN.length:0;
    const grip=getHandWeapon(this.loadout);
    this.riposte=this.counter.consume(this.elapsed,true);
    this.strikeProfile=handStrike(grip,this.chainIndex,this.riposte);
    if(this.riposte.dash)this.floatLabel(this.strikeProfile.name,'supply',this.position);
    this.meleeBuffer=0;this.meleeCooldown=this.strikeProfile.duration+.025;
    this.chainUntil=this.clock+this.strikeProfile.duration+.37;
    this.meleePose=this.strikeProfile.duration;this.strikeYaw=this.yaw;this.swingWindow.reset();equipTool(this.courier,grip);
  }

  /** 近战采用短扇面；火花与伤害使用同一遮挡判断。 */
  private melee(from=0,to=SWEEP_STEPS):void {
    if(from===0)this.audio.play(this.chainIndex===2?'cleave':'melee');
    const origin=this.position.clone().addScaledVector(UP,COURIER_STANCE.mouth);
    const facing=new Vector3(Math.sin(this.strikeYaw),0,-Math.cos(this.strikeYaw));
    const grip=getHandWeapon(this.loadout);
    const color=this.chainIndex===2?0xffb96e:grip.tint;
    const broad=this.blessed('sweep');
    let first=this.swingWindow.hit.size===0;
    const profile=broad?{...this.strikeProfile,arc:this.strikeProfile.arc*1.44}:this.strikeProfile;
    const reach=grip.reach*this.strikeProfile.reach*(broad?1.38:1);
    const strikeNode=this.field.ray(origin,facing,this.world.physics.cast(origin,facing,reach).distance);
    if(from===0&&strikeNode)this.field.touch(strikeNode.point,weaponPhase(grip),this.elapsed);
    drawHand(HAND_FORMS[grip.id].style,origin,this.strikeYaw,profile,reach,color,this.riposte.dash||this.chainIndex===2,
      this.arenaInk.stroke,from,to,grip.id,this.courier.tool.spec.id===grip.id?toolTip(this.courier):undefined);
    const style=HAND_FORMS[grip.id].style;
    if(from===0&&this.riposte.dash&&style==='impact'){this.skillImpact('pressure',22,this.position);this.ring(this.position,2.8,grip.tint,.32);}
    let remaining=grip.cleave+(broad?2:0)-this.swingWindow.hit.size;
    for(const enemy of this.enemies){
      if(enemy.hp<=0||this.swingWindow.hit.has(enemy))continue;
      const target=this.aimPoint(enemy);
      if(isGuardian(enemy.kind))target.copy(enemy.position).addScaledVector(UP,1.2);
      const delta=target.clone().sub(origin);
      const distance=delta.length();
      const boss=isGuardian(enemy.kind);
      const hitRadius=boss?Math.max(.75,4.3-reach):.18;
      const contact=sweepHit(profile,delta.z*facing.x-delta.x*facing.z,delta.dot(facing),delta.y,reach,hitRadius,from,to);
      if(!contact)continue;
      if(this.world.physics.cast(origin,delta.normalize(),distance-.18).collider)continue;
      if(remaining--<=0)break;
      this.swingWindow.hit.add(enemy);
      weaponContact(grip.id,target,facing,grip.tint,this.chainIndex===2,this.arenaInk.stroke);
      this.field.touch(target,weaponPhase(grip),this.elapsed);
      const wasCold=enemy.slow>0;
      if(this.riposte.dash){
        if(style==='pulse')this.skillImpact('conduit',22,target,enemy);
        if(style==='thrust')enemy.flinch=Math.max(enemy.flinch,.43);
        if(style==='crescent')enemy.slow=Math.max(enemy.slow,1.05);
      }
      const mark=enemy.primer;enemy.primer=undefined;
      if(this.riposte.dash&&(!mark||mark.until<this.elapsed)&&this.blessed('etching')){
        enemy.primer={phase:weaponPhase(grip),until:this.elapsed+4};
        drawPrimer(weaponPhase(grip),target,(a,b,c,w,l)=>this.trail(a,b,c,w*.55,l*.68));
      }
      if(mark&&mark.until>=this.elapsed){
        const reaction=MARKS[mark.phase];
        if(this.riposte.dash&&this.blessed('palimpsest')){this.skillImpact('pressure',44,target);this.resonance('palimpsest',target);}
        drawPrimer(mark.phase,target,(a,b,c,w,l)=>this.trail(a,b,c,w,l));
        this.skillImpact(reaction.effect,reaction.amount*(this.riposte.perfect?1.5:1),target,reaction.effect==='conduit'?enemy:undefined);
        this.floatLabel(reaction.name,'supply',target);this.audio.play('impact');
      }
      const amount=grip.power*(this.ambushUntil>=this.elapsed?1.85:1)*(enemy.kind==='heavy'?1.24:1)*(this.installed.includes('damage')?1.30:1)
        *(this.clock<this.overdriveUntil?1.22:1)*this.strikeProfile.force*contact.power;
      if(grip.form==='heavy')enemy.flinch=Math.max(enemy.flinch,.23);
      if(grip.form==='frost')enemy.slow=Math.max(enemy.slow,1.34);
      if(grip.form==='pull')this.skillImpact('draw',2.65,target,enemy);
      if(grip.form==='shock')this.skillImpact('conduit',amount*.35,target,enemy);
      const impulse=facing.clone().multiplyScalar(contact.forward).addScaledVector(new Vector3(-facing.z,0,facing.x),contact.side);
      this.damageEnemy(enemy,this.adjustDamage(enemy,amount,false,true),target,false,impulse,true,false,true);
      if(!boss)enemy.flinch=Math.max(enemy.flinch,contact.stagger);
      this.ambushUntil=-1;
      if(this.blessed('relay'))this.relayUntil=this.elapsed+3;
      if(first){
        first=false;this.signature(grip.id,target,enemy);
        if(this.blessed('ember')){
          this.field.touch(target,'fire',this.elapsed);this.skillImpact('pressure',16,target);
        }
      }
      // 扫到的第一个目标可能仍然温热；整次挥击允许后续冷目标触发一次汽化。
      if(!this.swingWindow.vaporized&&wasCold&&this.blessed('steam')){
        this.swingWindow.vaporized=true;this.skillImpact('pressure',76,target);this.burst(target,0xb1f1f4,35,.64);this.resonance('steam',target);
      }
    }
  }

  /** 定位机体中心用于轻吸附，弱点仍由实际射线决定。 */
  private aimPoint(enemy:Enemy):Vector3 {
    return enemy.position.clone().addScaledVector(UP,enemy.kind==='drone'?0:isGuardian(enemy.kind)?GUARDIANS[enemy.kind].height*.55:enemy.kind==='heavy'?1.20:.91);
  }

  /** 指针只在目标轮廓附近辅助，键盘瞄准只在前方短距离内辅助。 */
  private findAimTarget():Enemy|null {
    const origin=this.position.clone().addScaledVector(UP,COURIER_STANCE.muzzle);
    const motion=this.touch.movement(this.keys,this.camera.heading);
    const forward=motion.lengthSq()>.01?motion:new Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw));
    let best=Infinity;
    let target:Enemy|null=null;
    for(const enemy of this.enemies){
      if(enemy.hp<=0)continue;
      const point=this.aimPoint(enemy);
      const line=point.clone().sub(origin);
      const distance=line.length();
      if(distance>23*(this.blessed('reach')?1.45:1)||distance<.32)continue;
      let score:number;
      if(this.pointer){
        const projected=projectHud(this.camera,point);
        if(!projected.shown)continue;
        score=Math.hypot((projected.x/100-this.pointer.x)*this.camera.aspect,projected.y/100-this.pointer.y);
        if(score>(isGuardian(enemy.kind)?.095:.053))continue;
      }else{
        const alignment=forward.dot(line.clone().setY(0).normalize());
        const assist=this.touch.firing||this.touch.striking||this.touch.pressed.has('fire')||this.touch.pressed.has('melee');
        if(assist){
          const p=projectHud(this.camera,point);
          if(!p.shown||p.x<0||p.x>100||p.y<0||p.y>100)continue;
        }
        if(distance>13*(this.blessed('reach')?1.45:1)||(!assist&&alignment<.79))continue;
        score=assist?distance+(1-alignment)*.8:(1-alignment)*8+distance*.065;
      }
      if(score>=best||this.world.physics.cast(origin,line.normalize(),distance-.16).collider)continue;
      best=score;target=enemy;
    }
    return target;
  }

  /** 对每颗弹丸单独判定装甲和弱点，再合并同一发的反馈。 */
  private adjustDamage(enemy:Enemy,damage:number,critical:boolean,breakArmor:boolean):number {
    if(enemy.kind==='heavy'&&!breakArmor&&!critical)return damage*.7;
    if(isGuardian(enemy.kind)){
      const exposed=this.guardianExposed(enemy);
      return damage*(critical?(exposed?2.5:1.45):(exposed?1:.71));
    }
    return critical?damage*1.63:damage;
  }

  /** 将合并后的伤害应用于机体，仅为每个目标创建一次反馈。 */
  private damageEnemy(enemy:Enemy,damage:number,point:Vector3,critical:boolean,direction:Vector3,breakArmor:boolean,chain=true,melee=false):boolean {
    if(enemy.hp<=0)return false;
    if(this.dashHits){
      const spent=this.dashHits.get(enemy.id)??0;
      damage=dashImpact(damage,enemy.max,spent);
      if(damage<=0)return false;
      this.dashHits.set(enemy.id,spent+damage);
    }
    this.stats.damage+=Math.min(enemy.hp,damage);
    enemy.hp-=damage;
    const defeated=enemy.hp<=0;
    const strong=critical||breakArmor||melee;
    const impact:Impact=defeated?'break':critical?'crit':strong?'heavy':'hit';
    enemy.flash=strong?.15:.085;enemy.tracked=this.clock+1.5;
    enemy.flinch=Math.max(enemy.flinch,strong?.12:.04);
    if(!isGuardian(enemy.kind)){
      if(melee&&enemy.plan){enemy.plan=null;enemy.intent=0;enemy.attack=Math.max(enemy.attack,.46);}
      const force=(melee?direction.length():breakArmor?4.9:critical?3.0:1.65)*(enemy.kind==='heavy'?.61:1);
      enemy.knocked.addScaledVector(direction.clone().setY(0).normalize(),force);
    }
    const tint=critical||this.installed.includes('damage')?0xffbd63:melee?0xa8ffdc:0xffedd3;
    const heavyCut=melee&&this.chainIndex===2;
    const pause=heavyCut?1.62:melee||defeated?1.18:critical?.81:breakArmor?.56:.24;
    if(strong||defeated){
      this.contactLight.position.copy(point);
      this.contactLight.color.setHex(tint);
      this.contactLight.intensity=defeated?24:heavyCut?20:13;
    }
    if(pause&&this.settings.hitPause>0){
      this.pauseUntil=Math.max(this.pauseUntil,this.clock+Math.min(.085,this.settings.hitPause/1000*pause));
    }
    if(this.hit<=.10||impact!=='hit')this.impact=impact;
    this.hit=Math.max(this.hit,strong||defeated?.29:.18);
    this.bump=Math.min(3.1,this.bump+(defeated?1.45:strong?.96:.17));
    this.floatLabel(String(Math.round(damage)),impact,point);
    this.audio.play(defeated?'shatter':critical?'critical':strong?'impact':'hit');
    this.burst(point,tint,strong?Math.max(14,this.settings.particles*1.5):Math.max(7,this.settings.particles*.65),strong?.35:.24);
    if(strong||defeated)this.ring(enemy.position,enemy.kind==='boss'?3.3:defeated?1.38:1.02,tint,.24);
    if(!this.resolvingSkill)this.dischargePrepared(point);
    this.emitSkill(melee?'melee':critical?'critical':'hit',point,enemy);
    if(critical&&!melee)this.emitSkill('hit',point,enemy);
    let arced=false;
    if(chain&&this.installed.includes('arc')){
      const others=this.enemies.filter(candidate=>candidate!==enemy&&candidate.hp>0&&candidate.position.distanceTo(enemy.position)<6)
        .sort((left,right)=>left.position.distanceToSquared(enemy.position)-right.position.distanceToSquared(enemy.position));
      for(const other of others){
        const there=this.aimPoint(other);
        const direct=there.clone().sub(point);
        if(this.world.physics.cast(point,direct.clone().normalize(),direct.length()-.12).collider)continue;
        const mid=point.clone().lerp(there,.48).add(new Vector3(.20,.44,-.15));
        this.trail(point,mid,0x92f5e3,.086,.19);this.trail(mid,there,0x92f5e3,.086,.19);
        this.damageEnemy(other,28,there,false,direct.normalize(),true,false);
        arced=true;break;
      }
    }
    if(defeated){
      const bounty=claimReward(this.ledger,enemy.bounty,enemy.kind==='boss'?'boss':isGuardian(enemy.kind)?'guardian':enemy.kind==='heavy'?'heavy':'normal');
      if(bounty){
        storeLedger(this.ledger);
        this.floatLabel((isGuardian(enemy.kind)?'金签  ':'')+'+'+bounty+' DC','supply',point.clone().addScaledVector(UP,.66));
        if(this.blessed('siphon'))this.hp=Math.min(this.maxHp,this.hp+4);
      }
      this.stats.kills++;this.emitSkill('kill',point,enemy);this.earnCaps(enemy.kind==='boss'?17:isGuardian(enemy.kind)?4:1);
      const center=enemy.position.clone().addScaledVector(UP,enemy.kind==='drone'?0:enemy.kind==='boss'?2.4:.8);
      this.burst(center,0xe38953,enemy.kind==='boss'?95:21,enemy.kind==='boss'?1.45:.58);
      this.burst(center,0x7a8c75,enemy.kind==='boss'?75:15,.7);
      if(enemy.kind==='boss'){
        this.audio.play('blast');
        this.bump+=1.7;
        this.notify('第零号留样停止复制，母液保冷舱即将解锁',9);
        for(const active of this.enemies) if(active!==enemy) active.hp=0;
        for(const hazard of this.hazards) this.world.scene.remove(hazard.mesh);
        for(const projectile of this.projectiles) this.world.scene.remove(projectile.mesh);
        this.hazards.length=0;this.projectiles.length=0;
      }else{
        const recovered=recoverShells(this.reserve[1],enemy.kind);
        this.reserve[1]+=recovered;
        if(recovered>0)this.floatLabel('+'+recovered+' 炮弹','supply',center.clone().addScaledVector(UP,.64));
        if(this.random()<.29){
          const kind=enemy.kind==='heavy'?'heal':enemy.kind==='drone'?'battery':this.random()<.6?'shield':'speed';
          this.drop(enemy.position,kind);
        }
      }
    }
    return arced;
  }

  /** 为持续跨帧的数值反馈分配稳定标识。 */
  private floatLabel(value:string,tone:Notice['tone'],position:Vector3):void {
    this.numbers.push({id:++this.nextNotice,value,tone,position:position.clone(),age:0});
  }

  /** 热浪和地裂可以破坏射线可达的箱桶，保留其开路、连爆与击毁反馈。 */
  private reactTerrain(reaction:Reaction,center:Vector3):void{
    this.audio.play(reaction.major?'blast':reaction.motif==='arc'?'critical':'impact');
    if(reaction.motif!=='fault'&&!reaction.phases.includes('fire'))return;
    const previous=this.resolvingSkill;this.resolvingSkill=true;
    try{
      for(const entry of this.world.breakables){
        if(entry.hp<=0)continue;
        const target=entry.collider.bounds.getCenter(new Vector3()),delta=target.sub(center),distance=delta.length();
        const damage=fieldDamage(reaction,distance);if(!damage)continue;
        const blocker=this.world.physics.cast(center,delta.normalize(),Math.max(0,distance-.05)).collider;
        if(!blocker||blocker===entry.collider)this.breakItem(entry,damage);
      }
    }finally{this.resolvingSkill=previous;}
  }

  /** 触发可破坏路障和虚构压力容器的游戏内效果。 */
  private breakItem(entry:(typeof this.world.breakables)[number],damage:number):void {
    if(entry.hp<=0) return;
    entry.hp-=damage;
    if(entry.hp>0) return;
    this.world.physics.enable(entry.collider,false);
    entry.mesh.visible=false;
    const origin=entry.mesh.position.clone().addScaledVector(UP,.77);
    this.burst(origin,entry.kind==='barrel'?0xf39a54:0xaa8a63,entry.kind==='barrel'?34:16,.67);
    if(entry.kind==='barrel'){
      this.audio.play('blast');this.bump+=.45;
      this.ring(origin,4.2,0xf5a16a,.28);
      for(const enemy of this.enemies){
        const direction=enemy.position.clone().sub(origin);
        const distance=direction.length();
        if(distance<4.2&&enemy.hp>0&&!this.world.physics.cast(origin,direction.clone().normalize(),Math.max(0,distance-.16)).collider) this.damageEnemy(enemy,66*(1-distance/5.2),enemy.position.clone().addScaledVector(UP,1),false,direction.normalize(),true,false);
      }
    }
  }

  /** 启动战区、依次部署波次，并在完成时呈现三选一。 */
  private updateEncounter(dt:number):void {
    const zone=ZONES[this.stage]!;
    const station=this.survey.stations[this.stage]!;
    if(this.survey.inside){
      if(this.survey.inside==='field'&&!station.frontClear&&!this.enemies.some(enemy=>enemy.hp>0)){
        station.frontClear=true;this.refreshRoom();this.audio.play('shutter');this.save();
        this.notify('前线已清 · 通往'+roomName(this.stage,'arena')+'的路已打开',3);
      }
      if(this.survey.inside==='watch'&&!station.watch&&!this.enemies.some(enemy=>enemy.hp>0)){
        station.watch=true;this.refreshRoom();this.audio.play('shutter');this.save();
        this.notify(station.relay?'双路接通 · '+roomName(this.stage,vaultParent(this.cells))+'发现暗门':'警戒解除 · 分流井已开放',3.2);
      }
      return;
    }
    if(!station.frontClear&&!this.cleared)return;
    if(!this.started&&Math.abs(this.position.x-zone.position[0])<(this.stage===WRECK_STAGE?12:16)&&Math.abs(this.position.z-zone.position[2])<8.7){
      this.started=true;this.delay=.95;if(!station.visited.includes('arena'))station.visited.push('arena');
      if(!this.visitedZones.has(this.stage)){
        this.visitedZones.add(this.stage);this.stats.discoveries++;
      }
      this.notify(zone.clan+'　'+COLONIES[this.stage].tell,4.6);
      this.audio.play('signal');
    }
    if(!this.started||this.cleared||this.enemies.some(enemy=>enemy.hp>0)) return;
    this.delay-=dt;
    if(this.delay>0) return;
    if(this.wave<zone.waves.length){
      const spawn=SPAWNS[this.stage]!;
      const wave=zone.waves[this.wave]!;
      const offset=Math.floor(this.random()*spawn.length);
      wave.forEach((kind,index)=>this.spawnEnemy(kind,spawn[(index+offset)%spawn.length]!,[this.stage,this.wave,index].join('/')));
      this.wave++;
      if(this.stage===REACTOR_STAGE)this.cameraShot('boss',new Vector3(...zone.position),'第零号留样 / 解封',2.25);
      this.delay=1.4;
      this.notify(this.stage===REACTOR_STAGE?'第零号留样正在解冻':zone.clan+'　'+this.wave+' / '+zone.waves.length,2.45);
    }else{
      this.cleared=true;if(this.journey&&!this.journey.cleared.includes(this.stage))this.journey.cleared.push(this.stage);this.save();this.audio.play('pickup');
      this.notify('样本已解锁　靠近'+zone.material+' 按 F 收集',5);
    }
  }

  /** 在战区合法点位部署敌人。 */
  private spawnEnemy(kind:EnemyKind,point:Point,bounty=''):void {
    const model=createThreat(kind,this.stage);
    const position=new Vector3(...point);
    if(kind==='drone') position.y=2.3;
    if(!this.survey.inside&&kind!=='boss'&&position.distanceTo(this.position)<4.4){
      for(const p of SPAWNS[this.stage]!){
        const alternative=new Vector3(...p);
        if(alternative.distanceTo(this.position)>6&&!this.enemies.some(enemy=>enemy.position.distanceTo(alternative)<1.6)){
          position.x=alternative.x;position.z=alternative.z;break;
        }
      }
    }
    const max=surfaceHealth(kind,this.stage,this.ledger.run?.grade??this.settings.difficulty);
    const shadow=actorShadow(kind==='boss'?2.7:isGuardian(kind)?1.40:kind==='heavy'?.75:.53);
    const enemy:Enemy={bounty,id:++this.nextEnemy,kind,model,position,shadow,hp:max,max,attack:kind==='boss'?1.85:.65+this.random()*1.6,intent:0,
      plan:null,exposed:0,rush:0,rushHit:false,flash:0,flinch:0,time:this.random()*4,phase:1,path:[],replan:0,knocked:new Vector3(),charge:new Vector3(),pattern:0,slow:0};
    model.root.position.copy(position);
    model.root.updateMatrixWorld(true);
    this.enemies.push(enemy);
    this.world.scene.add(model.root,shadow);
    this.burst(position.clone().addScaledVector(UP,kind==='drone'?0:.35),0xbedbcc,isGuardian(kind)?24:8,.42);
    if(kind!=='boss'&&isGuardian(kind)){
      this.cameraShot('boss',position,(speciesFor(this.stage,kind).name),1.9);
      this.audio.play('warn');
    }
  }

  /** 根据机型追踪、绕行、蓄力、攻击和表现。 */
  private updateEnemy(enemy:Enemy,dt:number):void {
    if(enemy.hp<=0) return;
    enemy.flinch=Math.max(0,enemy.flinch-dt);enemy.slow=Math.max(0,enemy.slow-dt);
    if(enemy.flinch===0) enemy.time+=dt;
    enemy.attack-=dt;enemy.flash=Math.max(0,enemy.flash-dt);
    const {position,model,kind}=enemy;
    const oldX=position.x,oldZ=position.z;
    const target=this.position.clone().addScaledVector(UP,COURIER_STANCE.center);
    const delta=target.clone().sub(position);
    const planar=delta.clone();planar.y=0;
    const distance=planar.length();
    planar.normalize();
    model.root.rotation.y=Math.atan2(planar.x,planar.z);
    const boss=isGuardian(kind),fly=kind==='drone';
    const muzzle=position.clone().addScaledVector(UP,fly?0:boss?GUARDIANS[kind].weakY:kind==='heavy'?1.53:.95);
    const sight=target.clone().sub(muzzle);
    const blocked=Boolean(this.world.physics.cast(muzzle,sight.clone().normalize(),sight.length()-.17,.045).collider);
    enemy.phase=boss?bossPhase(enemy.hp,enemy.max):1;enemy.exposed=Math.max(0,enemy.exposed-dt);
    if(enemy.rush>0){
      const travel=Math.min(enemy.rush,dt*(boss?11.4:9.6)),before=position.clone();
      this.world.physics.move(position,enemy.charge.x*travel,enemy.charge.z*travel,boss?.82:.40,1.35,0);
      enemy.rush=before.distanceTo(position)<travel*.64?0:Math.max(0,enemy.rush-travel);
      if(!enemy.rushHit&&distance<(boss?1.68:1.08)&&Math.abs(this.position.y-position.y)<1.5){
        enemy.rushHit=true;this.damagePlayer(boss?16:10);
      }
    }else if(!enemy.plan){
      // 巡行敌每轮首次出招后压近；游击和重装维持各自的射距。
      const pressing=kind==='can'&&enemy.pattern%3===1;
      const preferred=boss?8:kind==='heavy'?5:fly?8:7;
      if(blocked&&enemy.replan<=0){enemy.path=this.world.physics.path(position,this.position);enemy.replan=1.04;}
      enemy.replan-=dt;
      if(enemy.path[0]&&position.clone().setY(0).distanceTo(enemy.path[0])<.71)enemy.path.shift();
      const route=blocked&&enemy.path[0]?enemy.path[0].clone().sub(position).setY(0).normalize():planar.clone();
      const strafe=new Vector3(planar.z,0,-planar.x),stride=boss?1.25:fly?3.1:kind==='heavy'?1.83:2.53;
      route.multiplyScalar(pressing||blocked||distance>preferred+1?stride:distance<preferred-2.5&&!boss?-stride*.53:0);
      if(!blocked&&!pressing)route.addScaledVector(strafe,Math.sin(enemy.time*.85+enemy.id)*(fly?1.62:.55));
      if(enemy.slow>0||enemy.flinch>0)route.multiplyScalar(.40);
      if(fly)position.y+=(2.05+Math.sin(enemy.time*2.1)*.29+this.position.y*.38-position.y)*dt*3.4;
      this.world.physics.move(position,route.x*dt,route.z*dt,boss?.75:.37,fly?.50:1.4,0);
    }
    if(enemy.knocked.lengthSq()>.002){
      this.world.physics.move(position,enemy.knocked.x*dt,enemy.knocked.z*dt,boss?.76:.37,1.25,0);
      enemy.knocked.multiplyScalar(Math.exp(-dt*8));
    }
    if(!fly)position.y+=(this.world.physics.floor(position.x,position.z,position.y+.29,.26)-position.y)*Math.min(1,dt*12);
    if(this.survey.inside==='watch'||this.survey.inside==='field'||this.started&&!this.cleared)this.conduct(enemy,dt,muzzle,target,distance,blocked);
    model.posture?.(enemy.time,Math.hypot(position.x-oldX,position.z-oldZ)/Math.max(.001,dt),Math.min(1,Math.max(0,enemy.intent)*1.6),enemy.flinch);
    model.root.position.copy(position);
    model.body.position.y=enemy.flash>0?Math.sin(enemy.flash*147)*Math.min(.13,enemy.flash):0;
    model.body.rotation.z=enemy.flinch>.035?Math.sin(enemy.flinch*21)*.14:0;
    model.setFlash(enemy.flash>0);
    model.mark?.(enemy.primer&&enemy.primer.until>=this.elapsed?MARKS[enemy.primer.phase].color:null);
    for(const lamp of model.lamps){
      const material=lamp.material as MeshBasicMaterial;
      material.color.setHex(enemy.flash>0?0xfffbe4:enemy.intent>0?0xffd985:COLONIES[this.stage].signal);
    }
    enemy.shadow.position.set(position.x,(kind==='drone'?this.world.physics.floor(position.x,position.z,position.y-.19,.15):position.y)+.024,position.z);
    model.root.updateMatrixWorld(true);
  }

  /** 锁定位置后一次绘出节拍表；每个子攻击仅在自己的时刻触发。 */
  private conduct(enemy:Enemy,dt:number,muzzle:Vector3,target:Vector3,distance:number,blocked:boolean):void{
    const species=speciesFor(this.stage,enemy.kind),hue=COLONIES[this.stage].signal;
    if(!enemy.plan){
      if(enemy.attack>0||enemy.rush>0||enemy.flinch>.02||blocked||distance>17)return;
      const sequence=enemy.pattern++, health=enemy.hp/enemy.max;
      const plan=prepareAttack(species,sequence,health,muzzle,target);
      enemy.plan=rankAttack(plan,surfaceClass(enemy.kind),this.ledger.run?.grade??this.settings.difficulty,
        sequence,health,muzzle,target,this.velocity);
      if(plan.tier===2||isGuardian(enemy.kind))this.floatLabel(plan.move.name,'supply',muzzle);
      this.audio.signal(this.stage,plan.tier);
      for(const beat of plan.beats){
        const duration=plan.windup+beat.delay;
        /** 印纹跟随已裁剪的实际预警，敌人被打断时撤销。 */
        const forecast=(end:Vector3):void=>{
          if(isGuardian(enemy.kind))this.arenaInk.forecast(18+this.stage,{...beat,end},hue,()=>plan.elapsed/duration,()=>enemy.hp>0&&enemy.plan===plan,carriesEmblem(plan.beats,beat));
        };
        if(beat.type==='pool'){
          const mesh=pixelPool(beat.end,beat.width,hue);
          mesh.position.y=this.world.physics.floor(beat.end.x,beat.end.z,beat.end.y+.22,.10)+.065;
          forecast(beat.end.clone().setY(mesh.position.y));
          mesh.userData.tell=plan;mesh.userData.owner=enemy;this.addEffect(mesh,duration);
        }else{
          const ray=beat.end.clone().sub(beat.start),length=ray.length(),dir=ray.normalize();
          const end=beat.start.clone().addScaledVector(dir,this.world.physics.cast(beat.start,dir,length,beat.type==='bolt'?beat.width:.065,true).distance);
          forecast(end);
          const ground=beat.start.clone().setY(enemy.position.y*(enemy.kind==='drone'?0:1)+.09);
          const mesh=pixelLane(ground,end,beat.width,hue,beat.type==='bolt');mesh.position.y=ground.y;
          mesh.userData.tell=plan;mesh.userData.owner=enemy;this.addEffect(mesh,duration);
        }
      }
    }
    const plan=enemy.plan;plan.elapsed+=dt;enemy.intent=Math.max(0,plan.windup-plan.elapsed);
    while(plan.cursor<plan.beats.length&&plan.elapsed>=plan.windup+plan.beats[plan.cursor].delay){
      this.playBeat(enemy,plan,plan.beats[plan.cursor++],hue);
    }
    if(plan.cursor>=plan.beats.length){
      enemy.plan=null;enemy.intent=0;enemy.attack=plan.rest;enemy.exposed=plan.tier===2?1.48:plan.tier===1?.84:.40;
    }
  }

  /** 子弹、瞬发线、落点或冲刺与预警共用锁定坐标，并尊重掩体。 */
  private playBeat(enemy:Enemy,plan:Telegraph,beat:Beat,hue:number):void{
    const dir=beat.end.clone().sub(beat.start),len=dir.length();dir.normalize();
    if(isGuardian(enemy.kind)){
      const end=beat.type==='pool'?beat.end.clone().setY(this.world.physics.floor(beat.end.x,beat.end.z,beat.end.y+.22,.1)+.02):
        beat.start.clone().addScaledVector(dir,this.world.physics.cast(beat.start,dir,len,beat.type==='bolt'?beat.width:.065,true).distance);
      this.arenaInk.release(18+this.stage,{...beat,end},hue,carriesEmblem(plan.beats,beat));
    }
    if(beat.type==='pool'){
      const los=beat.end.clone().sub(beat.start);
      if(!this.world.physics.cast(beat.start,los.clone().normalize(),Math.max(0,los.length()-.23)).collider)
        this.spawnHazard(beat.end,beat.width,.035,plan.damage,hue);
    }else if(beat.type==='rush'){
      enemy.charge.copy(dir).setY(0).normalize();enemy.rush=len;enemy.rushHit=false;
    }else if(beat.type==='bolt'){
      this.enemyShot(beat.start,dir,plan.speed,plan.damage,false,len,beat.width);
    }else{
      const travel=this.world.physics.cast(beat.start,dir,len,.065,true).distance;
      this.trail(beat.start,beat.start.clone().addScaledVector(dir,travel),hue,beat.width,.18);
      if(this.world.physics.hitsCourier(this.position,this.faceYaw,beat.start,dir,travel,beat.width,this.slideTime>0)){
        if(beat.type==='hook'&&this.dashTimer<=0)this.world.physics.moveCourier(this.position,-dir.x*1.22,-dir.z*1.22,this.faceYaw,COURIER_STANCE.height,0);
        this.damagePlayer(plan.damage);
      }
    }
  }

  /** 首领在收招后露出弱点，绝招的破绽最长。 */
  private guardianExposed(enemy:Enemy):boolean{return enemy.exposed>0;}

  /** 发射带真实路径与掩体碰撞的可见机械弹。 */
  private enemyShot(origin:Vector3,direction:Vector3,speed:number,damage:number,pull=false,range=18,radius=.16):void {
    if(this.projectiles.length>=90) return;
    const mesh=pixelBolt([0,1,3,11,10,14,16,5][this.stage]);
    mesh.position.copy(origin);mesh.scale.set(radius*.50,.14,radius*.66);
    mesh.quaternion.setFromUnitVectors(FORWARD,direction);
    this.world.scene.add(mesh);
    this.projectiles.push({mesh,velocity:direction.clone().multiplyScalar(speed),life:range/speed,radius,damage,pull});
  }

  /** 移动敌方弹幕并验证移动路径上的碰撞。 */
  private updateProjectiles(dt:number):void {
    for(let i=this.projectiles.length-1;i>=0;i--){
      const projectile=this.projectiles[i]!;
      const delta=projectile.velocity.length()*Math.min(projectile.life,dt);
      const direction=projectile.velocity.clone().normalize();
      const start=projectile.mesh.position;
      const wall=this.world.physics.cast(start,direction,delta,projectile.radius,true);
      const hits=(!wall.collider||wall.distance>0)&&this.world.physics.hitsCourier(this.position,this.faceYaw,start,direction,Math.min(delta,wall.distance),projectile.radius,this.slideTime>0);
      projectile.life-=dt;
      if(hits){
        if(projectile.pull&&this.dashTimer<=0)this.world.physics.moveCourier(this.position,-direction.x*.75,-direction.z*.75,this.faceYaw,COURIER_STANCE.height,0);
        this.damagePlayer(projectile.damage);projectile.life=0;
      }
      if(wall.collider){this.burst(start,0xbca584,2,.15);projectile.life=0;}
      if(projectile.life<=0){
        this.world.scene.remove(projectile.mesh);this.projectiles.splice(i,1);
      }else start.addScaledVector(direction,delta);
    }
  }

  /** 将预警环放到地面，延时后结算压力浪。 */
  private spawnHazard(point:Vector3,radius:number,timer:number,damage:number,hue:number=COLONIES[this.stage].signal,pulses=1):void {
    const mesh=pixelPool(point,radius,hue);
    mesh.position.y=this.world.physics.floor(point.x,point.z,point.y+.24,.14)+.07;
    this.world.scene.add(mesh);
    this.hazards.push({mesh,radius,timer,damage,hue,pulses});
  }

  /** 结算预警结束后的范围伤害，可以跳过地面冲击。 */
  private updateHazards(dt:number):void {
    for(let i=this.hazards.length-1;i>=0;i--){
      const hazard=this.hazards[i]!;
      hazard.timer-=dt;
      (hazard.mesh.material as MeshBasicMaterial).opacity=.43+Math.abs(Math.sin(hazard.timer*14))*.5;
      if(hazard.timer>0) continue;
      const point=hazard.mesh.position;
      if(Math.hypot(this.position.x-point.x,this.position.z-point.z)<hazard.radius&&Math.abs(this.position.y-point.y)<1.25) this.damagePlayer(hazard.damage);
      this.ring(point,hazard.radius*1.32,hazard.hue,.39);
      this.burst(point,hazard.hue,30,.57);
      this.audio.play('blast');this.bump+=.46;
      if(--hazard.pulses>0){hazard.timer=.64;continue;}
      this.world.scene.remove(hazard.mesh);(hazard.mesh.material as MeshBasicMaterial).dispose();
      this.hazards.splice(i,1);
    }
  }

  /** 应用护盾吸收、冲刺免伤和死亡流程。 */
  private damagePlayer(amount:number,bodyContact=false):boolean {
    if(this.mode!=='play')return false;
    if(this.dashTimer>0){
      if(this.counter.graze(this.elapsed)){
        if(this.blessed('returnStep')){this.skillImpact('frost',1.4,this.position);drawPrimer('water',this.position,(a,b,c,w,l)=>this.trail(a,b,c,w,l));}
        this.floatLabel('擦身回响','supply',this.position);this.ring(this.position,1.38,0xfcd67f,.32);this.audio.play('chamber');this.notify('擦身回响 · 2.6 秒内开火或反击',2.6);}
      return false;
    }
    if(this.elapsed-this.prevDamage<.19)return false;
    this.prevDamage=this.elapsed;
    const damage=amount*DIFFICULTY[this.ledger.run?.grade??this.settings.difficulty]*(this.blessed('shell')?.78:1);
    const {shieldLoss:absorption,healthLoss}=absorbImpact(damage,this.shield,bodyContact);
    this.shield-=absorption;this.hp=Math.max(0,this.hp-healthLoss);
    this.hurt=.40;this.bump+=.8;
    if(this.hp>0)this.emitSkill('hurt',this.position);
    this.audio.play(absorption>=damage?'shield':'damage');
    if(this.hp<=0){
      this.stats.deaths++;
      endRun(this.ledger);restartExpedition();this.checkpoint=null;
      this.installed=[];this.skills={known:[],active:[],credits:0};this.loadout=restoreLoadout();this.caps=0;
      this.audio.play('dead');
      this.journey=undefined;this.setMode('dead');
    }
    return true;
  }

  /** 在战场中生成四色的消耗品。 */
  private drop(position:Vector3,kind:Drop['kind']):void {
    const mesh=new Group();
    const hue={heal:0xd96366,shield:0x78bacc,speed:0xe6bc64,battery:0x9ad29a}[kind];
    piece(mesh,hue,[0,0,0],[.30,.48,.30],'cylinder');
    piece(mesh,0xeece9c,[0,.264,0],[.32,.055,.32],'cylinder');
    piece(mesh,0xf1debd,[0,-.157,0],[.32,.065,.32],'cylinder');
    piece(mesh,hue,[0,.025,.151],[.23,.21,.06],'box',true);
    const origin=position.clone().setY(.52);
    mesh.position.copy(origin);
    this.world.scene.add(mesh);this.drops.push({mesh,origin,kind});
  }

  /** 处理安全区补给、可探索记录及最终关机操作。 */
  private interact():void {
    if(this.survey.inside){this.useRoom();return;}
    if(this.atHatch()){this.enterRoom('entry');return;}
    if(this.coreOff&&this.position.distanceTo(new Vector3(...SYNTHESIS_BAY))<2.9){
      this.cameraShot('shaft',new Vector3(...SYNTHESIS_BAY),'复原可乐 / 电网点火',1.65);
      this.audio.play('upgrade');this.setMode('transit');return;
    }
    if(this.cleared&&!this.coreOff&&!this.materials.includes(ZONES[this.stage].specimen)&&this.position.distanceTo(new Vector3(...ZONES[this.stage].sample))<2.65){
      this.secureRegion();return;
    }
    if(this.position.z>64&&Math.hypot(this.position.x+5.2,this.position.z-74)<7.15){
      this.hp=this.maxHp;this.shield=this.maxShield;this.soda=2;this.refill();this.reloadTimer=0;
      this.audio.play('pickup');this.notify('补给站 · 生命、护盾、备弹和汽水已补满');
      return;
    }
    if(this.cacheNearby()){
      this.cacheFound=true;
      this.earnCaps(12);this.skills.credits+=1;this.emitSkill('secure',this.position);this.soda=Math.min(3,this.soda+1);
      this.stats.discoveries++;
      if(this.checkpoint){
        this.checkpoint={...this.checkpoint,caps:this.checkpoint.caps+12,
          earned:(this.checkpoint.earned??this.checkpoint.caps)+12,
          stats:{...this.checkpoint.stats,discoveries:this.checkpoint.stats.discoveries+1},
          cacheFound:true,routeRevision:2,skills:{...restoreSkills(this.checkpoint.skills),credits:(this.checkpoint.skills?.credits??0)+1}};
        try{localStorage.setItem(ISLAND_CHECKPOINT_KEY,JSON.stringify(this.checkpoint));}
        catch{ /* 本轮仍记录开盖状态。 */ }
      }
      this.cacheState();this.audio.play('upgrade');
      this.burst(new Vector3(...WRECK_CACHE).addScaledVector(UP,.58),0xffd886,21,.40);
      this.notify('沉船货箱 · 12 瓶盖与一瓶汽水',5);
      return;
    }
    if(this.workshopNear()){
      this.setMode('workshop');this.audio.play('pickup');
      return;
    }

  }

  /** 清区时储存的进攻效果会在下一次直接命中时释放一次。 */
  private dischargePrepared(point:Vector3):void {
    const ready=this.skills.ready??[];
    if(!ready.length)return;
    this.skills.ready=[];
    for(const id of ready){
      const item=this.skills.active.includes(id)?skillSpec(id):undefined;
      if(!item||item.effect!=='pressure'&&item.effect!=='conduit'&&item.effect!=='frost'&&item.effect!=='draw')continue;
      const phase=CIRCUIT_PHASE[item.effect];if(phase)this.field.touch(point,phase,this.elapsed);
      const heading=circuitYaw(item.trigger,this.courier.root.rotation.y,this.position,point);
      const arcs:ArcSegment[]=[];
      const contact=this.skillImpact(item.effect,item.amount,point,undefined,item.trigger,heading,arcs);
      this.circuitTheatre.play(item,this.position,heading,point,contact,
          item.effect==='pressure'||item.effect==='frost'?this.world.physics.floor(point.x,point.z,point.y+.1,.05):this.position.y,arcs);
      this.skillPulse={name:item.name,until:this.clock+1.12};
    }
  }

  /** 仅计算当前装配技能，来源造成的额外伤害不会再套娃触发。 */
  private emitSkill(trigger:Trigger,point:Vector3,enemy?:Enemy):void{
    if(this.resolvingSkill||!this.skills.active.length)return;
    const heading=circuitYaw(trigger,this.courier.root.rotation.y,this.position,point,this.dashDir);
    const effects=this.skills.active.map(skillSpec).filter(skill=>skill?.trigger===trigger);
    if(!effects.length)return;
    this.resolvingSkill=true;
    try{
      for(const skill of effects){
        if(!skill||(this.skillClock.get(skill.id)??0)>this.clock)continue;
        this.skillClock.set(skill.id,this.clock+skill.cooldown);
        if(waitsForContact(skill)){
          this.skills.ready=Array.from(new Set([...(this.skills.ready??[]),skill.id]));
          continue;
        }
        const phase=CIRCUIT_PHASE[skill.effect];if(phase)this.field.touch(point,phase,this.elapsed);
        let contact:Vector3|undefined;const arcs:ArcSegment[]=[];
        switch(skill.effect){
          case 'shield':this.shield=Math.min(this.maxShield,this.shield+skill.amount);break;
          case 'repair':this.hp=Math.min(this.maxHp,this.hp+skill.amount);break;
          case 'overdrive':this.overdriveUntil=Math.max(this.overdriveUntil,this.clock+skill.amount);break;
          case 'stride':this.boost=Math.max(this.boost,skill.amount);break;
          case 'reserve':this.reserve[1]=Math.min(SHELL_LIMIT,this.reserve[1]+Math.round(skill.amount));break;
          case 'recycle':this.acceleratedReloadUntil=Math.max(this.acceleratedReloadUntil,this.clock+skill.amount);break;
          case 'reset':this.dashCd=Math.max(0,this.dashCd-skill.amount);break;
          default:contact=this.skillImpact(skill.effect,skill.amount,point,enemy,skill.trigger,heading,arcs);break;
        }
        this.circuitTheatre.play(skill,this.position,heading,point,contact,
          skill.effect==='pressure'||skill.effect==='frost'?this.world.physics.floor(point.x,point.z,point.y+.1,.05):this.position.y,arcs);
        this.skillPulse={name:skill.name,until:this.clock+1.12};
      }
    }finally{this.resolvingSkill=false;}
  }

  /** 对邻近且无掩体的活体应用震波、电弧、减速或牵引。 */
  private skillImpact(effect:'pressure'|'conduit'|'frost'|'draw',amount:number,point:Vector3,source?:Enemy,trigger?:Trigger,heading=this.courier.root.rotation.y,arcs?:ArcSegment[]):Vector3|undefined{
    if(effect==='conduit'&&trigger){
      const candidates=this.enemies.filter(e=>e.hp>0&&e!==source).map(target=>({target,point:this.aimPoint(target)}));
      const hits=planArc(trigger,point,heading,candidates,(a,b)=>{
        const delta=b.clone().sub(a),distance=delta.length();
        return distance<=.2||!this.world.physics.cast(a,delta.normalize(),distance-.12).collider;
      });
      const previous=this.resolvingSkill;this.resolvingSkill=true;
      try{
        for(const hit of hits){
          arcs?.push({from:hit.from.clone(),to:hit.to.clone()});
          this.damageEnemy(hit.target,amount*hit.factor,hit.to,false,hit.to.clone().sub(hit.from).normalize(),true,false);
        }
      }finally{this.resolvingSkill=previous;}
      return hits[0]?.to;
    }
    const victims=this.enemies.filter(enemy=>enemy.hp>0&&(effect==='draw'||effect==='frost'||enemy!==source))
      .filter(enemy=>{
        const delta=this.aimPoint(enemy).sub(point);
        if(trigger&&(effect==='pressure'||effect==='frost'))return insideField(trigger,delta.x,delta.y,delta.z,heading);
        return delta.lengthSq()<(effect==='conduit'?32:effect==='draw'?17:12);
      })
      .sort((a,b)=>a.position.distanceToSquared(point)-b.position.distanceToSquared(point));
    const previous=this.resolvingSkill;this.resolvingSkill=true;
    try{
      for(const target of victims){
        if(effect==='draw'&&isGuardian(target.kind))continue;
        const there=this.aimPoint(target),delta=there.clone().sub(point);
        if(delta.length()>.2&&this.world.physics.cast(point,delta.clone().normalize(),delta.length()-.12).collider)continue;
        if(effect==='frost'){target.slow=Math.max(target.slow,amount);this.burst(there,0x9bd5fc,7,.27);}
        else if(effect==='draw'){
          if(!isGuardian(target.kind))target.knocked.addScaledVector(this.position.clone().sub(target.position).setY(0).normalize(),amount*5);
          if(!trigger)this.trail(there,this.position.clone().addScaledVector(UP,COURIER_STANCE.center),0xf4d99d,.042,.10);
        }else{
          if(effect==='conduit')this.trail(point,there,0x92f5d4,.065,.14);
          this.damageEnemy(target,amount,there,false,delta.normalize(),true,false);
        }
        if(effect==='conduit'||effect==='draw')return there;
      }
      if(effect==='pressure'&&!trigger)this.ring(point,2.17,0xfbc181,.24);
    }finally{this.resolvingSkill=previous;}
  }

  /** 以细长方块连接两个三维点。 */
  private placeLine(mesh:Mesh,a:Vector3,b:Vector3,width:number):void {
    const delta=b.clone().sub(a);
    mesh.position.copy(a).lerp(b,.5);
    mesh.scale.set(width,Math.max(.011,delta.length()),width);
    mesh.quaternion.setFromUnitVectors(UP,delta.normalize());
  }

  /** 增加一段短促的方块弹道。 */
  private trail(start:Vector3,end:Vector3,color:number,width:number,life:number,owner?:Enemy):void {
    const mesh=new Mesh(BOX,new MeshBasicMaterial({color,transparent:true,opacity:.96,depthWrite:false}));
    if(owner){mesh.userData.tell=owner.plan;mesh.userData.owner=owner;}
    this.placeLine(mesh,start,end,width);
    this.addEffect(mesh,life);
  }

  /** 创建从低处扩张的像素冲击环。 */
  private ring(position:Vector3,radius:number,color:number,life:number):void {
    const mesh=new Mesh(MARK_GEOMETRY,new MeshBasicMaterial({color,transparent:true,opacity:.93,depthWrite:false}));
    mesh.rotation.x=-Math.PI/2;
    mesh.position.copy(position).setY(.065);
    mesh.scale.set(radius*.73,radius*.73,1);
    mesh.userData.expand=true;
    this.addEffect(mesh,life);
  }

  /** 将短期网格交给特效循环。 */
  private addEffect(mesh:Mesh,life:number):void {
    this.world.scene.add(mesh);
    this.effects.push({mesh,age:0,life});
  }

  /** 根据冲击大小分布共享的方块粒子。 */
  private burst(position:Vector3,color:number,count:number,life:number):void {
    for(let index=0;index<count&&this.particles.length<MAX_PARTICLES;index++){
      const direction=new Vector3(this.random()-.5,this.random()*.73+.13,this.random()-.5).multiplyScalar(4+life*3);
      this.particles.push({position:position.clone(),velocity:direction,life:life*(.58+this.random()*.52),age:0,
        size:(.04+this.random()*.092)*(1+life*.55),hex:color});
    }
  }

  /** 更新粒子、弹道、掉落及命中数字。 */
  private updateEffects(dt:number):void {
    const scene=this.world.scene;
    const color=new Color();
    this.muzzleLight.intensity*=Math.exp(-dt*35);
    for(let i=this.particles.length-1;i>=0;i--){
      const particle=this.particles[i]!;
      particle.age+=dt;
      if(particle.age>=particle.life){this.particles.splice(i,1);continue;}
      particle.velocity.y-=10*dt;
      particle.position.addScaledVector(particle.velocity,dt);
      particle.position.y=Math.max(.025,particle.position.y);
    }
    this.hitParticles.count=this.particles.length;
    for(const [i,particle] of this.particles.entries()){
      TEMP_OBJECT.position.copy(particle.position);
      TEMP_OBJECT.scale.setScalar(particle.size*Math.max(.16,1-particle.age/particle.life));
      TEMP_OBJECT.rotation.set(particle.age*3,i*.81,particle.age*5);
      TEMP_OBJECT.updateMatrix();
      this.hitParticles.setMatrixAt(i,TEMP_OBJECT.matrix);
      this.hitParticles.setColorAt(i,color.setHex(particle.hex));
    }
    this.hitParticles.instanceMatrix.needsUpdate=true;
    if(this.hitParticles.instanceColor) this.hitParticles.instanceColor.needsUpdate=true;
    for(let i=this.effects.length-1;i>=0;i--){
      const effect=this.effects[i]!;
      effect.age+=dt;
      const owner=effect.mesh.userData.owner as Enemy|undefined;
      if(effect.age>=effect.life||(owner&&(owner.hp<=0||owner.plan!==effect.mesh.userData.tell))){
        scene.remove(effect.mesh);(effect.mesh.material as MeshBasicMaterial).dispose();this.effects.splice(i,1);
      }else {
        if(effect.mesh.userData.expand) effect.mesh.scale.multiplyScalar(1+dt*.98);
        (effect.mesh.material as MeshBasicMaterial).opacity=owner?(.70+.28*Math.pow(Math.sin(effect.age*13),2)):Math.max(.05,1-effect.age/effect.life);
      }
    }
    for(let i=this.drops.length-1;i>=0;i--){
      const drop=this.drops[i]!;
      drop.mesh.rotation.y+=dt*2;
      drop.mesh.position.y=drop.origin.y+Math.sin(this.elapsed*2.9)*.13;
      if(drop.origin.distanceTo(this.position)>1.55) continue;
      switch(drop.kind){
        case 'heal': this.hp=Math.min(this.maxHp,this.hp+30);this.notify('草莓汽水 · 生命 +30');break;
        case 'shield': this.shield=Math.min(this.maxShield,this.shield+25);this.notify('蓝莓汽水 · 护盾 +25');break;
        case 'speed': this.boost=5.5;this.notify('闪电汽水 · 移动加速');break;
        case 'battery': this.grappleCd=0;this.dashCd=0;this.reserve[1]=Math.min(SHELL_LIMIT,this.reserve[1]+5);this.notify('能源电池 · 技能充满、备弹补充');break;
      }
      this.audio.play('pickup');scene.remove(drop.mesh);this.drops.splice(i,1);
    }
    for(let i=this.numbers.length-1;i>=0;i--){
      const number=this.numbers[i]!;
      number.age+=dt;number.position.y+=dt*.86;
      if(number.age>.76) this.numbers.splice(i,1);
    }
  }

  /** 货箱在船面上，陆地上无法领取。 */
  private cacheNearby():boolean{
    return this.stage>=WRECK_STAGE&&!this.cacheFound&&this.position.y>1.2
      &&this.position.distanceTo(new Vector3(...WRECK_CACHE))<1.78;
  }

  /** 按存档恢复盖子和定位光，避免反复刷新取得额外资源。 */
  private cacheState():void{
    this.world.wreckCache.lid.rotation.x=this.cacheFound?-1.15:0;
    this.world.wreckCache.lamp.intensity=this.cacheFound?0:2.6;
  }

  /** 维修台需要清区通电，已开战时保持通道安全并显示目标。 */
  private workshopNear():boolean {
    return !this.started&&this.world.workshops.some(bench=>bench.visible&&bench.position.distanceTo(this.position)<2.35);
  }

  /** 计算当前可交互对象提示。 */
  private interactionPrompt():string {
    if(this.survey.inside)return this.roomPrompt();
    if(this.atHatch())return '进入'+roomName(this.stage,'entry');
    if(this.coreOff&&this.position.distanceTo(new Vector3(...SYNTHESIS_BAY))<2.9)return '调制失落可乐';
    if(this.cleared&&!this.coreOff&&!this.materials.includes(ZONES[this.stage].specimen)&&this.position.distanceTo(new Vector3(...ZONES[this.stage].sample))<2.65)return '封存'+ZONES[this.stage].material;
    if(this.position.z>64&&Math.hypot(this.position.x+5.2,this.position.z-74)<7.15) return '补给站';
    if(this.cacheNearby())return '打开沉船货箱';
    if(this.workshopNear())return '维修台 · 兑换芯片';
    return '';
  }

  /** 每站只需修复或清警一线，双线完成才会显露暗库。 */
  private get accessOpen():boolean{
    const site=this.survey.stations[this.stage]!;return site.frontClear||this.coreOff;
  }

  /** 切换地表站点，把舱口和实物门向同步到当前种子。 */
  private syncStation():void{
    this.cells=roomCells(this.ledger.run?.seed??0,this.stage);
    const site=this.survey.stations[this.stage]!;
    if(!site.visited.includes('entry'))site.visited.push('entry');
    this.hatch.position.set(...hatchPoint(this.stage));this.hatch.visible=!this.coreOff;
  }

  /** 地表交战过程封住舱口，避免把地表敌人带到房间实例。 */
  private atHatch():boolean{
    return !this.coreOff&&(!this.started||this.cleared)&&this.position.distanceTo(this.hatch.position)<2.3;
  }

  /** 使用与地图相同的边集合查询当前房间的实际出口。 */
  private activeDoors(){return this.survey.inside?roomDoors(this.survey.inside,this.survey.stations[this.stage]!,this.cells):[];}

  /** 角色、灯与弹道随场景切换，室外与室内各用自己的碰撞和深度缓冲。 */
  private switchRoomScene(inside:boolean):void{
    if(inside)this.chambers??=new Chambers();
    const target=inside?this.chambers!.scene:this.shoreScene;
    this.rounds.clear();this.sealEffects.clear();this.circuitTheatre.clear();this.arenaInk.clear();
    for(const items of [this.effects,this.projectiles,this.hazards,this.drops]){
      for(const item of items){
        this.world.scene.remove(item.mesh);
        if(item.mesh instanceof Mesh&&!item.mesh.userData.sharedShot)item.mesh.material.dispose();
      }
      items.length=0;
    }
    for(const enemy of this.enemies)this.world.scene.remove(enemy.model.root,enemy.shadow);
    this.enemies.length=0;this.particles.length=0;this.hitParticles.count=0;this.numbers.length=0;
    this.doorEcho=null;this.world.scene=target;this.world.physics=inside?this.chambers!.physics:this.shorePhysics;
    target.add(this.splatMist.mesh,this.sealEffects.mesh,this.circuitTheatre.mesh,this.arenaInk.mesh,this.courier.root,this.shadow,this.hitParticles,this.muzzleLight,this.contactLight,this.pathLight,this.courseLamp,this.rope);
    this.shot=null;this.aimedEnemy=null;this.hook=null;this.selectedHook=null;this.rope.visible=false;
    this.velocity.set(0,0,0);this.slideTime=0;this.dashTimer=0;this.cuttingToGame=true;this.field.clear();
  }

  /** 由来门一侧落地，避免按一次交互键连续穿过两扇门。 */
  private enterRoom(id:RoomId,from:RoomId|null=null):void{
    this.switchRoomScene(true);
    this.survey.inside=id;
    const site=this.survey.stations[this.stage]!;
    if(!site.visited.includes(id))site.visited.push(id);
    const to=this.cells[id],last=from?this.cells[from]:to;
    this.position.set(CHAMBER_X+(last[0]-to[0])*4.45,0,(last[1]-to[1])*4.45);
    if(!from&&(id==='relay'||id==='vault'||id==='camp'))this.position.z=2.18;
    this.courier.root.position.copy(this.position);this.refreshRoom();
    if(id==='watch'&&!site.watch){
      const dx=this.position.x>CHAMBER_X?-1:1,dz=this.position.z>0?-1:1;
      this.spawnEnemy('can',[CHAMBER_X+dx*3,0,dz*3],'survey/'+this.stage+'/watch/0');
      if(this.stage>1)this.spawnEnemy(this.stage%2?'heavy':'can',[CHAMBER_X-dx*3.5,0,dz*2.8],'survey/'+this.stage+'/watch/1');
    }
    if(id==='field'&&!site.frontClear){
      // 按离来门的距离挑选无掩体的落点，避免贴脸出生。
      const positions=([-4.6,0,4.6].flatMap(x=>[-4.6,0,4.6].map(z=>new Vector3(CHAMBER_X+x,0,z))))
        .filter(p=>!this.world.physics.blocked(p.x,p.z,0,.62,1.7))
        .sort((a,b)=>b.distanceToSquared(this.position)-a.distanceToSquared(this.position));
      const patrol:readonly EnemyKind[]=FIELD_PATROLS[this.stage];
      patrol.forEach((kind,i)=>this.spawnEnemy(kind,positions[i].toArray() as Point,'survey/'+this.stage+'/front/'+i));
    }
    this.audio.play('shutter');this.notify(roomName(this.stage,id),1.4);this.save();
  }

  /** 刷新已知门灯、封锁的闸板和双线完成后的暗门。 */
  private refreshRoom():void{
    if(this.survey.inside)this.chambers!.show(this.survey.inside,this.stage,this.activeDoors(),this.survey.stations[this.stage]!);
  }

  /** 从舱内返回地表，从前线出口抵达守卫战场。 */
  private leaveRoom(arena:boolean):void{
    this.switchRoomScene(false);this.survey.inside=null;
    this.position.set(...(arena?ZONES[this.stage]!.position:hatchPoint(this.stage)));
    this.courier.root.position.copy(this.position);
    const site=this.survey.stations[this.stage]!;
    if(arena&&!site.visited.includes('arena'))site.visited.push('arena');
    this.audio.play('shutter');this.save();
  }

  /** 室内中枢与边缘门槛分开交互，仓库奖励落盘后不可重复领取。 */
  private useRoom():void{
    const id=this.survey.inside!,site=this.survey.stations[this.stage]!;
    if(id==='watch'&&!site.watch||id==='field'&&!site.frontClear)return;
    const door=nearestDoor(this.position.x,this.position.z,this.activeDoors());
    if(door){
      if(!door.open){this.notify(door.to==='arena'?'先清除前线驻防':'先修复维修线或解除警戒',2);return;}
      if(door.to==='arena')this.leaveRoom(true);else this.enterRoom(door.to,id);
      return;
    }
    if(Math.hypot(this.position.x-CHAMBER_X,this.position.z)>2.55)return;
    if(id==='entry'){this.leaveRoom(false);return;}
    if(id==='relay'&&!site.relay){
      site.relay=true;this.shield=Math.min(this.maxShield,this.shield+20);this.refreshRoom();
      this.notify(site.watch?'双路接通 · '+roomName(this.stage,vaultParent(this.cells))+'发现暗门':'维修回路接通 · 护盾 +20',3);
    }else if(id==='camp'&&!site.supplied){
      site.supplied=true;this.hp=Math.min(this.maxHp,this.hp+30);this.reserve[1]=Math.min(SHELL_LIMIT,this.reserve[1]+8);
      this.notify('补给已领取 · 再次交互打开武器维修台',3);
    }else if(id==='camp'){
      this.setMode('workshop');this.audio.play('pickup');return;
    }else if(id==='vault'&&!site.looted){
      site.looted=true;this.earnCaps(8);this.skills.credits++;this.stats.discoveries++;
      this.notify('回收暗库 · 8 瓶盖与 1 技能点',3);
    }else return;
    this.audio.play('pickup');this.ring(this.position,2,0x99dec3,.5);this.save();
  }

  /** 当前交互提示只披露已测得的出口和眼前的装置。 */
  private roomPrompt():string{
    const id=this.survey.inside!,site=this.survey.stations[this.stage]!;
    if(id==='watch'&&!site.watch||id==='field'&&!site.frontClear)return '';
    const d=nearestDoor(this.position.x,this.position.z,this.activeDoors());
    if(d)return d.open?'前往'+roomName(this.stage,d.to):'闸门未通电';
    if(Math.hypot(this.position.x-CHAMBER_X,this.position.z)>2.55)return '';
    if(id==='entry')return '返回站点入口';
    if(id==='relay'&&!site.relay)return '转动阀轮 · 接通维修回路';
    if(id==='camp')return site.supplied?'维修台 · 兑换武器':'领取补给 · 启用维修台';
    if(id==='vault'&&!site.looted)return '开启暗库';
    return '';
  }

  /** 引导优先指向可达的本室机关或实体门，不穿越迷雾抄近路。 */
  private surveyDestination():{point:Point;label:string}{
    const id=this.survey.inside,site=this.survey.stations[this.stage]!;
    if(!id&&this.journey&&this.materials.includes(ZONES[this.stage].specimen)&&!this.coreOff)return {point:hatchPoint(this.stage),label:'已封存 · M 群岛航图'};
    if(!id)return !this.accessOpen?{point:hatchPoint(this.stage),label:'分区入口 · F 进入'}:islandDestination(this.stage,this.position.z,this.cleared,this.coreOff);
    if(id==='relay'&&!site.relay||id==='vault'&&!site.looted)return {point:[CHAMBER_X,0,0],label:id==='relay'?'维修阀轮':'暗库补给'};
    if(id==='camp'&&!site.supplied)return {point:[CHAMBER_X,0,0],label:'野外补给与武器维修台'};
    if(id==='watch'&&!site.watch||id==='field'&&!site.frontClear){const enemy=this.enemies.find(e=>e.hp>0);return {point:enemy?.position.toArray() as Point??[CHAMBER_X,0,0],label:'清除警戒'};}
    const doors=this.activeDoors();
    const to=id==='vault'?vaultParent(this.cells):id==='entry'?(site.relay?'relay':site.watch?'watch':'relay'):id==='split'?'field':id==='field'?'arena':'split';
    const door=doors.find(d=>d.to===to&&d.open)??doors.find(d=>d.open)!;
    return {point:doorPoint(door.dx,door.dz),label:roomName(this.stage,door.to)};
  }

  /** 提供 HUD 所需的只读状态，避免内部实体进入 React。 */
  private publish():void {
    const zone=ZONES[this.stage]!;
    const destination=this.surveyDestination();
    const target=new Vector3(...destination.point);target.y=1.08;
    const projected=projectHud(this.camera,target);
    const dx=projected.x-50,dy=projected.y-50;
    const travel=Math.max(1,Math.abs(dx)/34,Math.abs(dy)/31);
    const guide={x:50+dx/travel,y:50+dy/travel,angle:Math.atan2(dy,dx),offscreen:travel>1||!projected.shown,
      meters:Math.round(Math.hypot(target.x-this.position.x,target.z-this.position.z)),label:destination.label,destination:destination.point};
    const boss=this.enemies.find(enemy=>isGuardian(enemy.kind)&&enemy.hp>0);
    const title=this.survey.inside?roomName(this.stage,this.survey.inside):!this.accessOpen?'探索站点入口':this.coreOff?'调制失落可乐':this.journey&&this.materials.includes(zone.specimen)?'已封存 · M 群岛航图':this.cleared?'回收'+zone.material:this.started?'夺回'+zone.material:'前往'+zone.name;
    const shot=this.shot&&this.clock-this.shot.start<this.shot.duration?this.shot:null;
    const dissolve=this.mode==='transit'&&shot?Math.min(1,Math.max(0,(this.clock-shot.start)/shot.duration*1.7-.7)):0;
    this.onSnapshot({journey:this.mode==='menu'?this.checkpoint?.journey:this.journey,canTravel:this.canTravel,outfit:currentOutfit(this.courier),survey:this.survey,surveySeed:this.ledger.run?.seed??0,ledger:this.ledger,dispatchTime:this.attractTime,
      materials:this.mode==='menu'?this.checkpoint?.materials??[]:this.materials,secured:this.cleared,complete:this.mode==='menu'?Boolean(this.checkpoint?.complete):this.complete,footprints:this.footprints,mode:this.mode,hp:Math.ceil(this.hp),maxHp:this.maxHp,shield:Math.ceil(this.shield),maxShield:this.maxShield,
      stage:this.mode==='menu'&&this.checkpoint?this.checkpoint.stage:this.stage,wave:this.wave,totalWaves:zone.waves.length,remaining:this.enemies.filter(enemy=>enemy.hp>0).length,
      started:this.started,seconds:this.elapsed,weapon:this.weapon,ammo:this.ammo[this.weapon],reserve:this.reserve[this.weapon],
      reload:this.reloadTimer,reloadProgress:this.reloadTimer>0?1-this.reloadTimer/this.reloadDuration:0,
      melee:this.meleeCooldown,action:this.meleePose>0?this.strikeProfile.name:'',impact:this.impact,targeted:this.aimedEnemy!==null,
      recentUpgrade:this.clock<this.upgradeUntil?this.recentUpgrade:null,dash:this.dashCd/this.dashMax,grapple:this.grappleCd/1.1,grappleReady:this.selectedHook!==null,
      field:this.survey.inside?null:this.field.readout(this.camera,this.position,this.elapsed),kick:this.recoil.rise,hit:this.hit,hurt:this.hurt,caps:this.caps,soda:this.soda,title,
      toast:this.toastTime>this.clock?this.toast:'',prompt:this.interactionPrompt(),target:projected,guide,coreOff:this.coreOff,shot:shot?.name??'',dissolve,
      x:this.position.x,z:this.position.z,yaw:this.yaw,stats:{...this.stats},
      enemies:this.enemies.filter(enemy=>enemy.hp>0).map(enemy=>({x:enemy.position.x,z:enemy.position.z,kind:enemy.kind})),
      boss:boss&&isGuardian(boss.kind)?{name:THREAT_LABELS[surfaceClass(boss.kind)]+' · '+speciesFor(this.stage,boss.kind).name,hp:boss.hp,max:boss.max,phase:boss.phase,
        exposed:this.guardianExposed(boss),tells:boss.plan?.move.name??(boss.exposed>0?'核心开启':'')}:null,
      installed:this.mode==='menu'&&this.checkpoint?this.checkpoint.upgrades:this.installed,
      loadout:this.mode==='menu'?this.checkpoint?.loadout??this.loadout:this.loadout,
      skills:this.mode==='menu'?this.checkpoint?.skills??this.skills:this.skills,skillPulse:this.clock<this.skillPulse.until?this.skillPulse.name:'',fps:Math.round(this.fps),drawCalls:this.pixel.drawCalls,
      injured:this.enemies.flatMap(enemy=>{
        if(enemy.hp<=0||isGuardian(enemy.kind)||(enemy!==this.aimedEnemy&&(enemy.tracked??0)<=this.clock))return [];
        const center=enemy.position.clone().addScaledVector(UP,enemy.kind==='drone'?.60:enemy.kind==='heavy'?2.5:1.65);
        const projected=projectHud(this.camera,center);
        return projected.shown?[{key:enemy.id,x:projected.x,y:projected.y,fraction:enemy.hp/enemy.max,rank:THREAT_LABELS[surfaceClass(enemy.kind)]}]:[];
      }),
      splatCount:this.splat?.count??0,nearestHooks:this.selectedHook?projectHud(this.camera,this.selectedHook):null,
      numbers:this.numbers.flatMap(number=>{
        const projected=projectHud(this.camera,number.position);
        return projected.shown?[{key:String(number.id),value:number.value,tone:number.tone,x:projected.x,y:projected.y,opacity:Math.min(1,(.76-number.age)*2.2)}]:[];
      }),
      canContinue:this.checkpoint!==null,tactical:this.zoom.factor>1,
    });
  }

  /** 只读的世界坐标与等轴屏幕投影，用于浏览器验收。 */
  inspect(){
    return {outfit:currentOutfit(this.courier),survey:this.survey,doors:this.activeDoors(),zoom:this.viewZoom,heroRatio:this.courier.root.scale.x/COURIER_SCALE,elevation:-Math.asin(this.camera.ray({x:.5,y:.5}).direction.y)*180/Math.PI,renderSize:[this.pixel.width,this.pixel.height],stage:this.stage,secured:this.cleared,materials:[...this.materials],complete:this.complete,intactProps:this.world.breakables.filter(entry=>entry.hp>0).length,field:this.field.inspect(this.camera),recoil:this.recoil.rise,bite:inspectGrip(this.courier),position:this.position.toArray(),yaw:this.yaw,pitch:this.pitch,scanVisible:this.splat?.mesh.visible??false,postalSplats:this.postalLandmarks.map(({mesh,count})=>({visible:mesh.visible,count})),
      camera:this.camera.position.toArray(),closedGates:this.world.gates.map(gate=>gate.collider.enabled),projection:this.camera.projectionMatrix.elements[15],
      actors:this.enemies.filter(enemy=>enemy.hp>0).map(enemy=>{
        const at=enemy.position.clone().addScaledVector(UP,isGuardian(enemy.kind)?GUARDIANS[enemy.kind].weakY:enemy.kind==='drone'?0:enemy.kind==='heavy'?1.64:1.02);
        return {kind:enemy.kind,hp:enemy.hp,point:at.toArray(),screen:projectHud(this.camera,at)};
      }),
      hooks:this.world.hooks.map(point=>({point:point.toArray(),screen:projectHud(this.camera,point)})),
    };
  }
}
