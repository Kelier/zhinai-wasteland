import type {Gun,HandWeapon,WeaponSpec} from '../loadout/arsenal';
import {PAINT as P,type Cloud,type Vec} from './cloud';
type Art=Pick<Cloud,'box'|'bar'|'drum'>;
/** 用有厚度的分面环刻出轮、透镜和磁场空腔。 */
function hoop(c:Art,x:number,y:number,z:number,r:number,thick:number,color:number,across=false):void{
 const pt=(a:number):Vec=>across?[x,y+Math.sin(a)*r,z+Math.cos(a)*r]:[x+Math.cos(a)*r,y+Math.sin(a)*r,z];
 for(let i=0;i<10;i++)c.bar(pt(i*Math.PI/5),pt((i+1)*Math.PI/5),thick,thick,color);
}
/** 从护手向前铺设逐段改宽的刃面和刃线；只用于游戏角色的低模轮廓。 */
function blade(c:Art,points:readonly Vec[],widths:readonly number[],color:number):void{
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1];c.bar(a,b,widths[i],.65,color);
  c.bar([a[0],a[1]+widths[i]*.24,.34],[b[0],b[1]+widths[i]*.24,.34],Math.max(.15,widths[i]*.26),.10,P.foam);
 }
}
/** 口持柄和战斗端点沿相同斜轴，分别构成剑、刀、戈、戟、钺及钝器。 */
function antique(c:Art,w:HandWeapon):Vec{
 const shaft=(s:number,n=0):Vec=>[-4.45+s*.83-n*.55,-1.24+s*.55+n*.83,0];
 const pole=['brine-saw','fishing-hook','kelp-pole','tidebreaker'].includes(w.id),grip=pole?8.7:2.65,wood=0x865c43;
 c.bar(shaft(-1.45),shaft(grip),pole?.56:.78,pole?.62:.78,wood);
 for(const t of [-1,-.30,.40,1.1])c.bar(shaft(t),shaft(t+.20),.86,.86,P.brass);
 const h=shaft(grip);let end:Vec;
 switch(w.id){
  case 'quay-knife':case 'brine-saw':{
   const base=pole?grip:2.7,tip=pole?13:10.1;
   c.bar(shaft(base,-.95),shaft(base,.95),.37,.83,P.brass);
   end=shaft(tip);blade(c,[shaft(base),shaft(base+.85),shaft(tip-1),end],[.78,pole?1.02:1.22,.36],w.tint);
   if(pole)for(const n of [-.50,0,.5])c.bar(shaft(base,n*.5),shaft(base-1.65,n-.42),.34,.31,0x6aa9b8);break;
  }
  case 'sickle':case 'lithic-blade':{
   const broad=w.id==='lithic-blade';end=shaft(broad?12.3:11.2,1.7);
   c.bar(shaft(grip,-1.05),shaft(grip,.96),.42,1.02,P.brass);
   blade(c,[h,shaft(5,.02),shaft(7.9,.18),shaft(9.8,.65),end],[.80,broad?1.73:1.05,broad?2.22:1.37,.74],w.tint);break;
  }
  case 'fishing-hook':case 'kelp-pole':{
   end=shaft(w.id==='kelp-pole'?13:10.4);
   blade(c,[shaft(grip-.65),shaft(grip+1,1.8),shaft(grip-.28,3.80)],[1.06,.73],P.brass);
   blade(c,[h,shaft(grip+1.32),end],[.96,.46],w.tint);break;
  }
  case 'ratchet':case 'slug-hammer':{
   const big=w.id==='slug-hammer',cap=shaft(big?9.7:7.7);
   c.bar(h,cap,.61,.66,wood);c.drum(cap[0],cap[1]-1.34,0,1.12,big?1.8:1.32,2.2,w.tint);
   for(const s of [-1,1])c.bar([cap[0]-1.13,cap[1]-.45,s*.6],[cap[0]+.5,cap[1]+1.22,s*.65],.88,1.0,P.brass);
   end=shaft(big?11.85:9.8);break;
  }
  case 'tidebreaker':{
   const edge=[shaft(8.35,-.35),shaft(8.95,2.45),shaft(11.20,2.75),shaft(12.15,1.60)];
   blade(c,edge,[1.14,2.13,1.02],w.tint);c.bar(shaft(8.5),shaft(11.7,1.63),1.26,1.02,P.metal);end=edge[3];break;
  }
  case 'heat-stamp':case 'shock-tool':case 'ground-rod':{
   const stamp=w.id==='heat-stamp',whip=w.id==='shock-tool',long=stamp?7.8:whip?10.1:11.1;
   c.bar(shaft(grip,-.95),shaft(grip,.95),.43,.90,P.brass);end=shaft(long);
   c.bar(h,end,stamp?1.7:whip?.63:1.01,stamp?1.26:.83,w.tint);
   const count=stamp?2:whip?7:3;
   for(let i=0;i<count;i++){const t=grip+.75+i*(long-grip-1.3)/Math.max(1,count-1);
    c.bar(shaft(t),shaft(t+.35),stamp?1.95:whip?1.35-i*.09:1.12,stamp?1.55:.98,stamp?P.coral:P.brass);}
   break;
  }
  default:throw new Error('未登记的近战轮廓 '+w.id);
 }
 return end;
}
/** 每把枪保留主手、辅手和弹匣接触面，向前的模型按各自节奏和元素重新塑形。 */
function ranged(c:Art,w:Gun):Vec{
 const t=w.tint, dark=P.ink,steel=P.metal,wood=0x956e4d;
 const rod=(x:number,end:number,y:number,z:number,width:number,color:number)=>c.bar([x,y,z],[end,y,z],width,width,color);
 const tip=(x:number):Vec=>[x,1.56,0];
 c.bar([-2.9,.6,0],[-3.65,-2.15,0],1.01,1.31,dark);
 c.box(-.28,-.75,0,1.38,2.52,1.50,P.brass);
 c.bar([-3.2,-.6,.55],[-1.15,-.5,.55],.21,.26,P.brass);
 c.box(-1.26,1.08,0,5.55,1.60,2.02,w.slot==='special'?steel:P.slate);
 c.box(1.13,.68,0,1.85,.8,1.65,dark);
 if(!['deckhand','coil','capillary','foam-bell','short-circuit','glass-saw','daybreak'].includes(w.id)){
  c.bar([-3.7,1.32,0],[-6.45,.47,0],w.art==='lance'?.65:1.32,1.29,wood);c.box(-6.5,.46,0,.53,1.92,1.48,steel);
 }
 switch(w.id){
  case 'fizz':rod(1,7.25,1.56,0,.81,steel);c.box(.9,1.23,0,3.84,1.03,1.8,wood);c.drum(-1.63,1.77,0,1.06,.89,.80,t);return tip(7.25);
  case 'deckhand':c.drum(-1.08,.77,0,1.42,1.42,1.72,wood);for(const s of [-1,1])rod(.45,3.75,1.56,s*.47,.78,steel);return tip(3.75);
  case 'riveter':rod(.4,10.2,1.56,0,.52,P.paper);for(const s of [-1,1])c.bar([.4,1.65,s*.80],[8.8,1.56,s*.43],.38,.38,steel);c.box(-1.2,2.49,0,2.32,.63,.73,t);return tip(10.2);
  case 'splitter':for(const s of [-1,1]){rod(.75,s>0?6.3:5.1,1.56,s*.7,.72,steel);for(let j=0;j<4;j++)c.box(1.4+j*.75,1.55,s*.7,.24,1.07,1.04,t);}return tip(6.3);
  case 'coil':rod(.3,7.3,1.55,0,.43,P.paper);for(let j=0;j<4;j++)hoop(c,1.7+j*1.25,1.55,0,1.31-j*.13,.34,t,true);return tip(7.3);
  case 'floe':rod(.3,7.6,1.56,0,.72,t);for(let j=0;j<3;j++)c.bar([1+j*1.45,1.66,0],[.48+j*1.45,3.66-j*.33,0],.74,.59,0xc0e8e9);return tip(7.6);
  case 'brackish':c.drum(.15,1.38,0,1.44,1.13,2.65,0xbf7d54);rod(1,5.8,1.55,0,1.65,steel);hoop(c,5.35,1.55,0,1.20,.48,t,true);return tip(5.8);
  case 'tug':hoop(c,-1.45,1.33,1.28,2.09,.79,wood);c.bar([-2.7,2.25,0],[1.4,3.47,0],.53,.64,P.sand);for(const s of [-1,1])rod(1,6.7,1.56,s*.48,.52,steel);return tip(6.7);
  case 'capillary':for(const s of [-1,1])rod(-.7,9.3,1.56,s*.42,.36,t);c.box(-1.6,2.1,0,2.88,.64,1.06,P.foam);return tip(9.3);
  case 'soda':for(let i=0;i<6;i++){const a=i*Math.PI/3;rod(.6,4.8,1.55+Math.sin(a)*.88,Math.cos(a)*.88,.73,i%2?t:steel);}hoop(c,4.24,1.55,0,1.47,.35,P.sand,true);return tip(4.8);
  case 'cutter-round':for(const s of [-1,1])c.bar([0,1.56+s*1.64,0],[9.74,1.56+s*.27,0],.56,.86,steel);rod(-.5,10.31,1.56,0,.46,t);return tip(10.31);
  case 'foam-bell':c.drum(2.8,-.15,0,2.04,1.35,2.59,P.brass);c.drum(2.8,2.4,0,1.38,.54,1.05,t);hoop(c,2.7,.17,0,1.73,.34,P.sand);rod(2.5,5.7,1.55,0,1.02,t);return tip(5.7);
  case 'cold-flare':for(const z of [-1.27,0,1.27]){rod(.4,6.2,1.56,z,.65,t);c.bar([1.7,1.7,z],[3.2,2.87,z],.52,.42,P.foam);}return tip(6.2);
  case 'short-circuit':for(const s of [-1,1]){c.bar([.3,1.50,0],[2.24,1.56+s*1.8,0],.64,.64,P.brass);rod(2.2,6.65,1.56+s*1.8,0,.57,t);}c.drum(3.37,1,0,.61,.61,1.10,t);return tip(6.65);
  case 'anchor-bolt':hoop(c,-1.34,.80,1.15,1.47,.64,P.brass);rod(.7,7.8,1.56,0,.78,steel);for(const s of [-1,1]){c.bar([7.18,1.55,0],[5.87,1.55+s*1.8,0],.61,.59,t);c.bar([5.87,1.55+s*1.8,0],[5.0,1.55+s*1.47,0],.47,.46,t);}return tip(7.8);
  case 'tidefork':rod(.3,8.0,1.56,0,.53,t);for(const s of [-1,1]){c.bar([1.1,1.56,0],[2.8,1.56,s*1.7],.54,.54,steel);rod(2.8,6.7,1.56,s*1.7,.54,t);}return tip(8);
  case 'glass-saw':hoop(c,2.9,1.58,0,2.25,.65,t);for(let i=0;i<8;i++){const a=i*Math.PI/4;c.bar([2.9+2.1*Math.cos(a),1.58+2.1*Math.sin(a),0],[2.9+2.8*Math.cos(a+.20),1.58+2.8*Math.sin(a+.20),0],.50,.41,P.foam);}rod(.6,5.7,1.56,0,.51,steel);return tip(5.7);
  case 'daybreak':for(const s of [-1,1])c.bar([-.5,1.56,s*.88],[4.5,1.56,s*1.85],.56,.7,P.brass);
   hoop(c,4.5,1.56,0,2.02,.64,t,true);hoop(c,5.55,1.56,0,1.57,.42,P.paper,true);rod(.3,5.8,1.56,0,.46,t);return tip(5.8);
  default:throw new Error('未登记的枪械轮廓 '+w.id);
 }
}
/** 同一份原创外形供实战网格、图版和缩略图使用。 */
export function shapeWeapon(c:Art,w:WeaponSpec):Vec{return w.slot==='melee'?antique(c,w):ranged(c,w);}
