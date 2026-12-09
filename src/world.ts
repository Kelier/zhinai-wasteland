import { chartShoreline } from './island/coastline';
import { Group, Mesh, MeshBasicMaterial, PointLight, RingGeometry, Scene, Vector3 } from './native';
import { islandHalfWidth, Physics,type Collider } from './physics';
import { BOX_FORM,DistrictBuilder,paint,piece,randomFrom } from './island/builder';
import { buildCoast,installHooks } from './island/districts';
import { Habitat } from './island/habitat';
import { buildWasteland } from './island/wasteland';
import { CoastalWeather } from './island/weather';
import { ISLAND_GATES, LAB_GATE, SYNTHESIS_BAY, WRECK_CACHE, WORKSHOP_POINTS } from './expedition';
import { ZONES,type Point } from './rules';
import scanCollision from './assets/fountain-collision.json';

export { paint,piece,randomFrom };
export const BOX=BOX_FORM;
export const COLORS={
  dark:0x1c2c36,ocean:0x426c70,green:0x77945d,sand:0xd8c39a,orange:0xf39a35,red:0xd85d4d,
  teal:0x4d8580,mint:0xa0ead7,cream:0xeee0ba,rust:0xa4543e,gray:0x617171,slate:0x344c4b,
} as const;

interface InteractiveBody { mesh:Group;collider:Collider; }
interface Gate extends InteractiveBody {signal:PointLight; indicator:Mesh;}
interface Destructible extends InteractiveBody {hp:number;initialHp:number;kind:'barrel'|'crate';}
interface Shuttle extends InteractiveBody {base:Vector3;axis:'x'|'y';size:Point;}
export interface World {
  scene:Scene;physics:Physics;hooks:Vector3[];gates:Gate[];breakables:Destructible[];
  shuttles:Shuttle[];habitat:Habitat;weather:CoastalWeather;relays:Group[];rangeTarget:Group;workshops:Group[];wreckCache:{body:Group;lid:Group;lamp:PointLight};shaft:{platform:Group;lamp:PointLight;circuits:Group[]};
}

/** 以同一处岛屿维护视觉场景、关卡代理和所有道具的身份。 */
export function createWorld():World{
  const scene=new Scene(),physics=new Physics(),art=new DistrictBuilder(scene,physics);
  const coast=chartShoreline(),weather=new CoastalWeather(scene,coast);
  buildCoast(art,coast);buildWasteland(art);
  const habitat=new Habitat(art);
  const hooks=installHooks(art).map(at=>new Vector3(...at));
  for(const [x,z,h] of scanCollision)physics.add([x-12,h/2,z-19],[.98,h,.98],'scan');
  const shuttles=[buildShuttle(art,[6.1,.32,-40],[3.2,.42,3.4],'y'),buildShuttle(art,[5.8,1.05,-72],[2.4,2.1,1.5],'x')];
  const drums=[[4,44],[-7,35],[3,2],[-3,-30],[6,-40],[-5,-73],[3,-66]];
  const crates=[[-4,58],[6,44],[-3,33],[7,10],[-6,-36],[5,-45],[-7,-67]];
  const breakables=[...drums.map(([x,z])=>buildBreakable(art,x,z,'barrel')),...crates.map(([x,z])=>buildBreakable(art,x,z,'crate'))];
  const gates=ISLAND_GATES.map((z,index)=>buildGate(art,z,index===LAB_GATE));
  const shaft=buildShaft(art);
  const wreckCache=buildWreckCache(art);
  const workshops=WORKSHOP_POINTS.map((point,index)=>buildWorkshop(art,point,index));
  const relays=ZONES.map(zone=>buildRelay(art,zone.sample[0],zone.sample[2],Number.parseInt(zone.color.slice(1),16)));
  const rangeTarget=new Group();rangeTarget.position.set(3.5,0,65);
  piece(rangeTarget,0x657373,[0,.63,0],[.13,1.27,.19]);
  piece(rangeTarget,0x9a805e,[0,1.36,0],[.88,.86,.19]);
  piece(rangeTarget,0x364c4a,[0,1.36,.114],[.60,.60,.07]);
  piece(rangeTarget,0xfab775,[0,1.36,.17],[.26,.26,.055],'box',true);scene.add(rangeTarget);
  art.commit();
  return {scene,physics,hooks,gates,breakables,shuttles,habitat,weather,relays,rangeTarget,workshops,wreckCache,shaft};
}

/** 同时创建升降台顶面及可随动的物理边界。 */
function buildShuttle(art:DistrictBuilder,position:Point,size:Point,axis:Shuttle['axis']):Shuttle{
  const mesh=new Group();mesh.position.set(...position);
  piece(mesh,0x586b72,[0,0,0],size);
  piece(mesh,0xba9861,[0,size[1]/2,0],[size[0]+.055,.074,size[2]+.055]);
  art.scene.add(mesh);
  return {mesh,collider:art.physics.add(position,size),base:new Vector3(...position),axis,size};
}

