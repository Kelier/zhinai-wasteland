import {Stamp,LabelSwitch} from '../ui/fieldGuide';
import {MagazineStrip} from '../ui/magazineStrip';
import {machinePrint} from './miniature';
import { EncounterHud } from '../threats/encounterHud';
import { surfaceClass } from '../threats/encounter';
import { FieldMarker } from '../combat/fieldHud';
import { PHASES,weaponPhase } from '../combat/ordnance';
import { useEffect,useRef,useState,type CSSProperties,type ReactNode } from 'react';
import { PostalPrint } from '../post/print';
import {OutfitPortrait} from '../loadout/outfitPortrait';
import { drawChart } from '../post/chart';
import { getUpgrade,timeLabel,ZONES } from '../rules';
import fieldPlates from '../assets/field-plates.webp';
import {STARTING_LOADOUT,getGun,getHandWeapon} from '../loadout/arsenal';
import type { Snapshot } from '../game';
import {OUTFITS,type OutfitId} from '../loadout/wardrobe';
import portraits from '../assets/wardrobe-portraits.webp';

/** 营地衣柜用当前穿戴的头像辨认。 */
function WardrobeToken({outfit}:{outfit:OutfitId}){
  return <i className="camp-look" style={{backgroundImage:'url('+portraits+')',backgroundPosition:(OUTFITS.findIndex(o=>o.id===outfit)*25)+'% 50%'}}/>;
}



/** 将游戏比率转换成布局中的分段表宽。 */
function asMeter(value:number,max:number):CSSProperties{
  return {'--fill':`${Math.min(100,Math.max(0,100*value/Math.max(1,max)))}%`} as CSSProperties;
}

/** 在页面与战斗中统一绘制玩家方向和远处信号的海图。 */
export function SeaChart({state}:{state:Snapshot}){
  const board=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=board.current;
    if(!canvas)return;
    drawChart(canvas,state);
  },[state]);
  return <canvas ref={board} className="radar-canvas" width={126} height={126} aria-label="原料远征图"/>;
}

/** 展示一条连续远征及当前位置，路线仅作为进度记录。 */
export function IslandTitle({state,error,start,depthSaved,openScan,openWorld,resume,requestRestart,armory,wardrobe,skills,guide,settings,replay}:{
  openWorld:()=>void;openScan:()=>void;depthSaved:boolean;replay:()=>void;state:Snapshot|null;error:string;start:()=>void;resume:()=>void;requestRestart:()=>void;armory:()=>void;wardrobe:()=>void;skills:()=>void;guide:()=>void;settings:()=>void;
}){
  const [transmitting,setTransmitting]=useState(false);
  useEffect(()=>{
    if(!transmitting)return;
    const timer=window.setTimeout(()=>setTransmitting(false),10000);
    return ()=>window.clearTimeout(timer);
  },[transmitting]);
  const canStart=state!==null&&!error;
  const canContinue=Boolean(state?.canContinue);
  return <section className="dispatch salvage-cover" data-transmitting={transmitting} data-visual>
    <div className="coast-key-art" aria-hidden="true"/>
    <div className="dispatch-shade" aria-hidden="true"/>
    <header className="dispatch-head">
      <div className="dispatch-brand"><PostalPrint item="cola" small/><a className="dispatch-author" href="https://github.com/Kelier" target="_blank" rel="noopener noreferrer">Kelier</a></div>
      <button className="camp-cog" aria-label="设置" title="设置" onClick={settings}><Stamp mark="gear"/></button>
    </header>
    <div className="dispatch-story" data-enter>
      <h1 aria-label="只奶：蛙去何从"><span>只奶</span><strong>蛙去何从</strong></h1>

      <div className="dispatch-enter">
        <button type="button" className="button primary dispatch-lever" onClick={start} disabled={!canStart}>
          {depthSaved?'继续深井远征':'进入深井十八层'}<Stamp mark="lift"/>
        </button>
        <button type="button" className="camp-object" onClick={openWorld} disabled={!canStart} aria-label="地表世界地图" title="群岛航图"><Stamp mark="chart"/><span className="hud-extra">群岛</span></button>
        <button type="button" className="camp-object" onClick={openScan} aria-label="立体扫描图" title="深井扫描"><img src={machinePrint(17)} alt=""/><span className="hud-extra">剖面</span></button>
        {depthSaved&&<button type="button" className="text-button dispatch-reissue" onClick={requestRestart}>另开远征</button>}
        {canContinue&&!depthSaved&&!state?.journey&&<button type="button" className="text-button dispatch-reissue" onClick={resume}>继续地表旧档</button>}
      </div>
      {error&&<p className="error" role="alert">{error}</p>}
    </div>
    <footer className="camp-bench" aria-label="营地工作台">
      <button onClick={armory} aria-label="武器库" title="武器库"><PostalPrint weapon={getGun(state?.loadout??STARTING_LOADOUT,0)} small/><span className="hud-extra">武器库</span></button>
      <button onClick={wardrobe} aria-label="换装" title="换装"><WardrobeToken outfit={state?.outfit??'field'}/><span className="hud-extra">换装</span></button>
      <button onClick={skills} aria-label="技能回路" title="技能回路"><Stamp mark="circuit"/><span className="hud-extra">技能回路</span></button>
      <button onClick={guide} aria-label="异物志" title="异物志"><i className="camp-beast" style={{backgroundImage:'url('+fieldPlates+')'}}/><span className="hud-extra">异物志</span></button>
      <button onClick={()=>{setTransmitting(true);replay();}} aria-label="收听电报" title="收听电报"><PostalPrint item="radio" small/><span className="hud-extra">收听电报</span></button>
    </footer>
    {transmitting&&<aside className="dispatch-transmission" role="status">{(state?.dispatchTime??0)<2.4?'“B-07，听得见吗？”':(state?.dispatchTime??0)<7.8?'“回流入口的灯亮了。”':'“收到。把坐标发给我。”'}</aside>}
  </section>;
}

