import { PROVINCES,groundPoint,regionAt } from './regions';
import { ISLAND_GATES } from '../expedition';
import { ZONES, type Point } from '../rules';
import { ROOMS, type RoomId } from './survey';
import type { DistrictBuilder } from './builder';

export interface Landmark { id:RoomId; point:Point }
export interface Bearing { stage:number; id:RoomId|'wonder' }
export const surfaceStage=regionAt;

/** 在实体碰撞已就绪后落位，给每一处路标留下可站立的地面。 */
export function surveyGround(art:DistrictBuilder):Landmark[][] {
  return ZONES.map((zone,stage)=>ROOMS.map(id=>{
    const [baseX,,baseZ]=groundPoint(stage,PROVINCES[stage].nodes[id]);
    let point:Point=[baseX,0,baseZ];
    search: for(let radius=0;radius<=10;radius++){
      for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dz))!==radius)continue;
        const x=baseX+dx,z=baseZ+dz;
        if(surfaceStage(z)!==stage||art.physics.blocked(x,z,0,1.1,2))continue;
        point=[x,0,z];break search;
      }
    }
    const [x,,z]=point,ink=Number.parseInt(zone.color.slice(1),16);
    if(id==='relay'){
      art.block(0x404e50,[x,.33,z],[.92,.66,.59],1);
      art.block(0xac8960,[x,.78,z],[.52,.18,.52],4,[0,0,0],'cylinder');
      art.tube(ink,[x,.45,z+.30],[.46,.08,.035]);
    }else if(id==='vault'||id==='camp'){
      const h=id==='camp'?.83:.52;
      art.block(0x415454,[x,h/2,z],[1.2,h,.69],1);
      art.block(id==='camp'?0xd4b88a:0xab8a5e,[x,h+.05,z],[1.28,.11,.76],4);
      art.tube(id==='camp'?0x9edde2:ink,[x,h-.12,z+.35],[.31,.08,.04]);
    }else{
      art.block(0x515f5e,[x,.52,z],[.12,1.04,.12],1);
      art.block(ink,[x+.17,.91,z],[.46,.22,.08],4);
    }
    // 小物件本身有实体，玩家从旁侧操作；地图记录物件中心。
    const device=['relay','vault','camp'].includes(id);
    art.physics.add([x,device?.36:.5,z],device?[1.22,.72,.70]:[.14,1,.14]);
    return {id,point};
  }));
}

const CROSSINGS = [
  ['退潮栈桥',0x977b55,4],['搁浅船尾',0x738179,1],['溢洪步道',0x77867d,2],
  ['旧校引水渠',0xaa9882,2],['炉料坡道',0x886d59,1],['运渣窄轨',0x605e59,1],['冰原测线',0xa6baba,2],
] as const;
export interface Crossing {name:string;points:Point[]}

/** 沿原有岸地铺设两侧便道；所有铺面与护桩避开现有碰撞体。 */
export function dressCrossings(art:DistrictBuilder):Crossing[]{
  return CROSSINGS.flatMap(([name,hue,tile],i)=>[-1,1].map(side=>{
    const points:Point[]=[];
    for(let step=-5;step<=5;step++){
      const z=ISLAND_GATES[i]+step;
      const x=side*(19+(i%3)*2+Math.cos(step*.22)*1.7);
      if(art.physics.blocked(x,z,0,1.25,1.8))continue;
      points.push([x,0,z]);
      const timber=i<2,rails=i===5;
      art.block(hue,[x,.032,z],[2.16,.065,timber?.84:.99],tile);
      if(rails)for(const edge of [-.72,.72])art.block(0xb3aa96,[x+edge,.08,z],[.075,.08,1.04],1);
      if((step+5)%5===0){
        const px=x+side*1.35;
        art.block(hue,[px,.39,z],[.17,.78,.17],tile);
        art.tube(i===6?0x92dfef:0xe9c68c,[px,.77,z],[.19,.10,.19]);
        art.physics.add([px,.42,z],[.2,.84,.2]);
      }
    }
    return {name,points};
  }));
}