/** 每套可破坏道具带全新的视觉组和可关闭的代理。 */
function buildBreakable(art:DistrictBuilder,x:number,z:number,kind:Destructible['kind']):Destructible{
  const mesh=new Group(),barrel=kind==='barrel';
  const size:Point=barrel?[.89,1.2,.88]:[1.55,1.2,1.14];
  const mat=barrel?0x966054:0x806754;
  mesh.position.set(x,0,z);piece(mesh,mat,[0,.6,0],size,barrel?'cylinder':'box');
  for(const y of [.21,.95])
    piece(mesh,barrel?0x485c5d:0x9e8966,[0,y,0],[size[0]+.072,.16,size[2]+.07],barrel?'cylinder':'box');
  if(barrel)piece(mesh,0xffb571,[0,1.22,0],[.31,.12,.30],'cylinder',true);
  art.scene.add(mesh);
  const hp=barrel?25:48;
  return {mesh,kind,hp,initialHp:hp,collider:art.physics.add([x,.6,z],size,'breakable')};
}

/** 动态闸门与常驻门框共享空间轮廓，开启后不再挡子弹。 */
function buildGate(art:DistrictBuilder,z:number,terminal:boolean):Gate{
  const mesh=new Group();mesh.position.set(0,0,z);
  const half=terminal?2.15:8.7;
  const coast=terminal?13.8:islandHalfWidth(z)+1.2;
  const width=coast-half;
  for(const side of [-1,1]){
    const center=side*(half+width*.5);
    // 护栏用细杆表示，保留高位封锁体以限制跳跃和钩索。
    art.physics.add([center,4.4,z],[width,8.8,1.3]);
    art.block(0x394d55,[center,.66,z],[width,1.32,1.3],1);
    art.block(0x687a70,[center,1.34,z],[width,.15,1.39],1);
    if(!terminal){
      art.block(0x536d66,[center,2.81,z],[width,.12,.17],1);
      art.block(0x677b70,[center,2.04,z],[width,.081,.12],1);
      for(let offset=1.4;offset<width;offset+=3.0){
        const x=side*(half+offset);
        art.block(0x5e746f,[x,2.04,z],[.16,1.67,.24],1);
        if(Math.floor(offset/3)%2===0){
          art.block(0x817b54,[x,1.66,z+.13],[.11,.32,.054],4);
        }
      }
    }else art.block(0x435559,[center,2.28,z],[width,1.96,1.3],1);
    art.block(0x536973,[side*half,3.26,z],[.37,6.52,1.06],1);
    art.block(0x8b7860,[side*half,5.75,z],[.54,.33,1.09],4);
  }
  art.block(0x627379,[0,5.94,z],[half*2+.46,.42,.96],1);
  for(let x=-half+.48,i=0;x<half;x+=.95,i++){
    piece(mesh,i%2===0?0x536771:0x617278,[x,2.46,0],[.94,4.92,.58]);
    piece(mesh,0x989073,[x,1.24,.31],[.63,.079,.049]);
  }
  const lightHousing=new Group();lightHousing.position.set(0,5.62,z+.43);
  const indicator=piece(lightHousing,0xff6b46,[0,0,0],[1.16,.16,.21],'box',true);
  const signal=new PointLight(0xff714f,6.5,9,2);signal.position.set(0,-.31,.37);
  lightHousing.add(signal);art.scene.add(lightHousing);
  const collider=art.physics.add([0,2.46,z],[half*2,5.12,.65],'gate');
  mesh.visible=false;art.physics.enable(collider,false);art.scene.add(mesh);
  return {mesh,collider,signal,indicator};
}

