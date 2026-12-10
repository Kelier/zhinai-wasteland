import type { Point } from '../rules';
import type { RoomId } from './survey';

export type GroundPoint=readonly [x:number,z:number];
export const REGION_DEPTH=66;
export const SOUTH_HUB=76;
export const SOUTH_COAST=117;
export const NORTH_COAST=-427;
export const REGION_SEAMS=Array.from({length:7},(_,i)=>SOUTH_HUB-REGION_DEPTH*(i+.5));
type Node=RoomId|'wonder'|'out';
export interface Province {
  wonder:string; quarters:readonly [string,string,string]; terrain:string; event:string; advice:string;
  ground:number; path:number; light:number; tile:number; phase:'water'|'metal'|'wood'|'earth'|'fire';
  nodes:Record<RoomId|'wonder',GroundPoint>; routes:readonly (readonly Node[])[];
  flows:readonly [GroundPoint,GroundPoint]; size:GroundPoint; period:number; warning:number; duration:number;
}
export const PROVINCES:readonly Province[]=[
  {wonder:'鲸骨潮轮',quarters:['贝壳盐田','鲸骨船坞','退潮浅滩'],terrain:'潮汐盐滩',event:'涨潮横流',advice:'水面亮起时潮流向东推，可以借潮横渡，或绕走盐田。',ground:0x85785e,path:0xb3a180,light:0x72d3cb,tile:6,phase:'water',
   nodes:{entry:[3,27],relay:[-18,16],watch:[18,18],split:[-14,-23],vault:[31,-7],arena:[17,-16],field:[-28,-8],camp:[8,9],wonder:[-8,17]},
   routes:[['entry','wonder','relay','field','split','out'],['entry','watch','vault','arena','split'],['wonder','camp','arena']],flows:[[13,1],[24,-10]],size:[5,3],period:8,warning:1.5,duration:3},
  {wonder:'倒悬舞厅',quarters:['船首残骸','倒悬宴会厅','双烟囱机务甲板'],terrain:'破舷甲板',event:'锅炉喷汽',advice:'阀口闪白后会喷汽，站上铜格栅可以借上升气流跳起。',ground:0x505d61,path:0x8d7462,light:0xf2cd94,tile:7,phase:'metal',
   nodes:{entry:[-15,26],relay:[-24,4],watch:[19,20],split:[14,-22],vault:[30,3],arena:[-19,-17],field:[-29,-9],camp:[3,15],wonder:[20,-3]},
   routes:[['entry','camp','watch','vault','split','out'],['entry','relay','field','arena','split'],['camp','wonder','arena']],flows:[[-20,-4],[15,10]],size:[2.8,3.8],period:5.5,warning:1.1,duration:1.6},
  {wonder:'千眼孢冠',quarters:['芦苇浮村','巨菌根廊','酸莓泥岛'],terrain:'群岛毒沼',event:'孢雾释压',advice:'菌床泛绿后会放出伤害孢雾，沿高亮木栈道可以绕开。',ground:0x455945,path:0x798267,light:0xb8d473,tile:8,phase:'wood',
   nodes:{entry:[18,27],relay:[-21,13],watch:[26,6],split:[-8,-22],vault:[-33,-8],arena:[9,-19],field:[-14,-6],camp:[11,15],wonder:[-11,13]},
   routes:[['entry','camp','wonder','relay','vault','field','split','out'],['entry','watch','arena','split'],['camp','field','arena']],flows:[[-13,-2],[13,-12]],size:[4.9,4.7],period:9,warning:2,duration:4},
  {wonder:'三叠悬瀑',quarters:['雾顶吊桥','断崖泄洪渠','风蚀泉台'],terrain:'断崖水道',event:'瀑底侧风',advice:'瀑雾翻白时风从崖下吹向西北，迎风过滩或走背风索道。',ground:0x536771,path:0x81918e,light:0x86e0df,tile:9,phase:'water',
   nodes:{entry:[-8,26],relay:[24,15],watch:[-27,10],split:[18,-24],vault:[31,-8],arena:[-13,-20],field:[-2,-6],camp:[-14,20],wonder:[20,0]},
   routes:[['entry','camp','watch','arena','field','split','out'],['entry','relay','wonder','vault','split'],['wonder','field']],flows:[[2,-8],[17,-11]],size:[6.3,3.5],period:6,warning:1.3,duration:3.4},
  {wonder:'停摆天文钟',quarters:['倒书广场','天文钟庭','玻璃标本温室'],terrain:'失电校园',event:'校钟共振',advice:'钟纹合拢时踏入铜环，共振会打断周围巡逻者的动作。',ground:0x79716c,path:0xa5927f,light:0xdfc579,tile:10,phase:'earth',
   nodes:{entry:[20,26],relay:[-24,18],watch:[23,3],split:[-16,-23],vault:[-31,-4],arena:[14,-18],field:[-12,-13],camp:[-3,19],wonder:[-19,4]},
   routes:[['entry','camp','relay','vault','field','split','out'],['entry','watch','arena','field'],['camp','wonder','watch'],['wonder','split']],flows:[[-2,5],[8,-11]],size:[4,4],period:6.5,warning:1.8,duration:1.3},
  {wonder:'倒悬日炉',quarters:['黑曜渣岸','太阳熔井','冷凝交换站'],terrain:'玄武岩炉谷',event:'熔缝喷发',advice:'裂缝先变橙再喷火；冷却管外沿始终可绕行。',ground:0x524953,path:0x7f655c,light:0xff944e,tile:11,phase:'fire',
   nodes:{entry:[-16,27],relay:[-29,5],watch:[18,16],split:[12,-22],vault:[29,-5],arena:[-17,-19],field:[-6,-6],camp:[-12,14],wonder:[21,2]},
   routes:[['entry','relay','arena','split','out'],['entry','camp','watch','vault','split'],['camp','field','wonder','vault'],['field','arena']],flows:[[-8,-4],[21,-11]],size:[6,2.6],period:7,warning:2,duration:2.5},
  {wonder:'断轨天环',quarters:['道岔编组场','环轨试验线','末班货站'],terrain:'交错轨场',event:'牵引轨送电',advice:'枕木依次亮黄时离开铁轨，断电后沿轨道穿过货场。',ground:0x555e62,path:0x81827a,light:0xf0ca65,tile:12,phase:'metal',
   nodes:{entry:[12,27],relay:[-27,15],watch:[28,15],split:[0,-22],vault:[-35,-7],arena:[21,-16],field:[-14,-11],camp:[1,14],wonder:[-21,2]},
   routes:[['entry','camp','relay','vault','field','split','out'],['entry','watch','arena','split'],['relay','wonder','arena'],['watch','wonder','field']],flows:[[6,3],[-19,-8]],size:[2.4,8],period:5.8,warning:1.7,duration:1.8},
  {wonder:'极光折射阵',quarters:['冰碛营地','极光镜海','零号冰芯库'],terrain:'蓝冰冰盖',event:'镜面滑冰',advice:'蓝冰会保留移动惯性，提前转向；碎冰与观测路面的抓地力正常。',ground:0x8598a3,path:0xb9c6c2,light:0x90e9d2,tile:13,phase:'water',
   nodes:{entry:[0,27],relay:[-22,14],watch:[24,12],split:[0,-26],vault:[-29,-9],arena:[17,-17],field:[-13,-14],camp:[6,17],wonder:[-19,2]},
   routes:[['entry','relay','wonder','vault','field','split','out'],['entry','camp','watch','arena','split'],['wonder','arena']],flows:[[5,-4],[19,-9]],size:[6.2,4.2],period:1,warning:0,duration:1},
];

