import { relocateZ } from './regions';
import { DistrictBuilder,randomFrom } from './builder';
import type { Point } from '../rules';
import { dressCoast,type ShoreKnot } from './coastline';

const BRASS=0xa48158;
const SHADOW=0x34484b;
const INK=0x293d48;
const AMBER=0xffb975;
const MINT=0x89d7cc;

/** 绘制断崖、层叠礁石和穿过海岛的连续地面。 */
export function buildCoast(art:DistrictBuilder,coast:readonly ShoreKnot[]):void {
  dressCoast(art.scene,coast);
  // 单独保留原港口天际线的种子，岸边细节的数量不影响远处建筑的位置。
  const rng=randomFrom(991878820);
  for(let i=0;i<30;i++){
    const angle=.16+i/30*Math.PI*2,distance=112+rng()*86;
    const x=Math.cos(angle)*distance,z=Math.sin(angle)*distance,h=4+rng()*15;
    art.block(0x3d5360,[x,h*.13-1,z],[10+rng()*22,h,9+rng()*16],2,[0,angle,0]);
    art.block(0x52636e,[x,h*.55-1,z],[7+rng()*9,h*.49,4+rng()*10],2,[0,angle,0]);
  }
  for(let i=0;i<48;i++){
    const z=77-i*3.35;
    art.block(z>63?0xc1a97d:0xad986c,[0,.025,z],[.12,.045,1.34],1);
    for(const side of [-1,1])if(i%2===0)
      art.block(0x748887,[side*7.8,.031,z],[.21,.07,1.48],1);
  }
}

/** 以斜切枝叶剪影和分节树干区分热带海岸。 */
function palm(art:DistrictBuilder,x:number,z:number,height:number,seed:number):void {
  const rng=randomFrom(seed),tilt=(rng()-.51)*.30;
  art.block(0x665746,[x,height*.5,z],[.43,height,.45],4,[0,0,tilt]);
  for(let i=1;i<7;i++)art.block(0x827253,[x+tilt*(height*.5-height*i/7),height*i/7,z],[.46,.11,.48],0,[0,0,tilt]);
  const topX=x-tilt*height*.5;
  for(let i=0;i<7;i++){
    const angle=i*Math.PI*2/7+rng()*.3,length=1.6+rng()*1.38;
    const dx=Math.cos(angle),dz=Math.sin(angle);
    const color=[0x416355,0x597d63,0x64896c][i%3]!;
    art.block(color,[topX+dx*length*.43,height,z+dz*length*.43],[length,.16,.64],5,[0,-angle,-.19]);
    art.block(0x3a5d53,[topX+dx*length*.88,height-.40,z+dz*length*.88],[length*.50,.13,.38],5,[0,-angle,-.59]);
  }
}

