import {Stamp,type Mark} from '../ui/fieldGuide';
import {ARC_GUIDE} from '../combat/circuitArc';
import {fieldRadius,FOOTPRINTS,scoreFor} from '../combat/circuitMotion';
import {useEffect,useState,type CSSProperties} from 'react';
import {getUpgrade,type UpgradeId} from '../rules';
import {PHASES} from '../combat/ordnance';
import {CIRCUIT_PHASE,FIELD_RECIPES,phaseLabel} from '../combat/reactions';
import {ACTIVE_SKILL_SLOTS,SKILLS,SKILL_FAMILIES,restoreSkills,type EffectId,type Skill,type SkillRecord,type Trigger} from './skills';
import {EFFECT_DESIGN,TRIGGER_MARKS,circuitTrigger,circuitValue} from './circuitDesign';
import './circuitArchive.css';

const REELS=import.meta.glob<string>('../assets/circuit-reels/*.webp',{eager:true,import:'default',query:'?url'});
const EFFECT_GLYPHS:Record<EffectId,string>={
 pressure:'M8 0h2v4H8zM2 3h2v2H2zm12 0h2v2h-2zM5 6h8v2H5zM3 8h2v3H3zm10 0h2v3h-2zM5 11h8v2H5zM0 13h3v2H0zm15 0h3v2h-3zM4 15h10v2H4z',
 conduit:'M9 0h6v2h-2v2h-2v2H9v1h5v2h-2v2h-2v2H8v2H6v2H4v-3h2v-3h2V9H3V7h2V5h2V3h2z',
 frost:'M8 0h2v4h2V2h2v2h-2v2h-2v2h3V6h2v2h3v2h-3v2h-2v-2h-3v2h2v2h2v2h-2v-2h-2v4H8v-4H6v2H4v-2h2v-2h2v-2H5v2H3v-2H0V8h3V6h2v2h3V6H6V4H4V2h2v2h2z',
 draw:'M3 1h3v3H3zM6 4h3v3H6zm3 3h3v2h3v5h-2v2h-2v2H5v-2H3v-4h3v2h2v1h2v-2h2v-3H9z',
 shield:'M2 2h5V0h4v2h5v9h-2v3h-2v2h-2v2H8v-2H6v-2H4v-3H2zm3 3v5h2v3h2V4H7v1z',
 repair:'M6 1h6v5h5v6h-5v5H6v-5H1V6h5z',
 overdrive:'M1 13h2V9h2V5h2V1h3v5H8v5H6v4H4v2H1zM9 14h2v-4h2V6h2V2h2v6h-2v5h-2v4H9z',
 stride:'M0 5h4v2H0zm2 4h5v2H2zm2 4h6v2H4zM7 2h4v2h2v2h2v2h2v3h-2v2h-2v2h-2v2H7v-3h2v-2h2v-2h2V8h-2V6H9V4H7z',
 reserve:'M1 8h1V5h2v3h1v7H1zm6-3h1V2h2v3h1v10H7zm6 2h1V4h2v3h1v8h-4zM0 16h18v2H0z',
 recycle:'M5 1h8v2h2v2h3v4h-6V5h1V4H5zM2 4h3v3H3v5H0V7h2zm14 6h2v4h-2v2h-3v2H6v-2H3v-3h5v2h4v-2h3v-3zM7 7h4v4H7z',
 reset:'M9 1v4H7v2H5v2h2v2h2v4H7v-2H5v-2H3V9H1V7h2V5h2V3h2V1zm8 2v4h-2v2h-2v1h2v2h2v4h-2v-2h-2v-2h-2v-2H9V8h2V6h2V4h2V3z',
};
const TRIGGER_ICONS:Record<Trigger,Mark>={hit:'primary',critical:'target',melee:'blade',kill:'impact',reload:'spring',dash:'boot',hurt:'shield',secure:'sample'};

/** 图形内轮廓描述实际结果；家族切换只改变触发印记。 */
function Glyph({effect}:{effect:EffectId}){
 return <svg className="fx-glyph" viewBox="-2 -2 22 22" aria-hidden="true" shapeRendering="crispEdges">
  <path d={EFFECT_GLYPHS[effect]} transform="translate(1 1)" fill="#0c1620"/><path d={EFFECT_GLYPHS[effect]} fill="currentColor"/></svg>;
}

