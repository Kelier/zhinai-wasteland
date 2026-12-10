import {AttackMap} from './attackPlot';
import {useState,type CSSProperties} from 'react';
import {ZONES} from '../rules';
import {COLONIES,moveHint} from './fieldGuide';
import {windupSeconds} from './choreography';
import {surfaceBeats} from './atlasPlans';
import surfaceArt from '../assets/field-plates.webp?url';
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

const TWO=(n:number)=>String(n).padStart(2,'0');

/** 图版只有一份图像语义，缩略索引通过按钮名称供键盘和读屏查找。 */
function plateStyle(index:number,focus?:readonly number[]):CSSProperties{
 const columns=4,rows=8;
 const zoom=focus?2.7:1;
 // 以每张图版自己的裁切框为边界，放大边缘特征时也不会漏出邻页。
 const position=(slot:number,count:number,percent:number)=>100*(slot*zoom+Math.min(zoom-1,Math.max(0,percent/100*zoom-.5)))/(count*zoom-1);
 return {backgroundImage:'url('+surfaceArt+')',backgroundSize:columns*zoom*100+'% '+rows*zoom*100+'%',backgroundPosition:position(index%columns,columns,focus?.[0]??50)+'% '+position(Math.floor(index/columns),rows,focus?.[1]??50)+'%'};
}

/** 按地表站点、职责与攻击节拍索引三十二份生态图版。 */
export function ThreatArchive({initial=0}:{initial?:number}){
 const [station,setStation]=useState(initial),[role,setRole]=useState(3),[tier,setTier]=useState(0);
 const [magnified,setMagnified]=useState('');
 const plateKey=station+'-'+role,enlarged=magnified===plateKey;
 const col=COLONIES[station],spec=col.species[role],name=spec.name,zone=ZONES[station];
 const artIndex=station*4+role;
 const moves=spec.moves.map((m,i)=>({name:m.name,hint:moveHint(m),time:windupSeconds(i,spec.rank).toFixed(2)}));
 const feature=DETAILS[station][role];
 const focus=FOCUS_POINTS[station][role];
 const move=moves[tier],beats=surfaceBeats(spec,tier);
 return <div className="fauna" style={{'--signal':'#'+col.signal.toString(16).padStart(6,'0')} as CSSProperties}>
  <nav className="fauna-sites" aria-label="按站点查找异物">{ZONES.map((z,i)=><button type="button" key={z.tag} aria-label={z.name} title={z.name} aria-pressed={station===i} onClick={()=>{setStation(i);setTier(0);}}><i style={plateStyle(i*4+3)} aria-hidden="true"/><span>{z.name}</span></button>)}</nav>
  <div className="plate-spread"><div className="plate-artpage"><figure>
   <div className="plate-window"><div key={artIndex} className="fauna-portrait" style={plateStyle(artIndex,enlarged?focus:undefined)} role="img" aria-label={name+(enlarged?'的局部放大图':'的像素生态图版')}>
   <span className="plate-catalog hud-extra">FIG. {TWO(artIndex+1)} <i>/ 32</i></span></div><button className="plate-zoom" type="button" title={enlarged?'查看全貌':'查看局部'} aria-label={enlarged?'查看全貌':'查看局部'} aria-pressed={enlarged} onClick={()=>setMagnified(enlarged?'':plateKey)}>{enlarged?'−':'＋'}</button></div>
   <figcaption><span>{zone.name+' · '+col.name}</span><b className="hud-extra">{DETAILS[station][role]}</b></figcaption></figure>
   <div className="plate-roles" aria-label="战场职责">{ROLES.map((r,i)=><button type="button" key={r} aria-label={r} aria-pressed={role===i} title={col.species[i].name} onClick={()=>{setRole(i);setTier(0);}}><i style={plateStyle(station*4+i)}/><span className={role===i?'':'hud-extra'}>{r}</span></button>)}</div>
  </div><article className="plate-notes"><div className="plate-heading"><small className="hud-extra">{ROLES[role]+'物种'}　/　{zone.tag}</small><h3>{name}</h3></div>
   <ol aria-label="招式">{moves.map((m,i)=><li key={i}><button type="button" aria-label={m.name} title={m.name} aria-pressed={tier===i} onClick={()=>setTier(i)}><i className="move-pips" aria-hidden="true">{'◆'.repeat(i+1)}</i><span className="hud-extra">{TIERS[i]}</span><b className={tier===i?'':'hud-extra'}>{m.name}</b></button></li>)}</ol>
   <div className="plate-reading"><div className="plate-time"><b className="hud-extra">预警落区</b><span>起手 {move.time} s</span></div>
   <AttackMap key={[artIndex,tier].join('-')} beats={beats}/><p>{move.hint}</p></div>
   <details className="field-folder hud-extra"><summary>局部与生态手记</summary><div className="plate-inset"><div className="plate-loupe" aria-hidden="true"><i style={{...plateStyle(artIndex),left:(50-focus[0]*2.7)+'%',top:(50-focus[1]*2.7)+'%'}}/></div><div><small>局部观察　×2.7</small><b>{feature}</b><p>{SPECIMEN_NOTES[station][role]}</p></div></div>
  <aside className="plate-memo"><b>现场手记</b><p>{col.tell}</p></aside></details></article></div>
 </div>;
}
