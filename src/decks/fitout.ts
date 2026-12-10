import {architecture} from './architecture';
import {MACHINE_PARTS,machineInks} from './machinery';
import type {RoomKind} from './layout';
import type {Point} from '../rules';

export interface Fixture{at:Point;size:Point;hue:number;tile:number;solid:boolean}
// 钢板、鳞纹石、釉砖、风化木、混凝土和结霜板，随生产工序选用。
export const FLOOR_TILES=[10,20,17,7,18,13,16,19,21,18,21,16,17,19,14,20,10,18] as const;
export const WALL_TILES=[0,20,17,7,18,13,1,19,21,4,20,1,17,7,14,20,10,18] as const;

/** 箱庭的机座、封闭设备和分隔墙都使用现场米制尺寸，测绘图按同一组零件缩尺。 */
export function fitout(index:number,kind:RoomKind,variant:number):Fixture[]{
  const ink=machineInks(index),parts=architecture(index,kind,variant);
  /** 注册一个构件，承重和遮挡单独标记。 */
  function box(at:Point,size:Point,hue:number,tile:number,solid=false):void{parts.push({at,size,hue,tile,solid});}
  const sign=variant%2===0?-1:1,px=sign*4.12,pz=-4.18;
  box([px,.19,pz],[3.35,.38,2.42],ink[3],14,true);
  box([px,.42,pz],[3.45,.10,2.52],ink[1],1,true);
  // 地标机组集中在入口及竞技场。其他空间沿同一台生产设备展开供料、维修与储存。
  if(kind==='start'||kind==='arena'){
    for(const p of MACHINE_PARTS[index]){
      const [x,y,z]=p.at,[w,h,d]=p.size;
      box([px+x*.187,.47+y*.187,pz+z*.187],[w*.187,h*.187,d*.187],ink[p.ink],p.ink===2?-2:14,true);
    }
  }else if(kind==='key'){
    box([px,1.03,pz],[2.15,1.12,.97],ink[0],14,true);
    box([px,1.67,pz],[2.32,.16,1.06],ink[1],18,true);
    box([px-.44,2.07,pz-.32],[.92,.72,.19],ink[3],1,true);
    box([px-.44,2.09,pz-.20],[.65,.39,.04],ink[2],-2);
    for(let i=0;i<3;i++)box([px+.28+i*.22,1.78,pz+.12],[.11,.08,.14],ink[2],1);
  }else if(kind==='supply'||variant===2){
    for(const [x,z,h] of [[-.74,-.18,.62],[.60,-.25,1.12],[-.51,.60,.47]]){
      box([px+x,.47+h/2,pz+z],[1.15,h,.86],ink[1],7,true);
      for(const offset of [-.36,.36])box([px+x+offset,.49+h/2,pz+z],[.09,h+.04,.9],ink[3],1);
    }
  }else if(variant===0){
    for(const a of [-1,0,1]){
      const h=1.02+(a+1)*.29;
      box([px+a*.84,.47+h/2,pz],[.64,h,.7],ink[0],18,true);
      box([px+a*.84,.47+h,pz],[.71,.12,.76],ink[1],14);
      box([px+a*.84,.55+h,pz],[.18,.14,.24],ink[2],1);
    }
  }else{
    for(const x of [-1.1,1.1])box([px+x,1.06,pz],[.19,1.18,1.34],ink[3],14,true);
    for(const h of [.64,1.54]){
      box([px,h,pz],[2.56,.15,1.44],ink[0],1,true);
      box([px+.32,h+.24,pz-.13],[1.04,.34,.59],ink[1],4,true);
    }
  }
  // 不同工序把地面划成不同功能区；这些齐平嵌件只改变明暗和走向。
  const metal=ink[0],edge=ink[1],recess=ink[3];
  let stamp=0;
  /** 细小的高度差保证同一嵌件的覆盖层稳定。 */
  const strip=(x:number,z:number,w:number,d:number,hue:number)=>box([x,.036+stamp++*.001,z],[w,.017,d],hue,1);
  /** 方形接头用高低两层表现栓帽。 */
  const joint=(x:number,z:number)=>{strip(x,z,.59,.54,recess);strip(x,z,.37,.32,edge);};
  /** 按实物宽度分布栅条。 */
  const grate=(x:number,z:number,w:number,d:number)=>{
    strip(x,z,w,d,recess);const n=Math.max(3,Math.round(w*2));
    for(let k=0;k<n;k++)strip(x-w/2+(k+.5)*w/n,z,.12,d*.9,metal);
  };
  switch(index){
    case 0:for(const x of [-1.4,1.4]){strip(x,-1,.16,7,edge);joint(x,2.4);}break;
    case 1:grate(-2,0,1.4,5.3);for(let i=0;i<6;i++)strip(1.9,-2+i*.8,i%2?.42:.75,.09,edge);break;
    case 2:for(const s of [-1,1])for(let i=0;i<4;i++)strip(s*(2.15-i*.41),-1.8+i*.74,.43,.22,edge);break;
    case 3:case 13:for(const s of [-1,1]){strip(s*2.45,0,1.12,4.35,recess);for(let i=0;i<5;i++)strip(s*2.45,-1.7+i*.84,index===3?.65:.38,.31,index===3?0x819667:edge);}break;
    case 4:for(let i=0;i<5;i++){strip(-1.8+i*.85,0,.16,3.6,edge);if(i<4)strip(-1.38+i*.85,i%2?1.73:-1.73,.85,.15,edge);}break;
    case 5:for(let i=0;i<4;i++){strip(-1.4+i*.95,-.9+i*.45,.76,2.6,metal);strip(-1.4+i*.95,-2.12+i*.45,.74,.13,0x91aeb4);}break;
    case 6:strip(0,0,3.1,5.2,recess);for(let i=0;i<9;i++)strip(0,-2.33+i*.58,2.86,.31,metal);for(const x of [-1.58,1.58])strip(x,0,.13,5.6,edge);break;
    case 7:for(let row=0;row<2;row++)for(let col=0;col<3;col++){const x=(col-1)*1.43+row*.52,z=-.85+row*1.68;strip(x,z,1.12,.78,metal);strip(x,z,.7,.95,metal);strip(x,z,.51,.42,recess);}break;
    case 8:for(let i=0;i<5;i++){strip((i-2)*.87,(i-2)*.57,1.24,1.43,metal);strip((i-2)*.87,(i-2)*.57-.63,1.21,.07,edge);}break;
    case 9:for(let i=0;i<3;i++){strip(i*1.3-1.3,0,.19,4.4,edge);joint(i*1.3-1.3,i-1);}break;
    case 10:for(const x of [-1.1,1.1])for(const z of [-1.1,1.1]){strip(x,z,1.84,1.84,metal);strip(x-.83,z,.09,1.84,edge);}break;
    case 11:case 16:for(let i=0;i<10;i++)strip(0,i*.94-4.2,3.19,.25,recess);for(const x of [-1.08,1.08])strip(x,index===16?-.65:0,.17,index===16?7.6:10.5,edge);if(index===16)for(let i=0;i<6;i++)strip(-2.5+i*.9,3.3,.47,.30,edge);break;
    case 12:for(let i=0;i<8;i++){const a=i*Math.PI/4;strip(Math.cos(a)*2,Math.sin(a)*2,.62,.59,metal);}grate(0,0,1.2,1.2);break;
    case 14:for(const x of [-1.65,1.65]){strip(x,0,.72,3.96,recess);for(let i=0;i<6;i++)strip(x,-1.6+i*.64,.50,.16,edge);}break;
    case 15:for(let i=0;i<3;i++){const z=-1.75+i*1.75;strip(0,z,5.4,.23,metal);for(const x of [-2.5,2.5])joint(x,z);}break;
    case 17:for(const [x,z] of [[0,-1.6],[-1.55,1.08],[1.55,1.08]]){grate(x,z,1.9,1.15);strip(x,z+.69,1.33,.13,edge);}break;
  }
  // 两段隔墙围出工作间，保留朝走廊的一处侧门和通向中庭的开口。
  const wallX=-sign*3.8,z=3.95,h=kind==='arena'?.72:1.12;
  box([wallX,h/2,z+1.22],[3.65,h,.32],ink[0],WALL_TILES[index],true);
  box([wallX-sign*1.68,h/2,z+.35],[.30,h,1.55],ink[0],WALL_TILES[index],true);
  box([wallX,h+.05,z+1.22],[3.78,.1,.39],ink[1],1);
  for(const k of [-1,1])box([wallX+1.33*k,h*.57,z+1.22],[.17,h*1.15,.40],ink[3],14);
  // 设备前的接驳面板、条形排水沟和分节栅格提供尺度参照。
  box([px,.012,pz+1.77],[3.0,.037,.58],ink[3],14);
  for(let k=0;k<10;k++)box([px-1.35+.3*k,.037,pz+1.77],[.11,.04,.50],ink[0],1);
  return parts;
}