const CUTS=[{id:'still',name:'全景'},{id:'start',name:'起手'},{id:'accent',name:'发力'},{id:'finish',name:'收势'}] as const;
type Cut=typeof CUTS[number]['id'];
const RESULT_CUES:Record<EffectId,string>={
 pressure:'两道压力锋先后向外推开',conduit:'折线电弧接到无遮挡的邻敌',frost:'冰脊沿地面长出，棱尖立起',
 draw:'双绞索钉住轻敌，回缆带近',shield:'护片从两侧围合',repair:'三股修复光向腹前回流',
 overdrive:'背阀交替排出两列热流',stride:'短尾迹从两侧脚跟掠过',reserve:'铜壳划出抛物线归仓',
 recycle:'内外供弹环反向旋转',reset:'三对折光从身后收回脚边',
};
/** 读取实机连续录制的全景片，或同一时刻补拍的角色近景。 */
function reel(skill:Skill,shot:Cut|'play'):string{
 return REELS['../assets/circuit-reels/'+skill.id+(shot==='play'?'':'-'+shot)+'.webp'];
}
/** 呈现真实俯视判定轮廓，画面上方是发动时的前方向。 */
function Footprint({skill}:{skill:Skill}){
 const coords=Array.from({length:65},(_,i)=>{
  const a=i*Math.PI/32,r=fieldRadius(skill.trigger,a)*4.6;
  return (24+Math.sin(a)*r).toFixed(1)+','+(24-Math.cos(a)*r).toFixed(1);
 }).join(' ');
 return <div className="fx-footprint"><svg viewBox="0 0 48 48" role="img" aria-label={'命中范围 · '+FOOTPRINTS[skill.trigger]}>
  <polygon points={coords} fill="currentColor" fillOpacity=".17" stroke="currentColor" strokeWidth="1.5"/>
  <path d="M24 27v-7m-2 2 2-3 2 3" fill="none" stroke="#f3ecd6" strokeWidth="1.4"/></svg><span>{FOOTPRINTS[skill.trigger]}</span></div>;
}
/** 切换动作阶段后可停留查看，也可与已固定的另一招并排观察同一阶段。 */
function Rehearsal({skill,reference,pin}:{skill:Skill;reference:Skill|null;pin:()=>void}){
 const [cut,setCut]=useState<Cut>('still'),[playing,setPlaying]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [take,setTake]=useState(0);
 useEffect(()=>{
   if(!playing)return;
   // 底片长 2.1 秒，每次结束后停半拍，方便辨认收招与下一次起手。
   const timer=window.setInterval(()=>setTake(n=>n+1),2600);
   return ()=>clearInterval(timer);
 },[playing]);
 const compare=reference&&reference.id!==skill.id?reference:null;

 const shots=compare?[reference!,skill]:[skill];
 return <div className="fx-film">
  <div className={'fx-frames'+(compare?' fx-twins':'')}>{shots.map(s=><figure key={s.id}>
   <img key={playing?take:'still'} src={reel(s,playing?'play':cut)} alt={s.name+' · '+(playing?'连续动作':CUTS.find(c=>c.id===cut)!.name)}/>
   {compare&&<figcaption>{s.name}<small>{scoreFor(s).name}</small></figcaption>}
  </figure>)}
  <button className="film-toggle quiet-only" type="button" aria-label={playing?'暂停动作':'试放动作'} title={playing?'暂停动作':'试放动作'} onClick={()=>setPlaying(!playing)}><Stamp mark={playing?'pause':'play'}/></button></div>
  <details className="field-folder"><summary>动作分镜与对照</summary><div className="fx-edit"><div className="fx-cuts" role="group" aria-label="动作分镜">{CUTS.map(c=><button type="button" key={c.id}
   aria-pressed={!playing&&cut===c.id} onClick={()=>{setCut(c.id);setPlaying(false);}}>{c.name}</button>)}</div>
   <button type="button" className="fx-play" aria-pressed={playing} onClick={()=>setPlaying(!playing)}>{playing?'■ 停止':'▶ 试放'}</button></div>
  <div className="fx-pin"><span>动作时长　{scoreFor(skill).length.toFixed(2)} 秒</span><button type="button" onClick={pin} aria-pressed={Boolean(reference)}>
   {reference?'取消对照':'固定作对照'}</button></div>
  {reference&&!compare&&<small className="fx-pinhint">再选一项技能，可并排查看同一动作阶段。</small>}</details>
 </div>;
}

