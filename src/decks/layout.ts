export type HazardKind='steam'|'charge'|'foam'|'brine'|'surge'|'vent';
export type Architecture='concrete'|'truss'|'basalt'|'canopy'|'copper'|'coolant';
export type MonsterRole='rammer'|'sentinel'|'scout';
export type BossMove='wave'|'fan'|'leap'|'spiral'|'cross'|'summon';
export type Motif=readonly [number,number,number,number];
export interface DeckTheme {
  title:string; description:string; architecture:Architecture; floor:number; wall:number; light:number; haze:number;
  hazard:HazardKind; roles:readonly [MonsterRole,MonsterRole]; motif:Motif; tempo:number; root:number;
  colossus:string; patterns:readonly [BossMove,BossMove]; arena:number;
}

export const THEMES:readonly DeckTheme[]=[
  {title:'回流入口',description:'沿着回流管进入封锁层。',architecture:'concrete',floor:0x465a58,wall:0x526560,light:0xf3a35e,haze:0x305451,hazard:'steam',roles:['rammer','sentinel'],motif:[0,3,7,10],tempo:82,root:51,colossus:'反冲止阀',patterns:['wave','fan'],arena:0},
  {title:'盐雾泵站',description:'水位已经超过泵站的最高刻度。',architecture:'truss',floor:0x485449,wall:0x587366,light:0x8ee3d1,haze:0x2e5957,hazard:'brine',roles:['scout','rammer'],motif:[0,2,5,9],tempo:88,root:53,colossus:'抽卤潜钟',patterns:['leap','wave'],arena:1},
  {title:'干燥料仓',description:'空料斗仍在按班表生产。',architecture:'basalt',floor:0x625247,wall:0x74644b,light:0xffbd73,haze:0x5b4232,hazard:'foam',roles:['sentinel','scout'],motif:[0,4,7,9],tempo:91,root:55,colossus:'流砂磨齿',patterns:['cross','fan'],arena:2},
  {title:'褪色苗圃',description:'机械温室试图把泡沫当作雨。',architecture:'canopy',floor:0x445d4d,wall:0x546755,light:0xa8dd91,haze:0x385e47,hazard:'foam',roles:['scout','sentinel'],motif:[0,2,7,11],tempo:77,root:58,colossus:'钟摆花房',patterns:['summon','cross'],arena:3},
  {title:'铜温控隔间',description:'旧铜管让每滴冷凝水变蓝。',architecture:'copper',floor:0x695747,wall:0x765e50,light:0xf2a66d,haze:0x533f38,hazard:'vent',roles:['sentinel','rammer'],motif:[0,3,6,10],tempo:93,root:48,colossus:'铜热衡',patterns:['fan','spiral'],arena:4},
  {title:'急冷深井',description:'冷却液在阀门后逆向流动。',architecture:'coolant',floor:0x364f60,wall:0x425e68,light:0x8ccbe4,haze:0x284854,hazard:'brine',roles:['rammer','scout'],motif:[0,1,5,8],tempo:89,root:50,colossus:'霜环校仪',patterns:['spiral','wave'],arena:5},
  {title:'巨型包装线',description:'包装机抱怨空箱没有重量。',architecture:'truss',floor:0x514e4b,wall:0x61716b,light:0xf5c787,haze:0x3c5150,hazard:'charge',roles:['rammer','rammer'],motif:[0,5,7,10],tempo:102,root:47,colossus:'七号封箱机',patterns:['leap','fan'],arena:6},
  {title:'硅藻过滤室',description:'路沿上的草来自百年前的滤纸。',architecture:'canopy',floor:0x4b5647,wall:0x586958,light:0xb6e7b1,haze:0x405444,hazard:'brine',roles:['scout','scout'],motif:[0,2,7,9],tempo:81,root:54,colossus:'硅藻滤母',patterns:['summon','spiral'],arena:7},
  {title:'黑瓷维护间',description:'这层只给还醒着的机器留了灯。',architecture:'basalt',floor:0x3d4355,wall:0x535264,light:0xbdadf2,haze:0x35374d,hazard:'surge',roles:['sentinel','scout'],motif:[0,1,4,7],tempo:84,root:56,colossus:'黑瓷仪仗',patterns:['cross','spiral'],arena:8},
  {title:'糖浆阀列',description:'校准器仍把一切故障归咎于糖。',architecture:'copper',floor:0x655449,wall:0x765f52,light:0xffb68f,haze:0x5d4543,hazard:'foam',roles:['rammer','sentinel'],motif:[0,4,8,11],tempo:94,root:49,colossus:'逆糖齿轮',patterns:['wave','summon'],arena:9},
  {title:'冷凝借宿所',description:'玻璃内侧有人写过返程日期。',architecture:'coolant',floor:0x43516b,wall:0x506677,light:0xaad3ff,haze:0x364e63,hazard:'vent',roles:['scout','rammer'],motif:[0,3,5,8],tempo:80,root:57,colossus:'盲窗凝核',patterns:['fan','summon'],arena:10},
  {title:'轨道搬运桥',description:'短暂电涌会点亮每根绞线。',architecture:'truss',floor:0x4d544f,wall:0x617071,light:0xb2ddec,haze:0x3c5358,hazard:'surge',roles:['sentinel','sentinel'],motif:[0,2,6,9],tempo:106,root:46,colossus:'十字换轨桥',patterns:['cross','leap'],arena:11},
  {title:'灰岩混合层',description:'潮水从天然岩缝里赶到。',architecture:'basalt',floor:0x574d42,wall:0x6a6152,light:0xffd397,haze:0x4e493a,hazard:'steam',roles:['rammer','scout'],motif:[0,2,3,7],tempo:90,root:52,colossus:'灰岩回流器',patterns:['leap','summon'],arena:12},
  {title:'盲检温室',description:'无人的检验台给每个来访者发证。',architecture:'canopy',floor:0x485247,wall:0x576c60,light:0xc5db8b,haze:0x425740,hazard:'charge',roles:['scout','sentinel'],motif:[0,4,6,11],tempo:83,root:59,colossus:'失签授粉塔',patterns:['spiral','cross'],arena:13},
  {title:'烫印回收场',description:'炉火越靠近地面，颜色越冷。',architecture:'copper',floor:0x534846,wall:0x755750,light:0xf0a476,haze:0x623e3e,hazard:'vent',roles:['rammer','sentinel'],motif:[0,1,6,10],tempo:99,root:45,colossus:'落锻红印',patterns:['fan','leap'],arena:14},
  {title:'西海阀舱',description:'关闭所有阀门之前，海水会反复回来。',architecture:'coolant',floor:0x3e5160,wall:0x436875,light:0x82dcd0,haze:0x2f5d62,hazard:'brine',roles:['scout','sentinel'],motif:[0,2,5,10],tempo:86,root:61,colossus:'西海压载铃',patterns:['wave','spiral'],arena:15},
  {title:'断轨检票室',description:'停电的月台上，检修灯仍在闪动。',architecture:'concrete',floor:0x514a50,wall:0x625761,light:0xf0c1d6,haze:0x4c3b50,hazard:'surge',roles:['sentinel','rammer'],motif:[0,3,7,11],tempo:95,root:60,colossus:'终站检票孔',patterns:['cross','wave'],arena:16},
  {title:'碳酸心室',description:'矿物脉冲与海浪在同一拍上。',architecture:'truss',floor:0x594c46,wall:0x6f6157,light:0xffae69,haze:0x59453b,hazard:'charge',roles:['rammer','scout'],motif:[0,1,5,11],tempo:112,root:44,colossus:'极夜母盘',patterns:['spiral','summon'],arena:17},
];