/** 近岸修船棚用层叠框架、舷灯和通往小镇的甲板。 */
export function buildLanding(art:DistrictBuilder):void{
  for(const [i,side] of [-1,1].entries()){
    const x=side*6.68;
    art.solid(0x52676a,[x,1.40,83],[.61,2.80,2.2],1);
    art.block(0x91764e,[x,2.82,83],[.79,.24,2.45],4);
    art.block(0x486268,[x,3.73,72],[.62,7.45,.81],1);
    art.block(BRASS,[x,7.41,72],[.91,.46,1.03],4);
    art.lamp([x-side*.5,2.45,81],i?AMBER:MINT,6.8,9.5);
    for(let j=0;j<14;j++){
      const z=94-j*2.43;
      art.block(j%4===0?0x657477:0x586a6b,[x,-.34,z],[1.29,.67,2.33],1);
      art.block(0x879694,[x,.04,z],[1.34,.07,2.23],0);
      if(j%3===0)art.block(0x536c73,[x+side*.6,.66,z],[.16,1.23,.17],1);
    }
  }
  for(let i=0;i<13;i++){
    const x=i-6;
    art.block(i%3===0?0x775c49:0x4e6467,[x,7.12,72],[.95,.51,.82],1);
    art.block(0x586872,[x,6.62,72],[1.02,.16,.58],0);
  }
  art.sign('TIDE POST','B-07  /  ARRIVAL', [4.45,4.45,72.58],4.2);
  art.lamp([3.85,6.31,72.18],AMBER,13,13);
  art.lamp([-6.0,5.1,72.05],MINT,5.7,11);
  art.lamp([9.5,2.87,86.3],AMBER,8.1,9.5);
  art.lamp([6.7,3.88,84.7],0x92fff1,4.3,7.35);
  for(let i=0;i<6;i++){
    art.block(0x2d464d,[10.4,1.24,78+i*2.62],[.37,2.48,.36],1);
    art.block(0x5c7477,[10.4,2.53,78+i*2.62],[.44,.22,2.64],0);
  }
  const shed:[number,number,number]=[-8.7,1.7,73.3];
  art.solid(0x6b7470,shed,[5.03,3.4,4.8],0);
  art.block(0x69544d,[-8.7,3.57,73.4],[5.60,.36,5.2],4);
  art.block(INK,[-9.13,1.83,75.75],[2.74,1.14,.115],0);
  art.block(0xbb915b,[-9.13,2.02,75.83],[2.28,.50,.105],4);
  art.lamp([-8.8,2.65,76.23],AMBER,8,8);
  art.sign('RECHARGE','01  /  SERVICE',[-8.5,3.00,76.07],3.24);
  for(const [x,z,n] of [[-16,81,5],[14,76,6],[-13,61,5.8],[13,59,4.7],[17,88,6.1],[-22,73,5]]){
    palm(art,x,z,n,854+Math.round(x*z));
  }
}

/** 带退台屋顶、外露铭牌、卷门和分段侧墙的小镇建筑。 */
function building(art:DistrictBuilder,x:number,z:number,w:number,d:number,height:number,color:number,level:number):void {
  art.solid(color,[x,height*.49,z],[w,height*.98,d],0);
  art.block(0x4d5f5d,[x,height+.085,z],[w+.48,.27,d+.55],1);
  art.block(0x62797a,[x,height+.28,z+d*.46],[w+.37,.15,.29],1);
  const faceZ=z+d*.5;
  for(let i=0;i<4;i++){
    const px=x-w*.32+i*w*.21;
    art.block(INK,[px,2.51,faceZ+.05],[w*.134,.90,.14],0);
    art.block(0x617676,[px,2.91,faceZ+.14],[w*.143,.094,.18],1);
    if((i+level)%2===0)
      art.block(level%2===0?0xa77d56:0x6e9a89,[px,2.48,faceZ+.152],[w*.104,.55,.074],4);
    art.block(0x555d5b,[px,1.19,faceZ+.01],[w*.15,1.09,.057],3);
  }
  art.block(0x3c5050,[x,1.88,faceZ+.69],[w*.92,.14,1.41],1);
  art.block(level%2===0?BRASS:0x678882,[x,1.88,faceZ+1.38],[w*.93,.18,.13],4);
  art.block(0x384c52,[x+w*.34,height+.24,z-.43],[w*.24,.55,d*.53],0);
  art.block(0x61797b,[x+w*.34,height+.56,z-.43],[w*.27,.12,d*.56],1);
  const wallX=x+Math.sign(-x)*(w*.50+.06);
  for(let i=0;i<4;i++)art.block(i%2?0x536766:0x697e78,[wallX,.81+i*.91,z],[.11,.17,d*.92],1);
  if(level%2===0)art.lamp([x,2.12,faceZ+1.04],AMBER,6.7,8.5);
  else art.lamp([wallX,height-.60,z+d*.34],MINT,5.9,8);
}

