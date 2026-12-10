import {useEffect,useId,useRef,type CSSProperties,type KeyboardEvent} from 'react';
import type {Settings,Snapshot} from '../game';
import {getGun} from '../loadout/arsenal';
import {SPECIMENS} from '../post/models';
import {PostalPrint} from '../post/print';
import {timeLabel,ZONES} from '../rules';
import {LabelSwitch,Stamp,type Mark} from '../ui/fieldGuide';
import {restoreJourney} from '../world/routes';
import fontLicense from '../assets/像素字体许可.txt?raw';
import {chartView,PHASE_NAME,printChart} from './chartPrint';
import {ContractTickets} from './contractTickets';
import {PROVINCES} from './regions';
import {PALETTE_STOPS,PIXEL_STOPS,TuningStrip,VIEW_STOPS} from './tuningStrip';
import './surfaceSettings.css';

const TAB_STEP:Readonly<Record<string,number|undefined>>={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1};
const LEAVES=[
  {id:'display',name:'显示与辅助',mark:'target'},
  {id:'tuning',name:'声音、画面与契约',short:'视听与契约',mark:'gear'},
  {id:'guide',name:'图例与操作',mark:'boot'},
  {id:'log',name:'远征档案',mark:'sample'},
  {id:'kit',name:'随身装备与图鉴',short:'装备图鉴',mark:'case'},
  {id:'system',name:'开发仪表与署名',short:'仪表与署名',mark:'circuit'},
] as const;
export type SettingsLeaf=typeof LEAVES[number]['id'];
export type SettingsLink='controls'|'survey-record'|'boons'|'armory'|'wardrobe'|'skills'|'guide'|'lab'|'filters'|'framing';
type Props={state:Snapshot;settings:Settings;touch:boolean;leaf:SettingsLeaf;select:(leaf:SettingsLeaf)=>void;
  change:<K extends keyof Settings>(key:K,value:Settings[K])=>void;open:(link:SettingsLink)=>void};

/** 页首取当前地区的实测图版。调节音量、勾选设置时复用已经印好的像素。 */
function RegionPrint({stage,footprints}:{stage:number;footprints:Snapshot['footprints']}){
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const view=chartView(stage,true,false),ctx=canvas.current?.getContext('2d');
    if(ctx)printChart(ctx,view,stage,true,[stage],footprints,'imprint');
  },[stage,footprints]);
  return <span className="location-print" aria-hidden="true"><canvas ref={canvas} width={384} height={216}/></span>;
}

/** 设置抽屉与实际设备、手册和图鉴共用入口。 */
function LinkKey({mark,name,run}:{mark:Mark;name:string;run:()=>void}){
  return <button className="field-link" type="button" onClick={run}><Stamp mark={mark}/><span>{name}</span><i aria-hidden="true">↗</i></button>;
}

/** 预览取当前弹仓与生命，开关即时控制与战场相同的文字标注。 */
function InstrumentPreview({state}:{state:Snapshot}){
  const gun=getGun(state.loadout,state.weapon);
  return <figure className="instrument-proof" aria-label="战斗 HUD 预览">
    <div className="proof-weapon"><PostalPrint weapon={gun}/></div>
    <figcaption><strong>{gun.name}</strong><div className="proof-health">
      <Stamp mark="heart"/><span className="hud-extra">生命</span><b>{state.hp}</b>
      <meter min={0} max={Math.max(1,state.maxHp)} value={state.hp} aria-label="生命"/>
    </div><div className="proof-ammo"><Stamp mark="primary"/><span className="hud-extra">弹仓</span>
      <b>{state.ammo} / {gun.capacity}</b></div></figcaption>
  </figure>;
}

