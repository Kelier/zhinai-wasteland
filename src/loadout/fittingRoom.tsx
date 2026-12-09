import {useState,useSyncExternalStore,type CSSProperties} from 'react';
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
 const index=OUTFITS.findIndex(o=>o.id===selected),look=OUTFITS[index];
 return <div className="fitting-room" style={{'--cloth':look.accent} as CSSProperties}>
  <div className="fitting-roll" aria-label="套装名录">{OUTFITS.map((outfit,i)=><button type="button" key={outfit.id}
    onClick={()=>select(outfit.id)} aria-pressed={selected===outfit.id}>
    <i style={swatch(i,0)} aria-hidden="true"/><span><small>{outfit.cut}</small><strong>{outfit.name}</strong></span>
    {equipped===outfit.id&&<b>已穿</b>}
  </button>)}</div>
  <div className="fitting-display">
   <div className="fitting-mat"><div className="look-photo" role="img" aria-label={look.name+'实机试穿，第 '+(angle+1)+' 个角度'} style={swatch(index,angle)}/>
    <div className="fit-turn"><button type="button" aria-label="上一个角度" onClick={()=>setAngle((angle+7)%8)}>◀</button>
    <span>转台 {String(angle+1).padStart(2,'0')} / 08</span><button type="button" aria-label="下一个角度" onClick={()=>setAngle((angle+1)%8)}>▶</button></div>
   </div>
   <div className="fitting-tag"><small>服装样衣　/　{look.cut}</small><h3>{look.name}</h3><p>{look.detail}</p>
   <button type="button" className="rack-action" disabled={selected===equipped} onClick={()=>wearOutfit(selected)}>{selected===equipped?'已穿戴':selected==='field'?'穿回原装':'穿上套装'}</button>
   </div>
  </div>
 </div>;
}
