import {createContext,useContext,type ReactNode} from 'react';
import {SITES,ROADS,visibleSite,passable,type TravelLog} from '../world/routes';
import {ZONES} from '../rules';

export const FieldPreferences=createContext({labels:false,change:(_value:boolean)=>{}});
const PIXELS={
  play:'M3 1h2v1h2v2h2v1h2v2h2v1h-2v2H9v1H7v2H5v1H3z',
  camp:'M6 1h2v2h2v2h2v2h2v2h-2v4H8V9H6v4H2V9H0V7h2V5h2V3h2z',
  mail:'M1 3h12v9H1zM3 5v1h2V5zm2 1v1h2V6zm2 1v1h1V7zm1-1v1h2V6zm2-1v1h1V5z',
  primary:'M1 4h10V3h2v3h-2v1H7v2H5v3H2V9h1V7H1z',
  special:'M1 5h3V3h2v1h2V2h2v2h2V3h2v7h-2V9h-2v2H8V9H6v1H4V8H1zM6 5v2h2V5zm4 0v2h2V5z',
  blade:'M11 1h2v3h-1v2h-2v2H8v1H6v1H5v1H4v2H2v-1H1v-1h2V9H2V7h2v1h1V6h2V4h2V2h2z',
  cloth:'M4 1h2v2h2V1h2v1h2v2h2v3h-3v6H3V7H0V4h2V2h2z',
  coke:'M5 1h4v2H8v2h1v2h1v5H9v1H5v-1H4V7h1V5h1V3H5zm1 7v2h2V8z',
  coin:'M4 1h6v1h2v2h1v6h-1v2h-2v1H4v-1H2v-2H1V4h1V2h2zm1 3v6h4V9H7V5h2V4z',
  clock:'M4 1h6v1h2v2h1v6h-1v2h-2v1H4v-1H2v-2H1V4h1V2h2zm2 2v5h4V6H8V3z',
  impact:'M6 0h2v4h2V2h2v3h-2v2h4v2h-4v2h2v2H9v-2H7v3H5v-4H3v2H1V9h2V7H0V5h4V3h2z',
  heart:'M2 2h3v1h1v1h2V3h1V2h3v1h1v5h-1v1h-1v1H9v2H8v1H6v-1H5v-2H3V9H2V8H1V3h1z',
  shield:'M6 0h2v1h3v1h2v5h-1v2h-2v2H8v2H6v-2H4V9H2V7H1V2h2V1h3zm0 3v6h2V3z',
  spring:'M4 1h7v2h1v1h1v3h-2V5h-1V4H5v1H3v2H1V5h1V3h2zm7 7h3v3h-1v1h-2v1H4v-1H2v-2H1V8h2v1h1v1h1v1h5v-1h1z',
  sample:'M3 1h8v2h-1v2h1v3h1v4h-1v1H3v-1H2V8h1V5h1V3H3zm2 2v3H4v2h6V6H9V3z',
  circuit:'M3 2h8v8H3z M5 4v4h4V4zm-4-1h2v1H1zm0 3h2v1H1zm0 3h2v1H1zm10-6h2v1h-2zm0 3h2v1h-2zm0 3h2v1h-2zM4 0h1v2H4zm3 0h1v2H7zm3 0h1v2h-1zM4 10h1v2H4zm3 0h1v2H7zm3 0h1v2h-1z',
  chart:'M1 3h2V2h3v1h3V2h3v9H9v1H6v-1H3v1H1z M3 5v5h2V5zm4 0v5h1V5zm3-1v5h1V4z',
  back:'M1 5h2V3h2V1h2v4h4v1h2v5h-2V8H7v4H5v-2H3V8H1z',
  door:'M2 1h8v2h2v9H8V4H4v8H2zm3 5h2v2H5z',
  lift:'M1 1h11v2h-1v9H2V3H1zm3 3v6h5V4z M5 6h1V5h1v1h1v1H7v1H6V7H5z',
  wrench:'M8 1h3L9 3v2h2l2-2v4l-2 2H8l-4 4H1v-3l5-5V3z',
  gear:'M5 1h3v2h2V2h2v3h1v3h-2v2h1v2H9v-1H8v2H5v-2H3v1H1V9h1V8H0V5h2V3h2v1h1zm0 4v3h3V5z',
  case:'M4 1h5v3h3v8H1V4h3zm1 2v1h3V3zm-2 4v1h7V7z',
  pause:'M3 2h3v10H3zm5 0h3v10H8z',
  sail:'M6 0h2v7h4v2H1V7h5zM5 2v4H1V5h2V3zM0 10h13l-2 2H3z',
  boot:'M3 1h5v5h1v2h3v2h1v2H2v-2H1V7h2z',
  lock:'M3 1h7v2h1v3h1v6H1V6h1V3h1zm2 2v3h4V3zm1 5v2h2V8z',
  drawer:'M1 1h11v11H1zm2 2v2h7V3zm0 4v3h7V7z',
  target:'M5 1h3v2H5zM1 5h2v3H1zm10 0h2v3h-2zM5 11h3v2H5zm0-6h3v3H5z'
} as const;
export type Mark=keyof typeof PIXELS;
/** 用整数网格绘制界面刻章，操作名称留在按钮的无障碍标签中。 */
export function Stamp({mark}:{mark:Mark}){
  return <svg className="field-stamp" viewBox="0 0 14 14" aria-hidden="true" shapeRendering="crispEdges"><path fill="currentColor" fillRule="evenodd" d={PIXELS[mark]}/></svg>;
}
/** 同一个显示选项用于战场仪表、装备铭牌和档案注释。 */
export function LabelSwitch(){
  const {labels,change}=useContext(FieldPreferences);
  return <label className="legend-switch"><input type="checkbox" checked={labels} onChange={e=>change(e.target.checked)}/> 显示名称与详细注释</label>;
}

/** 手册读取实际航程，只记录已测站点的材料和相邻路线。 */
export function FieldSettings({log,materials=[],children,deep=false}:{log?:TravelLog;materials?:readonly string[];children?:ReactNode;deep?:boolean}){
  return <div className="field-manual">
    <details><summary>显示与辅助</summary><LabelSwitch/></details>
    <details><summary>图例与操作</summary><p>奶蛙脚下的光圈标出所在站。点地标查看路线，再点一次通行。点当前站可查看分区或进站探索。暗色路段需先修通。</p>
      <p>方向键沿路行进，F 进站，空格折返。地图可用滚轮、双指或加减键缩放。区域内先接通维修线或解除警戒，再穿过前线去守卫战场。补给支路可以折返。</p>
      {deep&&<p>Shift 闪避，G 钩索，E 汽水，右键挥刀。触屏用左侧摇杆移动，点住敌人瞄准，点弹仓切换武器。</p>}{children}</details>
    {log&&<details><summary>远征档案 · 群岛</summary>{SITES.map((site,i)=>{
      if(!visibleSite(log,i)&&i!==7)return null;
      const zone=ZONES[i];
      return <article key={site.tag}><b>{site.name}</b> {zone?zone.material+' · '+(materials.includes(zone.specimen)?'已封存':'待回收'):'破冰船转运'}<p>{zone?.encounter.split('。')[0]}</p></article>;
    })}<p>{ROADS.filter(r=>r.a===log.at||r.b===log.at).map(r=>r.name+' · '+(passable(r,log)?'通行':'待修')).join(' ／ ')}</p></details>}
  </div>;
}