/** 地表随身设置以地区图记为索引，翻页只切换内容，不改变角色或航程。 */
export function SurfaceSettings({state,settings,leaf,select,open,touch,change}:Props){
  const stage=state.stage,p=PROVINCES[stage],zone=ZONES[stage],base=useId();
  const tabList=useRef<HTMLElement>(null);
  const log=state.journey??restoreJourney(undefined,stage);
  const style={'--field-ink':'#'+p.light.toString(16).padStart(6,'0')} as CSSProperties;
  /** 键盘依目录顺序换页，读屏焦点随选中页移动。 */
  function turn(event:KeyboardEvent<HTMLButtonElement>,index:number):void{
    const direction=TAB_STEP[event.key];
    const next=event.key==='Home'?0:event.key==='End'?LEAVES.length-1:
      direction===undefined?-1:(index+direction+LEAVES.length)%LEAVES.length;
    if(next<0)return;
    event.preventDefault();select(LEAVES[next].id);tabList.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
  }
  return <div className="surface-settings" style={style}>
    <aside className="field-register">
      <button type="button" className="field-location" onClick={()=>open('survey-record')} aria-label={'查看地表远征图，'+zone.name}>
        <RegionPrint stage={stage} footprints={state.footprints}/>
        <span className="location-caption"><b>{zone.name}</b><small>{PHASE_NAME[p.phase]}相 · {p.wonder}</small></span>
        <span className="location-mark"><Stamp mark="chart"/></span>
      </button>
      <nav className="register-tabs" role="tablist" aria-label="设置分类" ref={tabList}>{LEAVES.map((item,i)=>
        <button key={item.id} id={base+item.id} type="button" role="tab" tabIndex={leaf===item.id?0:-1}
          aria-label={item.name} aria-selected={leaf===item.id} aria-controls={base+'page'} onKeyDown={e=>turn(e,i)} onClick={()=>select(item.id)}>
          <Stamp mark={item.mark}/>{'short' in item?<><span className="register-full">{item.name}</span><span className="register-short">{item.short}</span></>:<span>{item.name}</span>}
        </button>)}</nav>
    </aside>
    <section className="register-page" id={base+'page'} role="tabpanel" aria-labelledby={base+leaf} tabIndex={0}>
      {leaf==='display'&&<>
        <h3>战场仪表</h3><InstrumentPreview state={state}/>
        <div className="print-switches"><LabelSwitch/>
          <label>近景高清<input type="checkbox" checked={settings.closeDetail} onChange={e=>change('closeDetail',e.target.checked)}/></label>
          <label>像素抖动<input type="checkbox" checked={settings.dither} onChange={e=>change('dither',e.target.checked)}/></label>
        </div>
        <div className="register-links"><LinkKey mark="target" name="角色与镜头" run={()=>open('framing')}/>
          <LinkKey mark="sample" name="画面滤镜" run={()=>open('filters')}/></div>
      </>}
      {leaf==='tuning'&&<>
        <h3>随身调频机</h3>
        <label className="field-volume"><PostalPrint item="radio" small/><span>音量</span>
          <input type="range" aria-label="音量" min="0" max="1" step=".01" value={settings.volume} onChange={e=>change('volume',e.currentTarget.valueAsNumber)}/>
          <output>{Math.round(settings.volume*100)}%</output></label>
        <div className="register-dials">
          <TuningStrip title="游玩视角 · V" stops={VIEW_STOPS} value={settings.playView} onChange={view=>change('playView',view)}/>
          <TuningStrip title="全景宽度（像素）" stops={PIXEL_STOPS} value={settings.pixels} onChange={pixels=>change('pixels',pixels)}/>
          <TuningStrip title="场景色温" stops={PALETTE_STOPS} value={settings.palette} onChange={palette=>change('palette',palette)}/>
        </div>
        <div className="register-links"><LinkKey mark="target" name="角色与镜头" run={()=>open('framing')}/>
          <LinkKey mark="sample" name="画面滤镜" run={()=>open('filters')}/></div>
        <ContractTickets title="下轮远征契约" grade={settings.difficulty} onChange={grade=>change('difficulty',grade)}/>
      </>}
      {leaf==='guide'&&<>
        <h3>沿地表远征</h3><dl className="print-legend">
          <div><dt><i>▲</i>当前位置</dt><dd>{touch?'用左侧摇杆沿路行进，点地图键查看八区。':'用 WASD 或方向键沿地表行进，按 M 展开八区舆图。'}</dd></div>
          <div><dt><i>◇</i>已测地标</dt><dd>点地区放大，再选地标。回到现场后，沿指南针方向步行前往。</dd></div>
          <div><dt><i>⠿</i>环境作用区</dt><dd>{p.event}。{p.advice}</dd></div>
        </dl><p className="register-note">{touch?'走近维修阀、物资箱或调制台，点屏幕上的交互提示。':'走近维修阀、物资箱或调制台，按 F 交互。'}</p>
        <LinkKey mark="boot" name="战斗与操作手册" run={()=>open('controls')}/>
      </>}
      {leaf==='log'&&<>
        <h3>地表原料 <small>{state.materials.length} / {ZONES.length} 已封存</small></h3>
        <ul className="sample-ledger">{ZONES.map((area,i)=>{
          const sealed=state.materials.includes(area.specimen);
          if(!sealed&&!log.visited.includes(i))return null;
          return <li key={area.tag}><PostalPrint item={SPECIMENS[i]} small/><div><strong>{area.name} · {area.material}</strong>
            <p>{area.encounter.split('。')[0]}</p></div><em>{sealed?'已封存':'待回收'}</em></li>;
        })}</ul>
        <h4>现场记录</h4><p className="register-note">{state.title} · {timeLabel(state.seconds)} · 当前威胁 {state.remaining}</p>
        {state.ledger.last&&<p className="register-note">上轮击退 {state.ledger.last.kills} · 守卫 {state.ledger.last.guardians} · 已入账 {state.ledger.last.earned} DogsCoke</p>}
        <LinkKey mark="chart" name="地表地标与机关" run={()=>open('survey-record')}/>
      </>}
      {leaf==='kit'&&<>
        <h3>随身收纳</h3><div className="kit-keys">
          <LinkKey mark="primary" name="武器库" run={()=>open('armory')}/><LinkKey mark="cloth" name="换装" run={()=>open('wardrobe')}/>
          <LinkKey mark="circuit" name="技能回路" run={()=>open('skills')}/><LinkKey mark="sample" name="异物志" run={()=>open('guide')}/>
          {state.ledger.run&&<LinkKey mark="mail" name="本轮祝福" run={()=>open('boons')}/>}
        </div>
      </>}
      {leaf==='system'&&<>
        <h3>系统记录</h3><LinkKey mark="circuit" name="性能与战斗调试" run={()=>open('lab')}/>
        <h4>美术与字体署名</h4><p className="register-note">实景扫描来自 Christian Rochner / 3ds-scan，经过裁剪和色彩转换。 <a href="https://github.com/nvpro-samples/vk_gaussian_splatting/blob/main/docs/datasets.md" target="_blank" rel="noreferrer">素材来源</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></p>
        <p className="register-note">界面字形来自缝合像素字体。 <a href="https://github.com/TakWolf/fusion-pixel-font" target="_blank" rel="noreferrer">字体项目</a></p>
        <details className="register-license"><summary>字体许可全文</summary><pre>{fontLicense}</pre></details>
      </>}
    </section>
  </div>;
}
