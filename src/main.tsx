import {DockKey,FieldReceipt,PauseDock,Reading} from './ui/actionDock';
import {FieldPreferences,FieldSettings,Stamp} from './ui/fieldGuide';
import {restoreJourney} from './world/routes';
import {WorldAtlas} from './world/mapView';
import {ScanAtlas} from './decks/scanAtlas';
import {endRun,openRun,readLedger,storeLedger} from './blessings/ledger';
import { ArtFilterPanel } from './island/artFilterPanel';
import { restoreArtFilter } from './native/artFilters';
import {TouchControls,useTouchMode} from './input/touchControls';
import {getGun} from './loadout/arsenal';
import {FramingPanel} from './island/framingPanel';
import {FRAMING_VERSION,restoreFraming} from './island/framing';
import {SurveyAtlas} from './island/surveyAtlas';
import {ThreatArchive} from './threats/archive';
import {COLONIES} from './threats/fieldGuide';
import { BlessingBook,BlessingDraft } from './blessings/interface';
import { ContractTickets } from './island/contractTickets';
import { useEffect,useRef,useState,type Dispatch,type SetStateAction } from 'react';
import { createRoot } from 'react-dom/client';
import { DeckApp } from './decks/interface';
import { PLAY_VIEWS,nextPlayView } from './island/playView';
import { PALETTE_STOPS, PIXEL_STOPS, TuningStrip, VIEW_STOPS } from './island/tuningStrip';
import { DEFAULT_SETTINGS,Game,type Settings,type Snapshot } from './game';
import {WardrobePanel} from './loadout/wardrobePanel';
import { WeaponArchive,SkillArchive } from './loadout/interface';
import { ConsolePanel,ContactHud,IslandTitle } from './island/console';
import { getUpgrade,timeLabel,ZONES } from './rules';
import { ExpeditionShot } from './island/shot';
import { readDescent,restartExpedition,saveDescent,WORKSHOP_OFFERS,type DescentRecord } from './expedition';
import './style.css';
import './post/station.css';
import './island/wasteland.css';
import './island/contractTickets.css';
import './island/salvagePrint.css';
import { PostalPrint } from './post/print';
import { StationSpread } from './post/station';
import './input/touch.css';
import './ui/instruments.css';
import './ui/fieldGuide.css';
import fontLicense from './assets/像素字体许可.txt?raw';

type Panel='survey-record'|'world'|'wardrobe'|'guide'|'boons'|'controls'|'armory'|'skills'|'settings'|'framing'|'filters'|'map'|'lab'|'restart'|null;
const PREFERENCES_KEY='soda-island-iso-settings-v1';
const MOVEMENT_CODES=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
const CONTROL_GROUPS=[
  {name:'移动与身法',bindings:[['WASD / 方向键','按屏幕方向移动'],['Space','跳跃 / 二段跳'],['Shift / Q','闪避，长按 Shift 奔跑'],['Ctrl','滑铲'],['E','拉向高亮钩索']]},
  {name:'交战与补给',bindings:[['鼠标','指向目标'],['左键 / J','开火'],['右键 / K','近战，长按连击'],['R','换弹，空仓自动装填'],['1 / 2 / 3','主枪 / 特种枪 / 汽水'],['F','交互 / 补给']]},
  {name:'地图与设备',bindings:[['B','安全时拆开一份待签'],['M','打开地图'],['C','全景 / 1.75 倍近景'],['V','原版 / 岸线横览 / 战场俯览'],['滚轮 / ＋－','从 1 倍到 3 倍调节镜头'],['I / N','武器库 / 技能回路'],['Esc','暂停'],['F3','性能与战斗调试']]},
] as const;

const TOUCH_GROUPS=[
  {name:'移动与交战',bindings:[['左侧摇杆','左下按住并拖动，推到外圈奔跑'],['点住敌人','瞄准开火，拖动可转火'],['开火 / 近战','移动时可同时按住连续攻击，自动瞄准附近可见敌人']]},
  {name:'装备与行动',bindings:[['弹药栏 ⇄','切换武器'],['补给','换弹、使用汽水或滑铲'],['交互提示','抵达目标后点提示执行']]},
] as const;