/** 以效果形状检索八条线路，查看出招、应用数值和装备状态。 */
export function SkillArchive({record,installed=[],choose,underwater=false}:{record?:SkillRecord;installed?:readonly UpgradeId[];choose?:(id:string)=>void;underwater?:boolean}){
 const data=record??restoreSkills(),[family,setFamily]=useState<Trigger>('hit'),[effect,setEffect]=useState<EffectId>('pressure');
 const [pinned,setPinned]=useState<Skill|null>(null);
 const entries=SKILLS.filter(s=>s.trigger===family),skill=entries.find(s=>s.effect===effect)!;
 const design=EFFECT_DESIGN[effect],active=data.active.includes(skill.id),learned=data.known.includes(skill.id),phase=CIRCUIT_PHASE[effect];
 const similar=SKILLS.filter(s=>s.id!==skill.id&&data.active.includes(s.id)&&s.effect===effect);
 const deepReset=underwater&&effect==='reset';
 return <div className="fx-book" style={{'--effect':design.color} as CSSProperties}>
  <nav aria-label="技能回路类别">{SKILL_FAMILIES.map(f=><button key={f.id} title={f.name} type="button" aria-label={f.name} aria-pressed={family===f.id} onClick={()=>setFamily(f.id)}><Stamp mark={TRIGGER_ICONS[f.id]}/><span>{f.name}</span></button>)}</nav>
  <div className="fx-workbench"><div className="fx-index" aria-label="回路节点">{entries.map(s=>{
    const art=EFFECT_DESIGN[s.effect];
    return <button key={s.id} type="button" aria-label={s.name} title={s.name+' · '+(data.active.includes(s.id)?'已接通':data.known.includes(s.id)?'已研究':s.cost+' 点')} data-linked={data.active.includes(s.id)} aria-pressed={s.id===skill.id} onClick={()=>setEffect(s.effect)} style={{'--stamp':art.color} as CSSProperties}><Glyph effect={s.effect}/><i className="socket-led quiet-only" aria-hidden="true"/><span><b>{s.name}</b><small className="hud-extra">{art.label} <em>·</em> {data.active.includes(s.id)?'已接通':data.known.includes(s.id)?'已研究':s.cost+' 点'}</small></span></button>;
  })}</div>
  <article className="fx-detail"><header><Glyph effect={effect}/><div><small className="hud-extra">{TRIGGER_MARKS[family]}　/　{design.target}</small><h3>{skill.name}</h3></div></header>
  <Rehearsal key={skill.id} skill={skill} reference={pinned} pin={()=>setPinned(pinned?null:skill)}/>
  <div className="fx-move"><div><small>{circuitTrigger(skill)}</small><b>{effect==='conduit'&&ARC_GUIDE[family]||RESULT_CUES[effect]}</b>{similar.length>0&&<small>已接通同类效果　{similar.map(s=>s.name+'（'+circuitTrigger(s)+'）').join('、')}</small>}</div>
   {(effect==='pressure'||effect==='frost')&&<Footprint skill={skill}/>}</div><p className="hud-extra">{deepReset?'回闪脉冲补回当前耐力，可用于下一次闪避。':design.summary}</p>
  <dl><div><dt className="hud-extra">生效数值</dt><dd>{circuitValue(skill,underwater)}</dd></div><div><dt>冷却</dt><dd>{skill.cooldown?skill.cooldown+' 秒':'每次回收'}</dd></div></dl>
  {phase&&<p className="fx-phase hud-extra"><b>{PHASES[phase].name}相</b> 距地脉 3.45 米内触发，可注入此元素。</p>}
  <footer>{choose?<><button type="button" className="button primary" disabled={(!learned&&data.credits<skill.cost)||(learned&&!active&&data.active.length>=ACTIVE_SKILL_SLOTS)} onClick={()=>choose(skill.id)}>{active?'断开回路':learned?'接通回路':'研究技能 · '+skill.cost+' 点'}</button><small>{data.credits} 点可用 · 已接通 {data.active.length} / {ACTIVE_SKILL_SLOTS}</small></>:<small className="hud-extra">封存原料获得研究点。远征中按 N 接通，最多同时装备三项。</small>}</footer>
  </article></div>
  <details className="hardware-record phase-recipes hud-extra"><summary>地脉配方 · 两相与三相</summary><p>在两相反应后五秒内接入第三相可引爆。地脉随后回流十秒。</p><ul>{FIELD_RECIPES.map(recipe=><li key={recipe.name}><b>{phaseLabel(recipe.phases)} · {recipe.name}</b><span>{recipe.radius} m / 中心 {recipe.damage} 伤害</span></li>)}</ul></details>
  {installed.length>0&&<details className="hardware-record hud-extra"><summary>任务芯片 · {installed.length} 项已安装</summary><ul>{installed.map(id=>{const chip=getUpgrade(id);return <li key={id}><b>{chip.name}</b><span>{chip.metric}</span></li>;})}</ul></details>}
 </div>;
}
