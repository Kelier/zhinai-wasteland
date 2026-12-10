import type {Point} from '../rules';

export type FieldRole='field'|'camp';
export interface FieldPart {at:Point;size:Point;color:number;solid:boolean}

const MATERIALS=[
 [0x846a4e,0xb8a179,0x83c5bd],[0x4a6164,0x9a7360,0xe7ae64],
 [0x546246,0x88794f,0xc1d783],[0x627275,0xa49776,0x93d7da],
 [0x625849,0x907459,0xe6bc81],[0x4f4d53,0x826258,0xff9865],
 [0x554e4e,0x907d67,0xd9b96f],[0x526b79,0x8ba5ab,0xb8e8e9],
] as const;

/** 实战掩体与勘测模型共用零件，宽逾一格的承重件参与人物及弹道碰撞。 */
export function fieldworks(stage:number,role:FieldRole):FieldPart[]{
 const [base,edge,signal]=MATERIALS[stage],parts:FieldPart[]=[];
 /** 坐标采用地面高度，便于堆叠台阶与低墙。 */
 function block(x:number,z:number,bottom:number,w:number,h:number,d:number,color:number=base,solid=true):void{
   parts.push({at:[x,bottom+h/2,z],size:[w,h,d],color,solid});
 }
 if(role==='camp'){
   // 补给箱位于中心；服务亭靠后，四面入口均保留通道。
   block(0,0,0,1.42,.75,.98);block(0,0,.75,1.5,.12,1.02,edge);
   block(0,-.51,.31,.64,.17,.05,signal,false);
   for(const x of [-4.8,-2.4])block(x,3.8,0,.18,2.3,.18,edge);
   block(-3.6,3.8,2.28,3.45,.24,2.15,edge);
   block(-3.6,4.4,0,2.72,1.08,.55);
   block(-2.78,4.02,1.08,.42,.43,.37,signal);
   return parts;
 }
 // 每站的掩体在斜线、纵向和侧翼之间变化，保留中央和四个出生点。
 switch(stage){
  case 0: // 消波砌块与潮位尺。
   for(const [x,z] of [[-3,-2],[2.8,2],[4,2]]){
     block(x,z,0,1.45,.60,1.2);block(x,z,.6,1,.55,.88,edge);
   }
   block(-3.7,2,0,.24,2.3,.22);for(let i=0;i<4;i++)block(-3.7,2.13,.55+i*.4,.27,.09,.05,signal,false);
   break;
  case 1: // 绞盘双轮与系缆墩。
   for(const x of [-3,3]){block(x,-2,0,2.1,.35,1.4);for(const z of [-2.5,-1.5])block(x,z,.34,1.58,1.33,.27,edge);block(x,-2,.55,.9,.69,1.2);}
   break;
  case 2: // 孢床留出曲折间隙，高桩支撑扁平菌冠。
   for(const [x,z,h] of [[-2.4,-2.2,1.3],[3.4,1.8,1.65],[-4,2.9,.88]]){
     block(x,z,0,.58,h,.6);block(x,z,h,1.9,.25,1.4,edge);block(x,z,h+.24,1.12,.16,.86,signal);
   }break;
  case 3: // 两段有高差的石槽，石槽侧边可以挡弹。
   for(const [x,z,h] of [[-3.1,-2,.85],[2.7,2.9,.56]]){
     block(x,z,0,2.85,h,1.0);for(const side of [-.48,.48])block(x,z+side,h,2.85,.36,.18,edge);
     block(x,z,h,2.68,.04,.72,signal,false);
   }break;
  case 4: // 折断的书架与错位的书脊。
   for(const [x,z,h] of [[-3,-2.6,1.9],[2.8,2.1,1.05]]){
     for(const dx of [-1.1,1.1])block(x+dx,z,0,.17,h,.77);
     for(let y=.16;y<h;y+=.7){block(x,z,y,2.3,.12,.82,edge);for(let j=0;j<4;j++)block(x-.72+j*.42,z,y+.12,.26,.39,.62,j===2?signal:base);}
   }break;
  case 5: // 铸槽内侧的热渣仅作发光面，实体是两边的耐火砖。
   for(const x of [-2.7,3.3]){for(const dx of [-.55,.55])block(x+dx,-1.9,0,.38,.95,3.1,edge);block(x,-1.9,.22,.7,.08,3,signal,false);}
   break;
  case 6: // 货轨龙门的两根支脚和侧翼道岔箱。
   for(const x of [-3.4,2.4]){block(x,-2.7,0,1.12,.37,1.2);block(x,-2.7,.37,.38,2.48,.5,edge);}
   block(-.5,-2.7,2.84,6.48,.36,.54);block(2.15,-2.35,2.61,.55,.32,.22,signal);
   block(-2.9,2.3,0,2.1,1.08,.94);break;
  case 7: // 三座高低天线，横向翼板围出两段视线盲区。
   for(const [x,z,h] of [[-3,-2,2.45],[2.8,2.4,1.82],[3.9,-2.9,1.38]]){
     block(x,z,0,1.25,.48,1.16);block(x,z,.48,.22,h,.22,edge);
     block(x,z,h,1.83,.36,.52,edge);block(x,z,h+.36,.21,.31,.21,signal);
   }break;
 }
 return parts;
}