/** 显示任务、核心血条、武器和角色状态。 */
export function ContactHud({touch,state,map,pause,wardrobe,openBlessings}:{openBlessings:()=>void;touch:boolean;state:Snapshot;map:()=>void;pause:()=>void;wardrobe:()=>void}){
  const zone=ZONES[state.stage];
  const combat=state.remaining>0;
  const ammo=`${state.ammo}`.padStart(2,'0');
  const empty=state.weapon===1&&state.ammo===0&&state.reserve===0;
  const freshUpgrade=state.recentUpgrade?getUpgrade(state.recentUpgrade):null;
  const gun=getGun(state.loadout,state.weapon);
  const hand=getHandWeapon(state.loadout);
  const site=state.survey.stations[state.stage]!,inside=state.survey.inside;
  const mission=inside?(inside==='watch'&&!site.watch?'清除本室守卫 · 剩余 '+state.remaining:inside==='entry'?'门边按 F 穿行 · M 查看分岔':state.guide.label+' · 门边或机关旁按 F')
    :!site.relay&&!site.watch?'靠近地面的测绘舱口，按 F 下舱':state.coreOff?'前往南极调制台，按 F 接通电网':state.secured?'样本解锁，靠近后按 F 封存'
    :combat?`第 ${state.wave} / ${state.totalWaves} 波 · 剩余 ${state.remaining}`:state.started?'等待下一波信号':'沿标记寻找'+zone.material;
  return <section className="iso-hud field-instrument" aria-label="战斗 HUD">
    <section className="field-objective">
      <div className="quiet-signal quiet-only" title={state.title} aria-label={zone.name+' 已封存 '+state.materials.length+'/8'}><PostalPrint item={zone.specimen} small/><b>{state.materials.length}/8</b></div>
      <div className="field-channel hud-extra"><span>{zone.name}　{state.materials.length}/8</span><time className="hud-extra">{timeLabel(state.seconds)}</time></div>
      <h2 className="hud-extra">{state.title}</h2>
      <div className="field-detail hud-extra">{touch?mission.replace('门边按 F 穿行 · M 查看分岔','到门边点交互，地图可查看分岔').replace('门边或机关旁按 F','点门边或机关提示').replace('按 F','点交互'):mission}</div>
      <EncounterHud run={state.ledger.run} enemies={state.enemies.map(enemy=>surfaceClass(enemy.kind))} open={openBlessings}/>
      <div className="field-stages" aria-label={`任务进度 ${state.stage+1}/${ZONES.length}`}>
        {ZONES.map((item,i)=><span key={item.tag} data-stage={i===state.stage?'active':i<state.stage?'clear':'next'}/>)}
      </div>
    </section>
    <div className="field-chart"><span className="chart-range hud-extra">现场测绘 <b>{inside?24:53} m</b></span>
      <button type="button" onClick={map} aria-label="打开任务地图" title="任务地图 M"><SeaChart state={state}/></button>
      <div><button onClick={pause} aria-label="暂停" title="暂停 Esc"><Stamp mark="pause"/></button></div>
    </div>
    {state.boss&&<div className="field-boss">
      <div><strong>{state.boss.name}</strong><span>阶段 {state.boss.phase} / 3 · {state.boss.tells|| (state.boss.exposed?'核心暴露':'装甲防护')}</span></div>
      <div className="meter boss-meter" style={asMeter(state.boss.hp,state.boss.max)}><i/></div>
    </div>}
    <FieldMarker entry={state.field}/>
    <div style={{'--kick-gap':state.kick*4+'px'} as CSSProperties} className={`reticle ${state.hit>0?`reticle-hit contact-${state.impact}`:state.targeted?'reticle-target':''}`} aria-hidden="true">
      <i/><b/>
      {state.hit>0&&<em/>}
      {state.reload>0&&<span className="aim-reload" style={asMeter(state.reloadProgress,1)}/>}
    </div>
    {state.injured.map(enemy=><div key={enemy.key} className="enemy-meter" data-rank-label={enemy.rank}
      style={{...asMeter(enemy.fraction,1),left:`${enemy.x}%`,top:`${enemy.y}%`}} aria-hidden="true"><i/></div>)}
    {!combat&&state.guide.meters>2&&<div className={`field-beacon ${state.guide.offscreen?'beacon-edge':''}`}
      style={{left:`${state.guide.x}%`,top:`${state.guide.y}%`,'--guide-angle':`${state.guide.angle}rad`} as CSSProperties}>
      <i/><span>{state.guide.label} <b>{state.guide.meters} m</b></span>
    </div>}
    {state.nearestHooks?.shown&&state.grappleReady&&state.grapple===0&&<kbd className="field-hook" style={{left:`${state.nearestHooks.x}%`,top:`${state.nearestHooks.y}%`}}>E</kbd>}
    {state.numbers.map(number=><span className={`field-hit ${number.tone}`} key={number.key}
      style={{left:`${number.x}%`,top:`${number.y}%`,opacity:number.opacity}}>{number.value}</span>)}
    <div className="field-messages" role="status">
      {freshUpgrade&&<aside className="upgrade-installed"><b aria-hidden="true">{freshUpgrade.glyph}</b>
        <div><small>芯片已安装</small><strong>{freshUpgrade.name}</strong></div><em>{freshUpgrade.metric}</em>
      </aside>}
      {state.prompt&&<div><kbd>F</kbd> {state.prompt}</div>}
      {state.skillPulse&&<span className="field-proc">◇ {state.skillPulse}</span>}
      {state.toast&&<span>{state.toast}</span>}
    </div>
    <div className="field-console">
    <div className="field-vitals" data-low={state.hp/state.maxHp<=.25}>
      <OutfitPortrait outfit={state.outfit} open={wardrobe}/><div className="field-unit hud-extra">B-07 <span>生命 / 护盾</span></div>
      <div className="field-meter-line"><b>+</b><div className="meter hp-meter" style={asMeter(state.hp,state.maxHp)}><i/></div><strong>{state.hp}</strong></div>
      <div className="field-meter-line"><b>◇</b><div className="meter shield-meter" style={asMeter(state.shield,state.maxShield)}><i/></div><strong>{state.shield}</strong></div>
    </div>
    <div className="field-skills" aria-label="技能状态">
      <div title="闪避 Shift" aria-label="闪避" style={asMeter(1-state.dash,1)}><span className="hud-extra"><kbd>Shift</kbd> 闪避</span></div>
      <div title="钩索 E" aria-label="钩索" style={asMeter(1-state.grapple,1)}><span className="hud-extra"><kbd>E</kbd> 钩索</span></div>
      <div title={hand.name} aria-label={hand.name} style={asMeter(1-state.melee/.56,1)}><span className="hud-extra"><kbd>右键</kbd> {state.action||hand.name}</span></div>
      <div style={asMeter(state.soda,3)}><span className="hud-extra"><kbd>3</kbd> 汽水 </span>×{state.soda}</div>
    </div>
    <div className={`field-weapon ${empty?'weapon-empty':''}`}>
      <div className="weapon-name" title={gun.name} aria-label={gun.name}><PostalPrint weapon={gun} small className="equipment-portrait"/><strong className="hud-extra">{gun.name}</strong><small className="gun-phase hud-extra">{PHASES[weaponPhase(gun)].name}</small></div>
      <div className="weapon-count">{ammo}<span> / {state.weapon===0?'∞':state.reserve}</span></div>
      <MagazineStrip rounds={state.ammo} capacity={gun.capacity}/>
      <div className="weapon-meta"><kbd>{state.weapon+1}</kbd><span>{empty?'开火切回主武器':state.reload>0?'装填中…':''}</span><b>◈ {state.caps}</b></div>
    </div>
    </div>
    {state.hurt>0&&<div className="damage-veil" style={{opacity:state.hurt*1.5}} aria-hidden="true"/>}
  </section>;
}

