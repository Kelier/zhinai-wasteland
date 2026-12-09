import {useState,type CSSProperties} from 'react';
import {PHASES,kickProfile,weaponPhase} from '../combat/ordnance';
import {HAND_FORMS} from '../combat/counterplay';
import {ARSENAL,STARTING_LOADOUT,type Loadout,type WeaponSpec} from './arsenal';
import {PostalPrint} from '../post/print';
import {weaponDesign} from './weaponDesign';
import {WeaponTrace} from './weaponTrace';
import {FittingRoom} from './fittingRoom';
import './interface.css';
import './rack.css';

const TABS=[
 {id:'primary',name:'主武器',hint:'09 件'}, {id:'special',name:'特种武器',hint:'09 件'},
 {id:'melee',name:'近战武器',hint:'12 件'}, {id:'wardrobe',name:'套装库',hint:'05 套'},
] as const;
type Slot=typeof TABS[number]['id'];
/** 同一柜台可检视动作、兑换并装配武器，也可以随时试穿远征服装。 */
export function WeaponArchive({record,rank=0,caps=0,station=false,choose}:{
 record?:Loadout;rank?:number;caps?:number;station?:boolean;choose?:(id:string)=>void;
}){
 const loadout=record??STARTING_LOADOUT,[slot,setSlot]=useState<Slot>('primary'),[selected,setSelected]=useState(loadout.primary);
 const list=ARSENAL.filter(w=>w.slot===slot);
 const item=list.find(w=>w.id===selected)??list[0];
 return <div className="armament-rack"><nav className="rack-tabs" aria-label="武器类别">{TABS.map(tab=><button key={tab.id} type="button"
  aria-pressed={tab.id===slot} onClick={()=>{setSlot(tab.id);if(tab.id!=='wardrobe')setSelected(loadout[tab.id]);}}><strong>{tab.name}</strong><small>{tab.hint}</small></button>)}</nav>
  {slot==='wardrobe'?<FittingRoom/>:<div className="rack-body"><div className="equipment-index rack-index" aria-label="武器名录">
   {list.map((w,i)=><button type="button" key={w.id} aria-pressed={item.id===w.id} onClick={()=>setSelected(w.id)}>
    <span className="rack-count">{String(i+1).padStart(2,'0')}</span><PostalPrint weapon={w} small/><span className="rack-names"><strong>{w.name}</strong><small>{weaponDesign(w.id).form}</small></span>
    {loadout[w.slot]===w.id&&<i title="已装配" aria-label="已装配">◆</i>}
   </button>)}
  </div><Specimen key={item.id} item={item} loadout={loadout} caps={caps} rank={rank} station={station} choose={choose}/></div>}
 </div>;
}
/** 大图使用实机模型的点云拓印，指标和操作沿用远征的装备规则。 */
function Specimen({item,loadout,caps,rank,station,choose}:{item:WeaponSpec;loadout:Loadout;caps:number;rank:number;station:boolean;choose?:(id:string)=>void}){
 const design=weaponDesign(item.id),phase=PHASES[weaponPhase(item)],melee=item.slot==='melee';
 const owned=loadout.owned.includes(item.id),equipped=loadout[item.slot]===item.id,canBuy=station&&rank>=item.rank&&caps>=item.price;
 const metric=melee?[['单击伤害',item.power],['触达',item.reach+' m'],['最多命中',item.cleave+' 名']]:
  [['每束伤害',item.damage],['射速',item.id==='tug'?'4.8–12.85 /s':item.rate+' /s'],['弹仓',item.capacity+' 发']];
 return <article className="rack-specimen" style={{'--weapon-ink':'#'+item.tint.toString(16).padStart(6,'0')} as CSSProperties}>
  <div className="rack-plate"><span>{design.form}</span><PostalPrint weapon={item}/><b>{String(ARSENAL.indexOf(item)+1).padStart(2,'0')} / 30</b></div>
  <div className="rack-caption"><div className="rack-meta"><span>{phase.name}相</span><b>{design.role}</b></div><h3>{item.name}</h3><p>{design.gesture}</p>
   <div className="rack-mechanics"><WeaponTrace item={item}/><div><strong>{melee?'闪避衍生技':'击发反馈'}</strong><b>{melee?HAND_FORMS[item.id].title:kickProfile(item.id).label}</b>
   <small>{melee?'闪避后接近战':'回正至一成用时 '+(Math.log(10)/kickProfile(item.id).recovery).toFixed(2)+' 秒'}</small></div></div>
   <dl>{metric.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
   <details><summary>查看完整效果</summary><p>{item.summary}</p></details>
   {choose?<div className="rack-equip"><button className="rack-action" type="button" disabled={equipped||!owned&&!canBuy} onClick={()=>choose(item.id)}>
    {equipped?'已装配':owned?'装配武器':station?'兑换并装配 · '+item.price+' 瓶盖':'到现场维修台兑换'}</button>
    {!owned&&station&&<small>{rank<item.rank?'清理 '+item.rank+' 个战区后开放':'余额 '+caps+' 瓶盖'}</small>}</div>:
    <div className="rack-availability">{owned?'已收录 · 远征中按 I 装配':'维修台兑换 · '+item.price+' 瓶盖'}</div>}
  </div>
 </article>;
}
export {SkillArchive} from './circuitArchive';
