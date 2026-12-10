import {Stamp,type Mark} from '../ui/fieldGuide';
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
 {id:'primary',name:'主武器',mark:'primary'}, {id:'special',name:'特种武器',mark:'special'},
 {id:'melee',name:'近战武器',mark:'blade'}, {id:'wardrobe',name:'套装库',mark:'cloth'},
] as const;
type Slot=typeof TABS[number]['id'];
/** 同一柜台可检视动作、兑换并装配武器，也可以随时试穿远征服装。 */
export function WeaponArchive({record,rank=0,caps=0,station=false,bench,choose}:{
 record?:Loadout;bench?:string;rank?:number;caps?:number;station?:boolean;choose?:(id:string)=>void;
}){
 const loadout=record??STARTING_LOADOUT,[slot,setSlot]=useState<Slot>('primary'),[selected,setSelected]=useState(loadout.primary);
 const list=ARSENAL.filter(w=>w.slot===slot);
 const item=list.find(w=>w.id===selected)??list[0];
 return <div className="armament-rack"><p className="rack-context">{station?'现场兑换 · '+caps+' 瓶盖　/　已封存 '+rank+' 份原料':choose?'本轮装配 · 选择已拥有的武器换入槽位。':'营地图鉴 · 远征中可在补给区维修台兑换，或通过兵装签获得。'}</p><nav className="rack-tabs" aria-label="武器类别">{TABS.map(tab=><button key={tab.id} type="button"
  aria-label={tab.name} title={tab.name} aria-pressed={tab.id===slot} onClick={()=>{setSlot(tab.id);if(tab.id!=='wardrobe')setSelected(loadout[tab.id]);}}><Stamp mark={tab.mark}/><strong>{tab.name}</strong></button>)}</nav>
  {slot==='wardrobe'?<FittingRoom/>:<div className="rack-body"><div className="equipment-index rack-index" aria-label="武器名录">
   {list.map(w=><button type="button" key={w.id} aria-label={w.name} title={w.name} aria-pressed={item.id===w.id} onClick={()=>setSelected(w.id)}>
    <PostalPrint weapon={w} small/><span className="rack-names hud-extra"><strong>{w.name}</strong><small>{weaponDesign(w.id).form}</small></span>
    {loadout[w.slot]===w.id&&<i title="已装配" aria-label="已装配">◆</i>}
   </button>)}
  </div><Specimen key={item.id} item={item} loadout={loadout} bench={bench} caps={caps} rank={rank} station={station} choose={choose}/></div>}
 </div>;
}
/** 大图使用实机模型的点云拓印，指标和操作沿用远征的装备规则。 */
function Specimen({item,loadout,caps,rank,station,bench,choose}:{bench?:string;item:WeaponSpec;loadout:Loadout;caps:number;rank:number;station:boolean;choose?:(id:string)=>void}){
 const design=weaponDesign(item.id),phase=PHASES[weaponPhase(item)],melee=item.slot==='melee';
 const owned=loadout.owned.includes(item.id),equipped=loadout[item.slot]===item.id,canBuy=station&&rank>=item.rank&&caps>=item.price;
 const unlockHint=owned?'':[
   !station&&('前往'+(bench??'本站补给区')+'，在中央箱旁领取补给，再交互一次打开维修台。'),
   item.rank>0&&('已封存原料 '+rank+' / '+item.rank+' 份'),station&&('持有 '+caps+' 瓶盖'),
   '也可签收对应兵装签，直接装备。'
 ].filter(Boolean).join('　');
 const statMarks:readonly Mark[]=melee?['impact','blade','target']:['impact','clock','primary'];
 const metric=melee?[['基础威力',item.power],['基础触达',item.reach+' m'],['最多命中',item.cleave+' 名']]:
  [['每束伤害',item.damage],['射速',item.id==='tug'?'4.8–12.85 /s':item.rate+' /s'],['弹仓',item.capacity+' 发']];
 return <article className="rack-specimen" style={{'--weapon-ink':'#'+item.tint.toString(16).padStart(6,'0')} as CSSProperties}>
  <div className="rack-plate"><span className="hud-extra">{design.form}</span><PostalPrint weapon={item}/></div>
  <div className="rack-caption"><div className="rack-meta"><span>{phase.name}相</span><b className="hud-extra">{design.role}</b></div><h3>{item.name}</h3>
   <div className="rack-mechanics"><WeaponTrace key={item.id} item={item}/><div className="hud-extra"><strong>{melee?'闪避衍生技':'击发反馈'}</strong><b>{melee?HAND_FORMS[item.id].title:kickProfile(item.id).label}</b>
   <small>{melee?'闪避后接近战':'回正至一成用时 '+(Math.log(10)/kickProfile(item.id).recovery).toFixed(2)+' 秒'}</small></div></div>
   <dl>{metric.map(([k,v],i)=><div key={k} title={k+' '+v} aria-label={k+' '+v}><dt><Stamp mark={statMarks[i]}/><span className="hud-extra">{k}</span></dt><dd>{v}</dd></div>)}</dl>
   <details className="hud-extra"><summary>查看完整效果</summary><p>{design.gesture}</p><p>{item.summary}</p></details>
   {choose?<div className="rack-equip"><button className="rack-action" type="button" disabled={equipped||!owned&&!canBuy} onClick={()=>choose(item.id)}>
    {equipped?'已装配':owned?'装配武器':station?'兑换并装配 · '+item.price+' 瓶盖':'到现场维修台兑换'}</button>
    {!owned&&<small>{unlockHint}</small>}</div>:
    <div className="rack-availability">{owned?'本轮已拥有 · 远征中暂停可装配':'维修台兑换 · '+item.price+' 瓶盖'}{!owned&&<p>{unlockHint}</p>}</div>}
  </div>
 </article>;
}
export {SkillArchive} from './circuitArchive';
