import type {EffectId,Skill,Trigger} from '../loadout/skills';

export interface CircuitPose{
 lean:number;turn:number;roll:number;knee:number;shift:number;neck:number;lift:number;cant:number;feed:number;
}
/** 动作以角色自身的轴和骨架单位编写，脚底仍由地面锁定器求解。 */
function stance(lean:number,turn:number,roll:number,knee:number,shift:number,neck:number,lift:number,cant:number,feed=0):CircuitPose{
 return {lean,turn,roll,knee,shift,neck,lift,cant,feed};
}
const REST=stance(0,0,0,0,0,0,0,0);
const POSES={
 brace:stance(-.22,-.26,.08,-.24,-.055,.16,.24,-.19),
 drive:stance(-.39,.14,-.10,-.12,.075,.21,-.21,.16),
 lift:stance(.22,-.22,.06,.045,-.05,-.10,.53,-.31),
 drop:stance(-.47,.32,.11,-.30,.055,.24,-.54,.23),
 sweep:stance(-.20,-.74,-.24,-.14,-.13,.12,.04,-.66),
 reverse:stance(.12,.80,.21,-.10,.13,-.17,.10,.71),
 reel:stance(.38,.49,-.15,-.20,.10,-.29,.40,.48),
 aim:stance(-.29,.07,-.21,-.17,-.07,.17,.08,-.20),
 guard:stance(-.12,.53,.17,-.27,.06,-.12,.48,.88),
 tuck:stance(-.48,-.13,-.16,-.34,-.04,.27,-.07,.65,.64),
 spring:stance(.12,-.06,-.09,.055,.08,-.18,.24,-.54),
 palm:stance(.10,-.34,-.09,-.11,-.04,-.27,.26,-.65,.98),
 crank:stance(-.21,.41,-.17,-.14,.055,-.20,.08,-1.00,.88),
 cross:stance(-.17,-.45,.12,-.19,-.07,-.19,-.08,.91,.87),
 slip:stance(-.29,-.60,.32,-.24,-.16,.15,-.19,.52),
 leanOut:stance(.26,-.48,-.33,-.11,.15,-.18,.26,-.49),
 stamp:stance(-.28,.06,-.16,-.32,.09,.26,-.31,.16),
 bow:stance(-.42,.05,.12,-.17,-.04,-.14,-.24,.08,.42),
 shoulder:stance(.07,.50,-.21,-.12,.09,-.13,.41,.34,.28),
} as const;
type Posture=keyof typeof POSES;
type Phrase=readonly [action:string,posture:Posture,finish:Posture];
const STEPS:Record<Trigger,readonly Phrase[]>={
 hit:[['沉肩顶压','brace','drive'],['引线挑腕','aim','lift'],['压低冷芯','aim','bow'],['钩住回拽','drive','reel'],['抬肘合甲','lift','guard'],['收掌回温','cross','palm'],['顶肩推阀','shoulder','drive'],['横倾借步','slip','spring'],['拢壳入仓','palm','cross'],['托匣扳簧','cross','crank'],['压步回正','tuck','spring']],
 critical:[['定轴凿入','aim','drive'],['举杆引弧','aim','shoulder'],['俯身压棱','aim','drop'],['绷臂收线','aim','reel'],['侧颊抵盾','aim','guard'],['托住回流','aim','palm'],['锁肩加压','brace','shoulder'],['偏头撤身','aim','slip'],['收指扣筒','aim','cross'],['翻匣归轨','aim','crank'],['缩身蹬起','aim','spring']],
 melee:[['俯身踏震','lift','stamp'],['反腕挑电','sweep','lift'],['下切冰弧','shoulder','sweep'],['探刃回勾','sweep','reel'],['横刃架肩','reverse','guard'],['收锋抹刃','sweep','palm'],['举刃下压','lift','drop'],['侧身带刃','reverse','slip'],['收柄接壳','reverse','cross'],['倒腕换把','cross','reverse'],['劈后收步','drop','leanOut']],
 kill:[['碎芯下砸','shoulder','drop'],['扯出余电','reel','lift'],['侧倾倒液','leanOut','bow'],['勾壳入怀','lift','reel'],['翻片挡胸','palm','guard'],['捧罐收腹','bow','palm'],['扳阀挺身','crank','spring'],['踏壳借势','stamp','drive'],['兜取落壳','bow','cross'],['翻转空匣','palm','crank'],['卸力转髋','reel','slip']],
 reload:[['倒匣撞压','crank','stamp'],['横搭两极','cross','shoulder'],['压匣开闸','palm','drop'],['绞匣回钩','crank','reel'],['举匣护面','palm','lift'],['旋盖补液','crank','palm'],['旋阀顶肩','crank','drive'],['换手压步','cross','slip'],['拨弹归仓','lift','cross'],['拉簧合膛','palm','shoulder'],['合匣弹起','crank','spring']],
 dash:[['铲步推浪','slip','stamp'],['掠地甩弧','slip','reverse'],['压髋拖冰','slip','sweep'],['贴地拧腰','tuck','reel'],['蜷身拢盾','tuck','guard'],['回身接流','slip','palm'],['蹬地上肩','tuck','drive'],['低身送步','tuck','slip'],['侧滑兜弹','slip','cross'],['滑中旋仓','slip','crank'],['落步再蹬','stamp','spring']],
 hurt:[['缩腹泄压','tuck','leanOut'],['侧肩回电','guard','reverse'],['抱臂封霜','guard','tuck'],['退身反抓','leanOut','reel'],['交臂闭甲','leanOut','guard'],['躬身压伤','leanOut','palm'],['挺身回顶','leanOut','drive'],['侧滚脱身','guard','slip'],['掩胸接盒','guard','cross'],['让肩换匣','guard','crank'],['收膝卸力','leanOut','spring']],
 secure:[['提印落震','bow','stamp'],['举签送电','bow','lift'],['俯身封冰','bow','drop'],['收绳带箱','bow','reel'],['举印护胸','bow','guard'],['托瓶回温','palm','bow'],['上印加压','bow','shoulder'],['收签蹬步','bow','drive'],['接件入袋','cross','bow'],['旋钮交割','bow','crank'],['盖印回身','stamp','reverse']],
};
const ORDER:readonly EffectId[]=['pressure','conduit','frost','draw','shield','repair','overdrive','stride','reserve','recycle','reset'];
interface Cadence{opening:Posture;wind:number;accent:number;length:number;delivery:string}
const BEATS:Record<Trigger,Cadence>={
 hit:{opening:'brace',wind:.15,accent:.37,length:.62,delivery:'迎住枪口回跳'},
 critical:{opening:'aim',wind:.24,accent:.46,length:.74,delivery:'侧头稳住准线'},
 melee:{opening:'sweep',wind:.19,accent:.36,length:.77,delivery:'刃口咬住目标'},
 kill:{opening:'reel',wind:.24,accent:.53,length:.92,delivery:'回身接住碎件'},
 reload:{opening:'cross',wind:.25,accent:.48,length:.84,delivery:'合仓换手'},
 dash:{opening:'tuck',wind:.11,accent:.31,length:.61,delivery:'沉髋贴地滑行'},
 hurt:{opening:'leanOut',wind:.10,accent:.34,length:.68,delivery:'让肩吸收冲击'},
 secure:{opening:'bow',wind:.25,accent:.56,length:1.02,delivery:'接过封存签'},
};
const DECAY:Record<EffectId,number>={pressure:.09,conduit:-.04,frost:.15,draw:.18,shield:.08,repair:.16,overdrive:.03,stride:-.06,reserve:.11,recycle:.02,reset:-.08};
/** 每个回路都指定发力姿态、收势、触发动作和演出时长。 */
export function scoreFor(skill:Skill){
 const [name,attack,resolve]=STEPS[skill.trigger][ORDER.indexOf(skill.effect)],beat=BEATS[skill.trigger];
 return {name,attack,resolve,...beat,length:beat.length+DECAY[skill.effect]};
}
/** 用缓入缓出连接四个关键姿态，事件结束时准确返回正常操控姿态。 */
export function circuitPose(skill:Skill,seconds:number):CircuitPose{
 const s=scoreFor(skill),u=seconds/s.length;
 if(u<=0||u>=1)return REST;
 const frames:readonly [number,CircuitPose][]=[[0,REST],[s.wind,POSES[s.opening]],[s.accent,POSES[s.attack]],[.70,POSES[s.resolve]],[.79,POSES[s.resolve]],[1,REST]];
 const i=frames.findIndex(([t])=>t>=u),[lo,a]=frames[i-1],[hi,b]=frames[i];
 const f=(u-lo)/(hi-lo),w=f*f*(3-2*f);
 return blendPoses(a,b,w);
}

