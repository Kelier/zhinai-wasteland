import {fitout,FLOOR_TILES,WALL_TILES} from './fitout';
import { AmbientLight, BufferAttribute, BufferGeometry, Color, DirectionalLight,FogExp2, Group,HemisphereLight,
  InstancedMesh,Mesh,MeshBasicMaterial,Object3D, PointLight,RingGeometry,Scene,SurfaceMaterial,Vector3,mergeGeometries } from '../native';
import { Physics,type Collider } from '../physics';
import { BOX,piece } from '../world';
import type { Point } from '../rules';
import { DOOR_WIDTH,ROOM_SIZE,VECTORS,roomCenter,type DeckLayout,type Direction,type Room } from './layout';

interface Gate {group:Group;proxy:Collider;}
export interface DeckSpace {
  scene:Scene;physics:Physics;batches:BufferGeometry[];gate:Gate|null;key:Group;exit:Group;
  vents:Map<number,Vector3[]>;roomAt:(x:number,z:number)=>Room|undefined;
}

const LENS_TILE=-2;
interface Batch {framing:boolean;items:BufferGeometry[];surface:SurfaceMaterial|MeshBasicMaterial;}

/** 根据房间边、开口和碰撞一次生成共享的建筑、光源与代理。 */
export function buildDeck(layout:DeckLayout):DeckSpace{
  const theme=layout.theme,scene=new Scene(),physics=new Physics();
  const batches=new Map<number,Batch>();
  const vents=new Map<number,Vector3[]>();
  const roomIndex=new Map(layout.rooms.map(room=>[`${room.x},${room.z}`,room]));
  scene.cutawayHalfSpan=ROOM_SIZE/2;
  scene.background=new Color(0x101921);
  scene.fog=new FogExp2(theme.haze,.018);
  scene.add(new HemisphereLight(0x809fcb,0x49445e,.66),new AmbientLight(theme.haze,.15));
  const sun=new DirectionalLight(0x9db9ed,.41);
  sun.position.set(-.4,1,.68);scene.add(sun);
  let gate:Gate|null=null,framing=false;

  /** 添加到按材质和纹理层合并的建筑批次。 */
  function block(center:Point,size:Point,hex:number,tile:number,solid=false,rotation=0):void{
    const batchKey=framing?tile+100:tile;
    let batch=batches.get(batchKey);
    if(!batch){
      batch={framing,items:[],surface:tile===LENS_TILE?new MeshBasicMaterial({vertexColors:true}):new SurfaceMaterial({tile,vertexColors:true,roughness:tile===1?.48:.78,metalness:tile===1?.47:.17})};
      batches.set(batchKey,batch);
    }
    const cube=BOX.clone().scale(...size).rotateY(rotation).translate(...center);
    const rgb=new Color(hex).toArray().map(channel=>tile===LENS_TILE?3.1*channel:channel),colors=new Float32Array(cube.getAttribute('position').count*3);
    for(let i=0;i<colors.length;i+=3)colors.set(rgb,i);
    cube.setAttribute('color',new BufferAttribute(colors,3));batch.items.push(cube);
    if(solid)physics.add(center,size);
  }

  /** 添加带护罩与短距离光照的维修灯。 */
  function lamp(x:number,y:number,z:number,hue:number,brightness:number,radius:number):void{
    const housing=new Group();housing.position.set(x,y,z);
    piece(housing,0x344b4d,[0,.13,0],[.65,.31,.45]);
    const material=new MeshBasicMaterial({color:hue,emissive:hue});
    const source=piece(housing,hue,[0,-.08,0],[.54,.12,.27],'box',true);
    source.material=material;
    material.emissive.setRGB(material.emissive.r*3.6,material.emissive.g*3.6,material.emissive.b*3.6);
    const bulb=new PointLight(hue,brightness,radius,2);
    bulb.position.y=-.35;housing.add(bulb);scene.add(housing);
  }

  /** 沿房间边搭出墙段以及明确可通行的门道。 */
  function wall(room:Room,dir:Direction):void{
    const [cx,cz]=roomCenter(room),[dx,dz]=VECTORS[dir],next=room.exits.get(dir);
    if(next!==undefined&&next<room.id)return;
    const adjacent=roomIndex.get(`${room.x+dx},${room.z+dz}`);
    if(next===undefined&&adjacent&&adjacent.id<room.id)return;
    const x=cx+dx*ROOM_SIZE/2,z=cz+dz*ROOM_SIZE/2;
    const height=room.meterHeight,opened=next!==undefined;
    /** 保持相同通行宽度的两端墙段。 */
    function wallPiece(offset:number,length:number):void{
      const px=x+dz*offset,pz=z+dx*offset;
      block([px,height/2,pz],dx?[.57,height,length]:[length,height,.57],theme.wall,WALL_TILES[layout.index],true);
      block([px,.69,pz],dx?[.65,.10,length]:[length,.10,.65],theme.wall,1);
      block([px,.21,pz],dx?[.69,.42,length]:[length,.42,.69],0x364348,0);
      block([px,height-.16,pz],dx?[.78,.30,length]:[length,.30,.78],0x5d6b69,3);
    }
    if(!opened){wallPiece(0,ROOM_SIZE);return;}
    const side=(ROOM_SIZE-DOOR_WIDTH)/2;
    wallPiece(-(side+DOOR_WIDTH)/2,side);wallPiece((side+DOOR_WIDTH)/2,side);
    block([x,2.98,z],dx?[.81,.56,DOOR_WIDTH+.22]:[DOOR_WIDTH+.22,.56,.81],0x728480,3,true);
    block([x,.018,z],dx?[1.48,.036,DOOR_WIDTH]:[DOOR_WIDTH,.036,1.48],0x70664c,1);
    // 门楣灯嵌在钢边两侧，过门前后都能看见发光面，长条光源在门槛处落色。
    const bossGate=next===layout.boss||room.id===layout.boss;
    const glass=bossGate?0xff7647:room.kind==='supply'?0x64efd4:theme.light;
    for(const side of [-1,1]){
      const px=x+dx*side*.424,pz=z+dz*side*.424;
      block([px,2.95,pz],dx?[.045,.092,DOOR_WIDTH-.44]:[DOOR_WIDTH-.44,.092,.045],glass,LENS_TILE);
      for(const end of [-1,1]){
        const offset=(DOOR_WIDTH*.5-.16)*end;
        block([px+dz*offset,3.09,pz+dx*offset],dx?[.045,.050,.15]:[.15,.050,.045],0xffce8e,LENS_TILE);
      }
    }
    if(room.kind==='start'||bossGate){
      const light=new PointLight(glass,4.8,5.7);light.position.set(x,2.51,z);scene.add(light);
    }
    if(bossGate){
      const group=new Group();group.position.set(x,0,z);
      piece(group,0x465950,[0,1.35,0],dx?[.47,2.7,DOOR_WIDTH]:[DOOR_WIDTH,2.7,.47]);
      for(let i=-2;i<=2;i++)piece(group,0x8d8567,[dz*i*.64,1.42,dx*i*.64],dx?[.53,2.50,.13]:[.13,2.50,.53]);
      piece(group,0xffb373,[0,1.72,0],dx?[.58,.19,.47]:[.47,.19,.58],'box',true);
      scene.add(group);
      gate={group,proxy:physics.add([x,1.36,z],dx?[.49,2.72,DOOR_WIDTH]:[DOOR_WIDTH,2.72,.49],'gate')};
    }
  }

  for(const room of layout.rooms){
    const [x,z]=roomCenter(room);
    const height=room.meterHeight;
    block([x,-.13,z],[ROOM_SIZE,.24,ROOM_SIZE],theme.floor,FLOOR_TILES[layout.index]);
    for(const sign of [-1,1]){
      block([x+sign*3.8,.016,z],[.09,.03,ROOM_SIZE],theme.wall,0);
      block([x,.019,z+sign*3.8],[ROOM_SIZE,.04,.076],theme.wall,0);
    }
    framing=true;
    for(let dir=0;dir<4;dir++)wall(room,dir as Direction);
    framing=false;
    const variant=room.props%3;
    for(const part of fitout(layout.index,room.kind,variant)){
      block([x+part.at[0],part.at[1],z+part.at[2]],part.size,part.hue,part.tile,part.solid);
    }
    const points:Vector3[]=[];
    for(const [sideX,sideZ] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      const px=x+sideX*(4.4+variant*.32),pz=z+sideZ*(4.19+variant*.42);
      const shape=(layout.index+variant+(sideX+sideZ)*2+8)%4;
      if(room.kind==='arena'){
        const radius=3.55+theme.arena%3*.56;
        const ax=x+sideX*radius,az=z+sideZ*(3.03+theme.arena%4*.61);
        if(sideX*sideZ!==(variant%2===0?1:-1)&&(theme.arena+sideX-sideZ+4)%3!==0)block([ax,.62,az],[.71+shape*.42,1.24,1.12],theme.wall,0,true);
        points.push(new Vector3(ax,0,az));
      }else if(room.kind!=='start'&&sideX*sideZ!==(variant%2===0?1:-1)){
        if(theme.architecture==='canopy'||theme.architecture==='coolant'){
          block([px,.61,pz],[1.39,1.22,1.66],theme.wall,4,true);
          block([px,1.24,pz],[1.55,.13,1.80],theme.light,3);
          for(let i=0;i<3;i++)block([px+(i-1)*.37,1.64+shape*.07,pz],[.22,.61+shape*.14,.23],theme.architecture==='canopy'?0x638356:0x6d9193,5);
        }else{
          const y=shape*.43+.47;
          block([px,y/2,pz],[1.32+shape*.21,y,1.44],theme.wall,theme.architecture==='copper'?4:0,true);
          block([px,y+.07,pz],[1.50+shape*.21,.14,1.54],0x667865,3);
        }
        points.push(new Vector3(x+sideX*2.25,0,z+sideZ*2.36));
      }
      block([x+sideX*6.37,height*.46,z+sideZ*6.37],[.39,height*.92,.39],theme.wall,3,true);
    }
    framing=true;
    if(theme.architecture==='truss'||theme.architecture==='copper'){
      for(const offset of [-5.9,5.9]){
        block([x+offset,height-.26,z],[.66,.44,ROOM_SIZE-.35],0x485b59,3);
        block([x,height-.45,z+offset],[ROOM_SIZE-.35,.28,.42],0x55645a,0);
      }
    }
    framing=false;
    if(room.kind==='arena'){
      for(let i=0;i<16;i++){
        const angle=i*Math.PI/8;
        block([x+Math.cos(angle)*4.5,.038,z+Math.sin(angle)*4.5],[.78,.065,.10],theme.light,1,false,-angle+Math.PI/2);
      }
      lamp(x,height+.38,z,theme.light,12,12);
    }else{
      const placement=variant===1?-3.0:2.9;
      lamp(x+placement,height-.25,z-3.55,theme.light,room.kind==='start'?9:6.8,8.2);
      if(room.kind==='supply'||room.kind==='key')lamp(x-2.5,2.65,z+2.85,0xa1dcbf,4.7,6);
    }
    vents.set(room.id,points);
  }

  const [spawnX,spawnZ]=roomCenter(layout.rooms[layout.start]);
  const lift=new Group();lift.position.set(spawnX,.026,spawnZ);
  piece(lift,0x3b5555,[0,0,0],[3.04,.064,3.04],'cylinder');
  const rim=new Mesh(new RingGeometry(1.37,1.49,24),new MeshBasicMaterial({color:0x74d9b2,emissive:0x176d5a}));
  rim.rotation.x=-Math.PI/2;rim.position.y=.035;lift.add(rim);scene.add(lift);
  const [keyX,keyZ]=roomCenter(layout.rooms[layout.key]);
  const key=new Group();key.position.set(keyX,.52,keyZ);
  piece(key,0x97e0be,[0,0,0],[.31,.50,.30],'box',true);
  piece(key,0xc3da8d,[.22,-.10,0],[.23,.13,.12],'box',true);
  const keyLamp=new PointLight(0xa1e6ae,2.4,4);key.add(keyLamp);scene.add(key);
  const [exitX,exitZ]=roomCenter(layout.rooms[layout.boss]);
  const exit=new Group();exit.position.set(exitX,0,exitZ);
  piece(exit,0x788b6b,[0,.13,0],[2.4,.26,2.4],'cylinder');
  piece(exit,theme.light,[0,.29,0],[1.68,.08,1.68],'cylinder',true);
  const exitLamp=new PointLight(0x89efb5,6.2,8);exitLamp.position.y=1.37;exit.add(exitLamp);
  scene.add(exit);exit.visible=false;
  // 门框铆钉用真实实例化绘制，在一批顶点中提交所有房间的小件。
  const bolts=new InstancedMesh(BOX,new SurfaceMaterial({color:0xa0aa92,metalness:.58,roughness:.42}),layout.rooms.length*8);
  const shape=new Object3D();
  let boltIndex=0;
  for(const room of layout.rooms){
    const [x,z]=roomCenter(room);
    for(const [dx,dz] of VECTORS){
      for(const side of [-1,1]){
        const xCoord=x+dx*5.48+dz*side*1.93,zCoord=z+dz*5.48+dx*side*1.93;
        shape.position.set(xCoord,.11,zCoord);shape.scale.set(.23,.117,.23);shape.updateMatrix();
        bolts.setMatrixAt(boltIndex,shape.matrix);bolts.setColorAt(boltIndex++,new Color(room.kind==='arena'?0xe4bd86:0xa8c1b5));
      }
    }
  }
  scene.add(bolts);
  const geometries:BufferGeometry[]=[];
  for(const batch of batches.values()){
    const geometry=mergeGeometries(batch.items);
    geometries.push(geometry);
    const mesh=new Mesh(geometry,batch.surface);mesh.userData.cutaway=true;mesh.userData.roomFrame=batch.framing;scene.add(mesh);
    for(const item of batch.items)item.dispose();
  }
  const result:DeckSpace={
    scene,physics,batches:geometries,gate,key,exit,vents,
    roomAt(x,z){return roomIndex.get(`${Math.round(x/ROOM_SIZE)},${Math.round(z/ROOM_SIZE)}`);},
  };
  verifyPassages(layout,result);
  return result;
}

/** 将图论门道与实际场景中的无障碍通道做逐一核对。 */
export function verifyPassages(layout:DeckLayout,space:DeckSpace):void {
  const gate=space.gate?.proxy;
  let gateFound=false;
  if(!gate)throw new Error('首领闸门未生成。');
  for(const room of layout.rooms){
    const [x,z]=roomCenter(room);
    const from=new Vector3(x,1.15,z);
    for(const destination of room.exits.values()){
      if(destination<room.id)continue;
      const [toX,toZ]=roomCenter(layout.rooms[destination]);
      const direction=new Vector3(toX,1.15,toZ).sub(from).normalize();
      const obstacle=space.physics.cast(from,direction,ROOM_SIZE,.16).collider;
      if(obstacle!==null&&obstacle!==gate)throw new Error('房间装配遮住可达门道。');
      if(obstacle===gate)gateFound=true;
    }
  }
  if(!gateFound)throw new Error('首领闸门没有封锁对应通道。');
}
