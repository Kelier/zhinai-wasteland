import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {ZONES} from '../rules';
import {THEMES,seedFromString} from '../decks/layout';
import {readSavedDeck} from '../decks/run';
import {ROADS,SITES,locateOnRoad,passable,roadBetween,visibleSite,type TravelLog,type SurfaceRoad} from './routes';
import {heightAt,MAP_FRAME,projectMap,surfaceMesh,undergroundMesh,type Frame} from './relief';
import {ReliefRenderer} from './render';
import {Stamp,type Mark} from '../ui/fieldGuide';
import './world.css';

interface Props {log:TravelLog;materials:readonly string[];safe:boolean;travel:(i:number)=>boolean;repair:()=>void;enter:()=>void;descend:()=>void;close:()=>void;localMap?:()=>void;knownRooms?:number[];currentDepth?:number;readOnly?:boolean}
interface Journey {road:SurfaceRoad;from:number;to:number;t:number;direction:number;manual:boolean}
/** 地图上的操作保持原生按钮命中区，只绘制像素刻章。 */
function MapTool({mark,label,action,disabled=false}:{mark:Mark;label:string;action:()=>void;disabled?:boolean}){
  return <button type="button" className="atlas-tool" aria-label={label} title={label} disabled={disabled} onClick={action}><Stamp mark={mark}/></button>;
}
/** 从地表工区进入同一档案的纵剖面，路线通行及设施修复由战役持久化。 */
export function WorldAtlas({log,materials,safe,travel,repair,enter,descend,close,localMap,knownRooms,currentDepth,readOnly=false}:Props){
  const [selected,setSelected]=useState(readOnly?7:log.at),[depth,setDepth]=useState(readOnly),[floor,setFloor]=useState(currentDepth??0);
  const [zoom,setZoom]=useState(1),[pointed,setPointed]=useState(false);
  const dialog=useRef<HTMLElement>(null);
  const pinch=useRef({distance:0,zoom:1,moved:false});
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    if(!notice)return;
    const timer=window.setTimeout(()=>setNotice(''),2400);
    return ()=>window.clearTimeout(timer);
  },[notice]);
  useEffect(()=>{
    const before=document.activeElement;
    dialog.current?.focus({preventScroll:true});
    return ()=>{if(before instanceof HTMLElement&&before.isConnected)before.focus({preventScroll:true});};
  },[]);
  const [fault,setFault]=useState(''),[busy,setBusy]=useState(false),[transition,setTransition]=useState(false);
  const [dimensions,setDimensions]=useState<[number,number]>([900,470]);
  const host=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),avatar=useRef<HTMLDivElement>(null);
  const trip=useRef<Journey|null>(null),held=useRef<string|null>(null),drill=useRef(0);
  const inputs=useRef({log,travel,safe,readOnly});inputs.current={log,travel,safe,readOnly};
  const [saved]=useState(readSavedDeck),deep=currentDepth??saved?.index??-1;
  const seed=seedFromString(saved?.seed??'井下测绘-2707');
  const active=SITES[selected],edge=roadBetween(log.at,selected),same=log.at===selected;
  const isDepot=selected===8;
  /** 沿邻接道路实际移动；途中可掉头，抵达时才更新检查点。 */
  function embark(to:number,manual=false):void{
    const r=roadBetween(log.at,to);
    if(!safe||readOnly||trip.current||!r||!passable(r,log))return;
    trip.current={road:r,from:log.at,to,t:0,direction:1,manual};setSelected(to);setBusy(true);
  }
  /** 切换剖面时将相机收向极地井口，再沿井壁下降。 */
  function drillDown():void{
    if(busy||transition)return;
    setSelected(7);setTransition(true);setFloor(Math.max(0,deep));
    drill.current=window.setTimeout(()=>{setDepth(true);setTransition(false);},matchMedia('(prefers-reduced-motion: reduce)').matches?0:530);
  }
  useEffect(()=>()=>clearTimeout(drill.current),[]);
  useEffect(()=>{
    const el=host.current;if(!el)return;
    const ob=new ResizeObserver(()=>setDimensions([el.clientWidth,el.clientHeight]));ob.observe(el);return ()=>ob.disconnect();
  },[]);
  const geometry=useRef<{frame:Frame;mesh:Float32Array;key:string}|null>(null);
  const key=depth?'d/'+floor+'/'+deep+'/'+seed+'/'+(knownRooms??[]).join(','):'s/'+log.visited.join(',')+'/'+log.rail+'/'+log.ladder;
  if(geometry.current?.key!==key){
    const data=depth?undergroundMesh(seed,deep,floor,knownRooms??(saved?.completed?undefined:[0])):{frame:MAP_FRAME,mesh:surfaceMesh(log)};
    geometry.current={...data,key};
  }
  const base=geometry.current.frame;
  const width=base.width/zoom,height=base.height/zoom,focus=SITES[selected].at;
  const pan=(p:number,c:number,span:number,full:number)=>Math.max(c-(full-span)/2,Math.min(c+(full-span)/2,p));
  const view=depth?base:{cx:pan(focus[0],base.cx,width,base.width),cy:pan(focus[1]*.82-heightAt(...focus),base.cy,height,base.height),width,height};
  const viewRef=useRef(view);viewRef.current=view;
  useEffect(()=>{
    const cv=canvas.current;if(!cv)return;
    let renderer:ReliefRenderer;
    try{renderer=new ReliefRenderer(cv);}catch(error){setFault(String(error));return;}
    let frame=0,previous=0,uploaded='';
    /** 航程耗时与道路长度相关，切走窗口时保留当前位置。 */
    function draw(now:number):void{
      const data=geometry.current!,state=inputs.current;
      if(uploaded!==data.key){renderer.upload(data.mesh);uploaded=data.key;}
      let position=SITES[state.log.at].at;
      if(trip.current){
        const j=trip.current,elapsed=Math.min(.065,(now-previous)/1000);
        const length=j.road.points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-j.road.points[i][0],p[1]-j.road.points[i][1]),0);
        j.t=Math.max(0,Math.min(1,j.t+(j.manual&&!held.current?0:elapsed)*(j.road.kind==='rail'?38:24)*j.direction/length));
        position=locateOnRoad(j.road,j.from,j.t);
        if(j.t===1||j.t===0&&j.direction<0){
          const arrived=j.t===1&&state.travel(j.to);
          setSelected(arrived?j.to:j.from);trip.current=null;setBusy(false);setPointed(true);
        }
      }
      if(avatar.current){
        const [x,z]=position,p=projectMap(viewRef.current,cv!.clientWidth,cv!.clientHeight,x,heightAt(x,z)+.4,z);
        avatar.current.style.left=p[0]+'px';avatar.current.style.top=p[1]+'px';
      }
      renderer.draw(viewRef.current);
      previous=now;frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);return ()=>{cancelAnimationFrame(frame);renderer.dispose();};
  },[]);
  useEffect(()=>{
    /** 方向键选择最接近该方向的道路，F 进入当前站点，空格可中途折返。 */
    const onKey=(e:KeyboardEvent)=>{
      const dirs:Record<string,readonly [number,number]>={ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0],ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1]};
      if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
      if(e.code==='Escape'||e.code==='KeyM'){e.preventDefault();e.stopImmediatePropagation();if(busy||transition)return;if(depth)setDepth(false);else close();return;}
      if(!depth&&(e.key==='+'||e.key==='='||e.key==='-')){
        e.preventDefault();e.stopImmediatePropagation();setZoom(v=>Math.max(1,Math.min(2.1,v+(e.key==='-'?-.25:.25))));return;
      }
      if(depth||readOnly)return;
      if(e.code==='Space'&&trip.current){e.preventDefault();trip.current.manual=false;trip.current.direction*=-1;return;}
      if(!safe||transition)return;
      if(trip.current){
        const dir=dirs[e.code];if(!dir)return;
        const leg=trip.current,origin=SITES[leg.from].at,end=SITES[leg.to].at;
        leg.manual=true;leg.direction=(end[0]-origin[0])*dir[0]+(end[1]-origin[1])*dir[1]>=0?1:-1;
        held.current=e.code;e.preventDefault();e.stopImmediatePropagation();return;
      }
      if(e.code==='KeyF'&&log.at<8){e.preventDefault();enter();return;}
      const dir=dirs[e.code];if(!dir)return;
      e.preventDefault();e.stopImmediatePropagation();
      const current=SITES[log.at].at;
      const options=ROADS.filter(r=>(r.a===log.at||r.b===log.at)&&passable(r,log)).map(r=>{
        const i=r.a===log.at?r.b:r.a,p=SITES[i].at,dx=p[0]-current[0],dz=p[1]-current[1];
        return {i,score:(dx*dir[0]+dz*dir[1])/Math.hypot(dx,dz)};
      }).sort((a,b)=>b.score-a.score);
      if(options[0]?.score>.38){held.current=e.code;embark(options[0].i,true);}
    };
    /** 松开方向键即在当前路段停步，失去焦点也不会继续走。 */
    const release=(e:KeyboardEvent)=>{if(e.code===held.current)held.current=null;};
    const stop=()=>{held.current=null;};
    window.addEventListener('keydown',onKey,true);window.addEventListener('keyup',release);window.addEventListener('blur',stop);
    return ()=>{window.removeEventListener('keydown',onKey,true);window.removeEventListener('keyup',release);window.removeEventListener('blur',stop);};
  },[busy,transition,depth,log,safe,readOnly,enter,close]);
  /** 地标标签锚定在地平面上，视窗缩放时跟随同一正交相机。 */
  function siteStyle(i:number):CSSProperties{
    const [x,z]=SITES[i].at,p=projectMap(view,...dimensions,x,heightAt(x,z)-1.5,z);
    const margin=(SITES[i].name.length*6.3+13)/2;
    return {'--site-rise':Math.min(55,Math.max(20,Math.min(dimensions[0]/view.width,dimensions[1]/view.height)*5))+'px',left:Math.max(margin,Math.min(dimensions[0]-margin,p[0])),top:p[1],visibility:p[0]<0||p[0]>dimensions[0]||p[1]<0||p[1]>dimensions[1]?'hidden':'visible'} as CSSProperties;
  }
  /** 首次选点只照亮道路；再次点击才出发，行进中点两端可继续或折返。 */
  function chooseSite(i:number):void{
    if(pinch.current.moved||transition)return;
    const journey=trip.current;
    if(journey){
      if(i===journey.from||i===journey.to){journey.manual=false;journey.direction=i===journey.to?1:-1;}
      return;
    }
    setNotice('');
    if(!pointed||selected!==i){setSelected(i);setPointed(true);return;}
    if(i===log.at&&!readOnly&&i<8){enter();return;}
    if(i===7&&!roadBetween(log.at,i)){drillDown();return;}
    if(readOnly)return;
    const road=roadBetween(log.at,i);
    if(!safe){setNotice('结束交战并离开舱室后可转移');return;}
    if(!road){setNotice('沿相邻道路前进');return;}
    if(!passable(road,log)){setNotice(road.kind==='ladder'?'从崖顶放梯':'道岔待修');return;}
    embark(i);
  }
  const path=pointed&&edge?edge.points.map(([x,z])=>projectMap(view,...dimensions,x,heightAt(x,z)+.3,z).join(',')).join(' '):'';
  const openRoad=edge&&passable(edge,log);
  return <section className="world-atlas" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="地表世界地图" data-drilling={transition} data-depth={depth}
    onKeyDown={e=>{
      if(e.key!=='Tab')return;
      const nodes=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')).filter(b=>getComputedStyle(b).visibility!=='hidden');
      const first=nodes[0],last=nodes.at(-1);
      if(e.shiftKey&&(document.activeElement===dialog.current||document.activeElement===first)){e.preventDefault();last?.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
    }}>
    <div className="world-chart" ref={host}
      onWheel={e=>{if(!depth)setZoom(v=>Math.min(2.1,Math.max(1,v-Math.sign(e.deltaY)*.15)));}}
      onTouchStart={e=>{if(e.touches.length===1)pinch.current.moved=false;if(e.touches.length===2){
        const [a,b]=Array.from(e.touches);pinch.current={distance:Math.hypot(b.clientX-a.clientX,b.clientY-a.clientY),zoom,moved:true};
      }}}
      onTouchMove={e=>{if(depth||e.touches.length!==2||!pinch.current.distance)return;
        const [a,b]=Array.from(e.touches);setZoom(Math.max(1,Math.min(2.1,pinch.current.zoom*Math.hypot(b.clientX-a.clientX,b.clientY-a.clientY)/pinch.current.distance)));
      }}>
      <div className="world-chart-layer"><canvas ref={canvas} aria-label={depth?'井下已探结构与下一层回声':'盐岸群岛三维地形'}/>
        {!depth&&path&&<svg className="atlas-trail" aria-hidden="true"><polyline points={path} data-open={openRoad}/></svg>}
        {!depth&&SITES.map((site,i)=>{
          const known=visibleSite(log,i)||i===7;
          return <button key={site.tag} type="button" className="world-pin" style={siteStyle(i)} data-active={pointed&&selected===i} data-seen={log.visited.includes(i)}
            data-known={known} data-here={log.at===i} disabled={transition} aria-label={known?site.name:'未测地标 '+(i+1)} aria-pressed={pointed&&selected===i}
            onPointerDown={e=>{if(e.pointerType==='mouse')pinch.current.moved=false;}}
            onClick={e=>{if(e.detail===0)pinch.current.moved=false;chooseSite(i);}}>
            <span>{known?site.name:'◇'}{materials.includes(ZONES[i]?.specimen??'')?' ✓':''}</span>
          </button>;
        })}
        {!depth&&<div ref={avatar} data-moving={busy} data-vehicle={trip.current?.road.kind} className="world-actor" aria-label="奶蛙当前位置"><i/></div>}
      </div>
      <div className="atlas-corner"><MapTool mark="back" label={readOnly?'返回深井':'收起地图'} action={close} disabled={busy||transition}/></div>
      {fault&&<p className="world-fault" role="alert">三维地形需要 WebGL2。{fault}</p>}
      {notice&&<output className="atlas-notice" role="status">{notice}</output>}
      {depth?<div className="atlas-dive">
        <div className="world-depth-list" aria-label="井下测深">{Array.from({length:Math.min(18,deep+2)},(_,i)=><button key={i} aria-label={'B'+String(i+1).padStart(2,'0')+(i<=deep?' 已探':' 回声')} aria-pressed={floor===i} onClick={()=>setFloor(i)}>B{String(i+1).padStart(2,'0')}{i>deep?' ◇':''}</button>)}</div>
        <span>{floor<=deep?THEMES[floor].title:'未探舱层'}</span>
        <MapTool mark="chart" label="返回地表航图" action={()=>{setDepth(false);setPointed(false);}}/>
        {!readOnly&&log.at===7&&safe&&<MapTool mark="lift" label={deep<0?'进入 B01':'继续深井远征'} action={descend}/>}
      </div>:busy?<div className="atlas-actions"><MapTool mark="back" label="中途折返" action={()=>{if(trip.current){trip.current.manual=false;trip.current.direction=-1;}}}/>
        <MapTool mark="boot" label="走到对岸" action={()=>{if(trip.current){trip.current.manual=false;trip.current.direction=1;}}}/></div>
      :pointed&&<div className="atlas-actions" aria-label="地标操作">
        {same&&!isDepot&&!readOnly&&<MapTool mark="door" label={'进入'+active.name} action={enter}/>}
        {same&&localMap&&<MapTool mark="chart" label="本站舱室图" action={localMap}/>}
        {same&&!readOnly&&safe&&(selected===3&&!log.ladder||selected===6&&!log.rail)&&<MapTool mark="wrench" label={selected===3?'放下崖壁检修梯':'修复货运道岔'} action={repair}/>}
        {!same&&edge&&!readOnly&&<MapTool mark={openRoad?(edge.kind==='ferry'?'sail':'boot'):'lock'} label={openRoad?edge.name:edge.kind==='ladder'?'从崖顶放梯':'待修道岔'} disabled={!openRoad||!safe} action={()=>embark(selected)}/>}
        {selected===7&&<MapTool mark="lift" label="沿井口下探" action={drillDown}/>}
      </div>}
    </div>
  </section>;
}