/** 海风穿过带脚手架和交替掩体的旧镇。 */
export function buildTown(art:DistrictBuilder):void{
  const blocks=[
    [-9.7,51,6.2,5.25,4.22,0x6d6560],[9.8,51.5,6.5,6.7,4.62,0x577373],
    [-10.8,40,7.3,5.48,3.98,0x5b716e],[10.7,39.8,6.9,5.8,5.5,0x596a62],
    [-11.4,31,6.8,5.2,4.84,0x766558],[11.2,29.7,6.85,5.8,4.36,0x687676],
  ] as const;
  blocks.forEach(([x,z,w,d,h,c],i)=>building(art,x,z,w,d,h,c,i));
  art.sign('OLD TOWN','02 / NORTH QUAY',[-9.6,4.02,53.69],4.4);
  for(const [x,z,w,h,d] of [[-3.2,47,1.1,.75,1.5],[2.7,40.2,1.7,.78,1.1],[-4,36.1,1.15,1.03,1.36],[6.6,50.4,1.1,.84,1.15],[-5.7,53.5,1.15,.85,.95]]){
    art.solid(0x6a7268,[x,h*.5,z],[w,h,d],0);
    art.block(BRASS,[x,h+.08,z],[w+.10,.15,d+.08],4);
  }
  for(const [x,z] of [[-16,51],[18,46],[-17,36],[16,31],[-13,23],[14,23]])palm(art,x,z,4.6,365+Math.floor(x*z));
  for(const z of [51,36,29]){
    for(const side of [-1,1])art.block(0x566d72,[side*7.6,3.0,z],[.14,5.95,.16],1);
    for(let i=-8;i<8;i++){
      const a=5.50+i*i*.0085,b=5.50+(i+1)*(i+1)*.0085;
      art.block(0x39474b,[i+.5,(a+b)*.5,z],[Math.hypot(1,b-a)+.04,.072,.084],1,[0,0,Math.atan2(b-a,1)]);
    }
    art.block(0x719893,[0,5.56,z],[1.81,.14,.24],1);
  }
}

/** 潮汐广场围绕真实采样喷泉保留开阔中央线。 */
export function buildPlaza(art:DistrictBuilder):void{
  for(const [sign,offset] of [[-1,0],[1,.90]]){
    const x=sign*13.4;
    art.solid(0x485f62,[x,.57,9.8+offset],[1.02,1.14,10.70],0);
    art.block(0x65827e,[x,1.22,9.8+offset],[1.18,.22,10.95],1);
    for(let i=0;i<3;i++){
      const z=6.8+i*3.26+offset;
      art.block(0x485b5c,[x,1.96,z],[.43,3.9,.41],1);
      art.block(MINT,[x-sign*.16,3.90,z],[.27,.13,.31],4);
      art.lamp([x-sign*.1,3.87,z],i%2?AMBER:MINT,5.1,7.8);
    }
  }
  art.block(0x566b67,[-7,.019,6.55],[8.4,.036,8.5],2);
  art.block(0x9c8460,[-7,.032,10.65],[8.4,.026,.18],1);
  art.block(0x668581,[-7,.033,2.53],[8.4,.040,.15],1);
  for(const [x,z] of [[-11,3],[-4.6,9.6],[4.6,10.0],[5.6,1.4],[11.3,3.5]]){
    const outside=x+Math.sign(x)*.45;
    art.block(0x475f62,[outside,1.90,z],[.22,3.80,.24],1);
    art.block(0x627b78,[(outside+x)*.5,3.84,z],[.58,.14,.19],1);
    art.lamp([x,3.8,z],x<0?MINT:AMBER,7,10);
  }
  for(const [x,z] of [[-14,2],[-18,11],[16,15],[15,5],[12,-4],[4,17]])palm(art,x,z,5.4,77+x*z);
  art.sign('FOUNTAIN','03 / TIDAL SQUARE',[10.8,2.67,17.95],4.4,'#89d7cc');
}

