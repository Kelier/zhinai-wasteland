/** 行对应南北，列对应东西。字母直接标注游戏实体，空格是不可通行的楼外空间。 */
export interface FloorPlan { name:string; note:string; rows:readonly string[] }

export const FLOOR_PLANS:readonly FloorPlan[]=[
  {name:'汇流双廊',note:'从双管井的两侧绕回阀房，补给在侧廊尽头。',rows:[' S.+', ' ..', ' K.B']},
  {name:'阶梯盐池',note:'沿盐池边逐级折返，下池的支路通向泵闸。',rows:['S..', 'R.K.', '  .+.', '    B']},
  {name:'三联筒仓',note:'贯穿料仓的横廊连通三座卸料口，任意一只解锁料斗都能给终端卸压。',rows:[' +   K', 'S.....', '.. R .', '   B']},
  {name:'苗床回字庭',note:'绕苗床一周都能回到分岔，背面的育苗灯与灌溉泵各有一条供电线。',rows:[' K.', 'S...', '.~+R', '....', '  B']},
  {name:'并联热交换器',note:'两列铜隔间之间有近路，可从中段横穿换热管列。',rows:[' S..K', ' ....', '+R  .B']},
  {name:'吊井环台',note:'隔着护栏能看见对岸。绕井取钥后，从吊机脚下进锁门。',rows:['  K', 'S...', '.~ .', '....B', ' +']},
  {name:'长线分拣台',note:'主输送线横贯厂房，传送带南北两侧各有一段回路。',rows:['S.R  +', '......B', '   ..K']},
  {name:'滤池蜂巢',note:'滤池分成相连的工作单元，穿过中间滤室可以换到另一排。',rows:['  .K', ' S..', 'R...+', ' ...', '   .B']},
  {name:'影壁折院',note:'黑瓷屏风围出前后两院，取钥后折回影壁另一面。',rows:['S.   K', '... ..', '  ...+', '   .', '   B']},
  {name:'梳齿歧管',note:'阀列像梳齿从总管伸出。留意北侧尽头与南侧的锁门。',rows:['S. K .+', '.......', ' . . R', '   B']},
  {name:'错层宿舍',note:'双排宿舍经值班间相通，两处值班台分别守在门内与背街。',rows:[' S.+', ' ...', 'K...', '  .RB']},
  {name:'双桁铁路桥',note:'两道跨桥沿轨并行，桥头和中继处都有换线口。',rows:['S....K', '..~. .', ' R....', ' +  . ', '    B']},
  {name:'分岔灰岩脊',note:'岩缝把主厅切成两翼，沿岩脊折入北面的取样室。',rows:['S.  .K', '.....', '.. .', '+  ..B']},
  {name:'玻璃十字廊',note:'四个试验翼在采光廊相交，长翼通向隔离温室。',rows:['  +', ' S..', 'R....K', ' .. .', '  B']},
  {name:'炉前折返场',note:'两条炉道尽头相通，铸料库和烫印闸分踞两端。',rows:['S...R+', '..  ..', ' K ...', '   B']},
  {name:'舷侧压载舱',note:'船腹绕压载池闭合，沿船舷排水后，再去艏部的舱门复位。',rows:['   K', ' SR..', '..~ .', ' ...+', '  .', '  B']},
  {name:'尽头式站台',note:'在三条断轨间穿过检票厅，沿外侧站台回到终点闸。',rows:['S...  +', '.. ...K', ' R....', '  .', '  B']},
  {name:'三室母盘',note:'三个压力室向中央母盘汇合，最后一道锁在南侧泄压口。',rows:['  .K.', ' S...+', 'R.~ ..', ' ....', '  ..', '   B']},
];

export type ValveMode='single'|'both'|'either'|'ordered';
interface ValveRule {mode:ValveMode; stations:readonly string[]}
/** 双站的第一项对应图上的 R，第二项对应 K。不同工序允许串联、并联或择路。 */
export const VALVES:readonly ValveRule[]=[
  {mode:'single',stations:['阀门钥匙']},{mode:'ordered',stations:['开启进水闸','校准潮尺']},
  {mode:'either',stations:['释放西料斗','释放东料斗']},{mode:'both',stations:['复位灌溉泵','接通育苗灯']},
  {mode:'both',stations:['冷路通流','热路通流']},{mode:'single',stations:['吊井制动销']},
  {mode:'either',stations:['注销北线工单','注销南线工单']},{mode:'ordered',stations:['启动反冲洗','复位滤轴']},
  {mode:'single',stations:['黑瓷印信']},{mode:'both',stations:['复位低压阀','复位高压阀']},
  {mode:'either',stations:['唤醒西值班台','唤醒东值班台']},{mode:'both',stations:['接合北桥轨','接合南桥轨']},
  {mode:'single',stations:['探井样芯']},{mode:'ordered',stations:['升起遮光板','校准光栅']},
  {mode:'both',stations:['给炉床供能','松开落锤']},{mode:'ordered',stations:['排空压载水','复位舱门']},
  {mode:'either',stations:['重开侧站闸','重开正站闸']},{mode:'both',stations:['起动舒张泵','起动收缩泵']},
];

/** 每层的横向和纵向净跨决定哪些房间连成大厅，哪些连接只够形成侧门。 */
const CLEAR_SPANS:readonly (readonly [number,number])[]=[
  [5.4,3.8],[6.4,4.1],[8.3,3.4],[3.8,6.8],[4.0,6.1],[3.4,3.4],
  [9.2,3.6],[5.1,5.7],[3.2,3.9],[8.7,3.2],[3.6,4.4],[8.6,3.35],
  [4.3,6.7],[7.1,7.1],[6.6,4.3],[3.5,5.8],[8.9,4.0],[5.5,6.9],
];
/** 终端闸门用固定门扇，普通开口取本层的轴向净跨。 */
export function passageWidth(index:number,direction:number,arena:boolean):number{
  return arena?3.8:CLEAR_SPANS[index][direction<2?0:1];
}