/** 读取本重写版的设置，检查点仍由战役处理。 */
function initialSettings():Settings{
  try{
    const saved:Partial<Settings>=JSON.parse(localStorage.getItem(PREFERENCES_KEY)??'{}')??{};
    const playView=saved.playView&&Object.hasOwn(PLAY_VIEWS,saved.playView)?saved.playView:DEFAULT_SETTINGS.playView;
    return {...DEFAULT_SETTINGS,...saved,playView,...restoreFraming(saved),artFilter:restoreArtFilter(saved.artFilter)};
  }
  catch{return {...DEFAULT_SETTINGS};}
}

/** 调度岛屿战役与界面状态，渲染和固定步长循环留给游戏对象。 */
function IslandCampaign({settings,setSettings,descend,savedDescent,continueBelow,newCampaign,openScan,initialWorld,consumeEntry}:{
  settings:Settings;setSettings:Dispatch<SetStateAction<Settings>>;
  initialWorld:boolean;consumeEntry:()=>void;descend:(record:DescentRecord)=>void;savedDescent:DescentRecord|null;continueBelow:()=>void;newCampaign:()=>void;openScan:()=>void;
}){
  const worldFromCamp=useRef(false);
  const chartFromWorld=useRef(false);
  const touch=useTouchMode();
  const surface=useRef<HTMLCanvasElement>(null);
  const current=useRef<Game|null>(null);
  const telemetry=useRef<Snapshot|null>(null);
  const [state,setState]=useState<Snapshot|null>(null);
  const [panel,setPanel]=useState<Panel>(null);
  const [compareFilter,setCompareFilter]=useState(false);
  const splitFilter=panel==='filters'&&compareFilter;
  const resumeFromWardrobe=useRef(false);
  const shelfParent=useRef(false);
  /** 从设置的装备抽屉进入，退出时保留原先暂停状态。 */
  function openShelf(next:Panel):void{shelfParent.current=true;setPanel(next);}
  const [problem,setProblem]=useState('');
  const [clipboard,setClipboard]=useState('');
  const mode=state?.mode??'menu';

  useEffect(()=>{
    if(!surface.current)return;
    let game:Game;
    try{
      game=new Game(surface.current,settings,next=>{telemetry.current=next;setState(next);},descend);
    }catch(error){
      console.error(error);setProblem('启动需要支持 WebGL 2 的浏览器。');return;
    }
    current.current=game;
    if(initialWorld){worldFromCamp.current=true;game.openSurfaceWorld();setPanel('world');consumeEntry();}
    if(import.meta.env.DEV)Object.assign(window,{sodaDebug:()=>({state:telemetry.current,...game.inspect()})});
    return ()=>{current.current=null;game.dispose();};
  },[]);

  useEffect(()=>{
    current.current?.configure(settings,splitFilter);
  },[settings,splitFilter]);

  useEffect(()=>{current.current?.previewFraming(panel==='framing');},[panel]);

  useEffect(()=>{
    /** 使用同一组逻辑打开地图、进入游戏或停止接管。 */
    const shortcuts=(event:KeyboardEvent):void=>{
      if(event.repeat||panel==='world')return;
      if(event.code==='Escape'&&mode==='blessing'){event.preventDefault();current.current?.resume();return;}
      if(event.code==='Escape'&&mode==='workshop'&&!panel){
        current.current?.resume();return;
      }
      if(event.code==='Escape'&&(panel==='framing'||panel==='filters')){setPanel('settings');return;}
      if(event.code==='Escape'&&panel){closePanel();return;}
      if(mode==='menu'&&!panel&&document.activeElement===document.body&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
        if(event.code==='Enter'||MOVEMENT_CODES.has(event.code)){
          event.preventDefault();
          continueBelow();
        }
      }
      if((event.code==='KeyI'||event.code==='KeyN')&&!panel&&(mode==='play'||mode==='paused'||mode==='workshop')){
        event.preventDefault();current.current?.pause();
        setPanel(event.code==='KeyI'?'armory':'skills');
      }
      if(event.code==='KeyV'&&mode==='play'&&!panel&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
        event.preventDefault();setSettings(previous=>({...previous,playView:nextPlayView(previous.playView)}));
      }
      if(event.code==='KeyM'&&panel==='map'){event.preventDefault();closePanel();return;}
      if(event.code==='KeyM'&&mode==='play'){event.preventDefault();openMap();}
      if(event.code==='F3'&&mode!=='blessing'){event.preventDefault();current.current?.pause();setPanel(panel==='lab'?null:'lab');}
    };
    window.addEventListener('keydown',shortcuts);
    return ()=>window.removeEventListener('keydown',shortcuts);
  },[mode,panel,savedDescent,continueBelow]);

  /** 更新并立即应用一个实例设置。 */
  function change<K extends keyof Settings>(key:K,value:Settings[K]):void{
    setSettings(previous=>({...previous,[key]:value}));
  }

  /** 由头像进入时暂挂战斗，标题和暂停菜单各自返回原处。 */
  function openWardrobe():void{
    resumeFromWardrobe.current=mode==='play';
    if(resumeFromWardrobe.current)current.current?.pause();
    setPanel('wardrobe');
  }

  /** 海图从战斗界面打开时暂停世界。 */
  function openMap():void{if(telemetry.current?.journey)openWorld();else{current.current?.pause();setPanel('map');}}
  /** 保留现场，营地与战斗从各自入口打开同一幅群岛图。 */
  function openWorld():void{
    if(panel==='map'&&chartFromWorld.current){chartFromWorld.current=false;setPanel('world');return;}
    worldFromCamp.current=telemetry.current?.mode==='menu';
    current.current?.openSurfaceWorld();setPanel('world');
  }
  /** 关闭图台时，现场入口回到现场，营地入口回到标题。 */
  function closeWorld():void{
    setPanel(null);
    if(worldFromCamp.current||telemetry.current?.journey?.at===8)current.current?.menu();
    else if(telemetry.current?.journey?.at===telemetry.current?.stage)current.current?.resume();
    else current.current?.enterSurfaceSite();
  }

  /** 让海图可以直接切回战斗，也保留其他对话框的返回层级。 */
  function closePanel():void{
    if(panel==='map'&&chartFromWorld.current){chartFromWorld.current=false;setPanel('world');return;}
    if(shelfParent.current){shelfParent.current=false;setPanel('settings');return;}
    if((panel==='map'||panel==='armory'||panel==='skills'||(panel==='wardrobe'&&resumeFromWardrobe.current))&&mode==='paused')current.current?.resume();
    setPanel(null);
  }

  /** 将实际运行参数复制到剪贴板。 */
  async function copyTraining():Promise<void>{
    const {shake,recoil,particles,hitPause}=settings;
    const data=JSON.stringify({shake,recoil,particles,hitPause},null,2);
    try{await navigator.clipboard.writeText(data);setClipboard('已复制到剪贴板');}
    catch{setClipboard(data);}
  }

  return <main data-touch={touch||undefined} className={`game mode-${mode}`}>
    <canvas ref={surface} className="game-canvas" aria-label="只奶：蛙去何从 等轴 WebGL2 画面"/>
    {mode==='menu'&&<IslandTitle state={state} error={problem} replay={()=>void current.current?.listenDispatch()}
      openWorld={openWorld} openScan={openScan} start={continueBelow} depthSaved={Boolean(savedDescent)} requestRestart={()=>setPanel('restart')} resume={()=>current.current?.begin(true)}
      guide={()=>setPanel('guide')} armory={()=>setPanel('armory')} wardrobe={openWardrobe} skills={()=>setPanel('skills')} settings={()=>setPanel('settings')}/>}
    {state&&mode==='blessing'&&<ConsolePanel fieldOptions title="SixDog 神谕邮局" channel="残存电网 / 六犬联署" onClose={()=>current.current?.resume()} wide>
      <BlessingDraft ledger={state.ledger} choose={id=>current.current?.chooseBlessing(id)}/>
    </ConsolePanel>}
    {state&&panel==='boons'&&<ConsolePanel fieldOptions title="本轮祝福" channel="SixDog / 神谕航图" onClose={closePanel} wide>
      <BlessingBook ledger={state.ledger} attune={id=>current.current?.attuneBlessing(id)} track={id=>current.current?.trackBlessing(id)} reforge={()=>{setPanel(null);current.current?.reforge();}}/>
    </ConsolePanel>}
    {state&&(mode==='play'||mode==='transit')&&<ExpeditionShot label={state.shot} dissolve={state.dissolve}/>}
    {state&&mode==='play'&&<ContactHud openBlessings={()=>current.current?.openBlessings()} touch={touch} state={state} map={openMap} wardrobe={openWardrobe} pause={()=>current.current?.pause()}/>}
    {touch&&state&&mode==='play'&&!panel&&current.current&&surface.current&&<TouchControls
      input={current.current.touch} canvas={surface.current} outfit={state.outfit} hp={state.hp} secondary={'盾 '+state.shield}
      weapon={getGun(state.loadout,state.weapon)} count={state.reload>0?'装填中':state.ammo+' / '+(state.weapon===0?'∞':state.reserve)}
      soda={state.soda} prompt={state.prompt} map={openMap} pause={()=>current.current?.pause()} wardrobe={openWardrobe}/>}
    {state&&mode==='complete'&&panel!=='restart'&&<ConsolePanel fieldOptions title="失落可乐已复原" channel="南极 Worldlab / 电网恢复" wide>
      <div className="recipe-finale"><PostalPrint item="cola"/><div><h3>第一盏灯亮了。</h3>
      <p className="hud-extra">极冰母液注入混合槽，压力表重新起跳。海岸的配给站收到电流，B-07 把空样本箱放在亮起的灯下。</p>
      <ul>{ZONES.map(zone=><li key={zone.specimen} title={zone.material} aria-label={zone.material}><PostalPrint item={zone.specimen} small/><span className="hud-extra">{zone.material}</span></li>)}</ul></div></div>
      <div className="action-dock"><DockKey primary mark="lift" label="地下试炼" short="地下试炼" run={()=>current.current?.enterTrial()}/>
        <DockKey mark="spring" label="重新远征" run={()=>setPanel('restart')}/><DockKey mark="camp" label="返回标题" run={()=>current.current?.menu()}/></div>
    </ConsolePanel>}
    {panel==='restart'&&<ConsolePanel title="换发远征契约" channel="残存电网 / 出勤登记" onClose={closePanel}>
      <p className="reissue-note">从深井第一层重新出发将清空本轮进度和全部选点。已入账的 DogsCoke 会保留。</p>
      <ContractTickets title="新远征契约" grade={settings.difficulty} onChange={grade=>change('difficulty',grade)}/>
      <div className="modal-actions"><button className="button secondary" onClick={closePanel}>保留原行程</button>
        <button className="button primary" onClick={()=>{setPanel(null);newCampaign();}}>换约并出发</button></div>
    </ConsolePanel>}
    {state&&mode==='paused'&&!panel&&<ConsolePanel title="任务暂停" channel={ZONES[state.stage].tag}>
      <p className="modal-deck hud-extra">{state.title} · {timeLabel(state.seconds)}</p>
      <PauseDock resumeLabel="继续任务" resume={()=>current.current?.resume()} settings={()=>setPanel('settings')}
        leaveLabel="返回标题" leave={()=>current.current?.menu()}
        reward={state.ledger.run?.hand.length&&state.remaining===0?()=>current.current?.openBlessings():undefined}/>
    </ConsolePanel>}
    {state&&mode==='workshop'&&!panel&&<ConsolePanel fieldOptions title="现场维修台" channel="瓶盖兑换" wide>
      <div className="workshop-actions action-dock">
        <DockKey mark="primary" label="打开武器库" run={()=>setPanel('armory')}/>
        <DockKey mark="circuit" label="打开技能回路" run={()=>setPanel('skills')}/>
      </div>
      <div className="workshop-grid">{WORKSHOP_OFFERS.map(offer=>{
        const chip=getUpgrade(offer.id);
        const owned=state.installed.includes(offer.id);
        return <button type="button" key={offer.id} className="workshop-chip" disabled={owned||state.caps<offer.cost}
          onClick={()=>current.current?.purchase(offer.id)}>
          <span className="workshop-icon"><Stamp mark={({rate:'primary',dash:'boot',heal:'heart',shield:'shield'} as const)[offer.id]}/></span>
          <strong>{chip.name}</strong><em>{chip.metric}</em>
          <span className="workshop-cost">{owned?'✓ 已安装':<Reading mark="coin" label="瓶盖" value={offer.cost}/>}</span>
          <p className="hud-extra">{chip.desc}</p>
        </button>;
      })}</div>
      <div className="modal-actions"><span className="caps">余额 <Reading mark="coin" label="瓶盖" value={state.caps}/></span>
        <DockKey primary mark="play" label="返回路线" short="继续" run={()=>current.current?.resume()}/></div>
    </ConsolePanel>}
    {state&&mode==='dead'&&!panel&&<ConsolePanel title="回收中断" channel="B-07 / SIGNAL LOST">
      <FieldReceipt success={false}>
        <b>{ZONES[state.stage].name}</b><p>本轮祝福、芯片和行程已清空。</p>
        <p>已入账 <Reading mark="coke" label="DogsCoke" value={'+'+(state.ledger.last?.earned??0)}/> <span className="quiet-only">DogsCoke</span></p>
        <small>钱包 {state.ledger.balance}</small>
      </FieldReceipt>
      <div className="action-dock"><DockKey mark="play" label="从沙滩再出发" short="再出发" primary run={()=>current.current?.retry()}/>
        <DockKey mark="camp" label="返回标题 · 更换契约" run={()=>current.current?.menu()}/></div>
    </ConsolePanel>}
    {panel==='guide'&&<ConsolePanel title="八站异物志" channel="地表 32 种 · 深井 18 尊" onClose={closePanel} wide variant="archive"><ThreatArchive initial={state?.stage??0}/></ConsolePanel>}
    {panel==='controls'&&<ConsolePanel title="操作指南" channel="B-07 / 敌情与移动" onClose={closePanel} wide>
      <div className="guide-leaf"><StationSpread item="satchel" caption="回收员随身手册">
        <div className="guide-bindings">{(touch?TOUCH_GROUPS:CONTROL_GROUPS).map(group=><section key={group.name}><h3>{group.name}</h3>
          <dl>{group.bindings.map(([key,label])=><div key={key}><dt><kbd>{key}</kbd></dt><dd>{label}</dd></div>)}</dl>
        </section>)}</div></StationSpread></div>
      <p className="fine">枪弹会留下四秒元素印记。换相开火可合成双枪反应，近战可引爆当前印记。闪避后立刻出刃可发动兵器闪击，擦过真实攻击还能让下一枪或一刀获得回响。</p>
      <p className="fine">主枪备弹无限，击退敌人可以回收特种弹药。海滩的木芽床可练习三相反应：用 1 号火相枪击中芽床，五秒内切 2 号水相炮再击一次，触发「沸海花火」。带元素的回路也能接续。</p>
    </ConsolePanel>}
    {panel==='wardrobe'&&<WardrobePanel close={closePanel}/>}
    {panel==='armory'&&<ConsolePanel title="武器库" channel="武器 30 件 / 套装 5 套" onClose={closePanel} wide variant="archive">
      <WeaponArchive record={state?.loadout} rank={state?.stage} caps={state?.caps} station={mode==='workshop'}
        choose={mode==='workshop'||mode==='paused'?id=>current.current?.configureWeapon(id):undefined}/>
    </ConsolePanel>}
    {panel==='skills'&&<ConsolePanel title="技能回路" channel="8 条线路 · 88 项" onClose={closePanel} wide variant="archive">
      <SkillArchive record={state?.skills} installed={state?.installed} choose={mode==='workshop'||mode==='paused'?id=>current.current?.configureSkill(id):undefined}/>
    </ConsolePanel>}
    {panel==='framing'&&<FramingPanel value={settings} sceneAngle={Math.max(state?.survey.inside?28:0,PLAY_VIEWS[settings.playView].elevation)}
      apply={patch=>setSettings(previous=>({...previous,...patch}))} close={()=>setPanel('settings')}/>}
    {panel==='filters'&&<ArtFilterPanel value={settings.artFilter} change={filter=>change('artFilter',filter)}
      compare={compareFilter} setCompare={setCompareFilter} close={()=>setPanel('settings')}/>}
    {panel==='settings'&&<ConsolePanel title="设置" channel="B-07 / 系统" onClose={closePanel}>
      <FieldSettings log={state?.journey??restoreJourney(undefined,state?.stage??0)} materials={state?.materials}>
        <button onClick={()=>openShelf('controls')}>战斗与操作手册</button>
      </FieldSettings>
      {state&&<details className="field-folder"><summary>现场记录</summary>
        <p>{state.title} · {timeLabel(state.seconds)} · 当前威胁 {state.remaining}</p><button onClick={()=>openShelf('survey-record')}>舱室测绘与机关</button>
        {state.ledger.last&&<p>上轮远征 · 击退 {state.ledger.last.kills} · 守卫 {state.ledger.last.guardians} · 已入账 {state.ledger.last.earned} DogsCoke</p>}
      </details>}
      <details className="field-folder"><summary>随身装备与图鉴</summary><div className="menu-list">
        {state?.ledger.run&&<button onClick={()=>openShelf('boons')}>本轮祝福</button>}
        <button onClick={()=>openShelf('armory')}>武器库</button><button onClick={()=>openShelf('wardrobe')}>换装</button>
        <button onClick={()=>openShelf('skills')}>技能回路</button><button onClick={()=>openShelf('guide')}>异物志</button>
      </div></details>
      <details className="field-folder"><summary>声音、画面与契约</summary><StationSpread item="radio" caption="随身调频机" signal={settings.volume}><div className="settings-form">
        <button className="button secondary" onClick={()=>{setCompareFilter(false);setPanel('filters');}}>画面滤镜</button>
        <button className="button secondary" onClick={()=>setPanel('framing')}>角色与镜头</button>
        <label>音量<input type="range" min="0" max="1" step=".01" value={settings.volume} onChange={e=>change('volume',Number(e.target.value))}/><output>{Math.round(settings.volume*100)}%</output></label>
        <TuningStrip title="游玩视角 · V" stops={VIEW_STOPS} value={settings.playView} onChange={view=>change('playView',view)}/>
        <TuningStrip title="全景宽度（像素）" stops={PIXEL_STOPS} value={settings.pixels} onChange={pixels=>change('pixels',pixels)}/>
        <label>近景高清<input type="checkbox" checked={settings.closeDetail} onChange={e=>change('closeDetail',e.target.checked)}/></label>
        <TuningStrip title="场景色温" stops={PALETTE_STOPS} value={settings.palette} onChange={palette=>change('palette',palette)}/>
        <label>像素抖动<input type="checkbox" checked={settings.dither} onChange={e=>change('dither',e.target.checked)}/></label>
        <ContractTickets title="下轮远征契约" grade={settings.difficulty} onChange={grade=>change('difficulty',grade)}/>
      </div>
      </StationSpread></details><details className="station-credits"><summary>美术与字体署名</summary><p className="fine">实景扫描来自 Christian Rochner / 3ds-scan，经过裁剪和色彩转换。<br/><a href="https://github.com/nvpro-samples/vk_gaussian_splatting/blob/main/docs/datasets.md" target="_blank" rel="noreferrer">素材来源</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></p><p className="fine">界面字形来自缝合像素字体。<a href="https://github.com/TakWolf/fusion-pixel-font" target="_blank" rel="noreferrer">字体项目</a></p><pre>{fontLicense}</pre></details>
      <details className="field-folder"><summary>开发仪表</summary><button onClick={()=>openShelf('lab')}>性能与战斗调试</button></details>
    </ConsolePanel>}
    {panel==='world'&&state?.journey&&<WorldAtlas log={state.journey} materials={state.materials} safe={state.canTravel}
      travel={i=>current.current?.finishRoad(i)??false} repair={()=>current.current?.repairRoad()} close={closeWorld}
      localMap={state.journey.at===state.stage?()=>{chartFromWorld.current=true;setPanel('map');}:undefined}
      enter={()=>{if(current.current?.enterSurfaceSite())setPanel(null);}}
      descend={()=>{current.current?.enterWorldShaft();}}/>}
    {panel==='survey-record'&&state&&<ConsolePanel title="舱室记录" channel={state.title} onClose={closePanel} wide><SurveyAtlas state={state} guide={()=>openShelf('guide')}/></ConsolePanel>}
    {panel==='map'&&state&&<ConsolePanel title="原料回收图" channel={state.materials.length+" / 8 已封存"} onClose={closePanel} wide>
      <button className="atlas-tool" aria-label="地表世界地图" title="地表世界地图" onClick={openWorld}><Stamp mark="chart"/></button><SurveyAtlas compact state={state} guide={()=>setPanel('guide')}/>
    </ConsolePanel>}
    {panel==='lab'&&<ConsolePanel title="性能与战斗调试" channel="WebGL 2 / 运行时" onClose={closePanel}>
      <div className="telemetry"><span>画幅 <b>{surface.current?.width} × {surface.current?.height}</b></span><span>帧率 <b>{state?.fps??0} FPS</b></span><span>批次 <b>{state?.drawCalls??0}</b></span><span>PLY <b>{state?.splatCount?state.splatCount.toLocaleString():current.current?.scanStatus==='failed'?'读取失败':'解码中'}</b></span></div>
      <div className="settings-form">
        <label>镜头震动<input type="range" min="0" max="1" step=".01" value={settings.shake} onChange={e=>change('shake',Number(e.target.value))}/><output>{settings.shake.toFixed(2)}</output></label>
        <label>后坐强度<input type="range" min="0" max="3.6" step=".1" value={settings.recoil} onChange={e=>change('recoil',Number(e.target.value))}/><output>{settings.recoil.toFixed(1)}°</output></label>
        <label>命中停顿<input type="range" min="0" max="160" step="5" value={settings.hitPause} onChange={e=>change('hitPause',Number(e.target.value))}/><output>{settings.hitPause} ms</output></label>
        <label>粒子预算<input type="range" min="4" max="32" value={settings.particles} onChange={e=>change('particles',Number(e.target.value))}/><output>{settings.particles}</output></label>
        <label>扫描外观<input type="checkbox" checked={settings.splats} onChange={e=>change('splats',e.target.checked)}/></label>
        <label>扫描碰撞线框<input type="checkbox" checked={settings.proxies} onChange={e=>change('proxies',e.target.checked)}/></label>
      </div>
      <div className="lab-actions"><button onClick={()=>current.current?.previewFeedback('hit')}>普通命中</button>
        <button onClick={()=>current.current?.previewFeedback('critical')}>暴击</button><button onClick={()=>current.current?.previewFeedback('blast')}>爆裂</button><button onClick={()=>void copyTraining()}>复制参数</button></div>
      {clipboard&&<p className="fine" role="status">{clipboard}</p>}
    </ConsolePanel>}
  </main>;
}