/** 大型储罐的竖带、蒸汽管线和跳跃用栈桥。 */
export function buildFactory(art:DistrictBuilder):void{
  for(const [i,[x,z,h]] of [[-11.5,-30,8.7],[11.5,-31,10.5],[-13.2,-42.5,11.0],[12,-45,8.4],[-17,-37,12.2],[17.1,-36.5,10.4]].entries()){
    const color=i%2?0x6c7773:0x6e625d;
    art.block(color,[x,h*.50,z],[6.5,h,6.5],i%2?1:4,[0,0,0],'cylinder');
    art.physics.add([x,h*.5,z],[4.52,h,4.52]);
    for(const y of [.28,h*.28,h*.70,h-.34])art.block(SHADOW,[x,y,z],[6.63,.36,6.63],1,[0,0,0],'cylinder');
    art.block(0x7b8e8a,[x,h+.33,z],[3.6,.69,3.6],1,[0,0,0],'cylinder');
    art.block(0x5b6a68,[x+.58,h+1.22,z],[.48,1.11,.48],1,[0,0,0],'cylinder');
    const sign=Math.sign(x);
    art.block(0x414f53,[x-sign*3.0,2.69,z+.19],[.35,1.68,2.40],0);
    art.block(BRASS,[x-sign*3.26,2.69,z+.18],[.28,.28,1.62],4);
    art.lamp([x-sign*3.53,3.31,z],i%2?MINT:AMBER,8.0,10.2);
  }
  for(const [x,z,h,w] of [[-5.6,-27.8,2.6,5.05],[5.9,-36.6,3.2,4.4],[-6.8,-46,5.3,5.55],[7.4,-22.2,1.42,3.52]]){
    art.solid(0x5a7775,[x,h,z],[w,.26,5.58],1);
    for(const side of [-1,1]){
      art.block(0xa38855,[x,h+.16,z+side*2.7],[w,.13,.19],4);
      for(const offset of [-1,1])art.block(0x475a60,[x+side*(w*.42),h*.5,z+offset*2.25],[.25,h,.30],1);
    }
  }
  art.block(0x4e6a70,[0,7.14,-39],[19,.60,.94],1);
  art.block(0x946f4a,[0,7.62,-39],[19,.43,.55],4);
  for(const x of [-5.8,-3.2,-1.7,1.7,3.2,5.8]){
    art.block(0x455e68,[x,7.12,-39.74],[.18,1.38,.16],1);
    art.block(0x698581,[x,7.65,-39.0],[.17,.13,1.53],1);
  }
  for(const z of [-21,-29,-37,-45]){
    art.block(0x7d6350,[-15.2,4.25,z],[.90,.91,8.1],4);
    art.block(0x527277,[15.6,6.15,z],[1.06,1.1,8.1],1);
    art.block(0x929074,[-15.2,4.25,z-2.8],[1.07,1.04,.32],1);
  }
  art.sign('BOTTLING','04 / PRESSURE LINE',[8.8,2.96,-20.16],4.56);
}

/** 反应堆围墙、面板和分段荧光整合为最后决战。 */
export function buildReactor(art:DistrictBuilder):void{
  for(const side of [-1,1]){
    const x=side*13.4;
    art.solid(0x555f68,[x,2.52,-72],[1.73,5.04,23.7],0);
    art.block(0x7a7f78,[x,5.05,-72],[1.87,.25,24.25],1);
    art.solid(0x587874,[side*9.45,1.57,-64],[4.58,.28,5.34],1);
    art.solid(0x637876,[side*9.28,2.73,-79],[4.9,.27,5.1],1);
    for(const z of [-67,-73,-78]){
      art.block(0x5e6668,[x-side*.77,2.55,z],[.22,4.57,.96],1);
      art.lamp([x-side*1.1,3.68,z],z===-73?AMBER:MINT,9,10.9);
    }
  }
  art.solid(0x52595e,[0,3.60,-86.2],[27,7.2,2.26],0);
  art.block(0x997b59,[0,7.38,-86.20],[27.28,.42,2.69],1);
  art.block(0x5a4d55,[0,6.4,-85.04],[12,.77,.36],4);
  for(let i=0;i<9;i++){
    const x=-11+i*2.75;
    art.block(i%2===0?0x505f65:0x768180,[x,3.51,-84.96],[.58,6.4,.45],1);
    art.block(0xd39168,[x,5.74,-84.66],[.53,.25,.09],4);
  }
  for(const [x,z,y] of [[-4.4,-69,.62],[3.3,-78,.72]]){
    art.solid(0x646e6c,[x,y,z],[2.28,2*y,1.32],1);
    art.block(0xab9164,[x,y*2+.05,z],[2.37,.11,1.43],4);
  }
  art.sign('REACTOR','05 / SHUTDOWN', [8.2,2.88,-57.1],4.65);
  art.lamp([5.65,6.76,-84.10],AMBER,12.4,16);
  art.lamp([-5.65,6.76,-84.10],AMBER,12.4,16);
}

