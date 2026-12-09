import type {EnemyKind} from '../rules';

export type Rank='runner'|'scout'|'brute'|'warden';
export type Pattern='dart'|'fork'|'fan'|'comb'|'spiral'|'crown'|'rush'|'hook'|'rail'|'scissors'|'well'|'steps'|'islands'|'tide';
export interface Move {name:string;pattern:Pattern}
export interface Species {name:string;rank:Rank;moves:readonly [Move,Move,Move]}
export interface Colony {name:string;signal:number;shell:number;shadow:number;edge:number;tell:string;species:readonly [Species,Species,Species,Species]}
type Entry=readonly [string,Pattern,string,Pattern,string,Pattern,string];

/** 物种表的每一行动都用于实际出招，也供图鉴解释。顺序是常规、变招和绝招。 */
function species(rank:Rank,[name,a,first,b,second,c,third]:Entry):Species{
  return {name,rank,moves:[{name:first,pattern:a},{name:second,pattern:b},{name:third,pattern:c}]};
}

/** 固定每站四种职责，确保造型、遭遇与档案使用相同的索引。 */
function colony(name:string,signal:number,shell:number,shadow:number,edge:number,tell:string,...entries:[Entry,Entry,Entry,Entry]):Colony{
  return {name,signal,shell,shadow,edge,tell,species:[species('runner',entries[0]),species('scout',entries[1]),species('brute',entries[2]),species('warden',entries[3])]};
}

export const COLONIES:readonly Colony[]=[
  colony('失潮甲群',0xffbb62,0xc96640,0x3c444e,0xf1d197,'钳足抬起才会锁定路线。走出双钳之间的交叉线，绕到盐壳腹侧。',
    ['盐瓷剪蟹','fork','双钳点射','rush','横沙突进','scissors','合剪'],
    ['浮鳍筛鲎','dart','筛盐针','fan','抖鳍扬沙','islands','浮标落点'],
    ['舷板寄居兽','well','壳槌','comb','舷板排钉','tide','翻滩'],
    ['退潮王舷','scissors','断缆双钳','rush','拖锚犁沙','tide','三叠退潮']),
  colony('失压船班',0x75ebcb,0x487a72,0x343f47,0xcfab73,'雾中先看舷灯。链钩亮起时横移；轮机倾泻时从相邻两束水柱之间穿过。',
    ['空盔水手','dart','泄压铆钉','hook','缆钩回收','fan','舷窗齐射'],
    ['引航灯魇','fork','双灯引渡','steps','航标漂移','spiral','雾灯巡弋'],
    ['沉柜潜工','rail','蒸汽直冲','well','压舱铁','comb','封门栓'],
    ['末班潜钟','hook','深水曳绳','comb','轮舱泄压','islands','弃船钟鸣']),
  colony('泥肺浮岛',0xc8ec75,0x788648,0x49405b,0xdbab80,'见到囊瓣张开就换位。孢池留在标出的脚印，走向没有种囊的一侧。',
    ['芦鳃行囊','dart','芦管孢针','well','根囊破土','steps','寄生径'],
    ['藻伞漂母','fork','伞沿滴落','spiral','旋孢','islands','孢群下沉'],
    ['枯根背囊','well','泥肺打嗝','hook','须根倒卷','crown','脱壳播种'],
    ['七孔泥肺','fan','肺叶喷雾','steps','泥层换气','islands','七孔齐鸣']),
  colony('风切翼群',0x8de8ff,0x517e94,0x353953,0xe5d3a8,'翼尖合拢才开始俯冲。横穿它刚标出的风道，等翅膀展开再近身。',
    ['折瀑涉禽','dart','断水啄','rush','沿岸掠击','fork','分水喙'],
    ['铜翼剪燕','fork','飞羽双锋','scissors','剪风','rush','折翼坠袭'],
    ['闸背鹈机','fan','兜水散射','rail','溢洪','tide','卷浪'],
    ['逆瀑风仪','rush','试风俯冲','scissors','峡口剪切','spiral','倒悬风眼']),
  colony('夜校缺席册',0xfbd79c,0x9c624e,0x3e4656,0xe5d1a0,'粉笔画完才结算。先辨认平行线和交叉线，交卷时击中翻开的书脊。',
    ['折页点名簿','dart','粉笔点名','scissors','错题红线','fan','飞页'],
    ['复写纸蛾','fork','复写墨点','steps','订正轨迹','comb','装订排孔'],
    ['移柜教具','well','讲台落印','rail','直尺扫堂','crown','散页重排'],
    ['无人监考席','comb','课桌分列','scissors','尺规作图','islands','闭卷铃响']),
  colony('窑脊地层',0xff8555,0x764d48,0x363541,0xf1b76e,'烧红的节段是出招信号。熔井顺着地面依次打开，横过钻掘轴线再还击。',
    ['炉渣钻蠕','dart','吐渣','rush','探钻','steps','余热钻孔'],
    ['炭灯游蚋','fork','跳火','spiral','火屑轮','well','灯囊脱落'],
    ['玄武窑蜥','fan','炉口碎石','steps','犁火','tide','退炉'],
    ['地幔烧成窑','rail','主钻出渣','steps','地层递爆','crown','釜心开花']),
  colony('无终点编组',0xf4bf69,0x597574,0x343845,0xe2bb7a,'信号灯变红后车道锁死。预警之间留有空轨，可沿空轨反向接近车头。',
    ['断票走轮','dart','打孔钉','rail','单轨冲流','comb','连号检票'],
    ['鸣笛信号梭','fork','双灯切换','scissors','调度道岔','fan','调车哨'],
    ['脱轨推雪犁','rush','挂钩顶推','comb','集电梳','steps','枕木脱落'],
    ['零点编组长','comb','三线会车','hook','摘挂牵引','scissors','终点道岔']),
  colony('零度抄本',0x97e4fa,0x799cb2,0x544666,0xe9e5d1,'看冰层中提前亮起的核心。假象之间的空隙能穿过，实心棱镜才是攻击起点。',
    ['错层标本','dart','冷封穿刺','fork','镜像分叉','scissors','切片'],
    ['偏振漂片','fork','偏光束','spiral','雪片进动','crown','环状散射'],
    ['空心冻柜','well','凝冰落印','rail','冷阱照射','islands','标本分装'],
    ['第零号留样','fork','双相测读','spiral','抄本进动','tide','极昼覆写']),
];

