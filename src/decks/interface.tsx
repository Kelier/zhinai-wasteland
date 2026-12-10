import {DockKey,PauseDock,FieldReceipt,Reading} from '../ui/actionDock';
import {machinePrint} from '../island/miniature';
import {Stamp,FieldSettings} from '../ui/fieldGuide';
import {WorldAtlas} from '../world/mapView';
import {restoreJourney,type TravelLog} from '../world/routes';
import {ISLAND_CHECKPOINT_KEY} from '../expedition';
import {MagazineStrip} from '../ui/magazineStrip';
import { EncounterHud } from '../threats/encounterHud';
import { ArtFilterPanel } from '../island/artFilterPanel';
import type { ArtFilter } from '../native/artFilters';
import {TouchControls,useTouchMode} from '../input/touchControls';
import {FramingPanel} from '../island/framingPanel';
import type {Framing} from '../island/framing';
import {DeckMap} from './cutaway';
import {FLOOR_PLANS} from './blueprints';
import {ThreatArchive} from '../threats/archive';
import { BlessingBook,BlessingDraft } from '../blessings/interface';
import { FieldMarker } from '../combat/fieldHud';
import { PHASES,weaponPhase } from '../combat/ordnance';
import { PostalPrint } from '../post/print';
import {OutfitPortrait} from '../loadout/outfitPortrait';
import {WardrobePanel} from '../loadout/wardrobePanel';
import { useEffect,useRef,useState,type CSSProperties } from 'react';
import { REACTOR_STAGE,timeLabel } from '../rules';
import { ConsolePanel } from '../island/console';
import { WeaponArchive,SkillArchive } from '../loadout/interface';
import { getGun,getHandWeapon } from '../loadout/arsenal';
import type { DescentRecord } from '../expedition';
import { ExpeditionShot } from '../island/shot';
import { DeckRun,type DeckSnapshot } from './run';
import './interface.css';

