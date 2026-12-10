import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {Stamp} from '../ui/fieldGuide';
import {FLOOR_PLANS,VALVES} from './blueprints';
import {scanLabel,SCAN_DEFAULT,SCAN_FLOORS,SCAN_ROLES,scanProjection,pickScanFloor,type ScanCamera} from './scanModel';
import {ScanRenderer} from './scanRenderer';
import {machinePrint} from '../island/miniature';
import {deckRoute} from './layout';
import {DeckMap} from './cutaway';
import './scanAtlas.css';

const MODES={both:'双站并联',ordered:'依序启动',either:'二择旁路',single:'单站取件'};
/** 将角度、楼层与变焦限制在取景范围内。 */
function clamp(n:number,min:number,max:number):number{return Math.min(max,Math.max(min,n));}
interface PaneProps {view:ScanCamera;select:(i:number)=>void;orbit:(dx:number,dy:number)=>void;zoom:(d:number)=>void}

/** 让可拖动的三维投影与 DOM 注记共用一个坐标系，点选塔体可直接定位楼层。 */
function ScanPane({view,select,orbit,zoom}:PaneProps){
  const canvas=useRef<HTMLCanvasElement>(null),host=useRef<HTMLDivElement>(null),camera=useRef(view);
  const drag=useRef<{x:number;y:number;distance:number;id:number}|null>(null);
  const [failed,setFailed]=useState(false),[size,setSize]=useState({w:500,h:500});
  const [selectedRoom,setSelectedRoom]=useState<number|null>(null);
  camera.current=view;
  useEffect(()=>{
    if(!canvas.current||!host.current)return;
    let renderer:ScanRenderer;
    try{renderer=new ScanRenderer(canvas.current);}catch{setFailed(true);return;}
    const surface=host.current,observer=new ResizeObserver(()=>setSize({w:surface.clientWidth,h:surface.clientHeight}));
    observer.observe(surface);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let id=0,last=-1000,lastView:ScanCamera|null=null,lastSize='';
    /** 静止时限制扫描刷新率，开启减弱动态后只响应相机和尺寸变化。 */
    function frame(now:number):void{
      const dims=surface.clientWidth+'/'+surface.clientHeight;
      if(lastView!==camera.current||dims!==lastSize||!reduced&&now-last>=70){
        renderer.draw(camera.current,reduced?0:now/1000);lastView=camera.current;lastSize=dims;last=now;
      }
      id=requestAnimationFrame(frame);
    }
    id=requestAnimationFrame(frame);return ()=>{cancelAnimationFrame(id);observer.disconnect();renderer.dispose();};
  },[]);
  useEffect(()=>setSelectedRoom(null),[view.index]);
  const cameraFit=useMemo(()=>scanProjection(view,size.w,size.h),[view,size]),floor=SCAN_FLOORS[view.index];
  const labels=view.detail?floor.rooms.filter(r=>r.kind!=='path').map(r=>{
    const point=cameraFit.project(r.x,.34,r.z);
    const station=floor.stations.indexOf(r.id);
    const name=station>=0?VALVES[floor.index].stations[station]:r.kind==='arena'?floor.theme.colossus:SCAN_ROLES[r.kind];
    return {id:r.id,x:point.x,y:point.y,name,text:r.kind==='arena'?'▲':r.kind==='key'?'■':r.kind==='supply'?'＋':'◆',cls:r.kind};
  }):[...new Set([0,5,11,17,view.index])].map(i=>{
    const f=SCAN_FLOORS[i],base=(8.5-i)*view.gap,points=f.rooms.map(r=>cameraFit.project(r.x,base,r.z));
    return {id:i,x:Math.min(size.w-34,Math.max(...points.map(p=>p.x))+cameraFit.scale*.84),y:points.reduce((a,p)=>a+p.y,0)/points.length,
      name:scanLabel(i),text:'B'+String(i+1).padStart(2,'0'),cls:i===view.index?'active':'floor'};
  });
  const target=view.detail&&selectedRoom!==null?floor.rooms[selectedRoom]:undefined;
  const route=target?deckRoute(floor,floor.start,target.kind==='arena',target.id):[];
  const points=route.map(id=>{const r=floor.rooms[id],p=cameraFit.project(r.x,.015,r.z);return p.x+','+p.y;}).join(' ');
  return <div className="scan-viewport" ref={host} data-view={view.detail?'slice':'tower'}>
    {failed?<div className="scan-fallback"><span>二维剖面备用视图</span><DeckMap state={{index:floor.index,title:floor.theme.title,room:-1,key:false,well:floor.well,rooms:floor.rooms.map(r=>({...r,variant:r.props%3,seen:true,phase:'metal',links:[...r.exits.values()]}))}}/></div>:
    <><canvas tabIndex={0} aria-label={view.detail?'旋转本层箱庭剖面':'旋转整井或点击楼层'} ref={canvas}
      onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY,distance:0,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const x=e.clientX-d.x,y=e.clientY-d.y;
        d.distance+=Math.hypot(x,y);d.x=e.clientX;d.y=e.clientY;if(d.distance>3)orbit(x*.011,y*.004);}}
      onPointerCancel={()=>{drag.current=null;}}
      onPointerUp={e=>{const d=drag.current;drag.current=null;if(!d||d.id!==e.pointerId||d.distance>5||view.detail)return;
        const rect=e.currentTarget.getBoundingClientRect(),i=pickScanFloor(view,size.w,size.h,e.clientX-rect.left,e.clientY-rect.top);if(i!==null)select(i);}}
      onWheel={e=>zoom(e.deltaY>0?-.08:.08)}
      onKeyDown={e=>{if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','+','-'].includes(e.key))return;e.preventDefault();
        if(e.key==='ArrowLeft'||e.key==='ArrowRight')orbit(e.key==='ArrowRight'?.18:-.18,0);
        else if(e.key==='+'||e.key==='-')zoom(e.key==='+'?.1:-.1);else select(clamp(view.index+(e.key==='ArrowDown'?1:-1),0,17));}}/>
      {route.length>1&&<svg className="scan-trace" width="100%" height="100%" aria-hidden="true"><polyline points={points}/><polyline points={points}/></svg>}
      {target&&<output className="scan-route-info">{target.kind==='arena'?'开闸后':'升降口'} · {Math.max(0,route.length-1)} 道舱门</output>}
      {labels.map(label=><button type="button" key={label.id} className={'scan-pin '+label.cls} style={{left:label.x,top:label.y}}
        title={label.name} aria-label={label.name} aria-pressed={view.detail?selectedRoom===label.id:view.index===label.id}
        onClick={()=>view.detail?setSelectedRoom(selectedRoom===label.id?null:label.id):select(label.id)}>
        {label.text}{view.detail&&selectedRoom===label.id&&<b>{label.name}</b>}</button>)}</>}
  </div>;
}

