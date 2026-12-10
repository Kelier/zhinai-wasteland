import type {Fixture} from './fitout';
import type {RoomKind} from './layout';
import {machineInks} from './machinery';

/** 按绝对米制搭建房间的工作区。入口和竞技场展现完整建筑，沿途房间保留设备的一段。 */
export function architecture(index:number,kind:RoomKind,variant:number):Fixture[]{
  const parts:Fixture[]=[],[iron,paint,lamp,dark]=machineInks(index);
  const full=kind==='start'||kind==='arena';
  // 在轴线外错开机群，门口留出直通宽度，设备后侧则是可绕行的口袋空间。
  const side=variant%2===0?1:-1;
  /** 局部原点设于设备基座中心，贴地部件可供玩家和弹道共同碰撞。 */
  function box(x:number,y:number,z:number,w:number,h:number,d:number,hue:number,tile=14,solid=false):void{
    parts.push({at:[side*(3.85+x),y,2.95+z],size:[w,h,d],hue,tile,solid});
  }
  /** 在横梁下面保留实际通行的净高。 */
  function gantry(span:number,height:number,z:number):void{
    for(const end of [-1,1])box(end*span/2,height/2,z,.35,height,.52,iron,14,true);
    box(0,height,z,span+.46,.34,.61,paint);
  }
  /** 以若干不同截面的八边层堆出带倒角的容器。 */
  function vessel(x:number,z:number,y:number,r:number,h:number,hue:number,tile:number):void{
    box(x,y+h/2,z,r*2,h,r*1.28,hue,tile,true);
    box(x,y+h/2,z,r*1.28,h,r*2,hue,tile,true);
    box(x,y+h,z,r*1.52,.09,r*1.5,paint,tile);
  }
  switch(index){
    case 0: // 两根回流管抬高后各自转向，在旁边留下窄道。
      for(const s of [-1,1]){vessel(s*1.12,0,0,.48,1.95+s*.35,iron,18);
        box(s*.68,2+s*.35,0,1.41,.65,.72,paint,18);box(0,2.04+s*.35,-.62,.68,.60,1.71,iron,18);}
      break;
    case 1: // 低矮的盐池由宽石沿包住，盐壳比池水亮一档。
      for(let i=0;i<(full?3:2);i++){const z=i*1.03-1;
        box(0,.25+i*.16,z,3.66,.48+i*.32,.94,0x889e90,17,true);
        box(0,.51+i*.32,z,3.19,.08,.66,0x427977,20);box(-1.48,.59+i*.32,z,.18,.12,.82,0xd3d6ac,17);}
      break;
    case 2:
      for(const s of full?[-1,1]:[0]){const x=s*1.03;vessel(x,0,1.30,.88,1.76,paint,17);
        vessel(x,0,.86,.58,.48,iron,14);box(x,.58,0,.52,.61,.54,dark,14,true);
        for(const k of [-1,1])box(x+k*.69,.72,.57,.15,1.44,.18,iron,14,true);}
      break;
    case 3:
      for(const z of full?[-1.1,1.1]:[0]){gantry(3.30,2.7,z);box(0,.27,z,3.15,.54,.85,0x7c6246,7,true);
        for(let k=0;k<6;k++){const x=k*.5-1.24;box(x,1.45,z,.10,1.93,.09,iron,7);
          box(x+(k%2?.19:-.19),1.7+(k%3)*.24,z,.57,.29,.48,0x829958,7);}}
      break;
    case 4:
      for(let i=0;i<5;i++){const x=i*.72-1.44;
        box(x,1.27,0,.33,2.54,.41,paint,18,true);
        box(x+.30,i%2?2.36:.31,0,.81,.31,.46,iron,18);
        box(x,1.55,.24,.41,.17,.14,0x87b9a0,20);}
      break;
    case 5:
      gantry(3.9,3.65,0);box(0,3.28,0,1.24,.47,.79,iron);box(0,2.54,0,.11,1.24,.12,lamp,20);
      for(let i=0;i<5;i++){const h=.46+(i%3)*.48;box(i*.54-1.13,h/2,-1,.45,h,.63,0x8bc8d9,13,true);}
      break;
    case 6:
      for(const s of [-1,1])box(s*1.40,.56,0,.21,1.12,3.53,paint,14,true);
      for(let j=0;j<8;j++)box(0,.99,-1.52+j*.43,2.72,.27,.28,iron,16,true);
      box(.12,1.60,.42,1.54,1.02,1.06,0xba8c5b,7,true);box(.12,2.14,.42,.22,.08,1.10,0xe2bc81,7);
      break;
    case 7:
      for(let i=0;i<(full?7:4);i++){const a=i*Math.PI/3,r=i===6?0:1.12;
        const x=Math.cos(a)*r,z=Math.sin(a)*r;vessel(x,z,0,.57,.66+(i%3)*.45,paint,19);
        box(x,.70+(i%3)*.45,z,.59,.08,.55,dark,19);}
      break;
    case 8:
      for(let j=0;j<(full?4:3);j++){const w=2.65-.40*j;
        box(j*.17,.38+j*.67,0,w,.73,w*.70,0x58526c,21,true);
        box(j*.17,.74+j*.67,0,w+.43,.16,w*.70+.35,0xaa98b6,21);
        box(j*.17,.50+j*.67,w*.35,.44,.16,.06,lamp,-2);}
      break;
    case 9:
      box(0,.58,0,3.85,.58,.65,iron,18,true);
      for(let i=0;i<3;i++){const h=1.16+i*.60,x=i*1.19-1.2;
        vessel(x,0,.61,.35,h,paint,18);box(x,h+.68,0,.83,.11,.82,0xc57768,18);
        box(x,h+.78,0,.16,.16,.18,lamp,-2);}
      break;
    case 10:
      for(let j=0;j<(full?3:2);j++){
        box(0,.42+j*.91,0,3.3,.17,1.64,iron,20,true);box(.35,.57+j*.91,0,2.43,.19,1.34,0x8395ae,7,true);
        box(-.94,.67+j*.91,0,.50,.24,1.12,0xcac6bb,7);}
      for(const x of [-1.61,1.61])box(x,1.48,-.68,.17,2.96,.18,dark,14,true);
      break;
    case 11:
      for(const z of [-1.2,1.2]){gantry(3.55,3.44,z);
        for(let k=0;k<5;k++)box(-1.43+k*.68,2.51+Math.abs(2-k)*.29,z,.79,.25,.35,iron);}
      for(const x of [-1.66,1.66])box(x,3.48,0,.27,.31,3.66,paint);
      break;
    case 12:
      for(let i=0;i<6;i++){const h=[.69,1.58,2.49,2.85,1.42,.84][i],x=(i%3)*1.02-1,z=Math.floor(i/3)*1.25-.7;
        vessel(x,z,0,.69,h,0x796e61,17);box(x+.1,h+.13,z,.92,.29,.70,0xaf9e7e,17,true);}
      break;
    case 13:
      for(let i=0;i<(full?5:3);i++){const x=i*.7-1.38;
        box(x,.27,0,.59,.54,2.30,dark,14,true);box(x,1.46,-.61,.16,2.30,.19,paint,1,true);
        box(x,2.03,.02,.43,.97,.14,0x9db78d,21);box(x,2.58,.03,.51,.085,.20,lamp,-2);}
      break;
    case 14:
      gantry(3.46,3.4,0);box(.05,2.89,0,.62,1,.73,iron,14);box(.05,2.28,0,1.61,.47,1.28,dark,14);
      box(0,.46,0,2.18,.92,1.85,iron,17,true);box(0,1.02,0,1.69,.21,1.38,0xc96745,18,true);
      for(const x of [-.56,0,.56])box(x,1.15,0,.11,.05,1.18,lamp,-2);
      break;
    case 15:
      for(const z of full?[-1.4,0,1.4]:[-.72,.72])for(const s of [-1,1]){
        box(s*1.78,.87,z,.36,1.74,.32,iron,20,true);
        box(s*1.52,1.91,z,.80,.38,.35,paint,20);box(s*1.14,2.24,z,.64,.32,.35,paint,20);}
      box(0,.24,0,2.01,.48,2.52,0x527f82,20,true);
      break;
    case 16:
      box(0,.30,0,3.86,.60,1.94,0x71656c,17,true);
      for(const s of [-1,1]){box(s*1.45,1.65,-.61,.18,2.72,.18,dark,14,true);
        box(s*.91,.93,-.12,1.39,.26,.59,paint,7,true);}
      box(0,3.08,-.17,3.92,.18,1.79,iron,20);box(0,2.72,-.90,1.36,.45,.16,lamp,-2);
      break;
    case 17:
      for(const [x,z,h] of [[0,-.91,3.30],[-1.24,.52,2.27],[1.24,.52,2.27]]){
        vessel(x,z,0,.70,h,iron,18);for(const y of [.61,1.26,1.91])vessel(x,z,y,.75,.10,paint,18);
        box(x,h+.23,z,.49,.46,.48,lamp,-2);}
      break;
  }
  return parts;
}

