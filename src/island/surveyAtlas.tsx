import {MINI_W,MINI_H,MINI_Y,roomPrint} from './miniature';
import {useId,useState,type CSSProperties} from 'react';
import type {Snapshot} from '../game';
import {ZONES} from '../rules';
import {ISLAND_GATES} from '../expedition';
import {ROOMS,roomCells,roomDoors,roomName,roomVisibility,vaultParent,type RoomId,type Survey} from './survey';
import './survey.css';

const FAR:Record<RoomId,string>={entry:'舱口信号',relay:'阀轮声',watch:'警戒声',split:'通风回响',vault:'墙后空腔',arena:'守卫信号',field:'前线动静',camp:'补给灯号'};
const ROLE:Record<RoomId,string>={entry:'入口',relay:'维修',watch:'警戒',split:'分流',vault:'藏室',arena:'战场',field:'前线',camp:'补给'};
/** 说明选中节点的实际行动和一次性收益。 */
function actionText(id:RoomId,site:Survey,visited:boolean,secretAt:string):string{
 if(!visited)return id==='relay'?'门后传来规律的阀轮声。维修支路可以绕开警戒。':id==='watch'?'门后有活动信号。清除守卫也能接通分流井。':id==='vault'?'已在墙后测到空腔。可沿门口的灯带进入。':'门后已有回声。穿过门槛后记录室内结构。';
 if(id==='field')return site.frontClear?'前线已清，通往守卫战场的门已开。':'利用现场掩体清除驻防，开启守卫战场。';
 if(id==='camp')return site.supplied?'补给已领取。中央箱旁再次交互可打开武器维修台。':'靠近中央补给箱按 F，恢复 30 生命并补充 8 发特种弹，再按一次进入武器维修台。';
 if(id==='entry')return '阀轮声通向维修支路，警戒声通向交战支路。任选一边开闸，然后穿过前线。中央平台可返回站点。';
 if(id==='relay')return site.relay?'维修回路已接通，通往分流井的门已开启。':'在阀轮旁按 F，接通分流井并恢复 20 护盾。';
 if(id==='watch')return site.watch?'守卫已清除。本室可以从两侧通行。':'清除本室守卫，解除封锁并接通分流井。';
 if(id==='split'&&site.looted)return '暗库物资已回收。沿前线标记前进，可继续封存原料。';
 if(id==='split')return site.watch&&site.relay?secretAt+'传来空洞的回声。可以回去探查，也可以前往地表战场。':'这条路通向前线。突破驻防后可进入守卫战场。还可以原路折返，探索另一条支路。';
 if(id==='vault')return site.looted?'暗库已搬空，补给已经入账。':'在保险箱旁按 F，领取 8 瓶盖与 1 技能点。';
 return '清除地表守卫，靠近原料后按 F 封存，解锁下一站。';
}
/** 按照真实门向绘制剖面，未踏入的邻室仅留下边框和声音。 */
export function SurveyAtlas({state,guide,compact=false}:{state:Snapshot;guide:()=>void;compact?:boolean}){
 const [stage,setStage]=useState(state.stage),active=stage===state.stage,site=state.survey.stations[stage]!,zone=ZONES[stage]!;
 const ground=state.journey?state.stage:Math.min(state.stage,ISLAND_GATES.slice(0,-1).filter(z=>state.z<z).length);
 const atStage=stage===(state.survey.inside?state.stage:ground);
 const here:RoomId=state.survey.inside??(state.started||state.secured||ground<state.stage?'arena':'entry');
 const [picked,pick]=useState<RoomId>(here);
 const cells=roomCells(state.surveySeed,stage),visible=ROOMS.filter(id=>roomVisibility(id,site,cells)!=='fog');
 const selected=visible.includes(picked)?picked:'entry',known=site.visited.includes(selected);
 const pts=Object.fromEntries(ROOMS.map(id=>{const [x,z]=cells[id];return [id,[(x-z)*84,(x+z)*42]];})) as Record<RoomId,[number,number]>;
 const xs=visible.map(id=>pts[id][0]),ys=visible.map(id=>pts[id][1]);
 const mx=(Math.min(...xs)+Math.max(...xs))/2,my=(Math.min(...ys)+Math.max(...ys))/2;
 const width=Math.max(400,Math.max(...xs)-Math.min(...xs)+209),height=Math.max(235,Math.max(...ys)-Math.min(...ys)+154);
 const graphId=useId().replace(/:/g,'');
 return <div className="survey-atlas" data-compact={compact} style={{'--atlas-ink':zone.color} as CSSProperties}>
  {!compact&&<aside className="survey-index"><h3>站点索引</h3><ol>{ZONES.map((z,i)=>(state.journey?state.journey.visited.includes(i)&&state.survey.stations[i].visited.length>0:i<=state.stage)&&<li key={z.tag}><button aria-label={String(i+1).padStart(2,'0')+' '+z.name} aria-pressed={stage===i} onClick={()=>{setStage(i);pick(i===state.stage?here:'arena');}}>
   <span>{String(i+1).padStart(2,'0')}</span><b>{z.name}</b><i aria-label={state.materials.includes(z.specimen)?'已封存':i===state.stage?'当前站':'未知'}>{state.materials.includes(z.specimen)?'✓':i===state.stage?'◆':'·'}</i>
  </button></li>)}</ol>{active&&!atStage&&<p className="survey-unsounded">B-07 正在{ZONES[ground]!.name}地表，沿入口标记前往本站。</p>}{!state.journey&&state.stage<7&&<p className="survey-unsounded">余下 {7-state.stage} 站 · 信号未至</p>}
   <button className="survey-guide" onClick={guide}>翻阅异物志 ↗</button></aside>}
  <section className="survey-folio">
   {!compact&&<header><div><small>{zone.tag}　/　区域剖面</small><h3>{zone.name}</h3></div><span>{state.materials.includes(zone.specimen)?'已封存':'回收目标'}<b>{zone.material}</b></span></header>}
   <div className="survey-plate"><svg viewBox={`${mx-width/2} ${my-height/2} ${width} ${height}`} aria-label={zone.name+'等轴测绘图'}>
    <defs><pattern id={graphId+'g'} width="40" height="24" patternUnits="userSpaceOnUse"><path d="M0 0 40 24 M40 0 0 24" fill="none" stroke="#608386" strokeWidth=".45" opacity=".35"/></pattern>
    <pattern id={graphId+'h'} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5 5 0" stroke="#6e9094" opacity=".48"/></pattern></defs>
    <rect x={mx-width} y={my-height} width={width*2} height={height*2} fill={`url(#${graphId}g)`}/>
    <g fill="none" stroke="#73908c" opacity=".16" strokeWidth=".8">{[0,1,2,3].map(i=><g key={i}><path d={`M${mx-width/2-6} ${my-height/2+25+i*9} q45 -8 57 -24 t70 -38`}/><path d={`M${mx+width/2+8} ${my+height/2-61+i*10} q-40 -2 -61 20 t-78 41`}/></g>)}</g>
    {[...visible].sort((a,b)=>pts[a][1]-pts[b][1]).map(id=>{const [x,y]=pts[id],seen=site.visited.includes(id),current=atStage&&id===here,on=id===selected;
     const doors=roomDoors(id,site,cells),locked=doors.filter(d=>!d.open||id==='watch'&&!site.watch).reduce((n,d)=>n|1<<(d.dx<0?0:d.dx>0?1:d.dz<0?2:3),0),mask=doors.reduce((n,d)=>n|1<<(d.dx<0?0:d.dx>0?1:d.dz<0?2:3),0);
     return <g key={id} data-room={id} role="button" tabIndex={0} aria-pressed={on} aria-label={seen?roomName(stage,id):FAR[id]}
      transform={`translate(${x} ${y})`} className="survey-node" onClick={()=>pick(id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(id);}}}>
      <path className="node-hit" d="M-82 0 0-48 82 0 82 12 0 52-82 12Z" fill="transparent"/>
      {on&&<path d="M-85 2 0-42 85 2 85 8 0 51-85 8Z" fill="none" stroke={zone.color} strokeWidth="1.65"/>}
      {seen?<image href={roomPrint(stage,id,mask,0,true,locked)} x={-MINI_W/2} y={-MINI_Y} width={MINI_W} height={MINI_H} style={{imageRendering:'pixelated'}}/>:<g><path d="M-83 0 0-41 83 0 0 41Z" fill="#253e47"/><path d="M-83 0 0-41 83 0 0 41Z" fill={`url(#${graphId}h)`} stroke="#90a7a1" strokeWidth="1.3" strokeDasharray="4 3"/>
       <text y="4" textAnchor="middle" fill="#d1ddc9" fontSize="14" fontFamily="monospace">?</text></g>}
      {current&&<g transform="translate(0 -22)"><path d="M-6 -3 0 4 6 -3 6 -7 -6 -7Z" fill="#f4c878" stroke="#2a3538" strokeWidth="1.8"/></g>}
      <text className="survey-node-name" y={seen?29:24} fill={on?'#ffdda0':seen?'#f5ecd0':'#b6cdc8'} textAnchor="middle">{seen?roomName(stage,id):FAR[id]}</text>
     </g>;})}
   </svg><span className="survey-north" aria-hidden="true">N ↗</span></div>
   {<><div className="survey-key"><span><i>▼</i> 当前位置</span><span><i>◆</i> 已勘测</span><span><i>?</i> 门后回声</span><span>铜红门板 · 封锁</span></div>
   <div className="survey-notes" aria-live="polite"><small>{atStage&&selected===here?'当前位置':known?ROLE[selected]:'探测记录'}</small><b>{known?roomName(stage,selected):FAR[selected]}</b><p>{actionText(selected,site,known,roomName(stage,vaultParent(cells)))}</p></div></>}
  </section></div>;
}