export type RoomKind='start'|'path'|'key'|'supply'|'arena';
export type Direction=0|1|2|3;
export type GridPoint=readonly [number,number];
export interface Room {
  id:number; x:number; z:number; kind:RoomKind; exits:Map<Direction,number>;
  props:number; meterHeight:number;
}
export interface DeckLayout { seed:number; index:number; theme:DeckTheme; rooms:Room[]; start:number; key:number; boss:number; }

export const ROOM_SIZE=14;
export const DOOR_WIDTH=3.8;
export const VECTORS=[[-1,0],[1,0],[0,-1],[0,1]] as const;
const REVERSED=[1,0,3,2] as const;

/** 将一个字符串混合成可跨设备复现的整数种子。 */
export function seedFromString(value:string):number{
  let seed=2166136261;
  for(const ch of value.trim())seed=Math.imul(seed^(ch.codePointAt(0)??0),16777619);
  return seed>>>0;
}

/** 让每一层只消耗自己的随机序列。 */
export function seeded(seed:number):()=>number{
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

/** 得到指定门口的反方向。 */
export function opposite(direction:Direction):Direction{return REVERSED[direction];}

/** 将网格室内坐标转为世界坐标。 */
export function roomCenter(room:Room):GridPoint{return [room.x*ROOM_SIZE,room.z*ROOM_SIZE];}

/** 搜索可达室内节点，锁定目标时从图中移除首领房。 */
function distances(rooms:Room[],origin:number,excluded=-1):Map<number,number>{
  const found=new Map<number,number>([[origin,0]]),pending=[origin];
  for(let i=0;i<pending.length;i++){
    const room=rooms[pending[i]];
    for(const to of room.exits.values()){
      if(to===excluded||found.has(to))continue;
      found.set(to,(found.get(room.id)??0)+1);
      pending.push(to);
    }
  }
  return found;
}

/** 以可验证的生成树铺设房间、实体门道和额外环路。 */
export function makeDeck(seed:number,index:number):DeckLayout{
  const theme=THEMES[index];
  if(!theme)throw new RangeError('地下层编号超出范围。');
  const random=seeded(seed^Math.imul(index+1,2654435761));
  const rooms:Room[]=[];
  const occupied=new Map<string,Room>();
  /** 生成房间数据并保留唯一位置。 */
  function add(x:number,z:number,kind:RoomKind='path'):Room{
    const room:Room={id:rooms.length,x,z,kind,exits:new Map(),props:Math.floor(random()*2048),meterHeight:3.2+Math.floor(random()*3)*.6};
    rooms.push(room);occupied.set(`${x},${z}`,room);
    return room;
  }
  /** 对一对相邻房间写入双向门。 */
  function link(a:Room,b:Room,dir:Direction):void{
    a.exits.set(dir,b.id);b.exits.set(opposite(dir),a.id);
  }
  const start=add(0,0,'start');
  // 首个庭院的两廊从不同侧接入同一房间。分支可以折返，终端竞技场仍只留一道锁门。
  const dx=random()<.5?-1:1,dz=random()<.5?-1:1;
  const east:Direction=dx<0?0:1,south:Direction=dz<0?2:3;
  const wing=add(dx,0),court=add(dx,dz),porch=add(0,dz);
  link(start,wing,east);link(wing,court,south);link(start,porch,south);link(porch,court,east);
  const product=8+index%4;
  while(rooms.length<product){
    const edges=rooms.flatMap(room=>VECTORS.flatMap(([dx,dz],dir)=>{
      const x=room.x+dx,z=room.z+dz;
      return Math.abs(x)<=3&&Math.abs(z)<=3&&!occupied.has(`${x},${z}`)?[{room,x,z,dir:dir as Direction}]:[];
    }));
    const latest=edges.filter(edge=>edge.room.id>=rooms.length-3);
    const candidates=latest.length&&random()<.74?latest:edges;
    const next=candidates[Math.floor(random()*candidates.length)];
    link(next.room,add(next.x,next.z),next.dir);
  }
  const minPath=distances(rooms,start.id);
  const leaves=rooms.filter(room=>room.id!==0&&room.exits.size===1).sort((a,b)=>minPath.get(b.id)!-minPath.get(a.id)!);
  const boss=leaves[0];
  boss.kind='arena';
  for(const room of rooms){
    if(room===boss||room.id===0)continue;
    VECTORS.forEach(([dx,dz],dir)=>{
      const other=occupied.get(`${room.x+dx},${room.z+dz}`);
      if(other&&other!==boss&&other.id>room.id&&other.id!==0&&!room.exits.has(dir as Direction)&&random()<.46)
        link(room,other,dir as Direction);
    });
  }
  const unlock=distances(rooms,start.id,boss.id);
  const eligible=rooms.filter(room=>room.id!==0&&room!==boss).sort((a,b)=>unlock.get(b.id)!-unlock.get(a.id)!);
  const key=eligible[0];
  key.kind='key';
  if(eligible.length>3)eligible.at(-1)!.kind='supply';
  const generated={seed:seed>>>0,index,theme,rooms,start:start.id,key:key.id,boss:boss.id};
  const errors=validateDeck(generated);
  if(errors.length)throw new Error('种子布局不可通行：'+errors.join('、'));
  return generated;
}

/** 验证格坐标唯一、门的方向、完整连通及先取钥匙再进入竞技场。 */
export function validateDeck(layout:DeckLayout):string[]{
  const errors:string[]=[],{rooms,start,key,boss}=layout;
  const cells=new Set<string>();
  for(const [index,room] of rooms.entries()){
    const at=`${room.x},${room.z}`;
    if(cells.has(at)||index!==room.id)errors.push('房间重复');
    cells.add(at);
    for(const [dir,to] of room.exits){
      const target=rooms[to],delta=VECTORS[dir];
      if(!target||target.exits.get(opposite(dir))!==room.id||target.x-room.x!==delta[0]||target.z-room.z!==delta[1])errors.push('门道不匹配');
    }
  }
  if(distances(rooms,start).size!==rooms.length)errors.push('存在无法到达的房间');
  const before=distances(rooms,start,boss);
  if(!before.has(key)||before.size!==rooms.length-1||rooms[boss].exits.size!==1)errors.push('门锁阻断必要路线');
  return Array.from(new Set(errors));
}

/** 返回避开尚未解锁竞技场的最短舱室路径。 */
export function deckRoute(layout:DeckLayout,from:number,hasKey:boolean):number[]{
  const destination=hasKey?layout.boss:layout.key;
  const parents=new Map([[from,-1]]);
  const pending=[from];
  for(let index=0;index<pending.length;index++){
    const room=pending[index]!;
    if(room===destination)break;
    for(const next of layout.rooms[room]!.exits.values()){
      if(parents.has(next)||(!hasKey&&next===layout.boss))continue;
      parents.set(next,room);pending.push(next);
    }
  }
  if(!parents.has(destination))return [];
  const route:number[]=[];
  for(let room=destination;room!==-1;room=parents.get(room)!){route.push(room);}
  return route.reverse();
}
