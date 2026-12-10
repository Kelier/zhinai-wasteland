import { ZONES,type Point } from '../rules';

export const ROOMS=['entry','relay','watch','split','vault','arena','field','camp'] as const;
export type RoomId=typeof ROOMS[number];
export type Cell=readonly [number,number];
export interface Survey {visited:RoomId[];relay:boolean;watch:boolean;looted:boolean;frontClear:boolean;supplied:boolean}
export interface SurveyLog {stations:Survey[];inside:RoomId|null}
export type Door= {to:RoomId;dx:number;dz:number;open:boolean};
export const CHAMBER_X=36;
export const ROOM_THEMES=[
 ['盐泵栈桥','晒盐阀房','浮标哨舱','分潮井','盐工暗库','蒸盐庭','碎船防波堤','灯塔救护棚'],
 ['舷梯厅','轮机舱','隔离船舱','压舱井','船长夹舱','倾斜甲板','晾索吊桥','无线电报房'],
 ['芦苇浮台','排毒泵房','孢子巢','根系竖井','泥炭密窖','酸莓滩','沉桩菌圃','采药人浮屋'],
 ['悬索台','泄洪阀室','崖壁鸟巢','瀑底汇流井','岩隙密室','风切平台','飞流渡槽','背风索站'],
 ['门卫厅','配电教室','封锁考场','楼梯中庭','档案夹层','标本庭','坍塌阅览室','校医值班室'],
 ['卸料台','冷凝阀房','炉心哨所','地热竖井','黑曜秘库','结晶釜','冷渣浇铸场','隔热修理棚'],
 ['检票台','道岔机房','装甲车厢','转轨井','卧铺暗格','调车场','信号龙门架','餐车留置线'],
 ['冰锁前厅','融冰泵房','冷藏哨站','极夜深井','零号冻库','极昼实验场','冰脊天线阵','越冬观测屋'],
] as const;
// 前线、守卫战场和野外补给点采用八套地形；种子只改变朝向和暗库位置。
const EXTENSIONS:readonly (readonly [Cell,Cell,Cell])[]=[
 [[-2,0],[-3,0],[-2,1]], [[-1,-1],[-1,-2],[1,1]],
 [[-1,-1],[0,-1],[-2,-1]], [[-2,0],[-2,-1],[0,-1]],
 [[-2,0],[-2,1],[-1,2]], [[-1,-1],[-2,-1],[-2,0]],
 [[-2,0],[-3,0],[-2,-1]], [[-1,-1],[-1,-2],[0,-1]],
];
const VAULT_SITES:readonly Cell[]=[[-1,-1],[-2,1],[1,0],[-1,2],[0,-1]];
const LINKS:readonly (readonly [RoomId,RoomId])[]=[['entry','relay'],['entry','watch'],['relay','split'],['watch','split'],['split','field'],['field','arena']];

/** 两个区域共用一段边界时才可能设置实体门。 */
function adjacent(a:Cell,b:Cell):boolean{return Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===1;}

/** 仅恢复本轮已抵达的站；旧档以已封存样本和已清场记录补回主路。 */
export function restoreSurvey(raw:Partial<SurveyLog>|undefined,stage:number,secured:boolean,completed:number):SurveyLog{
 const stations=ZONES.map((_,i):Survey=>{
   const item=raw?.stations?.[i],past=i<completed,legacy=!item&&(past||i===stage&&secured);
   const visited=ROOMS.filter(id=>item?.visited?.includes?.(id)===true);
   if(!visited.includes('entry')&&(i===stage||past))visited.unshift('entry');
   if(legacy)visited.push('relay','split','arena');
   const frontClear=item?.frontClear===true||legacy||(!Object.hasOwn(item??{},'frontClear')&&visited.includes('arena'));
   return {visited,frontClear,supplied:item?.supplied===true,relay:item?.relay===true||legacy,watch:item?.watch===true,looted:item?.looted===true};
 });
 const id=raw?.inside;
 return {stations,inside:id&&id!=='arena'&&stations[stage]?.visited.includes(id)?id:null};
}

/** 对每站网格施加种子旋转与镜像，地图与实物门共用方向。 */
export function roomCells(seed:number,stage:number):Record<RoomId,Cell>{
 let hash=(seed^Math.imul(stage+1,0x9e3779b9))>>>0;
 hash=Math.imul(hash^(hash>>>16),0x85ebca6b)>>>0;hash^=hash>>>13;
 const result={} as Record<RoomId,Cell>;
 const [field,arena,camp]=EXTENSIONS[stage];
 const base={entry:[0,1],relay:[-1,1],watch:[0,0],split:[-1,0],field,arena,camp} satisfies Record<Exclude<RoomId,'vault'>,Cell>;
 const candidates=VAULT_SITES.filter(point=>!Object.values(base).some(([x,z])=>x===point[0]&&z===point[1]));
 const vault=candidates[(hash>>>4)%candidates.length];
 for(const id of ROOMS){
   let [x,z]=id==='vault'?vault:base[id];
   if(hash&4)x=-x;
   for(let turn=0;turn<(hash&3);turn++)[x,z]=[-z,x];
   result[id]=[x,z];
 }
 return result;
}

/** 未揭开的夹层连门缝都不显示；任意一条支路可独立打开主路。 */
export function roomDoors(room:RoomId,station:Survey,cells:Record<RoomId,Cell>):Door[]{
 const doors:Door[]=[];
 const links=[...LINKS];
 for(const side of ['entry','relay','watch','split','field'] as const){
   if(adjacent(cells[side],cells.camp))links.push([side,'camp']);
 }
 if(station.watch&&station.relay)links.push([vaultParent(cells),'vault']);
 for(const [a,b] of links){
   if(a!==room&&b!==room)continue;
   const to=a===room?b:a;
   let gate=true;
   if(to==='split'&&(room==='relay'||room==='watch'))gate=station[room];
   if(to==='field'||to==='split'&&room==='camp')gate=station.relay||station.watch;
   if(to==='arena')gate=station.frontClear;
   doors.push({to,dx:cells[to][0]-cells[room][0],dz:cells[to][1]-cells[room][1],open:gate});
 }
 return doors;
}

/** 已探房间、经门口测到的邻室和完全未知地段分级显示。 */
export function roomVisibility(room:RoomId,station:Survey,cells:Record<RoomId,Cell>):'visited'|'edge'|'fog'{
 if(station.visited.includes(room))return 'visited';
 return station.visited.some(id=>roomDoors(id,station,cells).some(door=>door.to===room))?'edge':'fog';
}

/** 把罗盘门向转成室内实体门槛的坐标。 */
export function doorPoint(dx:number,dz:number):Point{return [CHAMBER_X+dx*6.75,0,dz*6.75];}

/** 取房间在本地站的现场名称。 */
export function roomName(stage:number,id:RoomId):string{return ROOM_THEMES[stage]![ROOMS.indexOf(id)]!;}

/** 返回地面舱口，与每站复位点共用安全通路。 */
export function hatchPoint(stage:number):Point{return ZONES[stage]!.checkpoint;}

/** 夹层依种子藏在维修室、警戒室或分流井的外侧。 */
export function vaultParent(cells:Record<RoomId,Cell>):RoomId{
 return (['split','relay','watch'] as const).find(id=>Math.abs(cells[id][0]-cells.vault[0])+Math.abs(cells[id][1]-cells.vault[1])===1)!;
}
