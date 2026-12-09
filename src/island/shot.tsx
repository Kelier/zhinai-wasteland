import type { CSSProperties } from 'react';

/** 叠加现场镜头字幕，并在关卡切换时遮住重建的画布。 */
export function ExpeditionShot({label,dissolve=0}:{label:string;dissolve?:number}){
  if(!label&&!dissolve)return null;
  return <div className="expedition-shot" style={{'--dissolve':dissolve} as CSSProperties} aria-hidden="true">
    <div className="expedition-dissolve"/>
    {label&&<div className="expedition-shot-title">{label}</div>}
  </div>;
}
