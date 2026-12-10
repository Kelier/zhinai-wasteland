import {fieldworks,type FieldRole} from './fieldworks';
import {SHORE_PAINT,SHORE_TILES,SHORE_LANDMARKS} from './miniature';
import {MACHINE_PARTS,machineInks} from '../decks/machinery';
import {DirectionalLight,Group,HemisphereLight,Mesh,PointLight,Scene,SurfaceMaterial} from '../native';
import {Physics,type Collider} from '../physics';
import {ZONES} from '../rules';
import {BOX_FORM,DistrictBuilder,piece} from './builder';
import {CHAMBER_X,ROOMS,doorPoint,type Door,type RoomId,type Survey} from './survey';

const SLATE=0x334750,IRON=0x55666a,BRASS=0xa18c62,PALE=0xcabe94;
const DIRECTIONS=[[1,0],[0,1],[-1,0],[0,-1]] as const;
/** 按房型装配可复用的剖面房间；墙、台阶、机关与弹道使用同一份物理层。 */
export class Chambers{
 readonly scene=new Scene();
 readonly physics=new Physics();
 private readonly floorSkin=new SurfaceMaterial({roughness:.72,metalness:.18});
 private readonly doors:Group[]=[];
 private readonly locks:Mesh[]=[];
 private readonly blanks:Group[]=[];
 private readonly furniture=new Map<RoomId,Group>();
 private readonly trim:Mesh[]=[];
 private readonly steps:Collider[]=[];
 private readonly fixtures:Collider[]=[];
 private readonly signs:Mesh[][]=[];
 private readonly lamp=new PointLight(0xeca969,10,14);
 private readonly stationProps:Group[]=[];
 private readonly fieldSets:{stage:number;role:FieldRole;root:Group;colliders:Collider[]}[]=[];
 private readonly stationBlockers:Collider[][]=[];
 constructor(){
  const scene=this.scene,art=new DistrictBuilder(scene,this.physics),x=CHAMBER_X;
  scene.background.setHex(0x172733);scene.add(new HemisphereLight(0xd7e3de,0x797771,1.06));
  const sun=new DirectionalLight(0xffe4ab,1.35);sun.position.set(-9,22,8);scene.add(sun);
  this.lamp.position.set(x-3,4,-3);scene.add(this.lamp);
  const finish=new Mesh(BOX_FORM,this.floorSkin);finish.position.set(x,.003,0);finish.scale.set(15.23,.009,15.23);scene.add(finish);
  art.block(0x1b2b34,[x,-.77,0],[16.64,1.36,16.64],2);
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const floor=(i+j)%3===0?0x59686a:(i-j)%2===0?0x657170:0x5d6d70;
   art.block(floor,[x+i*2.18,-.082,j*2.18],[2.15,.16,2.15],1);
   if((i+2*j)%3===0)art.block(0x444e50,[x+i*2.18+.34,.008,j*2.18+.83],[.83,.014,.038]);
  }
  for(const [dx,dz] of DIRECTIONS){
   const side=Boolean(dx),door=new Group();door.position.set(x+dx*7.05,0,dz*7.05);door.rotation.y=side?Math.PI/2:0;
   for(const sign of [-1,1]){
    const sx=x+dx*7.72+dz*sign*4.65,sz=dz*7.72+dx*sign*4.65;
    const h=dx+dz<0?2.0:.73;
    art.block(SLATE,[sx,h/2,sz],side?[.55,h,5.7]:[5.7,h,.55],1);
    art.block(BRASS,[sx,h+.08,sz],side?[.61,.12,5.75]:[5.75,.12,.61],4);
    for(let k=-1;k<=1;k++)art.block(IRON,[sx+dz*k*2.2,h*.53,sz+dx*k*2.2],side?[.72,h+.27,.22]:[.22,h+.27,.72],1);
    piece(door,IRON,[sign*1.56,1.26,0],[.36,2.52,.63]);
    piece(door,BRASS,[sign*1.56,2.57,0],[.53,.19,.68]);
    piece(door,0xa2e1c9,[sign*1.55,1.63,.02],[.42,.12,.70],'box',true);
   }
   const beacons=[-1,1].map(sign=>piece(door,0xc9caa2,[sign*1.56,2.74,0],[.32,.24,.4],'case',true));this.signs.push(beacons);
   piece(door,0x81948b,[0,.07,0],[3.1,.14,1.2]);
   const lock=piece(door,0xaa674e,[0,1.03,0],[2.95,1.84,.16]);this.locks.push(lock);
   const blank=new Group();blank.position.copy(door.position);blank.rotation.y=door.rotation.y;
   const height=dx+dz<0?2:.73;
   piece(blank,SLATE,[0,height/2,0],[3.65,height,.6]);piece(blank,BRASS,[0,height+.08,0],[3.69,.12,.64]);
   scene.add(blank,door);this.blanks.push(blank);this.doors.push(door);
   // 矮墙让近景可读，闭合的高位代理防止闪避和二段跳越界。
   this.physics.add([x+dx*7.87,3.5,dz*7.87],side?[.5,7,16]:[16,7,.5]);
   for(const k of [-1,1]){
    const sideX=x+dx*7.4+dz*k*4.25,sideZ=dz*7.4+dx*k*4.25;
    for(let m=0;m<4;m++){
     const h=.26+m*.095;art.block(m===3?0x8a927f:0x42565d,[sideX,h,sideZ],side?[.065,.042,1.55]:[1.55,.042,.065],1);
    }
   }
   for(let i=0;i<3;i++){
    const dist=4.25+i*.65;
    art.block(i===2?PALE:0x889b94,[x+dx*dist,.021,dz*dist],side?[.18,.035,.8+i*.22]:[.8+i*.22,.035,.18],4);
   }
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
   art.solid(IRON,[x+sx*6.72,.8,sz*6.72],[1.18,1.6,1.18],1);
   art.block(BRASS,[x+sx*6.72,1.65,sz*6.72],[1.3,.21,1.3],4);
   const marker=piece(scene,0x95afa0,[x+sx*6.72,1.83,sz*6.72],[.69,.15,.69],'case',true);this.trim.push(marker);
  }
  art.commit();
  for(const id of ROOMS){
   const g=new Group();g.position.x=x;scene.add(g);this.furniture.set(id,g);
   if(id==='relay'||id==='vault'){
    for(let i=0;i<3;i++)piece(g,i===2?0x99866b:IRON,[0,(i+1)*.09,0],[4.4-i*.64,(i+1)*.18,4.4-i*.64]);
    if(id==='relay'){
     piece(g,IRON,[0,.85,0],[1.75,.7,1.12],'case');
     piece(g,BRASS,[0,1.39,0],[.22,.58,.22],'cylinder');
     for(let i=0;i<4;i++){const bar=piece(g,0xc6a972,[0,1.62,0],[1.68,.12,.16]);bar.rotation.y=i*Math.PI/4;}
     piece(g,0x92ded5,[0,1.71,0],[.44,.15,.44],'cylinder',true);
    }else{
     piece(g,SLATE,[0,.98,0],[2.09,.95,1.57],'case');piece(g,BRASS,[0,1.49,0],[2.2,.2,1.63],'case');
     for(const at of [-.67,.67])piece(g,PALE,[at,1.17,0],[.13,.93,1.66]);
    }
   }else if(id==='split'||id==='entry'){
    piece(g,IRON,[0,.07,0],[3.8,.14,3.8],'cylinder');
    piece(g,BRASS,[0,.155,0],[3.13,.025,3.13],'cylinder');
    piece(g,SLATE,[0,.185,0],[2.86,.03,2.86],'cylinder');
    for(let i=-2;i<=2;i++)piece(g,0x80938c,[i*.38,.21,0],[.12,.04,2.16-Math.abs(i)*.26]);
   }else if(id==='watch'){
    for(const at of [-3.8,3.8])for(let i=0;i<4;i++)piece(g,0xaea079,[at,.019,(i-1.5)*1.22],[.22,.034,.78]);
   }
  }
  for(let i=0;i<3;i++)this.steps.push(this.physics.add([x,(i+1)*.09,0],[4.4-i*.64,(i+1)*.18,4.4-i*.64]));
  this.fixtures.push(this.physics.add([x,1.1,0],[1.72,1.18,1.2]),this.physics.add([x,1.06,0],[2.22,1.13,1.64]));
  this.physics.add([x-5.6,.44,-5.6],[2.36,.88,1.69]);
  for(let i=0;i<8;i++){
   const g=new Group();g.position.set(x-5.6,0,-5.6);scene.add(g);
   // 每站的角落标本分成实心剪影、金属底托和一小块信号色。
   piece(g,IRON,[0,.27,0],[2.35,.54,1.68],'case');
   const landmark=SHORE_LANDMARKS[i],ink=machineInks(landmark);
   const blockers:Collider[]=[];
   for(const part of MACHINE_PARTS[landmark]){
     piece(g,ink[part.ink],[part.at[0]*.18,.54+part.at[1]*.18,part.at[2]*.18],
       [part.size[0]*.18,part.size[1]*.18,part.size[2]*.18],'box',part.ink===2);
     const blocker=this.physics.add([x-5.6+part.at[0]*.18,.54+part.at[1]*.18,-5.6+part.at[2]*.18],[part.size[0]*.18,part.size[1]*.18,part.size[2]*.18]);
     this.physics.enable(blocker,false);blockers.push(blocker);
   }
   this.stationBlockers.push(blockers);this.stationProps.push(g);
   for(const role of ['field','camp'] as const){
    const root=new Group(),colliders:Collider[]=[];
    root.position.x=x;root.visible=false;scene.add(root);
    for(const part of fieldworks(i,role)){
      piece(root,part.color,part.at,part.size);
      if(!part.solid)continue;
      const body=this.physics.add([x+part.at[0],part.at[1],part.at[2]],part.size);
      this.physics.enable(body,false);colliders.push(body);
    }
    this.fieldSets.push({stage:i,role,root,colliders});
   }
  }
 }
 /** 只把现在可以发现的门绘入现场；密室出现前使用完整暗墙。 */
 show(room:RoomId,stage:number,doors:Door[],station:Survey):void{
  this.floorSkin.tile=SHORE_TILES[stage];this.floorSkin.color.setHex(SHORE_PAINT[stage]);
  const live=(room!=='watch'||station.watch)&&(room!=='field'||station.frontClear);
  for(const set of this.fieldSets){
    const active=set.stage===stage&&set.role===room;
    if(set.root.visible===active)continue;
    set.root.visible=active;
    for(const body of set.colliders)this.physics.enable(body,active);
  }
  this.furniture.forEach((group,key)=>{group.visible=key===room;});
  this.stationBlockers.forEach((boxes,i)=>{for(const box of boxes)this.physics.enable(box,i===stage);});
  this.stationProps.forEach((group,i)=>{group.visible=i===stage;});
  const hue=parseInt(ZONES[stage]!.color.slice(1),16);this.lamp.color.setHex(hue);
  for(const trim of this.trim)trim.material.color.setHex(hue);
  this.steps.forEach(step=>this.physics.enable(step,room==='relay'||room==='vault'));
  this.physics.enable(this.fixtures[0]!,room==='relay');this.physics.enable(this.fixtures[1]!,room==='vault');
  DIRECTIONS.forEach(([dx,dz],i)=>{
   const d=doors.find(item=>item.dx===dx&&item.dz===dz);
   this.doors[i]!.visible=Boolean(d);this.blanks[i]!.visible=!d;
   const colors={entry:0xa8bfb1,relay:0x87cdb0,watch:0xd48b6b,split:0x9cbed1,vault:0xd7b96f,arena:0xe7a86b,field:0xf09071,camp:0x90d5a2};
   for(const glow of this.signs[i]!)glow.material.color.setHex(d?colors[d.to]:0);
   this.locks[i]!.visible=Boolean(d&&(!d.open||!live));
  });
 }
}

/** 地面舱盖在站点入口随进度移动，中央留出角色落点。 */
export function createHatch():Group{
 const hatch=new Group();
 piece(hatch,SLATE,[0,.038,0],[3.26,.068,2.86],'case');
 for(const x of [-1.33,1.33]){
  piece(hatch,BRASS,[x,.09,0],[.13,.13,2.66]);
  piece(hatch,0x91dcc8,[x,.17,-.94],[.16,.10,.55],'box',true);
 }
 for(let i=-3;i<=3;i++)piece(hatch,IRON,[i*.31,.084,0],[.15,.09,2.04]);
 return hatch;
}

/** 从门外观计算提示，不会露出另一侧未探索区域的机关。 */
export function nearestDoor(x:number,z:number,doors:Door[]):Door|undefined{
 return doors.find(d=>{const [px,,pz]=doorPoint(d.dx,d.dz);return Math.hypot(x-px,z-pz)<2.15;});
}
