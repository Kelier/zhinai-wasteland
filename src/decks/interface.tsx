import { ArtFilterPanel } from '../island/artFilterPanel';
import type { ArtFilter } from '../native/artFilters';
import {TouchControls,useTouchMode} from '../input/touchControls';
import {FramingPanel} from '../island/framingPanel';
import type {Framing} from '../island/framing';
import {DeckMap} from './cutaway';
import {MACHINES} from './machinery';
import {ThreatArchive} from '../threats/archive';
import { BlessingBook,BlessingDraft } from '../blessings/interface';
import { FieldMarker } from '../combat/fieldHud';
import { PHASES,weaponPhase } from '../combat/ordnance';
import { StationSpread } from '../post/station';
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
export function DeckApp({record,restore,volume,artFilter,changeFilter,framing,applyFraming,close,restart}:{record:DescentRecord;restore:boolean;volume:number;artFilter:ArtFilter;changeFilter:(filter:ArtFilter)=>void;framing:Framing;applyFraming:(patch:Partial<Framing>)=>void;close:()=>void;restart:()=>void}){
  const touch=useTouchMode();
  const canvas=useRef<HTMLCanvasElement>(null);
  const runner=useRef<DeckRun|null>(null);
  const current=useRef<DeckSnapshot|null>(null);
  const mapOpen=useRef(false);
  const [snapshot,setSnapshot]=useState<DeckSnapshot|null>(null);
  const [error,setError]=useState('');
  const [debug,setDebug]=useState(false);
  const [map,setMap]=useState(false);
  const [equipment,setEquipment]=useState<'guide'|'armory'|'skills'|'boons'|'framing'|'filters'|'wardrobe'|null>(null);
  const [compareFilter,setCompareFilter]=useState(false);
  const splitFilter=equipment==='filters'&&compareFilter;
  const equipmentOpen=useRef(false);
  const resumeFromWardrobe=useRef(false);

  /** 暂停模拟后打开全幅导航，避免阅读时受到攻击。 */
  function openMap():void{mapOpen.current=true;setMap(true);runner.current?.pause();}

  /** 地图关闭时从原地恢复。 */
  function closeMap():void{mapOpen.current=false;setMap(false);runner.current?.resume();}

  /** 装配台可在维护室进入，常规暂停保留已拥有装备的换装入口。 */
  function openEquipment(panel:'guide'|'armory'|'skills'|'boons'|'framing'|'filters'|'wardrobe'):void{
    if(panel==='filters')setCompareFilter(false);
    resumeFromWardrobe.current=panel==='wardrobe'&&current.current?.mode==='play';
    equipmentOpen.current=true;setEquipment(panel);runner.current?.pause();
  }

  /** 由头像打开时返回战斗，由暂停菜单打开时返回菜单。 */
  function closeEquipment():void{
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
        <span>地下 {String(snapshot.index+1).padStart(2,'0')} / 18 · {timeLabel(snapshot.seconds)}</span>
        <strong>{snapshot.title}</strong>
        <p>{snapshot.finished?'登上升降台':snapshot.key?'进入终端竞技场':'寻找阀门钥匙'}{snapshot.count>0?` · 威胁 ${snapshot.count}`:''}</p>
      </aside>
      <aside className="deck-hud-map"><DeckMap state={snapshot}/><div className="deck-map-actions">
        <button onClick={openMap}>M 海图</button><button onClick={()=>runner.current?.pause()}>Esc 暂停</button>
      </div></aside>
      {snapshot.bossHealth>0&&<div className="deck-boss">
        <div><b>{snapshot.boss}</b><span>{snapshot.phase} {snapshot.bossTell&&'· '+snapshot.bossTell}</span></div>
        <div className="deck-bar" style={{'--deck-width':`${snapshot.bossHealth/snapshot.bossMaximum*100}%`} as CSSProperties}/>
      </div>}
      {!snapshot.count&&snapshot.guide.meters>2&&<div className={`field-beacon ${snapshot.guide.offscreen?'beacon-edge':''}`}
        style={{left:`${snapshot.guide.x}%`,top:`${snapshot.guide.y}%`,'--guide-angle':`${snapshot.guide.angle}rad`} as CSSProperties}>
        <i/><span>{snapshot.guide.label} <b>{snapshot.guide.meters} m</b></span>
      </div>}
      <FieldMarker entry={snapshot.field}/>
      <div style={{width:10+snapshot.kick*9,height:10+snapshot.kick*9}} className={`deck-sight ${snapshot.impact?'deck-sight-hit':''}`} aria-hidden="true"/>
      <div className="deck-notice">{snapshot.skillPulse&&<span className="field-proc">◇ {snapshot.skillPulse}</span>}{snapshot.prompt&&<strong><kbd>F</kbd> {snapshot.prompt}</strong>}{snapshot.message&&<span>{snapshot.message}</span>}</div>
      <aside className="deck-health"><OutfitPortrait outfit={snapshot.outfit} open={()=>openEquipment('wardrobe')}/>
        <div>B-07 <b>{snapshot.health} / {snapshot.maxHealth}</b></div>
        <div className="deck-bar" style={{'--deck-width':`${snapshot.health/snapshot.maxHealth*100}%`} as CSSProperties}/>
        <div className="deck-bar stamina" style={{'--deck-width':`${snapshot.stamina*100}%`} as CSSProperties}/>
        <div className="deck-kit"><span><kbd>E</kbd> 汽水 ×{snapshot.kit}</span><span><kbd>Shift</kbd> 闪避</span>
          <span>{snapshot.action||'刃具等级 '+(snapshot.tier+1)}</span></div>
      </aside>
      <aside className="deck-item">
        <div><kbd>{snapshot.gun===null?'3':snapshot.gun+1}</kbd> {gun?.name??hand?.name} {(gun||hand)&&<small className="gun-phase">{PHASES[weaponPhase((gun??hand)!)].name}</small>}</div>
        {gun&&<strong>{snapshot.ammo} <small>/ {gun.slot==='primary'?'∞':snapshot.reserve}</small></strong>}
        {gun&&snapshot.reload>0&&<small>装填中</small>}
        {!gun&&snapshot.action&&<strong>{snapshot.action}</strong>}
      </aside>
      {snapshot.warning&&<div className="deck-danger"  aria-hidden="true"/>}
    </div>}
    {touch&&snapshot&&stage==='play'&&!equipment&&!map&&runner.current&&canvas.current&&<TouchControls
      deep input={runner.current.touch} canvas={canvas.current} outfit={snapshot.outfit} hp={snapshot.health}
      secondary={'体力 '+Math.round(snapshot.stamina*100)+'%'} weapon={gun?.name??hand?.name??'刃具'}
      count={gun?snapshot.reload>0?'装填中':snapshot.ammo+' / '+(gun.slot==='primary'?'∞':snapshot.reserve):'刃具'}
      soda={snapshot.kit} prompt={snapshot.prompt} map={openMap} pause={()=>runner.current?.pause()} wardrobe={()=>openEquipment('wardrobe')}/>}
    {snapshot&&stage==='pause'&&map&&<div className="veil">
      <section className="modal postal-sheet deck-dialog" role="dialog" aria-modal="true" aria-label="深井海图">
        <header><div><div className="eyebrow">地下 {String(snapshot.index+1).padStart(2,'0')} / 18</div><h2>{snapshot.title}</h2></div>
          <button className="text-button" onClick={closeMap}>关闭</button></header>
        <div className="depth-map-view"><DeckMap state={snapshot} expanded/><div>
          <h3>{MACHINES[snapshot.index].feature}</h3><p>{snapshot.key?'阀门已解锁，前往竞技场。':'先取阀门钥匙，再进入竞技场。'}</p>
          <p>▼ 当前位置　? 门后回声</p><p>已测 {snapshot.rooms.filter(r=>r.seen).length} 间</p>
        </div></div>
      </section>
    </div>}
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
    {snapshot&&stage==='blessing'&&<ConsolePanel title="SixDog 神谕邮局" channel="地下电网 / 六犬联署" wide><BlessingDraft ledger={snapshot.ledger} choose={id=>runner.current?.chooseBlessing(id)}/></ConsolePanel>}
    {snapshot&&equipment==='boons'&&<ConsolePanel title="本轮祝福" channel="SixDog / 神谕航图" wide onClose={closeEquipment}><BlessingBook ledger={snapshot.ledger} attune={id=>runner.current?.attuneBlessing(id)} track={id=>runner.current?.trackBlessing(id)} reforge={()=>{closeEquipment();runner.current?.reforge();}}/></ConsolePanel>}
    {snapshot&&stage!=='blessing'&&stage!=='brief'&&stage!=='play'&&stage!=='transit'&&!map&&!equipment&&<div className="veil">
      <section className="modal postal-sheet deck-dialog" role="dialog" aria-modal="true" aria-label={stage==='pause'?'地下行动暂停':stage==='dead'?'讯号中断':'地下行动完成'}>
        <header><div><div className="eyebrow">{snapshot.title} · {String(snapshot.index+1).padStart(2,'0')} / 18</div>
          <h2>{stage==='pause'?'地下行动暂停':stage==='dead'?'讯号中断':'地下备用电网已接通'}</h2></div></header>
        <StationSpread item={stage==='dead'?'broken':stage==='finish'?'cola':'radio'} caption={stage==='dead'?'远征结算':stage==='finish'?'供电记录':'井下调度台'}>{stage==='finish'?<div className="result-grid">
          <div><span>远征用时</span><b>{timeLabel(snapshot.seconds+(record.shore?.seconds??0))}</b></div>
          <div><span>击退敌人</span><b>{snapshot.kills+(record.shore?.kills??0)}</b></div>
          <div><span>拾获瓶盖</span><b>{record.shore?.earned??record.salvage}</b></div>
        </div>
          :<p className="modal-deck">{stage==='dead'?'本轮技能、原料和楼层均已清空。已入账 '+(snapshot.ledger.last?.earned??0)+' DogsCoke，钱包余额 '+snapshot.ledger.balance+'。':touch?'左下拖动移动，右手可同时按住开火或近战。点住敌人可手动瞄准。点弹药栏切换主枪、特种枪或刃具；补给中可装填和使用汽水。':'1 / 2 切换枪械，3 收回枪械。空格或右键挥刀，Shift 闪避，G 弹射钩索，E 使用汽水。滚轮或加减键调节镜头，C 切换近景。'}</p>}
        <div className="menu-list">
          {stage==='pause'&&<button className="button primary" onClick={()=>runner.current?.resume()}>继续行动</button>}
          {stage==='dead'&&<button className="button primary" onClick={restart}>返回沙滩营地</button>}
          {stage==='finish'&&<button className="button primary" onClick={restart}>开始新远征</button>}
          {stage==='pause'&&<button className="button secondary" onClick={()=>openEquipment('boons')}>本轮祝福 · {snapshot.ledger.balance} DogsCoke</button>}
          {stage==='pause'&&<button className="button secondary" onClick={()=>openEquipment('guide')}>异物志</button>}
          {stage==='pause'&&<button className="button secondary" onClick={()=>openEquipment('armory')}>武器库</button>}
          {stage==='pause'&&<button className="button secondary" onClick={()=>openEquipment('wardrobe')}>换装</button>}
          {stage==='pause'&&<button className="button secondary" onClick={()=>openEquipment('skills')}>技能回路</button>}
          {stage==='pause'&&<button className="button secondary" onClick={()=>openEquipment('filters')}>画面滤镜</button>}
          {stage==='pause'&&<button className="button secondary" onClick={()=>openEquipment('framing')}>角色与镜头</button>}
          {stage==='pause'&&<label className="deck-option"><input type="checkbox" checked={snapshot.lean} onChange={event=>runner.current?.lowCost(event.target.checked)}/>轻量渲染</label>}
          <button className="text-button" onClick={stage==='dead'?restart:close}>返回标题</button>
        </div></StationSpread>
      </section>
    </div>}
    {debug&&snapshot&&<aside className="deck-debug" role="status">
      <b>原生 GPU 调试</b><span>{snapshot.frameRate} FPS · {snapshot.draws} 批次 · {snapshot.instances} 实例</span>
      <span>种子 {snapshot.seed} · 舱室 {snapshot.room} · 已清理 {snapshot.cleared}</span>
      <span>{snapshot.lean?'PBR / Shadow / SSAO / Bloom':'PBR / Shadow / SSAO / SSR / Volumetrics / DoF / Bloom / Grain'}</span>
    </aside>}
  </main>;
}
