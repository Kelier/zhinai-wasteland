import {useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import atlas from '../assets/wardrobe-turntable.webp';
import {OUTFITS,readOutfit,wearOutfit,observeOutfit} from './wardrobe';

/** 从实机转台底片读取同一套衣服的八个方位。 */
function swatch(row:number,angle:number):CSSProperties{
 return {backgroundImage:`url(${atlas})`,backgroundSize:'800% 500%',backgroundPosition:`${angle/7*100}% ${row/4*100}%`};
}
/** 预览与穿戴分开，玩家可以转动看版型，再把选定外观带入远征。 */
export function FittingRoom(){
 const equipped=useSyncExternalStore(observeOutfit,readOutfit);
 const [selected,select]=useState(equipped),[angle,setAngle]=useState(0);
 const drag=useRef<number|null>(null);
 const index=OUTFITS.findIndex(o=>o.id===selected),look=OUTFITS[index];
 return <div className="fitting-room" style={{'--cloth':look.accent} as CSSProperties}>
  <div className="fitting-roll" aria-label="套装名录">{OUTFITS.map((outfit,i)=><button type="button" key={outfit.id} title={outfit.name} aria-label={outfit.name+(equipped===outfit.id?'，已穿戴':'')}
    onClick={()=>select(outfit.id)} aria-pressed={selected===outfit.id}>
    <i style={swatch(i,0)} aria-hidden="true"/><span className="hud-extra"><small>{outfit.cut}</small><strong>{outfit.name}</strong></span>
    {equipped===outfit.id&&<b aria-hidden="true">◆</b>}
  </button>)}</div>
  <div className="fitting-display">
   <div className="fitting-mat"><div className="look-photo" role="group" tabIndex={0} onKeyDown={e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setAngle(n=>(n+(e.key==='ArrowRight'?1:7))%8);}
     }} onPointerDown={e=>{drag.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId);}}
     onPointerMove={e=>{if(drag.current===null)return;const steps=Math.trunc((e.clientX-drag.current)/20);if(steps){drag.current+=steps*20;setAngle(n=>(n+steps%8+8)%8);}}}
     onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} aria-label={look.name+'实机试穿，第 '+(angle+1)+' 个角度'} style={swatch(index,angle)}/>
    <div className="fit-turn hud-extra"><button type="button" aria-label="上一个角度" onClick={()=>setAngle((angle+7)%8)}>◀</button>
    <button type="button" aria-label="下一个角度" onClick={()=>setAngle((angle+1)%8)}>▶</button></div>
   </div>
   <div className="fitting-tag"><small className="hud-extra">服装样衣　/　{look.cut}</small><h3 key={look.id}>{look.name}</h3><details className="hud-extra"><summary>剪裁细节</summary><p>{look.detail}</p></details>
   <button type="button" className="rack-action" disabled={selected===equipped} onClick={()=>wearOutfit(selected)}>{selected===equipped?'已穿戴':selected==='field'?'穿回原装':'穿上套装'}</button>
   </div>
  </div>
 </div>;
}