/** 从标题恢复回收路线，配方复原后可携带装备进入地下试炼。 */
function Launcher(){
  const [settings,setSettings]=useState(initialSettings);
  useEffect(()=>{
    try{localStorage.setItem(PREFERENCES_KEY,JSON.stringify({...settings,framingVersion:FRAMING_VERSION}));}
    catch{ /* 本会话继续使用更新后的设置。 */ }
  },[settings]);
  const [scan,setScan]=useState(()=>document.documentElement.dataset.entry==='scan'||location.hash==='#scan');
  const [scanLevel,setScanLevel]=useState(17);
  const [initialWorld,setInitialWorld]=useState(()=>document.documentElement.dataset.entry==='world'||location.hash==='#world');
  const [record,setRecord]=useState(readDescent);
  const [descent,setDescent]=useState<{record:DescentRecord;resume:boolean}|null>(null);
  /** 升降门完全遮蔽画面后切换至地下入口。 */
  function descend(fresh:DescentRecord):void{
    const previous=readDescent();
    const resume=Boolean(previous?.runId&&previous.runId===fresh.runId);
    const cargo=resume&&previous?{...fresh,upgrades:[...new Set([...previous.upgrades,...fresh.upgrades])]}:fresh;
    saveDescent(cargo);setRecord(cargo);
    setDescent({record:cargo,resume});
  }
  /** 回到已抵达的楼层检查点。 */
  function continueBelow():void{
    const ledger=readLedger();
    const active=readDescent()??(record&&record.runId===ledger.run?.id?record:null);
    if(active){setDescent({record:active,resume:true});return;}
    const run=ledger.run??openRun(ledger,settings.difficulty,crypto.getRandomValues(new Uint32Array(1))[0]);
    storeLedger(ledger);descend({runId:run.id,upgrades:[],salvage:0});
  }
  /** 在玩家明确换约时重置上一轮，立即开启第一层。 */
  function reissue():void{
    restartExpedition();const ledger=readLedger();
    const run=openRun(ledger,settings.difficulty,crypto.getRandomValues(new Uint32Array(1))[0]);
    storeLedger(ledger);descend({runId:run.id,upgrades:[],salvage:0});
  }
  /** 远征结束后清空检查点，允许显式开启新一轮。 */
  function restart():void{
    const ledger=readLedger();if(ledger.run)endRun(ledger);
    restartExpedition();setRecord(null);setDescent(null);
  }
  /** 从测绘台进入指定实际关卡，退出即回到上次查看的切片。 */
  function testFloor(index:number):void{
    setScan(false);setDescent({record:{practiceFloor:index,practiceGrade:settings.difficulty,upgrades:[],salvage:0},resume:false});
  }
  /** 由深井暂停菜单返航，保留正式远征的楼层检查点。 */
  function surfaceCamp():void{setInitialWorld(true);setDescent(null);}
  /** 单层试玩返回扫描台，正式远征回到营地。 */
  function leaveDepth():void{
    if(descent?.record.practiceFloor!==undefined)setScan(true);
    setDescent(null);
  }
  const scene=scan?<ScanAtlas initial={scanLevel} select={setScanLevel} close={()=>setScan(false)} enter={testFloor}/>:descent?<DeckApp record={descent.record} restore={descent.resume} surfaceCamp={surfaceCamp} volume={settings.volume} artFilter={settings.artFilter} changeFilter={artFilter=>setSettings(previous=>({...previous,artFilter}))} framing={settings} applyFraming={patch=>setSettings(previous=>({...previous,...patch}))} close={leaveDepth} restart={descent.record.practiceFloor!==undefined?leaveDepth:restart}/>
    :<IslandCampaign initialWorld={initialWorld} consumeEntry={()=>setInitialWorld(false)} settings={settings} setSettings={setSettings} descend={descend} savedDescent={record} continueBelow={continueBelow} newCampaign={reissue} openScan={()=>setScan(true)}/>;
  return <FieldPreferences.Provider value={{labels:settings.hudLabels,change:value=>setSettings(previous=>({...previous,hudLabels:value}))}}><div className="field-shell" data-labels={settings.hudLabels}>{scene}</div></FieldPreferences.Provider>;
}

createRoot(document.getElementById('root')!).render(<Launcher/>);
