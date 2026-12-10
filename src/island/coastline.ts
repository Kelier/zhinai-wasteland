import { NORTH_COAST,SOUTH_COAST } from './regions';
import { BufferAttribute,BufferGeometry,Mesh,Scene,SurfaceMaterial } from '../native';
import { islandHalfWidth } from '../physics';
import type { Point } from '../rules';
import { randomFrom } from './builder';
import { DetailGeometry } from './detailGeometry';

const COAST_SEGMENTS=480;
export const SEA_LEVEL=-1.18;
export const COAST_GROUND_TILE=-20;
export const COAST_ROCK_TILE=-21;
const SHORE_GRASS=[0x456747,0x76965a,0x9eaa64,0x648450,0xc0ac68] as const;
const ROCK_COLORS=[0x686d73,0x7c7269,0x5c6773,0x746c62] as const;
const FOLIAGE_TILE=15;

interface Reef {x:number;z:number;width:number;height:number;depth:number;}
export interface ShoreKnot {reef?:Reef;x:number;z:number;nx:number;nz:number;footX:number;footZ:number;ledge:number;fault:number;}

/** 按已有通行边界勾出封闭海岛，崖口和海底水深场共用同一批折点。 */
export function chartShoreline():ShoreKnot[]{
  const coast:ShoreKnot[]=[];
  for(let i=0;i<COAST_SEGMENTS;i++){
    const a=i*Math.PI*2/COAST_SEGMENTS,z=(NORTH_COAST+SOUTH_COAST)/2+(SOUTH_COAST-NORTH_COAST)/2*Math.sin(a),side=Math.cos(a);
    const ledge=.53+.22*Math.sin(13*a)+.16*Math.cos(41*a);
    const fault=.38*Math.sin(39*a+.8*Math.cos(13*a))+.21*Math.sin(94*a);
    const x=Math.sign(side)*islandHalfWidth(z,side)+side*(.87+fault);
    coast.push({x,z,nx:0,nz:0,footX:x,footZ:z,ledge,fault});
  }
  const reefRandom=randomFrom(27693);
  for(const [i,knot] of coast.entries()){
    const prev=coast[(i+coast.length-1)%coast.length],next=coast[(i+1)%coast.length];
    const dx=next.x-prev.x,dz=next.z-prev.z,length=Math.hypot(dx,dz);
    knot.nx=dz/length;knot.nz=-dx/length;
    knot.footX=knot.x+knot.nx*(.66+knot.ledge);knot.footZ=knot.z+knot.nz*(.66+knot.ledge);
    if(i%3===0&&reefRandom()<.55){
      const off=1.4+reefRandom()*3.8,width=.52+reefRandom()*1.24;
      knot.reef={x:knot.x+knot.nx*off,z:knot.z+knot.nz*off,width,height:.46+reefRandom()*.51,depth:width*(.69+reefRandom()*.47)};
    }
  }
  return coast;
}

/** 沿南北成对缝合东西岸，附带岸内距离，让苔被可以越过三角形边界连续生长。 */
function createUpland(coast:readonly ShoreKnot[]):Mesh{
  const positions:number[]=[],normals:number[]=[],uv:number[]=[],indices:number[]=[];
  const count=coast.length,quarter=count/4;
  for(let row=0;row<=count/2;row++){
    const east=coast[(3*quarter+row)%count],west=coast[(3*quarter-row+count)%count];
    const half=(east.x-west.x)*.5,center=(east.x+west.x)*.5,lip=Math.min(5,half*.55);
    const inland=Math.max(0,Math.min(half,SOUTH_COAST-east.z,east.z-NORTH_COAST));
    for(const [x,dist,y] of [[west.x,0,.024],[west.x+lip,lip*Math.abs(west.nx),0],[center,inland,0],
      [east.x-lip,lip*Math.abs(east.nx),0],[east.x,0,.024]]){
      positions.push(x,y,east.z);normals.push(0,1,0);uv.push(dist,0);
    }
    if(row===0)continue;
    for(let j=0;j<4;j++){
      const a=(row-1)*5+j,b=a+5;indices.push(a,b,b+1,a,b+1,a+1);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(positions),3));
  geometry.setAttribute('normal',new BufferAttribute(new Float32Array(normals),3));
  geometry.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));geometry.setIndex(indices);
  return new Mesh(geometry,new SurfaceMaterial({tile:COAST_GROUND_TILE,roughness:.87,metalness:.02}));
}