/** 在反应堆背墙前安装实际可步入的升降平台。 */
function buildShaft(art:DistrictBuilder):World['shaft']{
  const shaft=new Group();shaft.position.set(...SYNTHESIS_BAY);
  const platform=new Group();shaft.add(platform);
  piece(platform,0x3b5555,[0,.09,0],[3.15,.18,3.15],'cylinder');
  const rim=new Mesh(new RingGeometry(1.37,1.49,24),new MeshBasicMaterial({color:0x74d9b2,emissive:0x176d5a}));
  rim.rotation.x=-Math.PI/2;rim.position.y=.188;platform.add(rim);
  for(const x of [-1.44,1.44]){
    piece(shaft,0x536b65,[x,1.45,-.32],[.24,2.9,.21]);
    piece(shaft,0xa0ebbc,[x,1.71,-.18],[.14,.95,.07],'box',true);
  }
  const light=new PointLight(0x86f3b5,0,8.7,2);light.position.set(0,2.55,.3);shaft.add(light);
  art.scene.add(shaft);
  for(const side of [-1,1]){
    piece(shaft,0xb4c1b8,[side*2.1,1.25,-1.3],[1.01,2.5,1.01],'cylinder');
    for(const y of [.24,1.25,2.43])piece(shaft,0x91775e,[side*2.1,y,-1.3],[1.12,.14,1.12],'cylinder');
    piece(shaft,0xa5cdab,[side*1.56,2.33,-1.3],[1.12,.17,.17]);
  }
  art.sign('SYNTHESIS','WORLDLAB / COLA GRID',[0,2.92,SYNTHESIS_BAY[2]-1],3.4,'#9cdce4');
  const circuits:Group[]=[];
  for(let j=0;j<8;j++){
    const conduit=new Group();conduit.position.set(0,0,SYNTHESIS_BAY[2]+.96+j*.66);
    for(const side of [-1,1]){
      piece(conduit,0xffd885,[side*1.18,.15,0],[.145,.095,.61],'box',true);
      if(j%2===0)piece(conduit,0xf4b27b,[side*1.58,.19,0],[.73,.12,.12],'box',true);
    }
    conduit.visible=false;art.scene.add(conduit);circuits.push(conduit);
  }
  return {platform,lamp:light,circuits};
}

/** 船上有可开合的小件舱，确认拾取时保留开盖后的外观。 */
function buildWreckCache(art:DistrictBuilder):World['wreckCache']{
  const body=new Group();body.position.set(...WRECK_CACHE);
  const lid=new Group();lid.position.set(0,.43,-.28);body.add(lid);
  piece(body,0x765d42,[0,.21,0],[.94,.42,.63]);
  for(const x of [-.29,.29])piece(body,0x8f9b75,[x,.235,.34],[.11,.40,.071]);
  piece(lid,0xaaa26d,[0,.052,.292],[1.01,.105,.65]);
  piece(lid,0xe4d38a,[0,.075,.635],[.18,.15,.078],'box',true);
  const lamp=new PointLight(0xf0d995,2.6,5);lamp.position.set(0,.76,.26);body.add(lamp);
  art.scene.add(body);
  return {body,lid,lamp};
}

/** 工作灯、工具和回收仓可在路边认出，维修台无需选择区域。 */
function buildWorkshop(art:DistrictBuilder,position:Point,index:number):Group{
  const bench=new Group();bench.position.set(...position);
  piece(bench,0x516463,[0,.46,0],[1.44,.88,.74]);
  piece(bench,0x9c835a,[0,.94,.02],[1.53,.13,.80]);
  piece(bench,0x39605a,[0,.44,.39],[.88,.43,.11]);
  piece(bench,0x63876b,[.51,1.12,0],[.27,.29,.25],'cylinder');
  piece(bench,0x9ff0b2,[.51,1.278,0],[.20,.064,.14],'box',true);
  for(const x of [-.51,.51])piece(bench,0x748975,[x,.16,.41],[.15,.45,.14]);
  const lamp=new PointLight(0x9fe6a9,4.8,5.5);lamp.position.set(.45,1.43,.45);bench.add(lamp);
  bench.rotation.y=index===1?.38:-.38;bench.visible=false;art.scene.add(bench);
  return bench;
}

/** 任务终端的琥珀色指示和刻度在靠近时仍可读。 */
function buildRelay(art:DistrictBuilder,x:number,z:number,hue:number):Group {
  const relay=new Group();relay.position.set(x,0,z);
  piece(relay,0x565d53,[0,.11,0],[.97,.20,.82],'case');
  piece(relay,0xa1977d,[0,.48,0],[.69,.62,.62],'case');
  piece(relay,0x384641,[0,.83,0],[.78,.15,.72],'case');
  piece(relay,0xa0a18b,[0,.938,0],[.55,.075,.53],'cylinder');
  piece(relay,hue,[0,.981,0],[.40,.023,.39],'cylinder',true);
  for(const x of [-.31,.31])for(const z of [-.27,.27]){
    piece(relay,0xa39772,[x,.87,z],[.065,.055,.065],'cylinder');
  }
  piece(relay,0x3b4942,[-.04,.58,.319],[.47,.24,.041],'case');
  for(let j=0;j<4;j++)piece(relay,j===0?hue:0x9ca590,[-.19+j*.095,.58,.347],[.061,.052,.023],'box',j===0);
  for(let j=0;j<4;j++)piece(relay,0x59605a,[.349,.37+j*.076,.016],[.032,.032,.35]);
  piece(relay,0x896748,[.20,.32,.326],[.075,.16,.063],'case');
  art.scene.add(relay);return relay;
}