/** 同帧触发数个回路时平滑合成肩、胯和枪座，避免在两个姿态之间跳切。 */
export function blendPoses(a:CircuitPose,b:CircuitPose,w:number):CircuitPose{
 return stance(a.lean+(b.lean-a.lean)*w,a.turn+(b.turn-a.turn)*w,a.roll+(b.roll-a.roll)*w,a.knee+(b.knee-a.knee)*w,
  a.shift+(b.shift-a.shift)*w,a.neck+(b.neck-a.neck)*w,a.lift+(b.lift-a.lift)*w,a.cant+(b.cant-a.cant)*w,a.feed+(b.feed-a.feed)*w);
}

export const FOOTPRINTS:Record<Trigger,string>={hit:'圆形扩散',critical:'前后贯线',melee:'身前扇面',kill:'四瓣碎裂',reload:'十字槽线',dash:'身后拖尾',hurt:'近身反震',secure:'菱形封印'};
/** 沿当地角度计算范围边界，零度为角色前方。图形与命中使用同一条函数。 */
export function fieldRadius(trigger:Trigger,angle:number):number{
 const c=Math.cos(angle),s=Math.sin(angle);
 switch(trigger){
  case 'hit':return 3.28;
  case 'critical':return 1/Math.hypot(c/4.65,s/1.20);
  case 'melee':return 1.04+2.68*Math.max(0,Math.min(1,(c+.24)*1.85));
  case 'kill':return 2.64+.83*Math.cos(4*angle);
  case 'reload':return 2.32+1.35*Math.cos(2*angle)**6;
  case 'dash':return 1.42+2.61*Math.max(0,-c)**2;
  case 'hurt':return 2.80;
  case 'secure':return 4.19/(Math.abs(c)+Math.abs(s));
 }
}
/** 在相同的世界朝向中判定敌人，限制跨楼层误伤。 */
export function insideField(trigger:Trigger,dx:number,dy:number,dz:number,yaw:number):boolean{
 const angle=Math.atan2(-dx,-dz)-yaw;
 return Math.abs(dy)<=2&&Math.hypot(dx,dz)<=fieldRadius(trigger,angle);
}

/** 可预见的挥刃和装填在触发前先移重心，未命中或中断时不会发出结果特效。 */
export function preparationPose(skill:Skill,u:number):CircuitPose{
 const pose=POSES[scoreFor(skill).attack],weight=.78*Math.sin(Math.PI*Math.min(1,Math.max(0,u)))**2;
 return stance(pose.lean*weight,pose.turn*weight,pose.roll*weight,pose.knee*weight,pose.shift*weight,pose.neck*weight,pose.lift*weight,pose.cant*weight,pose.feed*weight);
}

/** 侧移闪避沿真实位移留下尾迹，远程与刀工以接触点相对施放者的位置定轴。 */
export function circuitYaw(trigger:Trigger,bodyYaw:number,hero:{x:number;z:number},at:{x:number;z:number},dash?:{x:number;z:number}):number{
 const aimed=trigger==='hit'||trigger==='critical'||trigger==='melee'||trigger==='secure';
 const x=trigger==='dash'&&dash?dash.x:aimed?at.x-hero.x:0,z=trigger==='dash'&&dash?dash.z:aimed?at.z-hero.z:0;
 return x*x+z*z>.0025?Math.atan2(-x,-z):bodyYaw;
}
