import type { CSSProperties } from 'react';
import type { FieldReadout } from './field';

/** 将地脉状态钉在核心上方，射击和选取始终穿过文字。 */
export function FieldMarker({entry}:{entry:FieldReadout|null}){
  if(!entry)return null;
  return <div className={'phase-marker'+(entry.major?' phase-major':'')} style={{left:entry.x+'%',top:entry.y+'%','--phase':entry.hue} as CSSProperties}>
    <strong>{entry.label}</strong><small>{entry.detail}</small>
  </div>;
}
