import {useContext,type CSSProperties} from 'react';
import {FieldPreferences} from '../ui/fieldGuide';
import type { FieldReadout } from './field';

/** 将地脉状态钉在核心上方，射击和选取始终穿过文字。 */
export function FieldMarker({entry}:{entry:FieldReadout|null}){
  const {labels}=useContext(FieldPreferences);
  if(!entry)return null;
  return <div className={'phase-marker'+(entry.major?' phase-major':'')} style={{left:entry.x+'%',top:entry.y+'%','--phase':entry.hue} as CSSProperties}>
    <strong aria-label={entry.label}>{labels?entry.label:entry.label.split(' · ')[0]}</strong>
    {labels?<small>{entry.detail}</small>:/\d+s$/.test(entry.detail)&&<small>{entry.detail.match(/\d+s$/)?.[0]}</small>}
  </div>;
}
