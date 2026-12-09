import { DistrictBuilder,randomFrom } from './builder';
import { ZONES,type Point } from '../rules';

const IRON=0x353e41,RUST=0x96513c,BONE=0xc7b79e,BRASS=0xc19354;
const ZERO:Point=[0,0,0];

/** 逐段铺设八种地表。场景中心留给战斗，沿负 X 一侧安放主要剪影以减少遮挡。 */
export function buildWasteland(art:DistrictBuilder):void{
  const floors=[0x978775,0x596469,0x3f554e,0x526771,0x847d79,0x514856,0x515964,0xa9bacd];
  for(const [index,zone] of ZONES.entries()){
    const z=zone.position[2],rng=randomFrom(2700+index);
    /** 将建筑体块的纵坐标转换为站点局部坐标。 */
    function block(hex:number,x:number,y:number,dz:number,w:number,h:number,d:number,angle:Point=ZERO,tile=1):void{
      art.block(hex,[x,y,z+dz],[w,h,d],tile,angle);
    }
    /** 地面障碍与可抵达的平台共用确切的碰撞体。 */
    function solid(hex:number,x:number,y:number,dz:number,w:number,h:number,d:number):void{
      art.solid(hex,[x,y,z+dz],[w,h,d],1);
    }
    /** 设备外壳用十二边体保持等轴像素轮廓。 */
    function drum(hex:number,x:number,y:number,dz:number,w:number,h:number,d=w,angle:Point=ZERO):void{
      art.block(hex,[x,y,z+dz],[w,h,d],1,angle,'cylinder');
    }
    if(index>0)block(floors[index],0,.019,0,33,.038,21.96,ZERO,6+index);
    if(index===0){
      for(let j=0;j<10;j++){
        const x=-11.0+j*.71,dz=5.3+Math.sin(j*.67)*.34;
        block(0x655340,x,.36,dz,.25,.84,.23,[.25,0,-.13+j*.02]);
        block(0x9a7755,x,.71,dz+.08,.32,.08,.31);
      }
      // 搁浅的红色浮标、锈蚀的配给广告塔和靠海的制盐槽。
      for(const [x,dz] of [[-6,-2],[6,6],[-9,6]]){
        art.physics.add([x,.58,z+dz],[1.16,1.16,1.16]);
        drum(IRON,x,.24,dz,1.7,.42);drum(RUST,x,.75,dz,1.16,.67);drum(BONE,x,1.19,dz,.89,.22);
        block(BRASS,x,1.84,dz,.12,1.24,.14,[0,0,-.12]);drum(0xe6b369,x,2.48,dz,.31,.24);
      }
      solid(RUST,-7,1.55,-5,5.2,3.1,2.8);
      block(0xa8794e,-7,3.19,-5,5.65,.24,3.1,[0,0,.06]);
      for(let i=0;i<6;i++)block(0x4c5250,-9+i*.74,1.45,-3.54,.58,1.86,.13);
      art.sign('LAST RATION','SALT WORKS / 2707',[-7,2.82,z-3.4],4.1,'#ff8d3c',true);
      art.spill([-6.6,2.7,z-2.9],0xff8739,5.4,7.2);
      for(const x of [-4.9,-2.4])solid(IRON,x,2.55,-7.4,.19,5.1,.22);
      block(0x973d30,-3.65,5.25,-7.4,4.5,2.25,.24,[0,0,-.07]);
      art.sign('COLA','POWER ALLOTMENT',[-3.65,5.3,z-7.23],4.05,'#f66644',true);
      for(let k=0;k<3;k++){const x=5.2+k*.86;block(0x9b9a7a,x,.29,-3,.76,.54,3.1);block(0xe6dcc2,x,.59,-3,.64,.12,2.8);}
    }else if(index===1){
      // 邮轮被撕开后，玩家通过甲板，另一半船体仍保留连续的舷窗与烟囱。
      for(let j=-8;j<=8;j++){
        const width=5.4-Math.max(0,Math.abs(j)-5)*.77;
        art.physics.add([-6.8,1.18,z+j],[width,2.36,1.04]);
        block(0x663d38,-6.8,.66,j,width,1.32,1.05);block(0x38464c,-6.8,1.72,j,width,1,1.06);
        block(BONE,-6.8,2.27,j,width+.23,.20,1.08);
        if(j%2===0)drum(BRASS,-6.8+width/2+.04,1.76,j,.44,.12,.44,[0,0,Math.PI/2]);
      }
      for(let i=0;i<2;i++){
        const x=-7.4+i*.16,y=3.09+i*1.31,dz=-1+i*.08;
        solid(0xc8b7a0,x,y,dz,3.55-i*.57,1.33,11-i*2.4);
        for(let j=-4+i;j<=3-i;j++){
          block(0x253643,x+1.79-i*.27,y+.08,j,.09,.50,.70);
          if((j+i+8)%4!==0)art.tube(i?0xffbd78:0x40d8d5,[x+1.85-i*.27,y+.11,z+j],[.045,.32,.52]);
        }
        art.tube(i?0xff9645:0x40d3ec,[x+2.23-i*.22,y+.71,z+dz],[.07,.069,10.8-i*2.4]);
        art.spill([x+2.23,y+.28,z+dz+(i?2.4:-2.5)],i?0xff9942:0x24c9ec,8.2,9);
        block(BONE,x,y+.74,dz,4.45-i*.45,.17,11.8-i*2.4);
      }
      for(const dz of [-3.4,.75]){drum(RUST,-7.4,5.70,dz,1.55,2.04,1.37);drum(IRON,-7.4,6.47,dz,1.59,.48,1.39);}
      for(let i=-8;i<9;i+=2)block(0xc4aca0,4.8,.78,i,.1,1.48,.11);
      block(BONE,4.8,1.48,0,.12,.12,17);
      for(let i=0;i<3;i++)solid(0x8c715b,5.0+i*.8,.24+i*.24,1.45,.86,.48+i*.48,2.35);
      art.sign('VESPER','SALVAGE DECK 02',[-6.6,3.15,z+4.62],3.3,'#ff9a57',true);
    }else if(index===2){
      for(const side of [-1,1])for(let j=0;j<6;j++){
        const x=side*(5.9+rng()*5.8),dz=-8+j*3.1+rng();
        drum(0x657c41,x,.063,dz,3.6,.08,3.2);drum(0x91a853,x+.24,.114,dz+.4,1.3,.045,.75);
        const h=2.65+rng()*1.8;block(0x514b35,x,h/2,dz,.44,h,.49,[0,0,.13]);
        block(0x615941,x-.6,h*.77,dz,.27,1.62,.25,[0,0,.72]);
        for(let k=0;k<3;k++)block(0x83905b,x+.37*k,h-.54*k,dz+.14,.22,.66,.17);
        for(let k=0;k<4;k++){const xx=x+rng()*2-1,dd=dz+rng()*2-1;drum(0x46543b,xx,.28,dd,.13,.48);drum(k%2?0x63945b:0x826488,xx,.55,dd,.53,.19);
          if(k<2)art.tube(k?0x65da86:0xb377ed,[xx,.53,z+dd],[.54,.038,.54],'cylinder');
          if(k===0&&j%2===0)art.spill([xx,.86,z+dd],j%4?0x57e899:0xb16df4,3.2,4.8);}
      }
      // 沼泽栈桥两侧的玻璃取样筒给苔地打出冷紫与酸绿色的局部光。
      for(const [x,dz,hue] of [[-3.05,.65,0xb276ff],[3.24,-3.85,0x91f05b]]){
        drum(0x39434b,x,.20,dz,.66,.36);drum(0x374e51,x,.73,dz,.31,.88);
        art.tube(hue,[x,1.25,z+dz],[.33,.74,.33],'cylinder');
        drum(0x484952,x,1.67,dz,.52,.13);drum(0x718184,x,1.74,dz,.29,.05);
        for(const dx of [-.18,.18])block(0x525a60,x+dx,1.24,dz+.035,.04,.79,.05);
        art.spill([x,1.26,z+dz+.16],hue,5.7,6.3);
      }
      for(let j=-14;j<=14;j++)block(j%3?0x776c51:0x8b7d5f,0,.08,j*.73,5+.28*Math.sin(j),.12,.6,[0,j%6*.009,0],4);
    }else if(index===3){
      for(let j=-4;j<=4;j++){
        const dz=j*2.16,h=3.4+(1+Math.cos(j*.8))*1.4;
        solid(0x465359,-7.65,h*.5,dz,4.4,h,2.18);
        block(0x73837e,-7.9,h+.12,dz,4.65,.28,2.25);
        if(j>=-2&&j<=1){
          block(0x6eabaf,-5.33,h*.51,dz,.45,h,2.22);
          for(let k=0;k<4;k++)block(k%2?0xa3d9d5:0x82c4c9,-5.08,h*.48,dz-.81+k*.45,.085,h*(.68+.18*rng()),.16);
          drum(0xb7dbcf,-4.96,.17,dz,1.55,.29,2.45);
        }
      }
      for(const dz of [-3.6,1.1]){art.lamp([-5.13,.78,z+dz],0x48d8ff,6.9,8.5);}
      for(let j=0;j<9;j++){const dz=-8+2*j;drum(0x4b858d,5.6,.075,dz,4.4,.12,3);block(0xb7d8c8,5.1,.16,dz,.65,.05,.12);}
    }else if(index===4){
      solid(0x77877a,-5.75,1.83,-3.6,7.8,3.66,.45);
      block(0x305853,-6,2.25,-3.32,5.55,1.83,.14);block(BRASS,-6,1.25,-3.20,5.85,.14,.26);
      art.sign('C. ACUMINATA','BOTANY / HERBARIUM',[-5.9,2.44,z-3.19],4.35,'#69dabb');
      art.tube(0x67ffc9,[-5.8,3.42,z-3.27],[6.12,.081,.10]);art.lamp([-5.6,3.34,z-3.08],0x60eeb1,8.8,9.8);
      art.spill([5.8,1.8,z-2.1],0xffb452,5.2,6.5);
      for(let j=0;j<3;j++)for(let i=0;i<3;i++){
        const x=-8.8+i*2.03,dz=-1.38+j*2.31;
        solid(0x8e7153,x,.71,dz,1.46,.19,.86);
        for(const dx of [-.52,.52])block(IRON,x+dx,.35,dz,.11,.63,.55);
        block(0x987657,x,.48,dz+.87,.73,.17,.63);block(0x706654,x,.86,dz+1.11,.74,.69,.12);
      }
      for(const x of [5.4,6.8,8.2]){solid(0x627776,x,1.05,-3,1.31,2.1,.83);block(BONE,x,1.72,-2.55,.72,.12,.055);}
    }else if(index===5){
      for(const side of [-1,1]){
        for(let j=-3;j<=3;j++){const x=side*(5.9+Math.sin(j)*.68);block(0xa34e35,x,.09,j*2.7,2.8,.17,3.02);block(0xf69c48,x,.19,j*2.7,1.15,.07,2.84);art.tube(0xff922a,[x+.19,.236,z+j*2.7],[.27,.034,1.56]);}
        for(const dz of [-5.4,3.3]){const x=side*8.4;drum(0x555254,x,1.91,dz,3.15,3.8);for(const y of [.4,1.9,3.64])drum(0xa66b46,x,y,dz,3.38,.26);drum(0xc3884b,x,4.24,dz,1.98,.82);drum(IRON,x,5.05,dz,.87,.91);}
      }
      art.lamp([-4,1.2,z-1],0xff762e,11,11);art.sign('MANTLE 06','THERMAL FRACTIONATION',[-8.4,2.55,z+5.0],3.33,'#ffa258');
    }else if(index===6){
      for(const side of [-1,1]){
        for(const dx of [-.77,.77])block(0xb1a899,side*5.9+dx,.21,0,.15,.28,20.6);
        for(let j=-7;j<=7;j++)block(0x796653,side*5.9,.10,j*1.38,2.54,.19,.30);
        for(const dz of [-4.9,4.8]){
          const x=side*6.2;for(const e of [-2.8,2.8]){drum(IRON,x,.59,dz+e,1.27,.76,1.27,[0,0,Math.PI/2]);}
          const h=side<0?2.44:1.40;solid(side<0?0x8b5845:0x476568,x,.95+h/2,dz,2.6,h,8.66);
          block(0x525451,x,1.1+h,dz,2.79,.28,8.87);
          for(let k=-3;k<=3;k++){block(0x263e44,x-side*1.32,1.02+h*.68,dz+k,.06,.52,.59);if(k%3!==0)art.tube(side<0?0xffa652:0x67ccfb,[x-side*1.37,1.02+h*.68,z+dz+k],[.055,.30,.47]);}
        }
      }
      art.spill([4.7,2.1,z-3.2],0x43a9ff,7.2,8.2);
      art.lamp([-4,2.7,z+1.1],0xff9434,8);art.sign('BLACKLINE','COMPRESSOR / 07',[-5.9,2.45,z+.05],2.8);
    }else{
      for(let j=0;j<11;j++){
        const x=(j%2?-1:1)*(7.7+rng()*4.3),dz=-9+rng()*17,h=.8+rng()*1.75;
        drum(0x8aaeb8,x,h*.43,dz,2.8,h);block(0xd8e6df,x,h-.13,dz,2.19,.41,2.12,[0,rng()*.62,0],2);
      }
      for(const dz of [-3,3]){
        solid(0xa7bcbe,-7.1,1.75,dz,4.9,3.25,5.45);block(0xe0e1cc,-7.1,3.49,dz,5.15,.32,5.7);
        for(let j=-1;j<2;j++){block(0x395663,-4.62,2.03,dz+j*1.37,.12,.84,1.06);block(0xbd614f,-4.63,.95,dz+j*1.37,.13,.30,1.4);
          art.tube(j===0?0xffae76:0x56d7fa,[-4.546,2.04,z+dz+j*1.37],[.043,.32,.80]);}
      }
      art.spill([-4.2,2.1,z+2.7],0x31baff,8,9);art.spill([-4.3,2.25,z-3.1],0xffa360,6.6,7);
      block(IRON,-7.1,5.21,-3,.19,3.4,.20);drum(0xe4ce9f,-7.1,6.79,-3,1.65,.24,1.65,[.59,0,.25]);
      art.sign('WORLDLAB','POLAR GRID / SYNTHESIS',[-7.0,2.67,z+5.82],4.42,'#94dee6');
    }
    const anchor:Point=[-3.9,1.86,z+6.85];
    block(IRON,anchor[0],.92,6.75,.19,1.84,.19);
    art.sign(zone.tag,'0'+(index+1)+' / RAW MATERIAL',anchor,2.74,zone.color);
  }
}
