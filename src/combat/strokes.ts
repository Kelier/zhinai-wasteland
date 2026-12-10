export type StrokeKind='point'|'cut'|'draw'|'fall'|'lash'|'jab'|'rise';
type Move=readonly [name:string,kind:StrokeKind];
interface Handling { inertia:number; edge:number; moves:readonly [Move,Move,Move] }
export const HANDLING:Readonly<Record<string,Handling>>={
  'shock-tool':{inertia:.84,edge:.72,moves:[['摇节','cut'],['回鞭','lash'],['末节炸响','fall']]},
  'quay-knife':{inertia:.55,edge:.52,moves:[['燕啄','point'],['剪翼','cut'],['挑灯','rise']]},
  ratchet:{inertia:1.32,edge:.80,moves:[['叩钟','jab'],['摆钟','cut'],['沉钟','fall']]},
  'fishing-hook':{inertia:1.04,edge:.81,moves:[['探潮','point'],['折钩','draw'],['卷索','draw']]},
  sickle:{inertia:.82,edge:.59,moves:[['掠叶','cut'],['翻叶','rise'],['满月','cut']]},
  'ground-rod':{inertia:1.05,edge:.63,moves:[['点闸','jab'],['横桥','cut'],['落闩','fall']]},
  'brine-saw':{inertia:.92,edge:.86,moves:[['试冰','point'],['拨雪','rise'],['穿霜','point']]},
  'slug-hammer':{inertia:1.63,edge:.88,moves:[['垂炉','fall'],['摇炉','cut'],['碎窑','fall']]},
  'kelp-pole':{inertia:1.18,edge:.78,moves:[['送戟','point'],['绞潮','draw'],['压橹','cut']]},
  'lithic-blade':{inertia:1.13,edge:.74,moves:[['开礁','cut'],['翻浪','rise'],['潮头断','fall']]},
  'heat-stamp':{inertia:.65,edge:.46,moves:[['点朱','jab'],['抹印','cut'],['封泥','jab']]},
  tidebreaker:{inertia:1.52,edge:.83,moves:[['开闸','rise'],['分浪','cut'],['断潮','fall']]},
};
interface Kinetics { arc:number; reach:number; load:number; active:number; recovery:number; force:number; width:number }
const KINETICS:Record<StrokeKind,Kinetics>={
  point:{arc:.16,reach:1.16,load:.100,active:.115,recovery:.15,force:1.02,width:.15},
  cut:{arc:2.28,reach:.98,load:.092,active:.173,recovery:.15,force:.95,width:.17},
  draw:{arc:1.36,reach:1.03,load:.129,active:.195,recovery:.17,force:.94,width:.22},
  fall:{arc:.25,reach:.91,load:.162,active:.142,recovery:.24,force:1.25,width:.40},
  lash:{arc:2.71,reach:1.13,load:.098,active:.19,recovery:.15,force:1.08,width:.19},
  jab:{arc:.24,reach:.79,load:.060,active:.090,recovery:.13,force:.92,width:.24},
  rise:{arc:1.53,reach:.99,load:.108,active:.159,recovery:.165,force:1.03,width:.21},
};
export interface SwingMotion {kind:StrokeKind;inertia:number;edge:number;active:number;width:number}
export interface BladeGeometry {arc:number;side:number;motion?:SwingMotion}
export const SWEEP_STEPS=24;

/** 将三连段、器型与惯性解析成攻防双方共用的秒制动作时钟。 */
export function composeSwing(id:string,chain:number,tempo:number,bonus:{dash:boolean;perfect:boolean}){
  const grip=HANDLING[id],[name,kind]=grip.moves[chain],k=KINETICS[kind];
  const mass=grip.inertia,speed=Math.sqrt(tempo),finisher=chain===2?1.15:1;
  const windup=k.load*(.55+mass*.45)*speed*(bonus.dash?.62:1)*finisher;
  const active=k.active*speed*(.76+.24*mass);
  return {name,windup,duration:windup+active+k.recovery*speed*(.55+.45*mass)*finisher,
    arc:k.arc*(.78+.24*mass)*(chain===2?1.18:1)*(bonus.dash?1.13:1),side:chain===1?-1:1,
    reach:k.reach*(chain===2?1.10:1)*(bonus.dash?1.15:1),lift:kind==='fall'?.81:kind==='rise'?-.36:.09,
    force:k.force*(chain===2?1.36:chain===1?1.09:1)*(bonus.perfect?1.75:bonus.dash?1.28:1),
    motion:{kind,inertia:mass,edge:grip.edge,active,width:k.width}};
}

