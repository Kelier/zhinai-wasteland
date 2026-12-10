import {DeckMap} from '../decks/cutaway';
import {AttackMap} from './attackPlot';
import {MACHINES} from '../decks/machinery';
import {machinePrint} from '../island/miniature';
import {useMemo,useState,type CSSProperties} from 'react';
import {THEMES,makeDeck,type BossMove} from '../decks/layout';
import {OVERPRESSURES} from '../decks/overpressure';
import {BOSS_TELLS} from '../decks/colossus';
import {ZONES} from '../rules';
import {COLONIES,PATTERN_HINT,moveHint} from './fieldGuide';
import {windupSeconds} from './choreography';
import {surfaceBeats,shaftBeats} from './atlasPlans';
import surfaceArt from '../assets/field-plates.webp?url';
import deepArt from '../assets/deep-plates.webp?url';
import './archive.css';

const ROLES=['巡行','游击','重装','守卫'] as const;
const TIERS=['普攻','特殊','绝招'] as const;
const DETAILS=[
 ['盐壳与剪钳','浮鳍与尾针','背负叠舷板','桅帆与双钳'],
 ['铆接潜盔','双侧引航灯','压舱护板','吊架与潜钟'],
 ['芦管鳃囊','层叠伞瓣','叉形背根','七孔肺冠'],
 ['涉水长喙','层叠铜羽','兜水喉囊','测风翼架'],
 ['折页书脊','双瓣纸翼','三层柜屉','悬挂记分板'],
 ['钻头与炉节','三片炭翼','玄武背瓦','炉颚与双烟筒'],
 ['走轮与检票钳','横梁双灯','分雪铲齿','拖车与汽笛'],
 ['错层冰棱','偏振镜翼','冷柜侧轨','八面镜冠'],
] as const;
// 对应图版中的真实机构；裁切中心以单张图版的百分比记录。
const SPECIMEN_NOTES=[
 ['眼柄伸出壳沿，两只短剪钳朝前。','两侧扁鳍外伸，长尾针越过壳后。','叠起的舷板由两道撑杆托住，盖过背壳。','残帆挂在壳背横桁上，帆下的双钳可独立开合。'],
 ['格栅封住圆盔观察窗，只透出一线舷灯。','两侧引航灯伸出浮环，隔雾仍可辨认。','双肩并列厚舱板，正面各有三道泄压槽。','吊钟悬在两根立柱之间，钟口比钟身宽一圈。'],
 ['芦管从鼓起的鳃囊间伸出。','伞缘遮住下垂的孢囊，展开时轮廓最宽。','背根在顶部分杈，节间长着扁平菌片。','背上七只肺囊围成一圈，中孔对准落点。'],
 ['尖喙沿头部伸出，合翼时仍能辨认。','层叠铜羽从翼根向后错开。','喙下兜囊隆起，囊口有一圈硬边。','主翼外另有迎风支架，翼端展开后轮廓变宽。'],
 ['两侧薄页以书脊为轴成对翻开。','复写纸翼逐层错开，边缘叠出三层薄影。','柜面分成三屉，每屉前方都有一条拉手。','支杆托起记分板，板面的一道刻痕仍然发亮。'],
 ['前端钻口窄而长，发亮节缝藏在体侧。','三片薄翼绕炭灯错开，外缘最薄。','窑瓦从两侧斜向覆合，瓦隙露出热光。','双排炉齿伸出窑口，两根烟筒顶端亮着余火。'],
 ['走轮紧贴地面，检票机身悬在轮轴上。','一对信号灯分居横梁两头。','车头铲面向两侧分开，下沿有成排尖齿。','车头竖起粗汽笛，后方有独立的带轮拖车。'],
 ['不同朝向的冰面共同包住发光核心。','两片偏振镜翼向外倾斜，侧面薄如纸。','冷柜两侧立轨在顶端相连，前沿可见灯缝。','八枚棱镜围住核心，在镜冠内沿留下八点反光。'],
] as const;
const FOCUS_POINTS=[
 [[38,57],[64,49],[57,40],[57,28]],[[49,39],[61,45],[62,46],[49,31]],[[47,40],[49,41],[59,37],[53,35]],[[47,49],[58,47],[43,53],[54,39]],
 [[47,50],[58,43],[51,49],[52,31]],[[39,53],[58,45],[59,48],[50,48]],[[49,62],[50,34],[42,58],[51,36]],[[48,48],[60,44],[60,49],[51,36]],
] as const;

