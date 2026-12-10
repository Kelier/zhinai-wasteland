import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import type {Snapshot} from '../game';
import {ZONES} from '../rules';
import {PHASE_NAME,WONDER_PLATES,chartPoint,chartView,printChart} from './chartPrint';
import {groundPoint,PROVINCES} from './regions';
import {roomName,type RoomId} from './survey';
import type {Bearing} from './surface';
import './groundAtlas.css';

const SYMBOL:Record<RoomId,string>={entry:'◇',relay:'⊕',camp:'✚',watch:'△',field:'△',arena:'◆',vault:'▣',split:'◇'};
interface Props {state:Snapshot;mark:(stage:number,id:Bearing['id'])=>void}

/** 与舆图共用一枚像素印模，让每个省份有可辨的导航剪影。 */
function ProvinceSeal({stage}:{stage:number}){
  return <svg viewBox="0 0 17 15" aria-hidden="true" shapeRendering="crispEdges">{WONDER_PLATES[stage].map((row,y)=>Array.from(row,(glyph,x)=>
    glyph===' '?null:<rect key={x+','+y} x={x} y={y} width="1" height="1" opacity={glyph==='d'?.35:glyph==='c'?.67:1}/>))}</svg>;
}

/** 从整幅相连的地表舆图下钻到省域，真实位置、测绘状态和行进标记共用投影。 */
export function GroundAtlas({state,mark}:Props){
  const [stage,select]=useState(state.stage),[detail,zoom]=useState(false);
  const [compact,setCompact]=useState(()=>window.matchMedia('(max-width:640px)').matches);
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const media=window.matchMedia('(max-width:640px)'),refresh=()=>setCompact(media.matches);
    media.addEventListener('change',refresh);return ()=>media.removeEventListener('change',refresh);
  },[]);
  const view=useMemo(()=>chartView(stage,detail,compact),[stage,detail,compact]);
  const zone=ZONES[stage],p=PROVINCES[stage],site=state.survey.stations[stage];
  const visited=state.journey?.visited??[state.stage],known=visited.includes(stage),nearby=visited.some(i=>Math.abs(i-stage)<=1);
  const visitedKey=visited.join(','),footprints=state.footprints;
  // 快照在暂停时仍然发布；仅在印版用到的几何或探索状态变化时重绘。
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if(ctx)printChart(ctx,view,stage,detail,visited,footprints);
  },[view,stage,detail,visitedKey,footprints]);
  const bearing=state.bearing,pin=bearing&&(bearing.id==='wonder'?groundPoint(bearing.stage,PROVINCES[bearing.stage].nodes.wonder):
    state.landmarks[bearing.stage].find(node=>node.id===bearing.id)?.point);
  const player=chartPoint(view,state.x,state.z),facing=chartPoint(view,state.x+Math.sin(state.yaw),state.z-Math.cos(state.yaw));
  const angle=Math.atan2(facing[1]-player[1],facing[0]-player[0])*180/Math.PI+90;
  /** 从图面或目录进入同一省的实测局部。 */
  function inspect(i:number):void{select(i);zoom(true);}
  const northAngle=Math.atan2(-view.yz,-view.xz)*180/Math.PI+90;
  const style={'--chart-ink':'#'+p.light.toString(16).padStart(6,'0'),'--chart-ratio':String(view.w/view.h)} as CSSProperties;
  return <div className="ground-atlas" style={style}>
    <div className="ground-sheet">
      <div className="ground-tools"><button type="button" className="ground-scale" onClick={()=>zoom(!detail)}>{detail?'显示全地表':'放大所选地区'}</button>
        <span className="ground-compass" aria-label="指北针">N <i style={{transform:'rotate('+northAngle+'deg)'}}>↑</i></span></div>
      <div className="ground-relief" style={{aspectRatio:view.w+'/'+view.h}}>
        <canvas ref={canvas} width={view.w} height={view.h} aria-hidden="true"/>
        <svg viewBox={`0 0 ${view.w} ${view.h}`} aria-label="实测地表与当前位置" className="ground-overlay">
          {!detail&&ZONES.map((area,i)=>{
            const [wx,,wz]=groundPoint(i,PROVINCES[i].nodes.wonder),[x,y]=chartPoint(view,wx,wz);
            const left=compact&&i%2===0;
            const lx=compact?(left?5:view.w-5):Math.max(5,Math.min(view.w-5,42+i*57));
            const ly=compact?Math.max(18,Math.min(view.h-8,y+(i%2?8:-4))):i%2===0?view.h-23:25;
            const end=compact?lx+(left?30:-30):lx;
            return <g key={area.tag} className={'chart-label'+(stage===i?' selected':'')} aria-hidden="true" onClick={()=>inspect(i)}>
              <path d={`M${x} ${y-6} L${end} ${ly+(compact?-4:i%2?5:-10)}`}/>
              <text x={lx} y={ly} textAnchor={compact?(left?'start':'end'):'middle'}>{area.name}</text>
            </g>;
          })}
          {detail&&(['relay','camp','arena'] as const).map((key,i)=>{
            const [x,,z]=groundPoint(stage,p.nodes[key]),[sx,sy]=chartPoint(view,x,z);
            return <text className="chart-local" key={key} x={sx} y={sy+11} textAnchor="middle">{p.quarters[i]}</text>;
          })}
          {detail&&(()=>{const [x,,z]=groundPoint(stage,p.nodes.wonder),[sx,sy]=chartPoint(view,x,z);
            return <text className="chart-local wonder" x={sx} y={sy-30} textAnchor="middle">{p.wonder}</text>;})()}
          {detail&&known&&state.landmarks[stage].filter(n=>site.visited.includes(n.id)).map(({id,point:[x,,z]})=>{
            const [sx,sy]=chartPoint(view,x,z);return <path key={id} transform={`translate(${sx} ${sy})`} className="chart-stake" d="M0 -3 3 0 0 3 -3 0Z"><title>{roomName(stage,id)}</title></path>;
          })}
          {pin&&<g className="chart-target" transform={'translate('+chartPoint(view,pin[0],pin[2]).join(' ')+')'}><path d="M-6 -3V-6H-3 M3 -6H6V-3 M6 3V6H3 M-3 6H-6V3"/></g>}
          <g transform={`translate(${player.join(' ')}) rotate(${angle})`}><title>当前位置</title><path className="chart-player" d="M0 -6 4 3 0 2 -4 3Z"/></g>
        </svg>
      </div>
      <div className="ground-legend"><span>▲ 当前位置</span><span>◇ 已测地标</span><span>{detail?(known?'⠿ 环境作用区':'░ 待测地形'):'░ 待测地形'}</span></div>
    </div>
    <nav className="ground-regions" aria-label="地表地区">{ZONES.map((area,i)=>
      <button type="button" key={area.tag} aria-pressed={stage===i} onClick={()=>inspect(i)} style={{'--seal':'#'+PROVINCES[i].light.toString(16).padStart(6,'0')} as CSSProperties}>
        <ProvinceSeal stage={i}/><span>{area.name}</span>{state.materials.includes(area.specimen)&&<small>✓</small>}
      </button>)}</nav>
    <section className="ground-index"><div className="ground-entry"><span className="phase-sign">{PHASE_NAME[p.phase]}</span><div><h3>{zone.name}</h3><small>{p.terrain} · {p.wonder}</small></div></div>
      <div className="ground-notes"><p><strong>{p.event}</strong>　{p.advice}</p><div className="ground-pins">
        {known&&<button type="button" aria-pressed={bearing?.stage===stage&&bearing.id==='wonder'} onClick={()=>mark(stage,'wonder')}>◎ {p.wonder}</button>}
        {nearby&&state.landmarks[stage].filter(n=>site.visited.includes(n.id)||n.id==='entry').map(({id})=><button type="button" key={id}
          aria-pressed={bearing?.stage===stage&&bearing.id===id} onClick={()=>mark(stage,id)}>{SYMBOL[id]} {site.visited.includes(id)?roomName(stage,id):'标记行进方向'}</button>)}
      </div></div>
    </section>
  </div>;
}