type Facade='duct'|'quay'|'masonry'|'lattice'|'window'|'rail';
interface Shell {family:Facade;sill:number;stories:readonly number[]}
const SHELLS:readonly Shell[]=[
  {family:'duct',sill:1.32,stories:[.62,1,.62]}, {family:'quay',sill:1.04,stories:[.48,.68,.87,1]},
  {family:'masonry',sill:1.34,stories:[.62,.99,.91,.54]}, {family:'lattice',sill:.77,stories:[.71,.93,1,.93,.71]},
  {family:'duct',sill:.96,stories:[.56,.72,.87,1]}, {family:'quay',sill:.87,stories:[1,.46,.46,1]},
  {family:'rail',sill:.88,stories:[.77,.77,.77]}, {family:'lattice',sill:1.05,stories:[.76,1,.76,1,.76]},
  {family:'masonry',sill:1.18,stories:[.62,.87,1,.73]}, {family:'duct',sill:1.12,stories:[.97,.55,.82,.52,.85]},
  {family:'window',sill:1.08,stories:[.89,.89,.89]}, {family:'rail',sill:.72,stories:[.56,.87,1,.87,.56]},
  {family:'masonry',sill:.95,stories:[.86,.58,.91,1,.69,.45]}, {family:'window',sill:.78,stories:[.65,.82,1,.82,.65]},
  {family:'masonry',sill:1.38,stories:[1,.68,.54,1]}, {family:'quay',sill:1.22,stories:[.59,.87,1,.87,.59]},
  {family:'rail',sill:1.15,stories:[1,1,.76,.76]}, {family:'lattice',sill:.92,stories:[.65,.87,1,.87,.65]},
];