const DEEP_HINT:Record<BossMove,string>={wave:'锁点出现圆圈后移出外缘。',leap:'跃击锁定脚下位置，横移避开落区。',cross:'五个落点排成十字，斜向空隙移动。',summon:'两束短弹之间留缝；场内护卫较少时会补入一名维护机。',fan:'从相邻两束弹道的空隙穿过。',spiral:'环形弹幕错角放出，沿弹隙移动。'};
const TWO=(n:number)=>String(n).padStart(2,'0');

/** 图版只有一份图像语义，缩略索引通过按钮名称供键盘和读屏查找。 */
function plateStyle(index:number,deep:boolean,focus?:readonly number[]):CSSProperties{
 const columns=deep?3:4,rows=deep?6:8;
 const zoom=focus?2.7:1;
 // 以每张图版自己的裁切框为边界，放大边缘特征时也不会漏出邻页。
 const position=(slot:number,count:number,percent:number)=>100*(slot*zoom+Math.min(zoom-1,Math.max(0,percent/100*zoom-.5)))/(count*zoom-1);
 return {backgroundImage:'url('+(deep?deepArt:surfaceArt)+')',backgroundSize:columns*zoom*100+'% '+rows*zoom*100+'%',backgroundPosition:position(index%columns,columns,focus?.[0]??50)+'% '+position(Math.floor(index/columns),rows,focus?.[1]??50)+'%'};
}