/** 下沉内庭嵌入回廊中空的一格。池底、检修梯和设备基桩都低于通行面。 */
export function wellParts(index:number):Fixture[]{
  const inks=machineInks(index),parts:Fixture[]=[];
  /** 收集不能进入的井内景物，外围胸墙封住边缘。 */
  function box(at:Point,size:Point,hue:number,tile:number):void{parts.push({at,size,hue,tile,solid:false});}
  box([0,-2.8,0],[13.8,.4,13.8],inks[3],17);
  box([0,-2.55,0],[12.8,.12,12.8],index===12?0x797867:0x477f80,20);
  for(const s of [-1,1]){
    box([s*6.76,-1.3,0],[.43,2.67,14],inks[0],17);
    box([0,-1.3,s*6.76],[14,2.67,.43],inks[0],17);
    box([s*3.8,-1.56,-2.43],[1.13,2.09,1.17],inks[0],18);
    box([s*3.8,-.40,-2.43],[1.39,.25,1.45],inks[1],18);
    box([s*.63,-1.28,6.48],[.14,2.64,.14],inks[1],14);
  }
  for(let j=0;j<7;j++)box([0,-.12-j*.36,6.46],[1.31,.09,.16],inks[1],14);
  box([0,-.30,-2.43],[8.97,.39,.81],inks[1],18);
  box([0,-1.02,-2.43],[.54,1.24,.54],inks[0],18);
  box([0,-1.75,-2.43],[1.58,.26,1.20],inks[2],14);
  for(let i=0;i<7;i++)box([Math.sin(i*2.16)*4.5,-2.47,Math.cos(i*3.19)*4.2],[1.32+(i%3)*.41,.045,.15],0x7da7a2,20);
  return parts;
}
