import {ZONES} from '../rules';

export type Coordinate=readonly [number,number];
export interface SurfaceSite {name:string;tag:string;at:Coordinate}
export interface TravelLog {at:number;visited:number[];cleared:number[];ladder:boolean;rail:boolean}
export interface SurfaceRoad {a:number;b:number;name:string;points:Coordinate[];kind:'trail'|'bridge'|'ladder'|'rail'|'ferry'}

export const SITES:readonly SurfaceSite[]=[
  ...ZONES.map((zone,i)=>({name:zone.name,tag:zone.tag,at:([[14,52],[39,25],[36,73],[68,47],[89,22],[91,74],[116,45],[154,29]] as const)[i]})),
  {name:'极地转运站',tag:'POLAR TRANSFER',at:[132,60]}
];
/** 路径的每个顶点同时用于绘制路面、车轨和沿途角色的位置。 */
function road(a:number,b:number,name:string,kind:SurfaceRoad['kind'],via:Coordinate[]):SurfaceRoad{
  return {a,b,name,kind,points:[SITES[a].at,...via,SITES[b].at]};
}
export const ROADS:readonly SurfaceRoad[]=[
  road(0,1,'退潮栈桥','bridge',[[20,47],[23,36],[30,32]]),
  road(0,2,'芦苇堤道','trail',[[18,58],[22,64],[30,66]]),
  road(1,3,'船尾吊桥','bridge',[[47,29],[52,34],[56,35],[64,43]]),
  road(2,3,'瀑底石径','trail',[[44,74],[50,65],[55,62],[60,52]]),
  road(0,3,'崖壁检修梯','ladder',[[25,51],[36,48],[48,49],[58,48]]),
  road(3,4,'北坡校道','trail',[[71,39],[77,33],[79,26]]),
  road(3,5,'地热巡检道','trail',[[71,56],[78,61],[83,70]]),
  road(4,6,'旧校货坪','trail',[[98,23],[104,33],[110,35]]),
  road(5,6,'炉料坡道','trail',[[98,72],[106,64],[109,53]]),
  road(6,8,'极地货运线','rail',[[120,44],[125,49],[126,54]]),
  road(8,7,'破冰船航道','ferry',[[142,61],[148,53],[148,41]])
];
/** 兼容原有顺序存档，把已经回收过的地区标作可折返。 */
export function restoreJourney(raw:Partial<TravelLog>|undefined,legacyStage=0):TravelLog{
  const at=Number.isInteger(raw?.at)&&SITES[raw!.at!]?raw!.at!:Math.min(7,Math.max(0,legacyStage));
  const old=Array.from({length:legacyStage+1},(_,i)=>i);
  const visited=[...new Set([0,...(Array.isArray(raw?.visited)?raw.visited:old),at])].filter(i=>Number.isInteger(i)&&Boolean(SITES[i]));
  const cleared=(Array.isArray(raw?.cleared)?raw.cleared:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<8);
  return {at,visited,cleared,ladder:raw?.ladder===true,rail:raw?.rail===true||(!raw&&legacyStage===7)};
}
/** 按实物机关决定双向边是否通行。 */
export function passable(edge:SurfaceRoad,log:TravelLog):boolean{
  return edge.kind==='ladder'?log.ladder:edge.kind==='rail'?log.rail:true;
}
/** 查找共享的双向路段，入口和回程采用相同的开锁状态。 */
export function roadBetween(a:number,b:number):SurfaceRoad|undefined{
  return ROADS.find(r=>r.a===a&&r.b===b||r.a===b&&r.b===a);
}
/** 只有到达当前相邻路的另一端，才把探索记录推进到该站。 */
export function arrive(log:TravelLog,to:number):TravelLog|null{
  const edge=roadBetween(log.at,to);
  if(!edge||!passable(edge,log))return null;
  return {...log,at:to,visited:[...new Set([...log.visited,to])]};
}
/** 从瀑布放下检修梯，在调车场修复道岔后可搭货车。 */
export function operate(log:TravelLog):TravelLog{
  if(log.at===3&&!log.ladder)return {...log,ladder:true};
  if(log.at===6&&!log.rail)return {...log,rail:true};
  return log;
}
/** 依实际折线路程等速行进，反向行走逐点倒放同一条道路。 */
export function locateOnRoad(edge:SurfaceRoad,from:number,t:number):Coordinate{
  const pts=edge.points,spans=pts.slice(1).map((p,i)=>Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]));
  let d=Math.min(1,Math.max(0,edge.a===from?t:1-t))*spans.reduce((sum,v)=>sum+v,0);
  for(let i=0;i<spans.length;i++){
    if(d<=spans[i]||i===spans.length-1){
      const f=d/spans[i];return [pts[i][0]+(pts[i+1][0]-pts[i][0])*f,pts[i][1]+(pts[i+1][1]-pts[i][1])*f];
    }
    d-=spans[i];
  }
  return pts[0];
}
/** 露出已踏足站点及邻站轮廓。 */
export function visibleSite(log:TravelLog,i:number):boolean{
  return log.visited.includes(i)||ROADS.some(e=>(e.a===i&&log.visited.includes(e.b))||(e.b===i&&log.visited.includes(e.a)));
}
/** 新路线允许以任意顺序封存八种不同的已知样本。 */
export function validSamples(ids:unknown):ids is string[]{
  return Array.isArray(ids)&&ids.length<=8&&new Set(ids).size===ids.length&&ids.every(id=>ZONES.some(zone=>zone.specimen===id));
}
