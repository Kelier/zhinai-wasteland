import {useState} from 'react';
import {MINI_H,MINI_W,MINI_Y,roomPrint} from '../island/miniature';
import {PHASES} from '../combat/ordnance';
import {MACHINES} from './machinery';
import type {DeckSnapshot} from './run';
type CutawayState=Pick<DeckSnapshot,'index'|'title'|'room'|'rooms'|'key'>;
const ROLE={start:'升降口',path:'作业舱',arena:'竞技场',supply:'补给间',key:'阀门钥匙'};
/** 后墙开口、邻室和隔墙来自实战坐标；未知出口只显一片没有内部信息的雾。 */
export function DeckMap({state,expanded=false}:{state:CutawayState;expanded?:boolean}){
  const [chosen,choose]=useState<number|null>(null);
  const known=new Set(state.rooms.filter(r=>r.seen).map(r=>r.id));
  const tiles=state.rooms.filter(r=>r.seen||r.links.some(id=>known.has(id))).map(room=>({
    room,x:(room.x-room.z)*84,y:(room.x+room.z)*42,
  })).sort((a,b)=>a.y-b.y||a.x-b.x);
  const left=Math.min(...tiles.map(t=>t.x))-99,top=Math.min(...tiles.map(t=>t.y))-71;
  const w=Math.max(...tiles.map(t=>t.x))+99-left,h=Math.max(...tiles.map(t=>t.y))+67-top;
  const selected=expanded?tiles.find(t=>t.room.seen&&t.room.id===chosen):undefined;
  const view=selected?`${selected.x-98} ${selected.y-66} 196 128`:`${left} ${top} ${w} ${h}`;
  return <div className={'cutaway-frame'+(expanded?' wide':'')}><svg className={'depth-cutaway'+(expanded?' expanded':'')} role={expanded?'group':'img'} viewBox={view} aria-label={state.title+'本层布局'}>
    <title>{state.title} · {MACHINES[state.index].feature}</title>
    {(selected?[selected]:tiles).map(({room:r,x,y})=>{
      const open=r.links.filter(id=>r.seen||known.has(id)),mask=open.reduce((bits,id)=>{
        const n=state.rooms[id];return bits|1<<(n.x<r.x?0:n.x>r.x?1:n.z<r.z?2:3);
      },0),here=r.id===state.room;
      const locked=state.key?0:open.reduce((bits,id)=>{
        const n=state.rooms[id];if(r.kind!=='arena'&&n.kind!=='arena')return bits;
        return bits|1<<(n.x<r.x?0:n.x>r.x?1:n.z<r.z?2:3);
      },0);
      return <g key={r.id} role={expanded&&r.seen?'button':undefined} tabIndex={expanded&&r.seen?0:undefined}
        aria-label={expanded&&r.seen?'查看'+ROLE[r.kind]+' '+(r.id+1):undefined}
        onClick={expanded&&r.seen?()=>choose(selected?null:r.id):undefined} onKeyDown={e=>{if(expanded&&r.seen&&(e.key==='Enter'||e.key===' ')){e.preventDefault();choose(selected?null:r.id);}}}
        data-visibility={r.seen?'visited':'edge'} transform={`translate(${x} ${y})`}>
        <title>{r.seen?ROLE[r.kind]+' · '+PHASES[r.phase].name:'门后回声'}</title>
        {r.seen?<image x={-MINI_W/2} y={-MINI_Y} width={MINI_W} height={MINI_H} href={roomPrint(state.index,r.kind,mask,r.variant,false,locked)} style={{imageRendering:'pixelated'}}/>:
        <g fill="#35494e"><path d="M-81 0 0-40 81 0 0 40Z" stroke="#688281" strokeDasharray="4 4"/>{[-2,-1,0,1,2].map(i=><path key={i} d={`M ${i*15-13} ${i*2} h 10 v-3 h 8 v3 h 9`} fill="none" stroke="#526a70"/>)}<text textAnchor="middle" y="7" fill="#c0d0bb" fontSize="17">?</text></g>}
        {here&&<path d="M-7 -22 h14 v5 h-2 v3 h-3 v3 h-4 v-3 h-3 v-3 h-2Z" fill="#ffe3a2" stroke="#392822" strokeWidth="2"/>}
        {r.seen&&expanded&&(here||r.kind!=='path')&&<text x="0" y="24" textAnchor="middle" className="cutaway-label">{ROLE[r.kind]}</text>}
      </g>;
    })}
  </svg>{expanded&&<div className="cutaway-scale">{selected?<button type="button" onClick={()=>choose(null)}>↶ 返回整层</button>:<span>点选已测房间放大</span>}{selected&&<span>{ROLE[selected.room.kind]} · {String(selected.room.id+1).padStart(2,'0')}</span>}</div>}</div>;
}
