import {memo,type CSSProperties} from 'react';

interface MagazineProps {rounds:number;capacity:number}

/** 按武器实际弹仓绘制至多十二格的观察窗，文字弹数由同组读数表显示。 */
export const MagazineStrip=memo(function MagazineStrip({rounds,capacity}:MagazineProps){
  const slots=Math.min(12,Math.max(1,capacity));
  const fraction=Math.max(0,Math.min(1,rounds/Math.max(1,capacity)));
  return <span aria-hidden="true" className="magazine-strip" data-empty={rounds===0}
    style={{'--pitch':100/slots+'%','--remaining':100*fraction+'%'} as CSSProperties}><i/></span>;
});