/** 在岸外分出草根、断面和浸水岩脚，给侧向游玩镜头保留清晰剪影。 */
function strata(k:ShoreKnot):Point[]{
  const shelves=[[0,.024],[.13,-.13+k.fault*.07],[.05,-.26+k.fault*.10],
    [k.ledge*.62,-.49+k.fault*.21],[k.ledge*.47,-.62+k.fault*.17],[k.ledge+.43,-.87+k.fault*.13],
    [k.ledge+.66,SEA_LEVEL],[k.ledge+.80,SEA_LEVEL-.42]];
  return shelves.map(([reach,y])=>[k.x+k.nx*reach,y,k.z+k.nz*reach]);
}

/** 草簇采用宽叶、亮尖和少数枯穗，根部固定，叶尖复用植被风场。 */
function beachGrass(leaves:DetailGeometry,x:number,y:number,z:number,size:number,rng:()=>number):void{
  const blades=5+Math.floor(rng()*5),turn=rng()*Math.PI*2;
  const hue=SHORE_GRASS[Math.floor(rng()*SHORE_GRASS.length)];
  for(let i=0;i<blades;i++){
    const a=turn+i*2.40,spread=size*(.10+.24*rng()),h=size*(.36+.58*rng());
    const root:Point=[x+Math.cos(a)*spread,y,z+Math.sin(a)*spread];
    const tip:Point=[root[0]+size*.17+Math.cos(a)*h*.43,y+h,root[2]+Math.sin(a)*h*.43];
    leaves.leaf(root,tip,size*(.056+.048*rng()),a+1.32,i===1?0xb6ad6d:hue);
  }
}

/** 用同一批次布置不规则的外海礁石、岩壁和风吹盐草。 */
export function dressCoast(scene:Scene,coast:readonly ShoreKnot[]):void{
  scene.add(createUpland(coast));
  const cliff=new DetailGeometry(),leaves=new DetailGeometry(),rng=randomFrom(813701);
  const layers=[0x89985d,0x655446,0x78716d,0x9d876c,0x5c6570,0x435b59,0x374855];
  const rings=coast.map(strata);
  for(const [i,k] of coast.entries()){
    const ahead=rings[(i+1)%coast.length],here=rings[i];
    for(const [j,tint] of layers.entries()){
      cliff.face(here[j],ahead[j],ahead[j+1],tint,[1.04,.98,.87]);
      cliff.face(here[j],ahead[j+1],here[j+1],tint,[1.04,.87,.89]);
    }
    // 让植被自然成片，把露出层理的裸岩和潮沟夹在草甸之间。
    const patch=.5+.25*Math.sin(i*.163)+.25*Math.sin(i*.37+1.6);
    const cold=k.z<-65;
    const tufts=cold?0:Math.floor(1+patch*6);
    for(let tuft=0;tuft<tufts;tuft++){
      const inland=.16+rng()*rng()*7.7,along=(rng()-.5)*2.2;
      const x=k.x-k.nx*inland+k.nz*along,z=k.z-k.nz*inland-k.nx*along;
      beachGrass(leaves,x,.036,z,(.39+.62*rng())*(.68+patch*.52),rng);
    }
    if(rng()<.29){
      const off=rng()*1.35-.68;
      cliff.stone(k.x+k.nx*off,-.20,k.z+k.nz*off,.45+rng()*.78,.24+rng()*.38,.38+rng()*.78,ROCK_COLORS[i%4],rng);
    }
    if(k.reef){
      const reef=k.reef;
      cliff.stone(reef.x,SEA_LEVEL-.30,reef.z,reef.width,reef.height,reef.depth,ROCK_COLORS[(i+1)%4],rng);
    }
  }
  cliff.attach(scene,COAST_ROCK_TILE,.76,.04);leaves.attach(scene,FOLIAGE_TILE,.89,.015);
}

// 距岸超过十六米后共用深水参数，只细分浅滩附近，外海由大三角形延伸。
const GRID_STEP=1.25,GRID_EXTENT=120,SHELF_WIDTH=16;

