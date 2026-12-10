import {NORTH_COAST,SOUTH_COAST,PROVINCES,provincePaths,groundPoint} from '../island/regions';
import { SHORE_SITES } from '../combat/field';
import { PHASES } from '../combat/ordnance';
import { islandHalfWidth,type Collider } from '../physics';

import { ZONES } from '../rules';
import type { Snapshot } from '../game';

export type Footprint=readonly [number,number,number,number];
const MAP_CENTER=(NORTH_COAST+SOUTH_COAST)/2;
const SIZE=1000,UNIT=1.65,DIAGONAL=Math.SQRT1_2;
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
  ctx.translate(SIZE/2,SIZE/2);ctx.scale(UNIT,UNIT);ctx.rotate(Math.PI/4);ctx.translate(0,-MAP_CENTER);
  /** 平行岸线表现浅水、沙滩及高地范围。 */
  function contour(scale:number,color:string):void{
    ctx.beginPath();for(let z=NORTH_COAST;z<=SOUTH_COAST;z+=2){const x=-islandHalfWidth(z,-1)*scale;if(z===NORTH_COAST)ctx.moveTo(x,z*scale);else ctx.lineTo(x,z*scale);}
    for(let z=SOUTH_COAST;z>=NORTH_COAST;z-=2)ctx.lineTo(islandHalfWidth(z)*scale,z*scale);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  for(const [s,color] of [[1.12,'#386771'],[1.075,'#2a5966'],[1.04,'#77a7a2'],[1.015,'#4c8c8d'],[1,'#c5ba91'],[.96,'#94a88c'],[.89,'#839b81']] as const)contour(s,color);
  for(let z=NORTH_COAST+2;z<SOUTH_COAST;z+=3)for(let x=-78;x<79;x+=3){
    const v=Math.sin(x*41.24+z*39.77)*712;
    if(Math.abs(x)>islandHalfWidth(z,x)*.93||v-Math.floor(v)<.65)continue;
    ctx.fillStyle=v>0?'#8eaa8b':'#748f7b';ctx.fillRect(x,z,1.1+.6*Math.sin(z),.75);
  }
  for(const [i,zone] of ZONES.entries()){
    const z=zone.position[2];
    ctx.fillStyle=['#b8a179','#83756b','#788b62','#71969c','#a79779','#856659','#837766','#bfd1ce'][i];
    ctx.fillRect(-37,z-32,74,64);
    ctx.strokeStyle='#c5b99b';ctx.lineWidth=1.25;
    for(const path of provincePaths(i)){ctx.beginPath();path.forEach(([x,,z],n)=>{if(n)ctx.lineTo(x,z);else ctx.moveTo(x,z);});ctx.stroke();}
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
  const size=126,m=size/2,unit=size/53;
  const physical=canvas.clientWidth*window.devicePixelRatio*(window.visualViewport?.scale??1);
  const backing=Math.min(size*3,Math.max(size,Math.round(physical)));
  if(canvas.width!==backing||canvas.height!==backing){canvas.width=backing;canvas.height=backing;}
  const scale=backing/size;
  ctx.setTransform(scale,0,0,scale,0,0);
  const cx=state.x,cz=state.z;
  const project=(x:number,z:number)=>[Math.round(m+((x-cx)-(z-cz))*DIAGONAL*unit),Math.round(m+((x-cx)+(z-cz))*DIAGONAL*unit)] as const;
  const crop=size/unit*UNIT,originX=SIZE/2+(cx-cz+MAP_CENTER)*DIAGONAL*UNIT,originY=SIZE/2+(cx+cz-MAP_CENTER)*DIAGONAL*UNIT;
  ctx.fillStyle='#244b59';ctx.fillRect(0,0,size,size);ctx.imageSmoothingEnabled=false;
  const density=backing>crop?2:1;
  ctx.drawImage(terrain(state.footprints,density),(originX-crop/2)*density,(originY-crop/2)*density,crop*density,crop*density,0,0,size,size);
  for(const [phase,wx,wz] of SHORE_SITES){const [x,y]=project(wx,wz);ctx.fillStyle='#18383f';ctx.fillRect(x-3,y-3,7,7);ctx.fillStyle='#'+PHASES[phase].color.toString(16);ctx.fillRect(x-1,y-1,3,3);}
  for(const mark of state.landmarks[state.stage]){
    if(!state.survey.stations[state.stage].visited.includes(mark.id))continue;
    const [x,y]=project(mark.point[0],mark.point[2]);ctx.fillStyle='#e7d29d';ctx.fillRect(x-1,y-1,3,3);
  }
  const [wx,,wz]=groundPoint(state.stage,PROVINCES[state.stage].nodes.wonder);
  const [mx,my]=project(wx,wz);ctx.strokeStyle='#ffe3a5';ctx.strokeRect(mx-2.5,my-2.5,5,5);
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