/** 在模态停留时保持可操作焦点，并在退出后归还焦点。 */
export function ConsolePanel({title,channel,children,onClose,wide=false,variant,fieldOptions=variant==='archive'}:{
  title:string;channel:string;children:ReactNode;onClose?:()=>void;wide?:boolean;variant?:'archive';fieldOptions?:boolean;
}){
  const surface=useRef<HTMLElement>(null);
  const [prefsOpen,setPrefsOpen]=useState(false);
  useEffect(()=>{
    const panel=surface.current;
    const before=document.activeElement;
    if(!panel)return;
    setPrefsOpen(false);panel.focus({preventScroll:true});
    /** 键盘可进入与退出对话框内的任意可用按钮。 */
    const loop=(event:KeyboardEvent)=>{
      if(event.key!=='Tab')return;
      const nodes=Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary,a[href],[tabindex="0"]')).filter(node=>node.getClientRects().length>0);
      const first=nodes[0],last=nodes.at(-1);
      if(!first||!last){event.preventDefault();return;}
      if(event.shiftKey&&(document.activeElement===first||document.activeElement===panel)){
        event.preventDefault();last.focus();
      }else if(!event.shiftKey&&document.activeElement===last){
        event.preventDefault();first.focus();
      }
    };
    panel.addEventListener('keydown',loop);
    return ()=>{
      panel.removeEventListener('keydown',loop);
      if(before instanceof HTMLElement&&document.contains(before))before.focus({preventScroll:true});
    };
  },[title]);
  return <div className={variant==='archive'?'veil equipment-shell':'veil'}>
    <section ref={surface} tabIndex={-1} onKeyDown={e=>{if(e.key==='Escape'&&prefsOpen){e.preventDefault();e.stopPropagation();setPrefsOpen(false);surface.current?.querySelector<HTMLButtonElement>('.sheet-gear')?.focus();}}} data-sheet={title} className={`modal postal-sheet ${wide?'modal-wide':''}`} role="dialog" aria-modal="true" aria-label={title}>
      <header><div><h2>{title}</h2><div className="station-channel hud-extra">{channel}</div></div>
        <div className="sheet-trim">{fieldOptions&&<button type="button" className="sheet-gear" aria-label="界面设置" title="界面设置" aria-expanded={prefsOpen}
          onClick={()=>setPrefsOpen(open=>!open)}><Stamp mark="gear"/></button>}{onClose&&<button className="close" type="button" aria-label="关闭" onClick={onClose}>×</button>}</div>
      </header>
      {fieldOptions&&prefsOpen&&<div className="sheet-prefs"><LabelSwitch/></div>}
      {children}
    </section>
  </div>;
}
