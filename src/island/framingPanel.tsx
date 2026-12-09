import {useEffect,useRef,type CSSProperties} from 'react';
import {DEFAULT_FRAMING,FRAMING_LIMITS,type Framing} from './framing';
import './framing.css';

interface FramingPanelProps {
  value:Framing;
  sceneAngle:number;
  apply:(patch:Partial<Framing>)=>void;
  close:()=>void;
}
const CONTROLS=[
  {key:'heroScale',name:'角色大小'},
  {key:'viewScale',name:'镜头倍率'},
  {key:'projectionAngle',name:'正交俯角'},
] as const;

/** 让玩家直接在当前场景观察角色轮廓、地面覆盖范围和锁定角度。 */
export function FramingPanel({value,sceneAngle,apply,close}:FramingPanelProps){
  const first=useRef<HTMLInputElement>(null);
  useEffect(()=>{first.current?.focus({preventScroll:true});},[]);
  return <div className="framing-veil">
    <section className="framing-panel" role="dialog" aria-modal="true" aria-label="角色与镜头">
      <header><h2>角色与镜头</h2><button type="button" onClick={close}>完成</button></header>
      {CONTROLS.map(({key,name},i)=>{
        const current=value[key]??sceneAngle,unit=key==='projectionAngle'?'°':'%';
        const {min,max}=FRAMING_LIMITS[key];
        const progress=100*(current-min)/(max-min);
        const numeral=unit==='°'?current:Math.round(current*100);
        return <label key={key}><span>{name}</span><output>{numeral}{unit}</output>
          <input aria-label={name} ref={i===0?first:undefined} type="range" style={{'--meter':progress+'%'} as CSSProperties} {...FRAMING_LIMITS[key]} value={current} aria-valuetext={numeral+unit}
            onChange={event=>apply({[key]:event.currentTarget.valueAsNumber})}/></label>;
      })}
      <footer><button type="button" aria-pressed={value.projectionAngle===null} onClick={()=>apply({projectionAngle:null})}>俯角随场景</button>
        <button type="button" onClick={()=>apply(DEFAULT_FRAMING)}>还原取景</button></footer>
    </section>
  </div>;
}
