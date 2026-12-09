import {shapeWeapon} from './weaponShapes';
import { Cloud,PAINT as P,type Vec } from './cloud';
import { type WeaponSpec } from '../loadout/arsenal';
import { SKILL_FAMILIES,type Skill } from '../loadout/skills';

export const STAMPS=['light','town','fountain','plant','wreck','core','shaft'] as const;
export const SPECIMENS=['salt','sugar','berry','spring','kola','cinder','gas','ice'] as const;
export type PostalItem=typeof SPECIMENS[number]|'cola'|typeof STAMPS[number]|'parcel'|'radio'|'broken'|'satchel';
/** 纸箱封口带、面单和印花在几种叙事器物上共用。 */
function parcel(c:Cloud,x:number,y:number,z:number,s:number):void{
  c.box(x,y+2.1*s,z,5*s,4.2*s,4*s,P.brass);
  c.box(x,y+4.26*s,z,5.1*s,.22*s,4.12*s,P.sand);
  c.box(x-.6*s,y+4.41*s,z,1.02*s,.13*s,4.19*s,P.coral);
  c.box(x-.6*s,y+2.1*s,z+2.04*s,1.02*s,4.21*s,.14*s,P.brick);
  c.box(x+1.35*s,y+2.75*s,z+2.13*s,1.3*s,.88*s,.13*s,P.paper);
}
/** 旧镇建筑用阶梯式屋脊、雨棚与点灯橱窗辨认。 */
function house(c:Cloud,x:number,z:number,w:number,h:number):void{
  c.box(x,h*.5+.4,z,w,h,5,P.sand);
  for(let j=0;j<4;j++)c.box(x,h+.5+j*.46,z,w+.8-j*.18,.56,5.9-j*1.2,j%2?P.brick:P.coral);
  for(const dx of [-.26,.26]){
    c.box(x+dx*w,h*.64,z+2.55,1.47,1.74,.28,P.ink);
    c.box(x+dx*w,h*.68,z+2.73,.88,.9,.16,P.lemon);
  }
  c.box(x,h*.34,z+2.87,w+.22,.38,1.2,P.mint);
}
/** 航线的七枚地标、任务回执与调频器全部用三维高斯表面制作。 */
export function postalCloud(item:PostalItem,pitch=.34):Cloud{
  const c=new Cloud(pitch);
  switch(item){
    case 'salt':
      for(const [x,z,h] of [[-2,1,4],[0,-1,7],[2,.4,5],[0,2.1,3]]){c.drum(x,0,z,1.56,1.35,h,0xc7cbc1);c.drum(x,h,z,1.35,.12,1.5,0xf4e8d0);}break;
    case 'sugar':
      for(const [x,y,z] of [[-1.5,1.5,0],[1.5,1.5,0],[0,4.3,-.5]]){c.box(x,y,z,3,2.76,2.7,0xcaa472);c.box(x,y+.77,z+1.38,1.61,.48,.09,0xf0c995);}break;
    case 'berry':
      c.bar([-.75,4,0],[1.17,7,.15],.46,.46,0x807347);
      c.bar([.75,6,.1],[3.1,6.6,.2],.93,.40,0x89a05c);
      for(const [x,y,z] of [[-1.7,1.7,.1],[1.47,1.0,0],[0,3.1,-.8],[0,.46,1.3]]){c.drum(x,y,z,1.49,1.55,2.7,0xa95b78);c.box(x+.55,y+1.82,z+1.25,.57,.48,.3,0xe39b9e);}break;
    case 'spring':case 'cola':
      c.drum(0,0,0,2.15,2.3,1.2,P.metal);c.drum(0,1.12,0,2.24,1.75,2.2,item==='cola'?0x895337:0x88ced3);
      c.drum(0,3.27,0,1.76,2.09,2.27,item==='cola'?0xc6583a:0x9cdbd4);
      c.drum(0,5.50,0,2.08,.83,1.47,item==='cola'?0x85462f:0x7babbd);c.drum(0,6.92,0,.86,.84,1.45,P.sand);
      c.drum(0,8.35,0,1.04,1.04,.5,P.brass);break;
    case 'kola':
      for(const [x,y,z] of [[-1.0,.2,1],[1.55,.1,-.7]]){c.drum(x,y,z,.80,1.9,1.63,0x926044);c.drum(x,y+1.61,z,1.9,.71,1.68,0xbc8051);}
      c.bar([-.51,3.25,.31],[.71,5,.6],.33,.32,0x72915b);c.bar([.66,4.88,.60],[2.57,5.77,.35],.9,.43,0x93a563);break;
    case 'cinder':
      for(const [x,z,h] of [[-1.7,.4,3.8],[.18,-.60,6.48],[1.76,.89,3.1]]){c.drum(x,0,z,1.56,1.15,h,0xbd7145);c.drum(x,h,z,1.15,.12,1.79,0xffb459);c.box(x+.4,h*.55,z+1,.39,h*.70,.19,0xec994f);}break;
    case 'gas':
      for(const x of [-1.38,1.38]){c.drum(x,0,0,1.35,1.35,4.9,P.metal);c.drum(x,1.0,0,1.39,1.39,2.62,0xc3a15f);c.drum(x,4.9,0,.71,.64,1.42,P.brass);}
      c.bar([-1.35,6,0],[1.35,6,0],.57,.59,P.coral);break;
    case 'ice':
      c.drum(0,0,0,2.22,1.96,.76,P.metal);c.drum(0,.75,0,1.63,1.63,4.8,0x77b7c4);
      for(const x of [-1,1])c.bar([x*1.28,1,.81],[x*1.28,5.62,.81],.35,.43,0xd3e6df);
      c.drum(0,5.55,0,1.92,1.31,1.05,P.slate);c.drum(0,6.6,0,1.04,1.04,.65,P.coral);break;
    case 'light':
      c.drum(0,0,0,4.6,4,.92,P.slate,.80);c.drum(0,.82,0,3.5,3.1,1,P.sand,.9);
      c.drum(0,1.7,0,2.65,2.22,3.05,P.paper);c.drum(0,4.75,0,2.22,1.86,2.44,P.coral);
      c.drum(0,7.17,0,1.86,1.60,1.9,P.paper);c.drum(0,9.04,0,2.58,2.58,.48,P.ink);
      c.drum(0,9.49,0,1.48,1.48,2.26,P.lemon);
      for(const [x,z] of [[-1.30,-.9],[1.3,-.9],[-1.3,.9],[1.3,.9]])c.box(x,10.6,z,.30,2.33,.30,P.slate);
      c.drum(0,11.75,0,2.28,.35,1.45,P.coral);c.box(0,13.37,0,.27,.7,.27,P.ink);
      c.box(0,2.66,2.24,.95,1.89,.44,P.ink);
      c.box(0,2.48,2.52,.64,1.46,.14,P.brick);c.box(0,6.15,2.01,.53,.9,.19,P.ink);
      for(const side of [-1,1])c.box(side*.94,10.68,1.39,.18,2.17,.20,P.metal);
      c.drum(0,11.62,0,2.05,2.05,.24,P.sand);c.drum(0,9.57,0,2.26,2.26,.19,P.brass);
      for(let step=0;step<3;step++)c.box(0,.4+.28*step,4.65-.49*step,2.15,.45,.62,P.sand);break;
    case 'town':
      house(c,-2.25,.6,5.4,4.2);house(c,2.21,-1.7,4.1,6.2);c.box(3.15,8,-1.4,.73,2,.8,P.brick);break;
    case 'fountain':
      c.drum(0,0,0,5.55,5.55,.55,P.slate);c.drum(0,.54,0,5.15,5.5,.85,P.paper);
      c.drum(0,1.37,0,4.88,4.88,.2,P.mint);c.drum(0,1.54,0,1.32,.73,2.36,P.sand);
      c.drum(0,3.8,0,1.2,3.35,1.05,P.paper);c.drum(0,4.87,0,3.1,3.1,.2,P.mint);
      c.drum(0,5.07,0,.88,.61,1.55,P.sand);c.drum(0,6.45,0,.68,2.05,.64,P.foam);
      c.drum(0,7.08,0,.48,.17,1.94,P.mint);break;
    case 'plant':
      for(const [x,z,h] of [[-3,1,5.7],[2.1,0,7.4],[.4,-3.7,9.4]]){
        c.drum(x,0,z,2.55,2.55,h,P.metal);c.drum(x,h,z,2.60,1.1,.95,P.mint);
        for(const f of [.12,.61])c.drum(x,h*f,z,2.62,2.62,.40,P.brass);
      }c.bar([-3,5.22,3.35],[2,5.22,3.35],.50,.58,P.coral);break;
    case 'wreck':
      for(let i=0;i<7;i++){const w=2.0+.64*i;c.box(i*1.45-4.35,1.65,0,1.6,2.7,w,P.slate);c.box(i*1.45-4.35,2.97,0,1.6,.39,w+.09,P.sand);}
      c.box(1.4,4.25,-.5,4.4,2.1,3.8,P.paper);c.box(1.4,5.34,-.5,4.8,.38,4.17,P.brick);
      c.box(1.32,4.45,1.46,3,.59,.18,P.ink);c.box(-2.5,5,.2,.3,6.1,.3,P.brass);
      c.bar([-2.5,7.9,.2],[-5.3,6,.2],.28,.34,P.coral);c.drum(2.65,5.5,-.9,.64,.64,2,P.coral);break;
    case 'core':
      c.drum(0,0,0,4.6,4.6,1,P.ink);c.drum(0,.96,0,3.3,2.5,2.3,P.metal);
      c.drum(0,3.2,0,2.3,2.3,4.5,P.lemon);c.drum(0,7.64,0,3.1,2,1.5,P.slate);
      for(let i=0;i<4;i++){const x=Math.cos(i*1.57+.3)*3,z=Math.sin(i*1.57+.3)*3;c.bar([x,.8,z],[x*.88,8.4,z*.88],.57,.60,P.coral);}break;
    case 'shaft':
      c.box(0,.4,0,8,.8,6.9,P.slate);
      for(const x of [-3.6,3.6]){c.box(x,4.2,0,.75,8.35,5.55,P.metal);c.box(x,4.42,2.89,.58,7.6,.23,P.mint);}
      c.box(0,8.5,0,8.4,1.12,6.1,P.ink);c.box(0,8.58,3.15,5,.45,.21,P.lemon);
      c.box(0,1.5,0,6.4,.5,5.1,P.sand);c.box(0,5,-2.5,6.8,6,.5,P.slate);break;
    case 'parcel':parcel(c,0,0,0,1.4);break;
    case 'broken':
      parcel(c,-1.8,0,.25,1.25);
      c.bar([-4.7,5.2,-2.1],[-4.5,7,1.3],.25,2.3,P.sand);c.bar([-1.4,5.32,.0],[.6,6.55,1.5],.28,2.6,P.paper);
      c.box(3.6,.94,1.8,3.4,1.84,2.9,P.slate);c.box(3.6,1.98,1.8,2.6,.3,2.3,P.mint);
      c.bar([3.6,1.9,1.4],[4.4,3,.9],.25,.25,P.brass);break;
    case 'radio':
      c.box(0,2.9,0,9.8,5.7,4,P.slate);c.box(0,2.9,2.04,9.4,5.22,.24,P.brass);
      c.box(-1.6,3.1,2.24,5.76,3.55,.28,P.ink);c.box(-1.6,3.12,2.44,5.12,2.94,.16,P.mint);
      for(let i=0;i<9;i++)c.box(-3.7+i*.52,3.28,2.55,.13,i%3?.47:.86,.12,P.slate);
      c.box(-.59,3.14,2.66,.24,2.17,.12,P.coral);
      for(const y of [1.85,3.99]){c.box(3.18,y,2.39,1.8,1.43,.54,P.ink);c.box(3.18,y,2.72,1.05,.32,.14,P.paper);}
      c.bar([-3.55,5.5,-.8],[-6.4,10.5,-.8],.24,.24,P.paper);
      c.box(1.6,6.63,-.7,4.3,.53,.66,P.ink);for(const x of [-.4,3.55])c.box(x,6.01,-.7,.48,1.05,.6,P.ink);break;
    case 'satchel':
      c.box(0,2.5,0,7.7,4.9,3.3,P.brick);c.box(.1,3.6,1.85,7.9,2.5,.64,P.coral);
      for(const x of [-2.5,2.5]){c.box(x,2.52,2.17,.63,3.44,.35,P.sand);c.box(x,2,2.41,.9,.74,.26,P.paper);}
      c.bar([-3.4,4.8,-1],[.4,7.1,-.5],.63,.57,P.ink);c.bar([.4,7.1,-.5],[3.3,4.8,0],.63,.57,P.ink);break;
  }return c;
}

