import {Stamp} from '../ui/fieldGuide';
import { useEffect,useRef,useState,type CSSProperties } from 'react';
import { PostalPrint } from '../post/print';
import { weaponSpec } from '../loadout/arsenal';
import { MASTERIES,BOON_BY_ID,DUO_BOONS,branchesFor,GODS,type Boon } from './catalog';
import { CONTRACTS,HUNT_THRESHOLD,RESPEC_COST,SEALS,type Ledger } from './ledger';
import {Engraving,ENGRAVINGS,godEmblem,type SealId} from './engraving';
import './seal.css';

const FILMS=import.meta.glob<string>('../assets/seal-*.webp',{eager:true,query:'?url',import:'default'});

/** 签面把来源、即时效果与双神条件一并呈现。 */
function Card({card,index,choose,owned,tracked}:{card:Boon;index:number;choose:(id:string)=>void;owned:readonly string[];tracked?:string}){
 const god=GODS[card.god]!,weapon=card.weapon?weaponSpec(card.weapon):undefined;
 const routes=branchesFor(card.id,owned);
 const branch=routes.find(item=>item.id===tracked)??routes.find(item=>item.requires!.some(id=>owned.includes(id)))??routes[0];
 const next=branch?.requires!.find(id=>id!==card.id);
 const art=card.type==='duo'?card.id as SealId:branch?.id as SealId|undefined;
 const label=card.type==='duo'?'双神合签':weapon?({melee:'近战兵装',primary:'主枪兵装',special:'特种兵装'}[weapon.slot]):god.domain+'祝福';
 return <button className="boon-card" aria-label={card.name} aria-description={card.text} data-kind={card.type} data-boon={card.id} onClick={()=>choose(card.id)} style={{'--seal':god.color} as CSSProperties}>
   <span className="seal-top"><b aria-label={god.name}>{god.mark}</b><span className="hud-extra">{god.name}</span><kbd aria-label={'快捷键 '+(index+1)}>{index+1}</kbd></span>
   <span className="seal-art">{weapon?<PostalPrint weapon={weapon} className="equipment-portrait"/>:<Engraving id={art??godEmblem(card.god)}/>}</span>
   <span className="seal-body"><small className="hud-extra">{label}</small><strong>{card.name}</strong><span className="quiet-only">{card.brief}</span><span className="hud-extra">{card.text}</span></span>
   <span className={'seal-foot'+(weapon||branch&&(tracked===branch.id||next&&owned.includes(next))?'':' hud-extra')}>{weapon?'签收并装备 · '+weapon.name:card.requires?card.requires.map(id=>BOON_BY_ID.get(id)!.name).join(' × '):branch?(next&&owned.includes(next)?'解锁候选 · ':'通向 · ')+branch.name:''}</span>
 </button>;
}
/** 数字键限于选签界面，防止按住开火键误选。 */
export function BlessingDraft({ledger,choose}:{ledger:Ledger;choose:(id:string)=>void}){
 const run=ledger.run;
 useEffect(()=>{
  /** 使用数字行或小键盘选择对应的签。 */
  function onKey(event:KeyboardEvent):void{
    if(document.querySelector('.seal-sheet')?.closest('[role=dialog]')?.querySelector('.sheet-prefs'))return;
    const index=['1','2','3'].indexOf(event.key);
    if(!event.repeat&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&index>=0&&run?.hand[index]){event.preventDefault();choose(run.hand[index]!);}
  }
  window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
 },[run,choose]);
 if(!run?.queue.length)return null;
 return <div className="seal-sheet"><div className="seal-manifest"><b>{SEALS[run.queue[0]!]}</b><span className="hud-extra">{CONTRACTS[run.grade].name}契约　·　{ledger.balance} DogsCoke</span></div>
 <div className="seal-grid">{run.hand.map((id,i)=><Card card={BOON_BY_ID.get(id)!} key={id} index={i} choose={choose} owned={run.owned} tracked={run.tracked}/>)}</div>
 <div className="seal-caption"><span className="hud-extra">{run.queue[0]==='guardian'?'守卫金签 · 任选一项':run.queue[0]==='hunt'?HUNT_THRESHOLD+' 枚猎获印已兑付':run.queue[0]==='material'?'原料已封存 · 赏金已入账':'任选一张，本轮生效'}</span>{run.queue.length>1&&<span>待签 {run.queue.length}</span>}</div></div>;
}
/** 按实际持有的前置显示进度；满足条件后仍须通过发牌签收合签。 */
function routeState(card:Boon,owned:readonly string[]):string{
 if(owned.includes(card.id))return '已签收';
 const count=card.requires!.filter(id=>owned.includes(id)).length;
 return count===2?'可入签池':count+' / 2';
}

