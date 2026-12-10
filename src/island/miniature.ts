import {fieldworks} from './fieldworks';
import {outerWall} from '../decks/architecture';
import {passageWidth} from '../decks/blueprints';
import type {Point} from '../rules';
import {THEMES,type RoomKind} from '../decks/layout';
import {fitout,wellParts,FLOOR_TILES,WALL_TILES} from '../decks/fitout';
import {MACHINE_PARTS,machineInks} from '../decks/machinery';
import type {RoomId} from './survey';

interface Solid{at:Point;size:Point;color:number;grain:number}
const CACHE=new Map<string,string>();
export const SHORE_PAINT=[0xb79e72,0xa58066,0x899560,0x7ca2a1,0xa0a993,0xbe805e,0x9f9291,0xb1c5c3];
export const SHORE_TILES=[7,14,7,17,21,17,16,20] as const;
export const SHORE_LANDMARKS=[2,1,3,11,10,14,16,5] as const;
export const MINI_W=192,MINI_H=146,MINI_Y=79,MINI_SCALE=6;
/** 用与 WebGL 共用的盒体坐标离线式逐像素投影；深度缓冲使交叉管道和墙体正确互相遮挡。 */
function photograph(parts:Solid[],width:number,height:number,scale:number,cy:number):string{
  const cv=document.createElement('canvas');cv.width=width;cv.height=height;
  const ctx=cv.getContext('2d');if(!ctx)return '';
  const img=ctx.createImageData(width,height),depth=new Float32Array(width*height).fill(-Infinity);
  // 把会遮光的器物投到半米高度网格，记录沿光线的三次采样，地台上可读出投影与接触暗部。
  const tops=new Float32Array(40*40);
  for(const part of parts){
    const [x,y,z]=part.at,[w,h,d]=part.size;if(y+h/2<.35)continue;
    for(let j=Math.max(0,Math.ceil((z-d/2)*2+19.5));j<=Math.min(39,Math.floor((z+d/2)*2+19.5));j++){
      for(let i=Math.max(0,Math.ceil((x-w/2)*2+19.5));i<=Math.min(39,Math.floor((x+w/2)*2+19.5));i++)tops[j*40+i]=Math.max(tops[j*40+i],y+h/2);
    }
  }
  for(const {at:[x,y,z],size:[w,h,d],color,grain} of parts){
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,lo=y-h/2,hi=y+h/2;
    const x0=Math.max(0,Math.floor(width/2+(l-f)*scale)),x1=Math.min(width-1,Math.ceil(width/2+(r-b)*scale));
    const y0=Math.max(0,Math.floor(cy+((l+b)/2-hi)*scale)),y1=Math.min(height-1,Math.ceil(cy+((r+f)/2-lo)*scale));
    for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
      const u=(px+.5-width/2)/scale,v=(py+.5-cy)/scale,bx=v+u/2,bz=v-u/2;
      const t=Math.min(r-bx,f-bz,hi),k=px+py*width;
      if(t<lo||bx+t<l||bz+t<b||t<depth[k])continue;
      const top=t===hi,right=t===r-bx;
      const a=Math.floor((top||!right?bx+t:bz+t)*5),c=Math.floor((top?bz+t:t)*5);
      const speck=(Math.imul(a+97,3917)^Math.imul(c+31,5741))>>>0;
      let light=top?1.42:right?.83:1.03;
      if(grain){light-=speck%21===0?.145:speck%11===0?.065:0;
        if(grain===16&&top&&((a&3)===0||(c&7)===0))light*=.70;
        if(grain===7&&(c&7)===0)light*=.71;
        if(grain===17&&((c&7)===0||((a+(c&8))&15)===0))light*=.74;
      }
      if(grain===20){if((a&15)<2)light*=.63;else if((a&15)===2)light+=.13;}
      if(grain===21){if((a&15)===0||(c&15)===0)light*=.53;else if((a&15)===1||(c&15)===1)light+=.12;}
      if(grain===18&&(a&15)<2)light*=.74;
      if(grain===19&&((a+((c&8)>>1))&7)<3&&(c&7)<4)light*=.62;
      if(top&&scale>=5){
        for(let j=1;j<=5;j++){
          const sx=Math.floor((bx+t-.33*j)*2+20),sz=Math.floor((bz+t-.22*j)*2+20);
          if(sx>=0&&sx<40&&sz>=0&&sz<40&&tops[sz*40+sx]>hi+.40*j){light*=.65+j*.027;break;}
        }
      }
      const edge=top?Math.min(r-(bx+t),f-(bz+t)):hi-t;
      if(edge<.13)light+=.22;
      depth[k]=t;const off=k*4;
      img.data[off]=(color>>16&255)*light;img.data[off+1]=(color>>8&255)*light;img.data[off+2]=(color&255)*light;img.data[off+3]=255;
    }
  }
  // 印刷式暗边只标在落差处，小尺寸不加描边噪点。
  for(let y=1;y<height;y++)for(let x=1;x<width;x++){
    const k=y*width+x;if(depth[k]===-Infinity)continue;
    const rise=Math.max(depth[k-width],depth[k-1])-depth[k];
    if(rise>.44)for(let c=0;c<3;c++)img.data[k*4+c]*=.69;
  }
  ctx.putImageData(img,0,0);return cv.toDataURL();
}
/** 生成同一台实战设备的缩略章，以便十八层在楼层索引中按轮廓辨认。 */
export function machinePrint(index:number):string{
  const key='m'+index,cached=CACHE.get(key);if(cached)return cached;
  const inks=machineInks(index),parts=MACHINE_PARTS[index].map(p=>({at:p.at,size:p.size,color:inks[p.ink],grain:0}));
  const url=photograph(parts,49,43,1.8,31);CACHE.set(key,url);return url;
}
/** 生成实物房间剖面。门向按西、东、北、南四位保存，未到达的室内零件不传给测绘台。 */
export function roomPrint(index:number,kind:RoomKind|RoomId,mask:number,variant:number,shore:boolean,locked=0,wellEdge=-1,arenaMask=locked):string{
  const key=[index,kind,mask,variant,shore,locked,wellEdge,arenaMask].join('/'),cached=CACHE.get(key);if(cached)return cached;
  const theme=THEMES[index],floor=shore?SHORE_PAINT[index]:theme.floor,wall=shore?0x607172:theme.wall;
  const paint=shore?SHORE_PAINT[index]:machineInks(index)[1],trim=shore?0xddc491:theme.light;
  const grain=shore?SHORE_TILES[index]:FLOOR_TILES[index];
  const parts:Solid[]=[];
  /** 记录可见的施工块。 */
  function box(at:Point,size:Point,color:number,texture=0):void{parts.push({at,size,color,grain:texture});}
  // 三层剖切面露出沉积底、设备管沟和饰面板，室外的暗边能标出实际落差。
  box([0,-1.22,0],[13.75,1.12,13.75],shore?0x635547:0x394650,17);
  box([0,-.64,0],[13.96,.23,13.96],shore?0x9b8666:0x77827c,18);
  box([0,-.34,0],[14,.42,14],0x405158,17);box([0,-.1,0],[13.96,.22,13.96],floor,grain);
  for(let i=-6;i<=6;i+=2){box([i,.023,0],[.045,.02,13.7],0x4a5655);box([0,.023,i],[13.7,.02,.045],0x4a5655);}
  for(const [n,[dx,dz]] of ([[-1,0],[1,0],[0,-1],[0,1]] as const).entries()){
    const hasDoor=Boolean(mask&(1<<n)),h=(dx+dz)<0?2.5:.48;
    if(n===wellEdge){
      box([dx*6.78,.54,dz*6.78],dx?[.4,1.08,13.9]:[13.9,1.08,.4],wall,grain);
      for(const offset of [-5.7,-2.85,0,2.85,5.7])box([dx*6.78+dz*offset,1.6,dz*6.78+dx*offset],[.18,1.15,.18],wall,14);
      for(const y of [1.54,2.16])box([dx*6.78,y,dz*6.78],dx?[.14,.11,13.9]:[13.9,.11,.14],paint,14);
      continue;
    }
    if(!shore&&!hasDoor){
      const front=dx+dz>0;
      for(const part of outerWall(index,3.6,WALL_TILES[index])){
        const [along,high,out]=part.at,[w,height,d]=part.size,cut=front?.84:4.2;
        const lo=high-height/2,hi=Math.min(cut,high+height/2);
        if(hi<=lo)continue;
        box([dx*(6.8+out)+dz*along,(hi+lo)/2,dz*(6.8+out)+dx*along],dx?[d,hi-lo,w]:[w,hi-lo,d],part.hue,part.tile);
      }
      continue;
    }
    const opening=shore?3.8:passageWidth(index,n,Boolean(arenaMask&(1<<n))),jamb=opening/2;
    const wallLength=(13.96-opening)/2,center=jamb+wallLength/2;
    for(const [at,len] of hasDoor?[[-center,wallLength],[center,wallLength]]:[[0,13.96]]){
      const cx=dx*6.8+dz*at,cz=dz*6.8+dx*at;
      box([cx,h/2,cz],dx?[.38,h,len]:[len,h,.38],wall,grain);
      box([cx,h+.07,cz],dx?[.46,.14,len]:[len,.14,.46],paint);
    }
    if(hasDoor){
      for(const end of [-1,1]){
        const wx=dx*6.02+dz*(jamb+.18)*end,wz=dz*6.02+dx*(jamb+.18)*end;
        box([wx,.62,wz],dx?[1.62,1.24,.29]:[.29,1.24,1.62],wall,14);
        box([wx,1.28,wz],dx?[1.66,.09,.35]:[.35,.09,1.66],paint);
      }
      if(locked&(1<<n))box([dx*6.72,.82,dz*6.72],dx?[.30,1.64,3.36]:[3.36,1.64,.30],0xbb6953,14);
      box([dx*6.72,.08,dz*6.72],dx?[1.1,.12,opening]:[opening,.12,1.1],0xab9d76,16);
      for(const s of [-1,1]){const x=dx*6.75+dz*(jamb-.15)*s,z=dz*6.75+dx*(jamb-.15)*s;
        box([x,.83,z],[.5,1.66,.5],wall);box([x,1.71,z],[.55,.15,.55],trim);}}
  }
  if(!shore){
    for(const p of fitout(index,kind as RoomKind,variant))box(p.at,p.size,p.hue,p.tile);
  }else{
    if(kind==='field'||kind==='camp')for(const part of fieldworks(index,kind))box(part.at,part.size,part.color,grain);
    const prop=SHORE_LANDMARKS[index],ink=machineInks(prop);
    for(const p of MACHINE_PARTS[prop])box([-5.6+p.at[0]*.18,.54+p.at[1]*.18,-5.6+p.at[2]*.18],[p.size[0]*.18,p.size[1]*.18,p.size[2]*.18],ink[p.ink],14);
  }
  // 中央的升降格栅、阀箱、补给匣和守卫的平台各有可读的剪影。
  if(['entry','start','split','arena'].includes(kind)){
    box([0,.17,0],[3.6,.34,3.6],0x3d5358);box([0,.36,0],[3.1,.08,3.1],paint);
    for(let i=-2;i<=2;i++)box([i*.46,.435,0],[.23,.07,2.55],0x394a49);
  }else if(kind==='relay'){
    box([0,.29,0],[4.2,.58,4.2],wall,17);box([0,.88,0],[1.78,.65,1.13],wall,18);box([0,1.43,0],[.23,.55,.24],paint);
    for(let i=0;i<12;i++){const a=i*Math.PI/6;box([Math.cos(a)*.86,1.72,Math.sin(a)*.86],[.41,.14,.42],trim);}
    box([0,1.72,0],[1.6,.10,.11],trim);box([0,1.72,0],[.11,.10,1.6],trim);
  }else if(['vault','key','supply'].includes(kind)){
    box([0,.18,0],[3,.36,2.65],wall,16);box([0,.79,0],[2.2,.93,1.55],paint,1);
    for(const x of [-.73,.73])box([x,.81,0],[.14,1.0,1.69],trim);
  }
  if(CACHE.size>=360)CACHE.delete(CACHE.keys().next().value!);
  const url=photograph(parts,MINI_W,MINI_H,MINI_SCALE,MINI_Y);CACHE.set(key,url);return url;
}

