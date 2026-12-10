import {useEffect,useRef,useState,type MouseEvent as ReactMouse, type PointerEvent as ReactPointer} from 'react';
import {OutfitPortrait} from '../loadout/outfitPortrait';
import type {OutfitId} from '../loadout/wardrobe';
import {bindBattlePointers} from './battlePointers';
import {HandheldInput,type TouchAction} from './handheld';

/** 优先使用主指针类型，混合设备在实际触屏和鼠标之间即时切换。 */
export function useTouchMode():boolean{
  const [touch,setTouch]=useState(()=>matchMedia('(pointer: coarse)').matches);
  useEffect(()=>{
    const media=matchMedia('(pointer: coarse)');
    let current=media.matches;
    /** 同一类输入的高频移动不触发 React 更新。 */
    function select(next:boolean):void{if(current!==next){current=next;setTouch(next);}}
    const fingers=new Set<number>();
    /** 有触点时保留触屏界面，避免混合设备的鼠标悬停卸载正在使用的操作台。 */
    function detect(event:PointerEvent):void{
      if(event.pointerType==='mouse'){
        if(!fingers.size)select(false);
      }else{
        if(event.type==='pointerdown')fingers.add(event.pointerId);
        select(true);
      }
    }
    /** 只释放离开的手指。 */
    function end(event:PointerEvent):void{fingers.delete(event.pointerId);}
    /** 切换窗口时旧的触点全部失效。 */
    function clear():void{fingers.clear();}
    /** 更新设备的主指针类型。 */
    function changed():void{if(!fingers.size)select(media.matches);}
    const listeners=new AbortController(), options={capture:true,signal:listeners.signal};
    window.addEventListener('pointerdown',detect,options);
    window.addEventListener('pointermove',detect,options);
    window.addEventListener('pointerup',end,options);
    window.addEventListener('pointercancel',end,options);
    window.addEventListener('blur',clear,options);
    window.addEventListener('pagehide',clear,options);
    media.addEventListener('change',changed,options);
    return ()=>listeners.abort();
  },[]);
  return touch;
}

interface ControlsProps {
  input:HandheldInput;canvas:HTMLCanvasElement;deep?:boolean;map:()=>void;pause:()=>void;wardrobe:()=>void;
  outfit:OutfitId;hp:number;secondary:string;weapon:string;count:string;soda:number;prompt:string;
}

/** 双指操控台仅在触屏交战时挂载，所有动作都进入同一套战斗模拟。 */
export function TouchControls(p:ControlsProps){
  const {input,canvas,deep=false}=p;
  const [tools,setTools]=useState(false);
  const base=useRef<HTMLDivElement>(null);
  const zone=useRef<HTMLDivElement>(null);
  const panel=useRef<HTMLDivElement>(null);
  const pause=useRef(p.pause);pause.current=p.pause;
  useEffect(()=>{
    if(!panel.current||!base.current||!zone.current)return;
    return bindBattlePointers(input,canvas,panel.current,zone.current,base.current,()=>pause.current());
  },[input,canvas]);

  /** 战斗动作在触点落下时执行；键盘和读屏生成的零次点击沿用按钮语义。 */
  function tap(run:()=>void){
    return {
      onPointerDown:(event:ReactPointer<HTMLButtonElement>)=>{
        if(event.pointerType==='mouse')return;
        event.preventDefault();
        run();
      },
      onClick:(event:ReactMouse<HTMLButtonElement>)=>{if(event.detail===0)run();},
    };
  }
  /** 攻击长按独占自己的指针，键盘激活时保留一次短按。 */
  function attack(action:'fire'|'melee',label:string){
    return <button className={'pad-'+action} data-hold={action} type="button" aria-label={label}
      onClick={event=>{if(event.detail===0){input.press(action);input.release(action);}}}><i aria-hidden="true"/>{label}</button>;
  }
  /** 点击补给后立即收起托盘。 */
  function useSupply(code:TouchAction):void{input.press(code);setTools(false);}
  return <div className="touch-console" ref={panel} role="group" aria-label="触屏战斗操作">
    <header className="touch-readout">
      <OutfitPortrait outfit={p.outfit} open={p.wardrobe}/>
      <div className="touch-vitals"><b>✚ {p.hp}</b><span>{p.secondary}</span></div>
      <button className="touch-mag" type="button" aria-label="切换武器" {...tap(()=>input.press('swap'))}><small>{p.weapon} ⇄</small><b>{p.count}</b></button>
      <button className="pad-tools" aria-expanded={tools} type="button" {...tap(()=>setTools(open=>!open))}>补给</button>
      <button type="button" onClick={p.map}>地图</button><button type="button" onClick={p.pause}>暂停</button>
    </header>
    <div className="touch-move-zone" ref={zone}>
      <div className="touch-stick" ref={base} role="group" aria-label="移动摇杆"><span/><b>移动</b></div>
    </div>
    <div className="touch-actions">
      <button className="pad-hook" type="button" {...tap(()=>input.press('hook'))}><i aria-hidden="true"/>钩索</button>
      {!deep&&<button className="pad-jump" type="button" {...tap(()=>input.press('jump'))}><i aria-hidden="true"/>跳跃</button>}
      {attack('melee','近战')}{attack('fire',deep&&p.count==='刃具'?'挥击':'开火')}
      <button className="pad-dash" type="button" {...tap(()=>input.press('dash'))}><i aria-hidden="true"/>闪避</button>
    </div>
    {tools&&<div className="touch-tray" aria-label="补给操作">
      <button {...tap(()=>useSupply('reload'))}>换弹</button><button {...tap(()=>useSupply('soda'))}>汽水 ×{p.soda}</button>
      {!deep&&<button {...tap(()=>useSupply('slide'))}>滑铲</button>}
    </div>}
    {p.prompt&&<button className="touch-interact" type="button" {...tap(()=>input.press('interact'))}>{p.prompt}</button>}
  </div>;
}
