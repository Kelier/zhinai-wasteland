import type {ReactNode} from 'react';
import {Stamp,type Mark} from './fieldGuide';
import {PostalPrint} from '../post/print';

/** 共用像素操作键；短标题只留给当前的主要操作与容易混淆的去向。 */
export function DockKey({mark,label,short,run,primary=false}:{mark:Mark;label:string;short?:string;run:()=>void;primary?:boolean}){
  return <button type="button" className="dock-key" data-primary={primary} title={label} aria-label={label} onClick={run}>
    <Stamp mark={mark}/>{short?<span>{short}</span>:<span className="hud-extra">{label}</span>}</button>;
}

/** 继续、领取、调节和返航都在同一台调度器上；没有可领取的奖励时不占位置。 */
export function PauseDock({resume,resumeLabel,settings,leave,leaveLabel,shore,reward,armory}:{resume:()=>void;resumeLabel:string;settings:()=>void;leave:()=>void;leaveLabel:string;shore?:()=>void;armory?:()=>void;reward?:()=>void}){
  return <div className="pause-instrument">
    <div className="pause-dial" aria-hidden="true"><PostalPrint item="radio"/></div>
    <div className="action-dock">
      <DockKey mark="play" label={resumeLabel} short="继续" run={resume} primary/>
      {armory&&<DockKey mark="primary" label="武器库" short="武器库" run={armory}/>}
      {reward&&<DockKey mark="mail" label="拆开待签" run={reward}/>}
      <DockKey mark="gear" label="设置" run={settings}/>
      {shore&&<DockKey mark="sail" label="返回地表营地" short="地表" run={shore}/>}
      <DockKey mark={leaveLabel==='返回扫描台'?'lift':'camp'} label={leaveLabel} short={leaveLabel==='返回扫描台'?'扫描台':shore?'标题':undefined} run={leave}/>
    </div>
  </div>;
}

/** 结果用损坏或点亮的能源瓶与实际到账数字表达，风险文字保留在回执上。 */
export function FieldReceipt({success,children}:{success:boolean;children:ReactNode}){
  return <div className="field-receipt" data-success={success}>
    <div className="receipt-print"><PostalPrint item={success?'cola':'broken'}/></div>
    <div className="receipt-data">{children}</div>
  </div>;
}

/** 金额与统计均带可朗读的完整单位。 */
export function Reading({mark,label,value}:{mark:Mark;label:string;value:string|number}){
  return <span className="instrument-reading" aria-label={label+' '+value} title={label+' '+value}>
    <Stamp mark={mark}/><b>{value}</b><small className="hud-extra">{label}</small></span>;
}
