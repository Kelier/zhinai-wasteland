import {useEffect,useRef,useState} from 'react';
import {ATLAS_ORIGIN,ATLAS_TARGET} from './atlasPlans';
import type {Beat} from './choreography';

const W=216,H=98;
/** 绘出完整射程与落区半径。所有图元写入整数像素，末端和落点均留在画幅内。 */
function paint(canvas:HTMLCanvasElement,beats:Beat[],step:number,times:number[]):void{
  const g=canvas.getContext('2d');if(!g)return;
  const xs=[ATLAS_ORIGIN.x,ATLAS_TARGET.x],zs=[0];
  for(const b of beats)for(const p of [b.start,b.end]){xs.push(p.x-b.width,p.x+b.width);zs.push(p.z-b.width,p.z+b.width);}
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),b=Math.max(...zs);
  const s=Math.min(10,(W-16)/Math.max(1,r-l),(H-14)/Math.max(1,b-t));
  const px=(n:number)=>Math.round(W/2+(n-(r+l)/2)*s),py=(n:number)=>Math.round(H/2+(n-(b+t)/2)*s);
  g.globalAlpha=1;g.fillStyle='#20313a';g.fillRect(0,0,W,H);
  g.fillStyle='#3a4b50';for(let x=3;x<W;x+=6)for(let y=3;y<H;y+=6)g.fillRect(x,y,1,1);
  for(const beat of beats){
    const phase=times.indexOf(beat.delay),pool=beat.type==='pool',bolt=beat.type==='bolt';
    g.globalAlpha=step===-1||phase===step?1:.14;
    const x0=px(beat.start.x),y0=py(beat.start.z),x1=px(beat.end.x),y1=py(beat.end.z);
    const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy)||1,rad=Math.max(1.45,beat.width*s);
    const minX=Math.max(0,Math.floor((pool?x1:Math.min(x0,x1))-rad-1)),maxX=Math.min(W-1,Math.ceil((pool?x1:Math.max(x0,x1))+rad+1));
    const minY=Math.max(0,Math.floor((pool?y1:Math.min(y0,y1))-rad-1)),maxY=Math.min(H-1,Math.ceil((pool?y1:Math.max(y0,y1))+rad+1));
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const along=((x-x0)*dx+(y-y0)*dy)/len,dist=pool?Math.hypot(x-x1,y-y1):Math.abs((x-x0)*dy-(y-y0)*dx)/len;
      if(dist>rad||(!pool&&(along<0||along>len)))continue;
      const edge=dist>=rad-1.4;
      if(bolt&&Math.floor(along)%7>3)continue;
      if(!edge&&!bolt&&(pool?(x+y)%7!==0:Math.floor(along)%7!==0))continue;
      g.fillStyle=edge||bolt?['#ffac73','#d4d891','#acdfdc'][phase%3]:'#836e60';g.fillRect(x,y,1,1);
    }
  }
  g.globalAlpha=1;
  const x=px(ATLAS_TARGET.x),y=py(0);g.fillStyle='#10252c';g.fillRect(px(ATLAS_ORIGIN.x)-3,y-3,7,7);g.fillStyle='#fff2ba';g.fillRect(px(ATLAS_ORIGIN.x)-2,y-2,5,5);
  g.fillStyle='#9aeee0';for(let k=-3;k<=3;k++)g.fillRect(x-3+Math.abs(k),y+k,7-2*Math.abs(k),1);
}
/** 按真正释放伤害的拍点翻看弹道；同拍的多个命中判定同时亮起。 */
export function AttackMap({beats}:{beats:Beat[]}){
  const ref=useRef<HTMLCanvasElement>(null),[step,select]=useState(-1),[auto,setAuto]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches),times=Array.from(new Set(beats.map(b=>b.delay)));
  useEffect(()=>{
    if(!auto||times.length<2)return;
    const timer=window.setInterval(()=>select(n=>n>=times.length-1?-1:n+1),750);
    return ()=>clearInterval(timer);
  },[auto,times.length]);
  useEffect(()=>{if(ref.current)paint(ref.current,beats,step,times);},[beats,step]);
  return <div className="plate-map"><canvas ref={ref} width={W} height={H} aria-label="招式弹道与命中范围"/>
    <div className="plate-legend"><span className="hud-extra">■ 异物　<span>◆ 锁定点</span></span>{times.length>1?<button type="button" onClick={()=>{setAuto(false);select(step>=times.length-1?-1:step+1);}} aria-label="切换招式节拍">{step<0?'全 '+times.length+' 拍':(step+1)+' / '+times.length+' 拍'}　›</button>:null}</div>
  </div>;
}