/** 侧向等轴检修图根据实际弹道、枪种、储压机构及近战形体组装。 */
export function weaponCloud(w:WeaponSpec,pitch=.24):Cloud{
  const c=new Cloud(pitch);shapeWeapon(c,w);return c;
}

export {shapeWeapon} from './weaponShapes';

const SYMBOLS={pressure:['00100','10001','01010','10001','00100'],conduit:['00111','01100','11110','00100','01000'],
 frost:['10101','01110','11111','01110','10101'],draw:['00100','01100','11111','01100','00100'],shield:['11111','10001','10001','01010','00100'],
 repair:['00100','00100','11111','00100','00100'],overdrive:['00100','01110','10101','00100','00100'],stride:['00111','01100','11000','01100','00111'],
 reserve:['10101','10101','10101','11111','11111'],recycle:['01110','10001','10000','10111','01110'],reset:['01110','10001','10101','10101','01110']} as const;
/** 每个回路获得专属外壳引脚、触发输入走线，以及与实际输出对应的发光图符。 */
export function skillCloud(skill:Skill,pitch=.185):Cloud{
  const c=new Cloud(pitch),group=SKILL_FAMILIES.findIndex(f=>f.id===skill.trigger);
  const t=parseInt(SKILL_FAMILIES[group].tone.slice(1),16);
  c.box(0,.35,0,9.1,.66,7.2,P.ink);c.box(0,.80,0,8.75,.35,6.95,P.slate);
  for(const side of [-1,1])for(let i=0;i<3+(group%3);i++)c.box(-3.2+i*1.24,.29,side*3.98,.54,.32,1.64,P.brass);
  for(let i=0;i<4;i++){
    const z=-2.51+i*1.57;c.box(-3.18,1.03,z,2.17,.17,.24,P.brass);c.box(3.15,1.04,z,2.20,.17,.28,i===group%4?t:P.brass);
  }
  c.box(.05,1.53,0,4.92,1.33,5.55,P.ink);c.box(.05,2.23,0,4.73,.23,5.31,P.brass);c.box(.05,2.44,0,4.20,.24,4.85,P.slate);
  SYMBOLS[skill.effect].forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==='1')c.box(-1.40+i*.71,2.66,-1.60+j*.78,.74,.24,.82,t);}));
  c.box(-3.52,1.42,-2.22+group*.58,.75,.84,.65,t);
  return c;
}