/** 将省域局部坐标投到同一片连续地表。 */
export function groundPoint(stage:number,local:GroundPoint):Point{return [local[0],0,SOUTH_HUB-stage*REGION_DEPTH+local[1]];}
/** 旧海岛中靠近某个站的装饰和存档跟随原地区迁移，保留米制偏移。 */
export function relocateZ(z:number,stage=Math.max(0,Math.min(7,Math.floor((87-z)/22)))):number{return z-stage*(REGION_DEPTH-22);}
/** 以半开放区间分配过渡带的归属。 */
export function regionAt(z:number):number{return Math.max(0,Math.min(7,Math.floor((SOUTH_HUB+REGION_DEPTH/2-z)/REGION_DEPTH)));}
/** 取得步行路线的世界坐标，包括下一站的共同衔接点。 */
export function provincePaths(stage:number):Point[][]{
  const province=PROVINCES[stage];
  return province.routes.map(route=>route.map(id=>id==='out'&&stage<7?groundPoint(stage+1,PROVINCES[stage+1].nodes.entry):
    groundPoint(stage,id==='out'?[0,-34]:id==='wonder'?[province.nodes.wonder[0],province.nodes.wonder[1]+5.8]:province.nodes[id])));
}
/** 同一时钟驱动地面预警、危险窗口和实际判定。 */
export function fieldBeat(stage:number,index:number,time:number):'quiet'|'warning'|'active'{
  const p=PROVINCES[stage],phase=(time+index*p.period*.45)%p.period;
  return phase<p.warning?'warning':phase<p.warning+p.duration?'active':'quiet';
}
/** 地形作用区与实物铺面的水平范围一致。 */
export function fieldAt(stage:number,x:number,z:number):number{
  const p=PROVINCES[stage];return p.flows.findIndex(local=>{
    const [cx,,cz]=groundPoint(stage,local);
    return Math.abs(cx-x)<=p.size[0]&&Math.abs(cz-z)<=p.size[1];
  });
}
