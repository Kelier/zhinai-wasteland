import type {CSSProperties} from 'react';
import portraits from '../assets/wardrobe-portraits.webp';
import {OUTFITS,type OutfitId} from './wardrobe';

/** 用已穿戴模型的正面底片显示角色；点击证件照即可打开原有试衣间。 */
export function OutfitPortrait({outfit,open}:{outfit:OutfitId;open:()=>void}){
  const index=OUTFITS.findIndex(look=>look.id===outfit);
  const {name,accent}=OUTFITS[index];
  return <button className="hud-portrait outfit-switch" type="button" onClick={open}
    data-outfit={outfit} aria-label={'换装，当前穿戴'+name} title={'换装 · '+name}
    style={{'--cloth':accent} as CSSProperties}>
    <span className="outfit-photo" aria-hidden="true" style={{
      backgroundImage:'url('+portraits+')',backgroundSize:OUTFITS.length*100+'% 100%',
      backgroundPosition:(100*index/(OUTFITS.length-1))+'% 50%',
    }}/>
    <span className="outfit-label hud-extra">换装</span>
  </button>;
}