/** 地下入口由岛上升降机启动，继续状态只能回到已抵达的检查点。 */
export function DeckApp({record,restore,volume,artFilter,changeFilter,framing,applyFraming,close,restart,surfaceCamp}:{record:DescentRecord;restore:boolean;volume:number;artFilter:ArtFilter;changeFilter:(filter:ArtFilter)=>void;framing:Framing;applyFraming:(patch:Partial<Framing>)=>void;close:()=>void;restart:()=>void;surfaceCamp:()=>void}){
  const practice=record.practiceFloor!==undefined;
  const [worldMap,setWorldMap]=useState(false);
  const [shore]=useState(()=>{
    try{
      const raw=JSON.parse(localStorage.getItem(ISLAND_CHECKPOINT_KEY)??'null') as {journey?:TravelLog;stage?:number;materials?:string[];runId?:string}|null;
      if(raw&&(!raw.runId||raw.runId===record.runId))return {log:restoreJourney(raw.journey,raw.stage),materials:raw.materials??[]};
    }catch{ /* 独立存档或禁用存储时仅标示井口。 */ }
    return {log:restoreJourney(undefined),materials:[]};
  });
  const touch=useTouchMode();
  const canvas=useRef<HTMLCanvasElement>(null);
  const runner=useRef<DeckRun|null>(null);
  const current=useRef<DeckSnapshot|null>(null);
  const mapOpen=useRef(false);
  const [snapshot,setSnapshot]=useState<DeckSnapshot|null>(null);
  const [error,setError]=useState('');
  const [debug,setDebug]=useState(false);
  const [map,setMap]=useState(false);
  const [equipment,setEquipment]=useState<'settings'|'guide'|'armory'|'skills'|'boons'|'framing'|'filters'|'wardrobe'|null>(null);
  const [compareFilter,setCompareFilter]=useState(false);
  const splitFilter=equipment==='filters'&&compareFilter;
  const equipmentOpen=useRef(false);
  const settingsParent=useRef(false);
  const resumeFromWardrobe=useRef(false);

  /** 暂停模拟后打开全幅导航，避免阅读时受到攻击。 */
  function openMap():void{mapOpen.current=true;setMap(true);runner.current?.pause();}

  /** 地图关闭时从原地恢复。 */
  function closeMap():void{mapOpen.current=false;setMap(false);runner.current?.resume();}

  /** 装配台可在维护室进入，常规暂停保留已拥有装备的换装入口。 */
  function openEquipment(panel:'settings'|'guide'|'armory'|'skills'|'boons'|'framing'|'filters'|'wardrobe'):void{
    settingsParent.current=equipment==='settings';
    if(panel==='filters')setCompareFilter(false);
    resumeFromWardrobe.current=panel==='wardrobe'&&current.current?.mode==='play';
    equipmentOpen.current=true;setEquipment(panel);runner.current?.pause();
  }

  /** 由头像打开时返回战斗，由暂停菜单打开时返回菜单。 */
  function closeEquipment():void{
    if(settingsParent.current){settingsParent.current=false;setEquipment('settings');return;}
    equipmentOpen.current=false;setEquipment(null);
    if(resumeFromWardrobe.current){resumeFromWardrobe.current=false;runner.current?.resume();}
  }

  useEffect(()=>{
    if(!canvas.current)return;
    let game:DeckRun;
    try{
      game=new DeckRun(canvas.current,value=>{current.current=value;setSnapshot(value);});
      game.start(record,restore,volume);
    }catch(problem){
      console.error(problem);
      setError('无法启动 WebGL2。请在支持 WebGL2 的浏览器中打开。');
      return;
    }
    runner.current=game;
    if(import.meta.env.DEV)Object.assign(window,{sodaDeckDebug:()=>({state:current.current,...game.inspect()})});
    /** 统一处理地图和原生调试键。 */
    const shortcuts=(event:KeyboardEvent):void=>{
      if(event.repeat)return;
      if(event.code==='Escape'&&current.current?.mode==='blessing'){event.preventDefault();runner.current?.resume();return;}
      if(event.code==='Escape'&&equipmentOpen.current){event.preventDefault();closeEquipment();return;}
      if((event.code==='KeyI'||event.code==='KeyN')&&!mapOpen.current&&!equipmentOpen.current
        &&(current.current?.mode==='play'||current.current?.mode==='pause')){
        event.preventDefault();openEquipment(event.code==='KeyI'?'armory':'skills');return;
      }
      if(event.code==='F3'){event.preventDefault();setDebug(value=>!value);}
      if(event.code==='KeyM'&&current.current?.mode==='play'){event.preventDefault();openMap();}
      else if(mapOpen.current&&(event.code==='KeyM'||event.code==='Escape')){event.preventDefault();closeMap();}
    };
    window.addEventListener('keydown',shortcuts);
    return ()=>{runner.current=null;window.removeEventListener('keydown',shortcuts);game.dispose();};
  },[record,restore,volume]);

  useEffect(()=>{runner.current?.configureFraming(framing);},[framing,record,restore,volume]);

  useEffect(()=>{runner.current?.configureArtFilter(artFilter,splitFilter);},[artFilter,splitFilter,record,restore,volume]);

  const stage=snapshot?.mode??'brief';
  const gun=snapshot&&snapshot.gun!==null?getGun(snapshot.loadout,snapshot.gun):null;
  const hand=snapshot?getHandWeapon(snapshot.loadout):null;
  return <main data-touch={touch||undefined} className={`deck-app deck-${stage}`}>
    <canvas className="game-canvas" ref={canvas} aria-label="地下设施即时画面"/>
    {error&&<div className="veil"><section className="modal" role="alert">{error}<button className="button secondary" onClick={stage==='dead'?restart:close}>返回标题</button></section></div>}
    {snapshot&&(stage==='play'||stage==='transit')&&<ExpeditionShot label={snapshot.shot} dissolve={snapshot.dissolve}/>}
    {snapshot&&stage==='play'&&<div className="deck-hud">
      <aside className="deck-objective">
        <div className="quiet-signal quiet-only" aria-label={(practice?'测绘试玩 ':'地下 ')+(snapshot.index+1)+' / 18 · '+snapshot.title}><img alt="" src={machinePrint(snapshot.index)}/><b>B{String(snapshot.index+1).padStart(2,'0')}</b>{practice&&<small>试玩</small>}</div>
        <span className="hud-extra">{practice?'测绘试玩':'地下'} {String(snapshot.index+1).padStart(2,'0')} / 18 <time className="hud-extra">{timeLabel(snapshot.seconds)}</time></span>
        <strong className="hud-extra">{snapshot.title}</strong>
        <p className="hud-extra">{snapshot.finished?'登上升降台':snapshot.objective}{snapshot.count>0?` · 威胁 ${snapshot.count}`:''}</p>
        <EncounterHud run={snapshot.ledger.run} enemies={snapshot.threats} open={()=>runner.current?.openBlessings()}/>
      </aside>
      <aside className="deck-hud-map"><button type="button" className="cutaway-open" title="海图 M" aria-label="打开深井海图" onClick={openMap}><DeckMap state={snapshot}/></button>
        <div className="deck-map-actions"><button aria-label="暂停" title="暂停 Esc" onClick={()=>runner.current?.pause()}><Stamp mark="pause"/></button></div></aside>
      {snapshot.bossHealth>0&&<div className="deck-boss">
        <div><b>Ⅳ 首领 · {snapshot.boss}</b><span>{snapshot.phase} {snapshot.bossTell&&'· '+snapshot.bossTell}</span></div>
        <div className="deck-bar" style={{'--deck-width':`${snapshot.bossHealth/snapshot.bossMaximum*100}%`} as CSSProperties}/>
      </div>}
      {!snapshot.count&&snapshot.guide.meters>2&&<div className={`field-beacon ${snapshot.guide.offscreen?'beacon-edge':''}`}
        style={{left:`${snapshot.guide.x}%`,top:`${snapshot.guide.y}%`,'--guide-angle':`${snapshot.guide.angle}rad`} as CSSProperties}>
        <i/><span>{snapshot.guide.label} <b>{snapshot.guide.meters} m</b></span>
      </div>}
      {snapshot.captainMark?.shown&&<span className="captain-mark" style={{left:snapshot.captainMark.x+'%',top:snapshot.captainMark.y+'%'}}>Ⅲ 小首领</span>}
      <FieldMarker entry={snapshot.field}/>
      <div style={{width:10+snapshot.kick*9,height:10+snapshot.kick*9}} className={`deck-sight ${snapshot.impact?'deck-sight-hit':''}`} aria-hidden="true"/>
      <div className="deck-notice">{snapshot.skillPulse&&<span className="field-proc">◇ {snapshot.skillPulse}</span>}{snapshot.prompt&&<strong><kbd>F</kbd> {snapshot.prompt}</strong>}{snapshot.message&&<span>{snapshot.message}</span>}</div>
      <aside className="deck-health" data-low={snapshot.health/snapshot.maxHealth<=.25}><OutfitPortrait outfit={snapshot.outfit} open={()=>openEquipment('wardrobe')}/>
        <div className="bio-readout"><Stamp mark="heart"/><span className="hud-extra">B-07</span> <b>{snapshot.health} / {snapshot.maxHealth}</b></div>
        <div className="deck-bar" style={{'--deck-width':`${snapshot.health/snapshot.maxHealth*100}%`} as CSSProperties}/>
        <div className="deck-bar stamina" style={{'--deck-width':`${snapshot.stamina*100}%`} as CSSProperties}/>
        <div className="deck-kit"><span title="汽水" aria-label={'汽水 '+snapshot.kit}><Stamp mark="coke"/><kbd>E</kbd> <b className="hud-extra">汽水</b> ×{snapshot.kit}</span><span className="hud-extra"><kbd>Shift</kbd> 闪避</span>
          <span className={snapshot.action?'':'hud-extra'}>{snapshot.action||'刃具等级 '+(snapshot.tier+1)}</span></div>
      </aside>
      <aside className="deck-item" aria-label={gun?.name??hand?.name} title={gun?.name??hand?.name} data-empty={Boolean(gun&&snapshot.ammo===0)}>
        {(gun??hand)&&<PostalPrint weapon={(gun??hand)!} small className="deck-weapon-print"/>}
        <div className="hud-extra"><kbd>{snapshot.gun===null?'3':snapshot.gun+1}</kbd> {gun?.name??hand?.name} {(gun||hand)&&<small className="gun-phase">{PHASES[weaponPhase((gun??hand)!)].name}</small>}</div>
        {gun&&<strong>{snapshot.ammo} <small>/ {gun.slot==='primary'?'∞':snapshot.reserve}</small></strong>}
        {gun&&<MagazineStrip rounds={snapshot.ammo} capacity={gun.capacity}/>}
        {gun&&snapshot.reload>0&&<small>装填中</small>}
        {!gun&&snapshot.action&&<strong>{snapshot.action}</strong>}
      </aside>
      {snapshot.warning&&<div className="deck-danger"  aria-hidden="true"/>}
    </div>}
    {touch&&snapshot&&stage==='play'&&!equipment&&!map&&runner.current&&canvas.current&&<TouchControls
      deep input={runner.current.touch} canvas={canvas.current} outfit={snapshot.outfit} hp={snapshot.health}
      secondary={'体力 '+Math.round(snapshot.stamina*100)+'%'} weapon={gun??hand}
      count={gun?snapshot.reload>0?'装填中':snapshot.ammo+' / '+(gun.slot==='primary'?'∞':snapshot.reserve):'刃具'}
      soda={snapshot.kit} prompt={snapshot.prompt} map={openMap} pause={()=>runner.current?.pause()} wardrobe={()=>openEquipment('wardrobe')}/>}
    {snapshot&&stage==='pause'&&worldMap&&<WorldAtlas log={shore.log} safe={false} materials={shore.materials} readOnly knownRooms={snapshot.rooms.filter(r=>r.seen).map(r=>r.id)} currentDepth={snapshot.index}
      travel={()=>false} repair={()=>{}} enter={()=>{}} descend={()=>{}} close={()=>setWorldMap(false)}/>}
    {snapshot&&stage==='pause'&&map&&!worldMap&&<div className="veil">
      <section className="modal postal-sheet deck-dialog" role="dialog" aria-modal="true" aria-label="深井海图">
        <header><div><div className="eyebrow">地下 {String(snapshot.index+1).padStart(2,'0')} / 18</div><h2>{snapshot.title}</h2></div>
          <button className="text-button" aria-label="关闭" onClick={closeMap}><Stamp mark="back"/></button></header>
        <div className="depth-map-view quiet-depth-map"><DeckMap state={snapshot} expanded/><div>
          {!practice&&<button className="button secondary" aria-label="地表与井口剖面" title="地表与井口剖面" onClick={()=>setWorldMap(true)}><Stamp mark="chart"/></button>}
        </div></div>
      </section>
    </div>}
    {snapshot&&stage==='pause'&&equipment==='settings'&&<ConsolePanel title="设置" channel={snapshot.title} onClose={closeEquipment}>
      <FieldSettings deep log={shore.log} materials={shore.materials}/>
      <details className="field-folder"><summary>楼层记录</summary><h3>{FLOOR_PLANS[snapshot.index].name}</h3><p>{FLOOR_PLANS[snapshot.index].note}</p>
        <p>{snapshot.objective} · 已测 {snapshot.rooms.filter(r=>r.seen).length} 间 · {timeLabel(snapshot.seconds)}</p></details>
      <details className="field-folder"><summary>随身装备与图鉴</summary><div className="menu-list">
        {(['armory','wardrobe','skills','boons','guide'] as const).map((id,i)=><button key={id} onClick={()=>openEquipment(id)}>{['武器库','换装','技能回路','本轮祝福','异物志'][i]}</button>)}
      </div></details>
      <details className="field-folder"><summary>画面与镜头</summary>
        <button onClick={()=>openEquipment('filters')}>画面滤镜</button><button onClick={()=>openEquipment('framing')}>角色与镜头</button>
        <label><input type="checkbox" checked={snapshot.lean} onChange={e=>runner.current?.lowCost(e.target.checked)}/>轻量渲染</label></details>
    </ConsolePanel>}
    {snapshot&&stage==='pause'&&equipment==='wardrobe'&&<WardrobePanel close={closeEquipment}/>}
    {snapshot&&stage==='pause'&&equipment==='filters'&&<ArtFilterPanel value={artFilter} change={changeFilter}
      compare={compareFilter} setCompare={setCompareFilter} close={closeEquipment}/>}
    {snapshot&&stage==='pause'&&equipment==='framing'&&<FramingPanel value={framing} sceneAngle={15} apply={applyFraming} close={closeEquipment}/>}
    {snapshot&&stage==='pause'&&equipment==='guide'&&<ConsolePanel title="八站异物志" channel="深井维护署 / 异物档案" onClose={closeEquipment} wide variant="archive"><ThreatArchive deep={snapshot.index}/></ConsolePanel>}
    {snapshot&&stage==='pause'&&(equipment==='armory'||equipment==='skills')&&<ConsolePanel title={equipment==='armory'?'武器库':'技能回路'}
      channel={equipment==='armory'?'武器 30 件 / 套装 5 套':'8 条线路 · 88 项'} onClose={closeEquipment} wide variant="archive">
      {equipment==='armory'?<WeaponArchive record={snapshot.loadout} rank={REACTOR_STAGE} caps={snapshot.caps} station={snapshot.gearStation}
        choose={id=>runner.current?.configureWeapon(id)}/>:<SkillArchive record={snapshot.skills} installed={record.upgrades} underwater choose={id=>runner.current?.configureSkill(id)}/>}
    </ConsolePanel>}
    {snapshot&&stage==='blessing'&&<ConsolePanel fieldOptions title="SixDog 神谕邮局" channel="地下电网 / 六犬联署" onClose={()=>runner.current?.resume()} wide><BlessingDraft ledger={snapshot.ledger} choose={id=>runner.current?.chooseBlessing(id)}/></ConsolePanel>}
    {snapshot&&equipment==='boons'&&<ConsolePanel fieldOptions title="本轮祝福" channel="SixDog / 神谕航图" wide onClose={closeEquipment}><BlessingBook ledger={snapshot.ledger} attune={id=>runner.current?.attuneBlessing(id)} track={id=>runner.current?.trackBlessing(id)} reforge={()=>{closeEquipment();runner.current?.reforge();}}/></ConsolePanel>}
    {snapshot&&stage==='pause'&&!map&&!equipment&&<ConsolePanel title="地下行动暂停" channel={snapshot.title}>
      <PauseDock resume={()=>runner.current?.resume()} resumeLabel="继续行动" settings={()=>openEquipment('settings')}
        leaveLabel={practice?'返回扫描台':'返回标题'} leave={close} shore={practice?undefined:surfaceCamp}
        reward={snapshot.ledger.run?.hand.length&&snapshot.count===0?()=>runner.current?.openBlessings():undefined}/>
    </ConsolePanel>}
    {snapshot&&(stage==='dead'||stage==='finish')&&<ConsolePanel fieldOptions title={stage==='dead'?'讯号中断':practice?'本层测绘完成':'地下备用电网已接通'} channel={snapshot.title}>
      <FieldReceipt success={stage==='finish'}>
        <b>B{String(snapshot.index+1).padStart(2,'0')}　{snapshot.title}</b>
        {stage==='dead'?(practice?<p>单层试玩结束</p>:<><p>本轮技能、原料和楼层已清空。</p><p>已入账 <Reading mark="coke" label="DogsCoke" value={'+'+(snapshot.ledger.last?.earned??0)}/> <span className="quiet-only">DogsCoke</span></p><small>钱包 {snapshot.ledger.balance}</small></>):
        <div className="receipt-counters">
          <Reading mark="clock" label="远征用时" value={timeLabel(snapshot.seconds+(record.shore?.seconds??0))}/>
          <Reading mark="target" label="击退敌人" value={snapshot.kills+(record.shore?.kills??0)}/>
          <Reading mark="coin" label="结余瓶盖" value={snapshot.caps}/>
        </div>}
      </FieldReceipt>
      <div className="action-dock"><DockKey primary mark={practice?'lift':stage==='dead'?'camp':'play'} label={practice?'返回扫描台':stage==='dead'?'返回升降营地':'开始新远征'}
        short={practice?'扫描台':stage==='dead'?'回营地':'新远征'} run={restart}/>
        {!practice&&stage==='finish'&&<DockKey mark="camp" label="返回标题" run={close}/>}</div>
    </ConsolePanel>}
    {debug&&snapshot&&<aside className="deck-debug" role="status">
      <b>原生 GPU 调试</b><span>{snapshot.frameRate} FPS · {snapshot.draws} 批次 · {snapshot.instances} 实例</span>
      <span>种子 {snapshot.seed} · 舱室 {snapshot.room} · 已清理 {snapshot.cleared}</span>
      <span>{snapshot.lean?'PBR / Shadow / SSAO / Bloom':'PBR / Shadow / SSAO / SSR / Volumetrics / DoF / Bloom / Grain'}</span>
    </aside>}
  </main>;
}