/** 未探舱只绘测得的门口与覆盖结构，信号进入前隐藏所有室内道具。 */
export function fogPrint(mask:number):string{
  const key='fog'+mask,stored=CACHE.get(key);if(stored)return stored;
  const parts:Solid[]=[];
  /** 以冷灰色铆板封存未测空间。 */
  function box(at:Point,size:Point,color:number,grain=0):void{parts.push({at,size,color,grain});}
  box([0,-.74,0],[13.9,1.45,13.9],0x304250,17);
  box([0,.16,0],[13.6,.48,13.6],0x465860,14);
  for(let j=0;j<3;j++)box([0,.57+j*.26,0],[11.6-j*1.5,.33,11.6-j*1.5],0x445563,17);
  for(const [i,[dx,dz]] of ([[-1,0],[1,0],[0,-1],[0,1]] as const).entries())if(mask&(1<<i)){
    box([dx*6.5,.19,dz*6.5],dx?[1.1,.31,3.52]:[3.52,.31,1.1],0x758a8c,16);
    for(const e of [-1,1])box([dx*6.42+dz*1.73*e,.56,dz*6.42+dx*1.73*e],[.36,1.14,.36],0x94a79e);
  }
  const url=photograph(parts,MINI_W,MINI_H,MINI_SCALE,MINI_Y);CACHE.set(key,url);return url;
}

/** 剖视井底仅在边缘舱室已勘测时使用；位置和深度来自实际空庭。 */
export function wellPrint(index:number):string{
  const key='well'+index,cached=CACHE.get(key);if(cached)return cached;
  const parts=wellParts(index).map(p=>({at:p.at,size:p.size,color:p.hue,grain:p.tile}));
  const url=photograph(parts,MINI_W,MINI_H,MINI_SCALE,MINI_Y);CACHE.set(key,url);return url;
}