/** 稳定的存档机型对应地图物种，数值骨架仍可读取旧档。 */
export function speciesFor(stage:number,kind:EnemyKind):Species{
  return COLONIES[stage].species[kind==='can'?0:kind==='drone'?1:kind==='heavy'?2:3];
}

export const PATTERN_HINT:Record<Pattern,string>={
  dart:'单发锁点，迈开一步即可避开',fork:'双弹分叉，中央留缝',fan:'扇面齐射，从两弹之间穿过',
  comb:'三道平行射线，换到空轨',spiral:'三轮错角旋射，沿弹隙转移',crown:'环形外扩，远处弹隙更宽',
  rush:'沿已锁直线冲刺，横移后追击',hook:'线内受击会被拉近，横穿瞄线',
  rail:'直线瞬发，退到瞄线外',scissors:'交叉双束，避开交点',well:'单个落点，离开圆圈',
  steps:'三处依次引爆，横切标线',islands:'三处包围落点，沿圆圈之间撤出',tide:'两翼先落，中央延迟引爆',
};

/** 守卫绝招在通用形状上增加独立的第二拍、安全方向或发射器。 */
export const FINALES={
  '三叠退潮':{score:'undertow',hint:'左潮、右潮、中央依次翻起。先向外走，再切回已熄灭的一侧'},
  '弃船钟鸣':{score:'evacuate',hint:'泄压点依次落下，最后一声钟打出两道纵向水线，中轴留空'},
  '七孔齐鸣':{score:'vents',hint:'六个外囊分三对开启，中央第七孔最后喷发，可从相邻孔之间撤出'},
  '倒悬风眼':{score:'eyewall',hint:'三轮翼刃错角外旋，风眼随后俯冲；沿弹隙移动后横切冲线'},
  '闭卷铃响':{score:'closedbook',hint:'两列桌位从前向后落印，中央走廊先安全。铃尾沿中线扫过，及时换列'},
  '釜心开花':{score:'crucible',hint:'两圈炉渣先后外扩，第二圈射向首圈弹隙。等它锁定后再换角'},
  '终点道岔':{score:'switchyard',hint:'双线交叉后外轨封闭。让过交叉点，再进入中央空轨'},
  '极昼覆写':{score:'whiteout',hint:'两翼冻结、中央覆写，第二次读数在前后方结冰。沿刚解冻的侧翼撤离'},
} as const;
/** 图鉴展示与执行时使用同一个首领变奏标识。 */
export function finaleFor(move:Move){return FINALES[move.name as keyof typeof FINALES];}
/** 先给出本场首领的专用解法，普通招式使用对应的空间规律。 */
export function moveHint(move:Move):string{return finaleFor(move)?.hint??PATTERN_HINT[move.pattern];}