/** 将到真实岩脚的距离存在水面顶点中，水纹插值不依赖相机位置或屏幕像素。 */
export function createTideGeometry(coast:readonly ShoreKnot[]):BufferGeometry{
  const axis=[-550];
  for(let v=-GRID_EXTENT;v<=GRID_EXTENT;v+=GRID_STEP)axis.push(v);
  axis.push(550);
  const zAxis=[-550];
  const start=Math.floor((NORTH_COAST-SHELF_WIDTH-5)/GRID_STEP)*GRID_STEP;
  for(let z=start;z<=SOUTH_COAST+SHELF_WIDTH+5;z+=GRID_STEP)zAxis.push(z);
  zAxis.push(550);
  const size=axis.length,distances=new Float32Array(size*zAxis.length).fill(SHELF_WIDTH*SHELF_WIDTH);
  const sides=new Int8Array(size*zAxis.length).fill(1);
  const reefDistance=new Float32Array(size*zAxis.length).fill(SHELF_WIDTH);
  /** 将世界坐标转为细分海域的网格索引。 */
  function grid(value:number,vertical=false):number{
    return Math.max(1,Math.min((vertical?zAxis.length:size)-2,1+Math.floor((value-(vertical?start:-GRID_EXTENT))/GRID_STEP)));
  }
  for(const [i,a] of coast.entries()){
    const b=coast[(i+1)%coast.length],dx=b.footX-a.footX,dz=b.footZ-a.footZ,length2=dx*dx+dz*dz;
    const minX=grid(Math.min(a.footX,b.footX)-SHELF_WIDTH),maxX=grid(Math.max(a.footX,b.footX)+SHELF_WIDTH);
    const minZ=grid(Math.min(a.footZ,b.footZ)-SHELF_WIDTH,true),maxZ=grid(Math.max(a.footZ,b.footZ)+SHELF_WIDTH,true);
    for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
      const px=axis[x]-a.footX,pz=zAxis[z]-a.footZ,t=Math.max(0,Math.min(1,(px*dx+pz*dz)/length2));
      const ox=px-t*dx,oz=pz-t*dz,idx=z*size+x;
      const squared=ox*ox+oz*oz;
      if(squared<distances[idx]){distances[idx]=squared;sides[idx]=ox*dz-oz*dx<0?-1:1;}
    }
  }
  for(const {reef} of coast){
    if(!reef)continue;
    const radius=Math.max(reef.width,reef.depth)+4;
    for(let z=grid(reef.z-radius,true);z<=grid(reef.z+radius,true);z++)for(let x=grid(reef.x-radius);x<=grid(reef.x+radius);x++){
      const offsetX=(axis[x]-reef.x)/(reef.width*.76),offsetZ=(zAxis[z]-reef.z)/(reef.depth*.73);
      const distance=(Math.hypot(offsetX,offsetZ)-1)*Math.min(reef.width,reef.depth);
      const idx=z*size+x;reefDistance[idx]=Math.min(reefDistance[idx],distance);
    }
  }
  const positions:number[]=[],depth:number[]=[],indices:number[]=[];
  let previous:{x:number;vertex:number}[]=[];
  // 删除整片深水内的冗余顶点。相邻行沿同一条边逐点拼接，浅水区仍以原密度插值。
  for(let z=0;z<zAxis.length;z++){
    const row:{x:number;vertex:number}[]=[];
    for(let x=0;x<size;x++){
      const i=z*size+x;
      let keep=x===0||x===size-1;
      for(let dz=-1;!keep&&dz<=1;dz++)for(let dx=-1;!keep&&dx<=1;dx++){
        const n=(z+dz)*size+x+dx;
        keep=distances[n]<SHELF_WIDTH*SHELF_WIDTH||reefDistance[n]<SHELF_WIDTH;
      }
      if(!keep)continue;
      row.push({x,vertex:depth.length/2});
      positions.push(axis[x],SEA_LEVEL,zAxis[z]);depth.push(sides[i]*Math.sqrt(distances[i]),reefDistance[i]);
    }
    let a=0,b=0;
    while(previous.length&&(a+1<previous.length||b+1<row.length)){
      if((previous[a+1]?.x??Infinity)<(row[b+1]?.x??Infinity)){
        indices.push(previous[a].vertex,row[b].vertex,previous[++a].vertex);
      }else{
        indices.push(previous[a].vertex,row[b].vertex,row[++b].vertex);
      }
    }
    previous=row;
  }
  return new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(positions),3))
    .setAttribute('uv',new BufferAttribute(new Float32Array(depth),2)).setIndex(indices);
}