/** 合签板的两个来源与右侧结果均可查阅，状态从当前远征即时派生。 */
export function BlessingBook({ledger,reforge,track,attune}:{ledger:Ledger;reforge:()=>void;track:(id:string|null)=>void;attune:(id:string)=>void}){
 const run=ledger.run;
 const [tab,setTab]=useState<'chart'|'owned'>('chart');
 const [routeId,setRoute]=useState(()=>run?.tracked??run?.attuned??DUO_BOONS.find(card=>routeState(card,run?.owned??[])==='可入签池')?.id??DUO_BOONS.find(card=>routeState(card,run?.owned??[])==='1 / 2')?.id??'fault');
 const [playing,setPlaying]=useState(false);
 const [detail,setDetail]=useState<string|null>(null);
 const [inventoryId,setInventory]=useState<string|null>(null);
 const routeNav=useRef<HTMLElement>(null);
 useEffect(()=>{
   const nav=routeNav.current;
   if(!nav||nav.scrollWidth<=nav.clientWidth)return;
   const chosen=nav.querySelector<HTMLElement>('[aria-pressed="true"]');
   if(chosen){const a=chosen.getBoundingClientRect(),b=nav.getBoundingClientRect();
     if(a.left<b.left||a.right>b.right)nav.scrollLeft+=a.left-b.left-(b.width-a.width)/2;}
 },[routeId,tab]);
 if(!run)return null;
 const route=BOON_BY_ID.get(routeId)!,art=routeId as SealId,owned=run.owned,linked=owned.includes(routeId);
 const state=routeState(route,owned),tracking=run.tracked===route.id;
 const current=BOON_BY_ID.get(detail??'')??route,inventory=BOON_BY_ID.get(inventoryId??'')??BOON_BY_ID.get(owned.at(-1)??'');
 const prerequisites=route.requires!.map(id=>BOON_BY_ID.get(id)!);
 const focus=tab==='chart'?current:inventory;
 const routeColor=ENGRAVINGS[art][0],master=MASTERIES[art]!;
 /** 切换航线时同时将说明恢复为终点技能。 */
 function selectRoute(id:string):void{setRoute(id);setDetail(null);setPlaying(false);setTab('chart');}
 return <section className="oracle-book" style={{'--oracle-accent':routeColor} as CSSProperties}>
  <div className="oracle-toolbar"><nav aria-label="祝福簿分页">
   <button aria-pressed={tab==='chart'} onClick={()=>setTab('chart')}>合签航图</button>
   <button aria-pressed={tab==='owned'} onClick={()=>setTab('owned')}>已签收 <b>{owned.length}</b></button>
  </nav><span className="oracle-wallet"><i aria-hidden="true">◈</i> {ledger.balance} <small>DogsCoke</small></span></div>
  {tab==='chart'?<div className="oracle-layout">
   <nav ref={routeNav} className="oracle-routes" aria-label="八条合签路线">{DUO_BOONS.map(card=>{
    const active=card.id===routeId,progress=routeState(card,owned),tracked=run.tracked===card.id;
    return <button key={card.id} aria-label={card.name+' · '+progress} title={card.name+' · '+progress} aria-pressed={active} onClick={()=>selectRoute(card.id)} data-route={card.id} style={{'--route-color':ENGRAVINGS[card.id as SealId][0]} as CSSProperties}>
      <Engraving id={card.id as SealId} mini/><span className="hud-extra"><b>{card.name}</b><small>{run.attuned===card.id?'主印 · ':tracked?'追踪中 · ':''}{progress}</small></span><i className="route-notch quiet-only" data-owned={owned.includes(card.id)} aria-hidden="true">{owned.includes(card.id)?'◆':tracked?'◉':''}</i>
    </button>;
   })}</nav>
   <article className="oracle-route">
    <div className="oracle-print" data-playing={playing}>{playing?<img className="oracle-film" src={FILMS['../assets/seal-'+art+'.webp']} alt={route.name+'的实机特效试映'}/>:<Engraving id={art}/>}<div className="oracle-title"><small className="hud-extra">双神合签</small><h3>{route.name}</h3><p>{prerequisites.map(card=>GODS[card.god].domain).join(' × ')}</p></div><button className="oracle-projector" aria-pressed={playing} aria-label={playing?'停止试映':'试映招式'} title={playing?'停止试映':'试映招式'} onClick={()=>setPlaying(!playing)}><Stamp mark={playing?'pause':'play'}/></button></div>
    <div className="oracle-circuit" aria-label="合签前置关系">
      <div className="oracle-inputs">{prerequisites.map(card=><button key={card.id} data-owned={owned.includes(card.id)} aria-pressed={current.id===card.id} onClick={()=>setDetail(card.id)}>
        <span className="oracle-pin" aria-hidden="true">{owned.includes(card.id)?'◆':'◇'}</span><span><small className="hud-extra">{GODS[card.god].name}</small><b>{card.name}</b></span><em className="hud-extra">{owned.includes(card.id)?'已持有':'待签收'}</em>
      </button>)}</div>
      <div className="oracle-wires" aria-hidden="true"><i data-lit={owned.includes(prerequisites[0]!.id)}/><i data-lit={owned.includes(prerequisites[1]!.id)}/></div>
      <button className="oracle-result" aria-pressed={current.id===route.id} onClick={()=>setDetail(null)}><Engraving id={art} mini/><span><small>{tracking?'追踪中':state}</small><b>{route.name}</b></span></button>
    </div>
    {focus&&<div className="oracle-readout" aria-live="polite"><b className="hud-extra">{focus.name}</b><p className="quiet-only">{focus.brief}</p><p className="hud-extra">{focus.text}</p></div>}
    <div className="oracle-track"><span className={linked?'':'hud-extra'}>{linked?<><b>主印 · {master.title}</b> {master.text}</>:tracking?'下次金签或原料回执优先给出这条路线':'追踪可让金签、原料回执优先补足这条路线'}</span>
      {linked?<button disabled={run.attuned===routeId} onClick={()=>attune(routeId)}>{run.attuned===routeId?'主印已装备':'设为主印'}</button>:<button aria-pressed={tracking} onClick={()=>track(tracking?null:route.id)}>{tracking?'取消追踪':'追踪合签'}</button>}</div>
   </article>
  </div>:<div className="oracle-owned">
    {owned.length===0?<p>尚未签收<span className="hud-extra"> · 完成猎获或封存原料可获得新签</span></p>:<>
      <div className="oracle-collection" aria-label="本轮持有的祝福">{owned.map(id=>{
       const card=BOON_BY_ID.get(id)!;
       const weapon=card.weapon?weaponSpec(card.weapon):undefined;
       return <button key={id} aria-pressed={inventory?.id===id} onClick={()=>setInventory(id)} style={{'--route-color':GODS[card.god].color} as CSSProperties}>
        <span className="oracle-sealmark" aria-hidden="true">{weapon?<PostalPrint weapon={weapon} small/>:card.type==='duo'?<Engraving id={card.id as SealId} mini/>:GODS[card.god].mark}</span><span><small className="hud-extra">{card.type==='weapon'?'兵装':card.type==='duo'?'双神合签':GODS[card.god].domain}</small><b>{card.name}</b></span></button>;
      })}</div>
      {inventory&&<div className="oracle-inventory-detail"><b className="hud-extra">{inventory.name}</b><p className="quiet-only">{inventory.brief}</p><p className="hud-extra">{inventory.text}</p>
       {(inventory.type==='duo'?[inventory]:DUO_BOONS.filter(duo=>duo.requires!.includes(inventory.id))).map(duo=><button key={duo.id} onClick={()=>selectRoute(duo.id)}>查看「{duo.name}」路线 →</button>)}</div>}
    </>}
  </div>}
  <footer className="oracle-account"><div className="hud-extra"><b>{CONTRACTS[run.grade].name}契约</b><span>入账 {run.earned} · 猎获印 {run.marks}/{HUNT_THRESHOLD}</span></div>
   <div><small>重选全部神赐，保留本轮兵装</small><button disabled={ledger.balance<RESPEC_COST||!owned.length} onClick={reforge}>重铸 {owned.length} 个选点 · {RESPEC_COST} DogsCoke</button></div></footer>
 </section>;
}