/** 显示整井与同向放大的活动层，支持直接索引、调节层距和独立下潜。 */
export function ScanAtlas({initial,select,close,enter}:{initial:number;select:(i:number)=>void;close:()=>void;enter:(index:number)=>void}){
  const [index,setIndex]=useState(initial),[yaw,setYaw]=useState(SCAN_DEFAULT.yaw),[tilt,setTilt]=useState(0);
  const [gap,setGap]=useState(.57),[towerZoom,setTowerZoom]=useState(1),[sliceZoom,setSliceZoom]=useState(1);
  const [mobileSlice,setMobileSlice]=useState(false),floor=SCAN_FLOORS[index],rule=VALVES[index],plan=FLOOR_PLANS[index];
  /** 在同一对视图中高亮选中楼层，镜头保持当前方位。 */
  function choose(i:number):void{setIndex(i);select(i);}
  /** 双视窗共用水平朝向，垂直角度各自围绕剖视与整井的默认俯角变化。 */
  function orbit(dx:number,dy:number):void{setYaw(a=>a+dx);setTilt(a=>clamp(a+dy,-.15,.38));}
  const tower={yaw,pitch:.31+tilt,gap,zoom:towerZoom,detail:false,index};
  const slice={yaw,pitch:.62+tilt,gap,zoom:sliceZoom,detail:true,index};
  const [options,setOptions]=useState(false);
  const indexRef=useRef<HTMLElement>(null);
  useEffect(()=>{const btn=indexRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');if(btn&&indexRef.current&&indexRef.current.scrollWidth>indexRef.current.clientWidth)indexRef.current.scrollLeft=btn.offsetLeft-indexRef.current.offsetLeft-indexRef.current.clientWidth*.5+btn.clientWidth*.5;},[index]);
  useEffect(()=>{
    /** Esc 从扫描台返回营地。 */
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){if(options)setOptions(false);else close();}};
    window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
  },[close,options]);
  return <main className="shaft-scan" data-mobile={mobileSlice?'slice':'tower'} style={{'--layer-ink':'#'+floor.theme.light.toString(16).padStart(6,'0')} as CSSProperties}>
    <header className="scan-header"><div className="scan-ident"><span className="scan-lens" aria-hidden="true"/><h1>{floor.theme.title}</h1></div>
      <button className="scan-back" aria-label="扫描设置" title="扫描设置" aria-expanded={options} onClick={()=>setOptions(!options)}><Stamp mark="gear"/></button>
      <button className="scan-back" aria-label="返回营地" title="返回营地" onClick={close}><Stamp mark="back"/></button></header>
    <div className="scan-mobile-tabs"><button onClick={()=>setMobileSlice(false)} aria-pressed={!mobileSlice}>整井扫描</button><button onClick={()=>setMobileSlice(true)} aria-pressed={mobileSlice}>本层剖视</button></div>
    <div className="scan-stage">
      <section className="scan-tower"><header><strong>纵井断面</strong></header>
        <ScanPane view={tower} select={choose} orbit={orbit} zoom={d=>setTowerZoom(v=>clamp(v+d,.72,1.72))}/>
        {options&&<div className="scan-instrument"><label>层距<input type="range" min=".34" max="1.25" step=".03" value={gap} onChange={e=>setGap(Number(e.target.value))}/></label>
        <button type="button" disabled={index===17} onClick={()=>{choose(17);setMobileSlice(true);}}>定位 B18 ↓</button></div>}
      </section>
      <section className="scan-slice"><header><div><span className="scan-number">B{String(index+1).padStart(2,'0')}</span></div><small>箱庭剖视</small></header>
        <ScanPane view={slice} select={choose} orbit={orbit} zoom={d=>setSliceZoom(v=>clamp(v+d,.65,2.6))}/>
        {options&&<div className="scan-controls"><div className="scan-legend"><span>◆ 入口</span><span>■ 闸控</span><span>＋ 补给</span><span>▲ 巨像</span></div><div><button aria-label="左转" onClick={()=>orbit(-Math.PI/8,0)}>↶</button><button aria-label="右转" onClick={()=>orbit(Math.PI/8,0)}>↷</button><button aria-label="缩小剖面" onClick={()=>setSliceZoom(v=>clamp(v-.16,.65,2.6))}>−</button><button aria-label="放大剖面" onClick={()=>setSliceZoom(v=>clamp(v+.16,.65,2.6))}>＋</button></div></div>}
      </section>
    </div>
    <section className="scan-readout">{options&&<div className="scan-docket"><img className="scan-docket-art" src={machinePrint(index)} alt=""/><div><h3>{plan.name}</h3><p>{plan.note}</p><small>{floor.rooms.length} 间　／　{MODES[rule.mode]}　／　巨像 · {floor.theme.colossus}</small></div></div>}
      <div className="scan-depart"><button type="button" className="scan-launch" aria-label={'下潜 B'+String(index+1).padStart(2,'0')} onClick={()=>enter(index)}><Stamp mark="lift"/> 单层试玩</button></div></section>
    {options&&<nav className="scan-floors" ref={indexRef} aria-label="扫描楼层索引">{SCAN_FLOORS.map((d,i)=><button type="button" key={d.index} aria-label={scanLabel(i)} aria-pressed={i===index}
      title={scanLabel(i)} onClick={()=>choose(i)}><img src={machinePrint(i)} alt=""/><b>{String(i+1).padStart(2,'0')}</b></button>)}</nav>}
  </main>;
}