/** 八站的三十二份图版和十八层巨像共用同一套站点、索引、预警读图交互。 */
export function ThreatArchive({initial=0,deep}:{initial?:number;deep?:number}){
 const [station,setStation]=useState(initial),[role,setRole]=useState(3),[depth,setDepth]=useState(deep!==undefined),[deck,setDeck]=useState(deep??0),[tier,setTier]=useState(0);
 const [magnified,setMagnified]=useState(''),[section,setSection]=useState(false);
 // 展览用固定种子可看完整相邻关系。独立生成，不读取玩家正探索的未知房间。
 const study=useMemo(()=>{
   const plan=makeDeck(0x57adc,deck);
   return {well:plan.well,index:deck,title:plan.theme.title,room:-1,key:false,rooms:plan.rooms.map(r=>({...r,phase:'metal' as const,variant:r.props%3,links:[...r.exits.values()],seen:true}))};
 },[deck]);
 const plateKey=depth?'deep-'+deck:station+'-'+role;
 const enlarged=magnified===plateKey;
 const col=COLONIES[station],spec=col.species[role],theme=THEMES[deck],ult=OVERPRESSURES[deck];
 const artIndex=depth?deck:station*4+role,zone=ZONES[station],name=depth?theme.colossus:spec.name;
 const moves=depth?[{name:MACHINES[deck].shot,hint:MACHINES[deck].hint,time:'0.86'},{name:BOSS_TELLS[theme.patterns[1]],hint:DEEP_HINT[theme.patterns[1]],time:'0.74–0.85'},{name:ult.name,hint:PATTERN_HINT[ult.opening]+'。第二段'+PATTERN_HINT[ult.answer]+'。',time:'1.36'}]:
 spec.moves.map((m,i)=>({name:m.name,hint:moveHint(m),time:windupSeconds(i,spec.rank).toFixed(2)}));
 const feature=depth?MACHINES[deck].feature:DETAILS[station][role];
 const focus=depth?[50,32]:FOCUS_POINTS[station][role];
 const move=moves[tier],beats=depth?shaftBeats(theme,tier):surfaceBeats(spec,tier);
 return <div className="fauna" style={{'--signal':'#'+(depth?theme.light:col.signal).toString(16).padStart(6,'0')} as CSSProperties}>
  <div className="plate-shelves">{['地表 · 八站','深井 · 十八层'].map((t,i)=><button type="button" key={t} aria-pressed={depth===(i===1)} onClick={()=>{setDepth(i===1);setTier(0);}}>{t}</button>)}</div>
  {depth?<nav className="floor-drawer" aria-label="深井舱层">{THEMES.map((t,i)=><button key={t.title} type="button" aria-label={TWO(i+1)+' '+t.title} title={t.title} aria-pressed={deck===i} onClick={()=>{setDeck(i);setTier(0);}}><img width="34" height="30" alt="" src={machinePrint(i)}/><span><small>{TWO(i+1)}</small><b className={deck===i?'':'hud-extra'}>{t.title}</b></span></button>)}</nav>:
  <nav className="fauna-sites" aria-label="按站点查找异物">{ZONES.map((z,i)=><button type="button" key={z.tag} aria-label={z.name} title={z.name} aria-pressed={station===i} onClick={()=>{setStation(i);setTier(0);}}><i style={plateStyle(i*4+3,false)} aria-hidden="true"/><span>{z.name}</span></button>)}</nav>}
  <div className="plate-spread"><div className="plate-artpage"><figure>
   {depth&&<div className="plate-shelves study-tabs"><button type="button" aria-pressed={!section} onClick={()=>setSection(false)}>巨像图版</button><button type="button" aria-pressed={section} onClick={()=>setSection(true)}>箱庭剖面</button></div>}
   {depth&&section?<div className="shaft-study"><DeckMap key={deck} state={study} expanded/></div>:   <div className="plate-window"><div className="fauna-portrait" style={plateStyle(artIndex,depth,enlarged?focus:undefined)} role="img" aria-label={name+(enlarged?'的局部放大图':'的像素生态图版')}>
   <span className="plate-catalog hud-extra">FIG. {TWO(artIndex+1)} <i>/ {depth?'18':'32'}</i></span></div><button className="plate-zoom" type="button" title={enlarged?'查看全貌':'查看局部'} aria-label={enlarged?'查看全貌':'查看局部'} aria-pressed={enlarged} onClick={()=>setMagnified(enlarged?'':plateKey)}>{enlarged?'−':'＋'}</button></div>}
   <figcaption><span>{depth?'深井 · '+theme.title:zone.name+' · '+col.name}</span><b className="hud-extra">{depth?(section?'测绘样本 · '+study.rooms.length+' 间':theme.colossus):DETAILS[station][role]}</b></figcaption></figure>
   {!depth&&<div className="plate-roles" aria-label="战场职责">{ROLES.map((r,i)=><button type="button" key={r} aria-label={r} aria-pressed={role===i} title={col.species[i].name} onClick={()=>{setRole(i);setTier(0);}}><i style={plateStyle(station*4+i,false)}/><span className={role===i?'':'hud-extra'}>{r}</span></button>)}</div>}
  </div><article className="plate-notes"><div className="plate-heading"><small className="hud-extra">{depth?'深井巨像':ROLES[role]+'物种'}　/　{depth?'DEEP SHAFT':zone.tag}</small><h3>{name}</h3></div>
   <ol aria-label="招式">{moves.map((m,i)=><li key={i}><button type="button" aria-label={m.name} title={m.name} aria-pressed={tier===i} onClick={()=>setTier(i)}><i className="move-pips" aria-hidden="true">{'◆'.repeat(i+1)}</i><span className="hud-extra">{depth?['轮换一','轮换二','过压'][i]:TIERS[i]}</span><b className={tier===i?'':'hud-extra'}>{m.name}</b></button></li>)}</ol>
   <div className="plate-reading"><div className="plate-time"><b className="hud-extra">预警落区</b><span>起手 {move.time} s</span></div>
   <AttackMap key={[depth,artIndex,tier].join('-')} beats={beats}/><p>{move.hint}</p></div>
   <details className="field-folder hud-extra"><summary>局部与生态手记</summary><div className="plate-inset"><div className="plate-loupe" aria-hidden="true"><i style={{...plateStyle(artIndex,depth),left:(50-focus[0]*2.7)+'%',top:(50-focus[1]*2.7)+'%'}}/></div><div><small>局部观察　×2.7</small><b>{feature}</b><p>{depth?theme.description:SPECIMEN_NOTES[station][role]}</p></div></div>
  <aside className="plate-memo"><b>{depth?'过压条件':'现场手记'}</b><p>{depth?'生命低于 31% 后，每第三次行动触发双段绝招。第二段会偏离首轮锁点。':col.tell}</p></aside></details></article></div>
 </div>;
}