/** 在密闭的防波岸上布置倾倒的货轮、维修栈桥与缆绳吊机。 */
export function buildWreckHarbor(art:DistrictBuilder):void {
  art.sign('BREAKWATER','05 / SALVAGE',[7.3,2.62,-53.2],3.98,'#d4ca7c');
  art.sign('CORE ACCESS','STRAIGHT',[3.65,2.71,-61.55],3.8,'#8fe7b4');
  // 地面黄线沿狭长坞道指向沉船的船首，方形间隙留给冲刺侧移。
  for(let index=0;index<15;index++){
    const x=3.5+index*2.02;
    art.block(index<6?0xa9965f:0x829590,[x,.032,-55.45],[1.21,.039,.088],1);
    art.block(0x505f54,[x,.05,-60.23],[1.82,.09,.46],1);
  }
  const hullX=34;
  art.solid(0x435d65,[hullX,.95,-55.88],[12.5,1.9,7.04],1);
  art.solid(0x9f7757,[hullX,1.97,-55.9],[12.7,.15,7.04],4);
  art.block(0x3c535a,[hullX+.34,.47,-52.28],[11.48,.70,.17],1);
  art.block(0xa88d61,[hullX+.7,1.56,-52.16],[10.2,.19,.14],1);
  for(const z of [-57.96,-54.11]){
    for(let step=0;step<5;step++){
      const y=.18+step*.18;
      art.solid(0x526a6a,[25.8+step*.45,y,z],[.48,y*2,1.47],1);
    }
    art.solid(0x637d73,[27.27,1.34,z],[.62,.22,1.50],1);
  }
  for(const [x,z,base] of [[15,-59.24,0],[22,-52.86,0],[34,-58.02,2.05],[36.9,-54.67,2.05],[39,-56.6,2.05]]){
    const tipped=x===22;
    art.solid(tipped?0x5f797b:0x846953,[x,base+.71,z],[2.12,1.42,1.2],4);
    for(let rib=0;rib<5;rib++)art.block(0xab906d,[x-.80+rib*.4,base+.73,z+.625],[.055,1.28,.045],1);
    art.block(0x628080,[x,base+1.46,z],[2.15,.109,1.26],1,[0,0,tipped?-.09:0]);
  }
  for(const x of [12.5,20.9,29.1,37.8]){
    art.block(0x52646b,[x,1.67,-60.05],[.20,3.26,.26],1);
    art.lamp([x,3.4,-59.68],x===20.9?0xc9df95:0xffc278,7.8,10);
  }
  const crane=29.5;
  art.solid(0x645c4d,[crane,2.78,-52.5],[.58,5.55,.58],1);
  art.block(0xb6a070,[crane+2.24,5.48,-53.05],[5.41,.34,.40],1,[0,.13,-.10]);
  art.block(0x777968,[crane+4.63,4.04,-53.22],[.047,2.24,.047],1);
  art.block(0x9b855d,[crane+4.63,3.05,-53.22],[.47,.24,.45],1);
  art.lamp([crane+3.85,4.98,-53.41],0x8dc9f2,8.7,11);
}

/** 暴露独立的世界交互节点，不把钩索绑到网格实例。 */
export function installHooks(art:DistrictBuilder):readonly Point[]{
  const old:readonly Point[]=[
    [-2.45,3.86,58.7],[-7,5,49],[7,5.4,40],[-8,6.6,34],[-10,5,12],[9,5,1],[-10,8,-26],[9,10,-37],[-10,7,-48],[-9,7,-65],[9,8,-71],[0,10,-83],
  ];
  const locations:Point[]=old.map(([x,y,z])=>[x,y,relocateZ(z)]);
  for(const [x,y,z] of locations){
    const pole=x+(x<0?-.69:.69);
    art.block(SHADOW,[pole,y*.47,z],[.19,y*.95,.23],1);
    art.block(0x768782,[(pole+x)*.5,y-.16,z],[.84,.17,.20],1);
    art.block(0x65867b,[x,y,z],[.71,.24,.64],1,[0,0,0],'cylinder');
    art.lamp([x,y+.16,z],MINT,2.95,3);
  }
  return locations;
}