/** 以刃尖、本地偏角与接触部位描述整条运动曲线。距离相对于装备射程，高度使用世界单位。 */
export function bladeSample(profile:BladeGeometry,u:number){
  const motion=profile.motion!,kind=motion.kind,s=profile.side;
  const ease=u*u*(3-2*u);
  let angle=(ease-.5)*profile.arc*s,radius=.95,inner=kind==='cut'||kind==='rise'?.13:motion.edge*.68,height=.10*Math.sin(Math.PI*u);
  switch(kind){
    case 'point':case 'jab':
      angle=s*(1-ease)*profile.arc*.5;radius=.22+.78*ease;inner=kind==='point'?.83:.65;
      height=.08*Math.sin(u*Math.PI);break;
    case 'fall':
      angle=(.46-ease)*profile.arc*s;radius=.65+.33*ease;inner=.69;
      height=1.22-1.65*ease;break;
    case 'draw':
      angle=(.63-ease)*profile.arc*s;radius=1-.60*ease;inner=.78;
      height=.23-.35*ease;break;
    case 'lash':
      radius=.64+.36*Math.sin(u*Math.PI*.84);inner=.65;break;
    case 'rise':
      radius=.76+.23*Math.sin(u*Math.PI*.78);height=-.48+1.17*ease;break;
  }
  return {x:Math.sin(angle)*radius,z:Math.cos(angle)*radius,height,inner,angle,radius};
}

/** 在当前模拟步扫过的刃段上求最近点，由接触位置决定冲量与伤害。 */
export function sweepHit(profile:BladeGeometry,side:number,forward:number,dy:number,reach:number,padding:number,from:number,to:number){
  const m=profile.motion!,rr=m.width+padding;
  if(forward < -rr&&m.kind!=='cut'&&m.kind!=='lash')return;
  for(let i=from;i<=to;i++){
    const p=bladeSample(profile,i/SWEEP_STEPS),tx=p.x*reach,tz=p.z*reach;
    const on=Math.max(p.inner,Math.min(1,(side*tx+forward*tz)/(tx*tx+tz*tz)));
    if(Math.hypot(side-on*tx,forward-on*tz)>rr||Math.abs(dy-p.height)>.85+padding)continue;
    const edge=Math.max(0,1-Math.abs(on-m.edge)*1.75);
    const weight=m.inertia*(.72+.45*edge);
    let lateral=0,axial=1;
    if(m.kind==='cut'||m.kind==='rise'||m.kind==='lash'){lateral=profile.side*Math.cos(p.angle);axial=.24-profile.side*Math.sin(p.angle);}
    if(m.kind==='draw'){lateral=-Math.sin(p.angle)*.9;axial=-Math.cos(p.angle);}
    return {sample:i,power:.64+.47*edge,side:lateral*weight*5.6,forward:axial*weight*(m.kind==='fall'?7.6:5.6),
      stagger:.11+weight*(m.kind==='fall'?.27:.14)};
  }
}

/** 每帧只处理新经过的采样段；即使帧率变低，夹在两帧之间的刃迹也能命中。 */
export function sweepEnd(elapsed:number,windup:number,active:number):number{
  return elapsed<windup?-1:Math.min(SWEEP_STEPS,Math.floor((elapsed-windup)/active*SWEEP_STEPS));
}

/** 单次出手独有的命中账本，跨渲染帧保留次数、首击和汽化消费。 */
export class SwingWindow<T>{
  end=-1;
  hit=new Set<T>();
  vaporized=false;
  /** 新一段可再次命中同一敌人。 */
  reset():void{this.end=-1;this.hit.clear();this.vaporized=false;}
}

/** 挥动惯性较高的装备时压低移动速度，轻装保留转移位置的余量。 */
export function swingMobility(motion:SwingMotion|undefined):number{
  return Math.min(.94,Math.max(.43,1.12-.38*(motion?.inertia??1)));
}
