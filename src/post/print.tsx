import { memo,useLayoutEffect,useRef } from 'react';
import { dot,type Cloud,type Vec } from './cloud';
import { postalCloud,skillCloud,weaponCloud,type PostalItem } from './models';
import type { WeaponSpec } from '../loadout/arsenal';
import type { Skill } from '../loadout/skills';

type PrintSubject={item:PostalItem}|{weapon:WeaponSpec}|{skill:Skill};
const CACHE=new Map<string,HTMLCanvasElement>();
const CACHE_BYTE_LIMIT=24*1024*1024;
let cachedBytes=0;
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];

/** 物件的版面比例与采样密度分开，使分辨率变化时图鉴保持原有排版。 */
function plateSize(subject:PrintSubject,small:boolean):readonly [number,number]{
  if(small)return [54,46];
  return [160,'weapon' in subject?91:109];
}

/** 依投影后的二维协方差求椭圆核，并按远近分层混合及量化到像素网格。 */
function proof(cloud:Cloud,width:number,height:number,tilt:number,yaw:number,density:number):HTMLCanvasElement{
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d')!;
  const right:Vec=[Math.cos(yaw),0,-Math.sin(yaw)];
  const up:Vec=[-Math.sin(yaw)*Math.sin(tilt),Math.cos(tilt),-Math.cos(yaw)*Math.sin(tilt)];
  const face:Vec=[Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)];
  const visible=cloud.grains.filter(g=>dot(g.n,face)>-.04);
  let left=Infinity,bottom=Infinity,top=-Infinity,rightEdge=-Infinity;
  const projected=visible.map(g=>{
    const x=dot(g.p,right),y=dot(g.p,up);
    left=Math.min(left,x);rightEdge=Math.max(rightEdge,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
    return {g,x,y,z:dot(g.p,face)};
  }).sort((a,b)=>a.z-b.z);
  const scale=Math.min((width-9*density)/(rightEdge-left+1),(height-9*density)/(top-bottom+1));
  const dx=width/2-(left+rightEdge)*.5*scale,dy=height/2+(bottom+top)*.5*scale;
  const pixels=new Float32Array(width*height*4);
  for(const {g,x,y} of projected){
    const cx=dx+x*scale,cy=dy-y*scale;
    const ux=dot(g.u,right)*scale,uy=-dot(g.u,up)*scale,vx=dot(g.v,right)*scale,vy=-dot(g.v,up)*scale;
    const xx=ux*ux+vx*vx+.18,yy=uy*uy+vy*vy+.18,xy=ux*uy+vx*vy,det=xx*yy-xy*xy;
    const rx=2.18*Math.sqrt(xx),ry=2.18*Math.sqrt(yy);
    for(let j=Math.max(0,Math.floor(cy-ry));j<=Math.min(height-1,cy+ry);j++)for(let i=Math.max(0,Math.floor(cx-rx));i<=Math.min(width-1,cx+rx);i++){
      const a=i+.5-cx,b=j+.5-cy,q=(yy*a*a-2*xy*a*b+xx*b*b)/det;
      if(q>4.75)continue;
      const alpha=q<1.15?.99:.93*Math.exp(-q*.66),idx=(j*width+i)*4;
      for(let k=0;k<3;k++)pixels[idx+k]=g.rgb[k]*alpha+pixels[idx+k]*(1-alpha);
      pixels[idx+3]=alpha+pixels[idx+3]*(1-alpha);
    }
  }
  const bitmap=ctx.createImageData(width,height);
  for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
    const p=(j*width+i)*4,alpha=pixels[p+3],dither=BAYER[(j%4)*4+i%4]/16;
    if(alpha>.29+dither*.17){
      for(let k=0;k<3;k++)bitmap.data[p+k]=Math.round((pixels[p+k]/alpha+(dither-.5)*6)/12)*12;
      bitmap.data[p+3]=255;
    }else if([p-4,p+4,p-width*4,p+width*4].some(n=>pixels[n+3]>.62)){
      bitmap.data.set([34,43,50,245],p);
    }
  }
  ctx.putImageData(bitmap,0,0);return canvas;
}
/** 缓存静态邮票，界面刷新与地图跟随均不重新计算点云。 */
export function printBitmap(subject:PrintSubject,small=false,density=1):HTMLCanvasElement{
  const isSkill='skill' in subject,isWeapon='weapon' in subject;
  const id=isSkill?subject.skill.id:isWeapon?subject.weapon.id:subject.item;
  const key=[isSkill?'skill':isWeapon?'weapon':'item',id,small,density].join('/');
  const old=CACHE.get(key);
  if(old){CACHE.delete(key);CACHE.set(key,old);return old;}
  const pitch=(small?.35:isSkill?.16:isWeapon?.17:.225)/Math.sqrt(density);
  const model=isSkill?skillCloud(subject.skill,pitch):isWeapon?weaponCloud(subject.weapon,pitch):postalCloud(subject.item,pitch);
  const [width,height]=plateSize(subject,small);
  const bitmap=proof(model,width*density,height*density,isSkill?.80:isWeapon?.32:.43,isWeapon?-.32:isSkill?.62:.54,density);
  cachedBytes+=bitmap.width*bitmap.height*4;
  for(const [stale,image] of CACHE){
    if(cachedBytes<=CACHE_BYTE_LIMIT)break;
    CACHE.delete(stale);cachedBytes-=image.width*image.height*4;
  }
  CACHE.set(key,bitmap);return bitmap;
}
/** 按版面大小、屏幕密度及浏览器缩放，从物件表面重绘邮票和藏品大图。 */
export const PostalPrint=memo(function PostalPrint(props:PrintSubject&{small?:boolean;className?:string}){
  const ref=useRef<HTMLCanvasElement>(null);
  const [width,height]=plateSize(props,Boolean(props.small));
  useLayoutEffect(()=>{
    const canvas=ref.current;if(!canvas)return;
    let active=0;
    /** 只在实际图版跨越密度档位时生成新底片。 */
    function redraw():void{
      if(!canvas)return;
      const rect=canvas.getBoundingClientRect();
      if(rect.width<=0||rect.height<=0)return;
      const scale=window.devicePixelRatio*(window.visualViewport?.scale??1);
      const density=Math.max(1,Math.min(4,Math.ceil(Math.min(rect.width/width,rect.height/height)*scale-.01)));
      if(active===density)return;
      const source=printBitmap(props,props.small,density);
      canvas.width=source.width;canvas.height=source.height;canvas.getContext('2d')?.drawImage(source,0,0);
      active=density;
    }
    redraw();
    const observer=new ResizeObserver(redraw);observer.observe(canvas);
    window.addEventListener('resize',redraw);window.visualViewport?.addEventListener('resize',redraw);
    return ()=>{observer.disconnect();window.removeEventListener('resize',redraw);window.visualViewport?.removeEventListener('resize',redraw);};
  },[props,width,height]);
  return <canvas ref={ref} width={width} height={height} className={'postal-print '+(props.className??'')} aria-hidden="true"/>;
});
