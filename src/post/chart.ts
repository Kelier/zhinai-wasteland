import { SHORE_SITES } from '../combat/field';
import { PHASES } from '../combat/ordnance';
import { islandHalfWidth,type Collider } from '../physics';

import {CHAMBER_X,doorPoint,roomCells,roomDoors} from '../island/survey';
import {ISLAND_GATES} from '../expedition';
import { ZONES } from '../rules';
import type { Snapshot } from '../game';

export type Footprint=readonly [number,number,number,number];
const SIZE=690,UNIT=2.45,DIAGONAL=Math.SQRT1_2;
const CACHE=new WeakMap<readonly Footprint[],Map<number,HTMLCanvasElement>>();
/** 留下实际挡路的大型实体投影，门的动态通行状态由导航代码指示。 */
export function chartFootprints(colliders:readonly Collider[]):Footprint[]{
  return colliders.filter(c=>c.kind!=='gate'&&c.kind!=='breakable'&&c.bounds.max.y>.76&&c.bounds.min.y<1.8
    &&(c.bounds.max.x-c.bounds.min.x)*(c.bounds.max.z-c.bounds.min.z)>2.3)
    .map(c=>[c.bounds.min.x,c.bounds.min.z,c.bounds.max.x,c.bounds.max.z]);
}
/** 将海岸轮廓、实物基底及水深线绘入一次性的海图底片。 */
function terrain(footprints:readonly Footprint[],density:number):HTMLCanvasElement{
  const plates=CACHE.get(footprints)??new Map<number,HTMLCanvasElement>();
  const old=plates.get(density);if(old)return old;
  const plate=document.createElement('canvas');plate.width=SIZE*density;plate.height=SIZE*density;
  const ctx=plate.getContext('2d')!;
  ctx.scale(density,density);
  ctx.fillStyle='#204d5a';ctx.fillRect(0,0,SIZE,SIZE);
  ctx.translate(SIZE/2,SIZE/2);ctx.scale(UNIT,UNIT);ctx.rotate(Math.PI/4);
  /** 平行岸线表现浅水、沙滩及高地范围。 */
  function contour(scale:number,color:string):void{
    ctx.beginPath();for(let z=-101;z<=101;z+=2){const x=-islandHalfWidth(z)*scale;if(z===-101)ctx.moveTo(x,z*scale);else ctx.lineTo(x,z*scale);}
    for(let z=101;z>=-101;z-=2)ctx.lineTo(islandHalfWidth(z)*scale,z*scale);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  for(const [s,color] of [[1.12,'#386771'],[1.075,'#2a5966'],[1.04,'#77a7a2'],[1.015,'#4c8c8d'],[1,'#c5ba91'],[.96,'#94a88c'],[.89,'#839b81']] as const)contour(s,color);
  for(let z=-93;z<93;z+=3)for(let x=-78;x<79;x+=3){
    const v=Math.sin(x*41.24+z*39.77)*712;
    if(Math.abs(x)>islandHalfWidth(z)*.93||v-Math.floor(v)<.65)continue;
    ctx.fillStyle=v>0?'#8eaa8b':'#748f7b';ctx.fillRect(x,z,1.1+.6*Math.sin(z),.75);
  }
  for(const [i,zone] of ZONES.entries()){
    const z=zone.position[2];
    ctx.fillStyle=['#b8a179','#83756b','#788b62','#71969c','#a79779','#856659','#837766','#bfd1ce'][i];
    ctx.fillRect(-16,z-11,32,22);ctx.fillStyle='#bda77e';ctx.fillRect(-1,z-10,2,20);
  }
  for(const [x,z,r,b] of footprints){
    ctx.fillStyle='#516d69';ctx.fillRect(x+.6,z+.75,r-x,b-z);
    ctx.fillStyle='#677d74';ctx.fillRect(x,z,r-x,b-z);ctx.fillStyle='#bdc2a0';ctx.fillRect(x,z,r-x,.52);
  }
  plates.set(density,plate);CACHE.set(footprints,plates);return plate;
}
/** 从同一张底片裁出小地图与总览，再叠加实时敌情、方向、路线和地标邮票。 */
export function drawChart(canvas:HTMLCanvasElement,state:Snapshot):void{
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const size=126,m=size/2,inside=state.survey.inside,unit=size/(inside?24:53);
  const physical=canvas.clientWidth*window.devicePixelRatio*(window.visualViewport?.scale??1);
  const backing=Math.min(size*3,Math.max(size,Math.round(physical)));
  if(canvas.width!==backing||canvas.height!==backing){canvas.width=backing;canvas.height=backing;}
  const scale=backing/size;
  ctx.setTransform(scale,0,0,scale,0,0);
  const cx=state.x,cz=state.z;
  const project=(x:number,z:number)=>[Math.round(m+((x-cx)-(z-cz))*DIAGONAL*unit),Math.round(m+((x-cx)+(z-cz))*DIAGONAL*unit)] as const;
  const crop=size/unit*UNIT,originX=SIZE/2+(cx-cz)*DIAGONAL*UNIT,originY=SIZE/2+(cx+cz)*DIAGONAL*UNIT;
  ctx.fillStyle='#244b59';ctx.fillRect(0,0,size,size);ctx.imageSmoothingEnabled=false;
  const frontier=ISLAND_GATES[state.stage]!;
  if(inside){
    ctx.fillStyle='#172e38';ctx.fillRect(0,0,size,size);
    const corners=[[-7.8,-7.8],[7.8,-7.8],[7.8,7.8],[-7.8,7.8]];
    ctx.beginPath();corners.forEach(([dx,dz],i)=>{const [x,y]=project(CHAMBER_X+dx,dz);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.closePath();
    ctx.fillStyle='#526864';ctx.fill();ctx.strokeStyle='#b6b596';ctx.lineWidth=2;ctx.stroke();
    for(const d of roomDoors(inside,state.survey.stations[state.stage]!,roomCells(state.surveySeed,state.stage))){
      const [px,,pz]=doorPoint(d.dx,d.dz),[x,y]=project(px,pz);ctx.fillStyle=d.open?'#b4e2c6':'#e59d74';ctx.fillRect(x-3,y-3,6,6);
    }
  }else{
    // 先铺未知水域，再用已解锁的地表边界裁切底图，避免小地图泄露下一站。
    ctx.fillStyle='#192e3a';ctx.fillRect(0,0,size,size);ctx.save();
    const north=state.coreOff?-110:frontier;
    ctx.beginPath();
    [[-150,north],[150,north],[150,150],[-150,150]].forEach(([px,pz],i)=>{const [x,y]=project(px,pz);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
    ctx.closePath();ctx.clip();
    const density=backing>crop?2:1;
    ctx.drawImage(terrain(state.footprints,density),(originX-crop/2)*density,(originY-crop/2)*density,crop*density,crop*density,0,0,size,size);
    for(const [phase,wx,wz] of SHORE_SITES){const [x,y]=project(wx,wz);ctx.fillStyle='#18383f';ctx.fillRect(x-3,y-3,7,7);ctx.fillStyle='#'+PHASES[phase].color.toString(16);ctx.fillRect(x-1,y-1,3,3);}
    ctx.restore();
  }
  const actor=project(state.x,state.z),target=project(state.guide.destination[0],state.guide.destination[2]);
  for(const enemy of state.enemies){const [x,y]=project(enemy.x,enemy.z);ctx.fillStyle='#542e37';ctx.fillRect(x-3,y-3,6,6);ctx.fillStyle='#ff7659';ctx.fillRect(x-2,y-2,4,4);}
  const margin=8,tx=Math.max(margin,Math.min(size-margin,target[0])),ty=Math.max(margin,Math.min(size-margin,target[1]));
  // 超出小图时沿目标真实方位投到边框，避免两个轴独立夹紧后方向偏差。
  const vx=target[0]-m,vy=target[1]-m,limit=(m-margin)/Math.max(1,Math.abs(vx),Math.abs(vy));
  const bx=limit<1?m+vx*limit:tx,by=limit<1?m+vy*limit:ty;
  ctx.fillStyle='#563b32';ctx.fillRect(bx-4,by-4,9,9);ctx.fillStyle='#ffca68';ctx.fillRect(bx-2,by-2,5,5);
  ctx.save();ctx.translate(...actor);ctx.rotate(state.yaw+Math.PI/4);
  ctx.fillStyle='#f4fff0';ctx.strokeStyle='#17373e';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,5);ctx.lineTo(0,3);ctx.lineTo(-5,5);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
  {ctx.fillStyle='#193541';ctx.fillRect(size-22,0,22,15);ctx.fillStyle='#f7eabe';ctx.font='bold 10px monospace';ctx.fillText('N↗',size-21,11);}
}