/** 将工区外墙分成真实的窗、肋、低堤或岩脊；本地 X 沿墙，Z 向设施外围。 */
export function outerWall(index:number,height:number,wallTile:number):Fixture[]{
  const spec=SHELLS[index],parts:Fixture[]=[],[iron,paint,lamp,dark]=machineInks(index);
  /** 压低的栏板拦住角色，上方的开洞真实透光。 */
  function box(x:number,y:number,z:number,w:number,h:number,d:number,hue:number,tile:number,solid=false):void{
    parts.push({at:[x,y,z],size:[w,h,d],hue,tile,solid});
  }
  box(0,spec.sill/2,0,14,spec.sill,.51,iron,wallTile,true);
  box(0,spec.sill,0,14,.13,.68,paint,wallTile);
  const pitch=14/spec.stories.length;
  for(const [i,ratio] of spec.stories.entries()){
    const x=(i+.5)*pitch-7,top=height*ratio;
    switch(spec.family){
      case 'duct':
        box(x,top/2,.12,.58,top,.81,iron,18,true);
        box(x,top,.1,pitch+.14,.42,.70,paint,18,true);
        box(x,top,-.23,.32,.52,.18,dark,14);break;
      case 'quay':
        box(x,top/2,.05,.42,top,.51,paint,20,true);
        box(x,top+.04,.05,.50,.13,.59,lamp,14);
        box(x,spec.sill+.43,0,pitch,.13,.17,iron,14,true);break;
      case 'masonry':
        box(x,top/2,.08,pitch-.08,top,.83,iron,wallTile,true);
        box(x+.12,top+.13,.11,pitch*.82,.28,.96,paint,wallTile,true);
        box(x-pitch*.22,top*.63,-.39,.20,top*.45,.18,dark,wallTile);break;
      case 'lattice':
        for(const sign of [-1,1])box(x+sign*pitch*.43,top/2,0,.18,top,.23,iron,wallTile,true);
        box(x,top,0,pitch,.20,.36,paint,wallTile,true);
        for(const f of [.38,.68])box(x,top*f,.12,pitch,.12,.18,paint,wallTile);break;
      case 'window':
        for(const sign of [-1,1])box(x+sign*pitch*.44,top/2,0,.24,top,.35,iron,14,true);
        box(x,top*.72,.11,pitch,.14,.28,paint,14);box(x,top,0,pitch+.06,.22,.49,paint,20,true);
        box(x,top-.15,-.20,pitch*.47,.05,.05,lamp,-2);break;
      case 'rail':
        box(x,top/2,0,.41,top,.49,iron,14,true);
        box(x,spec.sill+.32,0,pitch,.15,.19,paint,14,true);
        box(x,top,.18,pitch+.16,.28,.66,dark,20,true);
        box(x,top+.17,.19,pitch+.16,.08,.80,paint,20);break;
    }
  }
  return parts;
}
