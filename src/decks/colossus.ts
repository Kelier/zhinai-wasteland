import {MACHINE_PARTS,machineInks} from './machinery';
import {hitMaterial} from '../threats/hitMaterial';
import { Group,Mesh,MeshBasicMaterial } from '../native';
import type {EnemyRig} from '../threats/models';
import { piece } from '../world';
import type { BossMove, DeckTheme } from './layout';

const FRAMES={
  concrete:[0x677777,0x425351],
  truss:[0x9e8d61,0x435d5e],
  basalt:[0x605f73,0x3c444f],
  canopy:[0x739877,0x45665d],
  copper:[0xa27455,0x6e5d50],
  coolant:[0x638a9b,0x435e6b],
} as const;

export const BOSS_TELLS:Record<BossMove,string>={
  wave:'追踪冲击',fan:'扇形弹幕',leap:'跨舱跃击',spiral:'旋涡弹幕',cross:'十字过载',summon:'唤醒维护群',
};

/** 以主题指定的动作机构、轮廓和局部光源装配巨像。 */
export function assembleColossus(theme:DeckTheme):EnemyRig{
  const root=new Group(),body=new Group();root.add(body);
  const arms:Group[]=[],lamps:Mesh[]=[],surfaces:{mesh:Mesh;base:Mesh['material']}[]=[];
  const [metal,frame]=FRAMES[theme.architecture];
  const head=new Group();head.position.set(0,2.48,.26);head.scale.setScalar(1.32);body.add(head);
  const crown=theme.arena%3;
  piece(head,frame,[0,0,0],[.97,.59,.63],crown===1?'cylinder':'case');
  piece(head,metal,[0,.28,-.04],[1.11,.16,.75]);
  for(let i=0;i<3+crown;i++){
    const x=(i-(2+crown)*.5)*.18;
    lamps.push(piece(head,theme.light,[x,.04,.34],[.10,.22-i*.014,.045],'case',true));
  }
  for(const side of [-1,1])piece(head,metal,[side*.53,-.14,0],[.20,.47,.52],'cylinder');
  for(let j=0;j<5;j++)piece(body,j%2?metal:frame,[.53+j*.10,.97+j*.21,-.65-j*.11],[.29,.36,.32]);
  const shape=theme.patterns[0];
  const hue=theme.light;
  const wide=shape==='wave'||shape==='cross',lift=shape==='fan'||shape==='summon';
  piece(body,frame,[0,.39,0],[wide?2.28:1.97,.62,1.47]);
  piece(body,metal,[0,1.45,0],[lift?1.47:1.71,lift?1.96:1.66,1.49],shape==='fan'||shape==='spiral'?'cylinder':'box');
  piece(body,frame,[0,1.73,.68],[.85,.76,.29]);
  lamps.push(piece(body,hue,[0,1.74,.86],[.51,.52,.075],'box',true));
  for(const side of [-1,1]){
    const arm=new Group();arm.position.set(side*.93,1.72,0);body.add(arm);arms.push(arm);
    piece(arm,frame,[side*.19,0,0],[.54,.49,.52]);
    if(shape==='wave'){
      piece(arm,metal,[side*.34,-.44,.27],[.64,.73,.79]);
      piece(arm,frame,[side*.34,-.70,.59],[.66,.39,.68]);
      lamps.push(piece(arm,hue,[side*.33,-.58,.94],[.347,.127,.063],'box',true));
    }else if(shape==='fan'){
      piece(arm,metal,[side*.38,.04,.09],[.72,1.15,.42]);
      for(let i=0;i<3;i++)lamps.push(piece(arm,hue,[side*.38,i*.31-.30,.33],[.54,.07,.045],'box',true));
    }else if(shape==='leap'){
      piece(arm,metal,[side*.29,-.57,0],[.34,1.38,.42]);
      piece(arm,frame,[side*.34,-1.07,.32],[.47,.37,1.02]);
    }else if(shape==='spiral'){
      piece(arm,metal,[side*.24,0,0],[.65,1.0,1.0],'cylinder');
      piece(arm,frame,[side*.3,.52,0],[.65,.18,.65],'cylinder');
      lamps.push(piece(arm,hue,[side*.3,.632,0],[.56,.11,.58],'cylinder',true));
    }else if(shape==='cross'){
      piece(arm,metal,[side*.42,.02,0],[1.23,.44,.49]);
      piece(arm,frame,[side*.8,.25,0],[.32,1.04,.52]);
      lamps.push(piece(arm,hue,[side*.80,.25,.28],[.24,.65,.05],'box',true));
    }else{
      piece(arm,metal,[side*.28,.28,.04],[.40,1.32,.37]);
      piece(arm,frame,[side*.29,.88,.03],[.62,.20,.64]);
      lamps.push(piece(arm,hue,[side*.29,1.00,.03],[.42,.11,.44],'cylinder',true));
    }
  }
  for(let i=0;i<1+Math.floor(theme.arena/6);i++){
    piece(body,metal,[(i-1)*.36,2.32+i*.04,-.46],[.21,.59,.21],'cylinder');
  }
  const equipment=new Group(),ink=machineInks(theme.arena);
  equipment.position.set(0,2.51,-.47);equipment.scale.set(.145,.145,.145);body.add(equipment);
  for(const p of MACHINE_PARTS[theme.arena]){
    const part=piece(equipment,ink[p.ink],p.at,p.size,'box',p.ink===2);
    if(p.ink===2)lamps.push(part);
  }
  body.traverse(item=>{if(item instanceof Mesh&&!lamps.includes(item))surfaces.push({mesh:item,base:item.material});});
  const seal=piece(body,theme.light,[0,3.34,.12],[.19,.29,.19],'case',true);seal.visible=false;
  let flashing=false;
  return {root,body,parts:arms,lamps,mark(color){seal.visible=color!==null;if(color!==null)seal.material.color.setHex(color);},setFlash(active){
    if(active===flashing)return;
    flashing=active;
    for(const {mesh,base} of surfaces)mesh.material=active?hitMaterial(base):base;
  }};
}
