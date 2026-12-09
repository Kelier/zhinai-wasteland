import {useEffect,useRef,useState,type PointerEvent as ReactPointer} from 'react';
import {OutfitPortrait} from '../loadout/outfitPortrait';
import type {OutfitId} from '../loadout/wardrobe';
import {pointerOn} from '../native';
import {HandheldInput,type TouchAction} from './handheld';

/** 优先使用主指针类型，混合设备在实际触屏和鼠标之间即时切换。 */
export function useTouchMode():boolean{
  const [touch,setTouch]=useState(()=>matchMedia('(pointer: coarse)').matches);
  useEffect(()=>{
    const media=matchMedia('(pointer: coarse)');
    let current=media.matches;
    /** 同一类输入的高频移动不触发 React 更新。 */
    function select(next:boolean):void{if(current!==next){current=next;setTouch(next);}}
    /** 真实鼠标移动恢复桌面 HUD，触笔与手指共用同一布局。 */
    function detect(event:PointerEvent):void{select(event.pointerType!=='mouse');}
    /** 设备切换主指针时立即更新。 */
    function changed():void{select(media.matches);}
    window.addEventListener('pointerdown',detect,true);
    window.addEventListener('pointermove',detect,true);
    media.addEventListener('change',changed);
    return ()=>{window.removeEventListener('pointerdown',detect,true);window.removeEventListener('pointermove',detect,true);media.removeEventListener('change',changed);};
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
  const owners=useRef(new Map<'move'|'fire'|'melee',number>());
  const pause=useRef(p.pause);pause.current=p.pause;
  useEffect(()=>{
    const ids=owners.current;
    /** 将屏幕上的实际触点送给游戏的同一条鼠标拾取射线。 */
    function aim(event:PointerEvent):void{
      const point=pointerOn(canvas,{x:event.clientX,y:event.clientY});
      input.aim=point;
      canvas.parentElement?.style.setProperty('--aim-x',point.x*100+'%');
      canvas.parentElement?.style.setProperty('--aim-y',point.y*100+'%');
    }
    /** 画面上点按射击，持续拖动时瞄准跟随手指。 */
    function down(event:PointerEvent):void{
      if(event.pointerType==='mouse'||ids.has('fire'))return;
      event.preventDefault();canvas.setPointerCapture(event.pointerId);ids.set('fire',event.pointerId);
      aim(event);canvas.parentElement?.setAttribute('data-touch-aim','');input.press('fire',input.aim);
    }
    /** 忽略摇杆和界面按钮所拥有的手指。 */
    function move(event:PointerEvent):void{if(ids.get('fire')===event.pointerId)aim(event);}
    /** 指针离开画布后松开仍能停止射击。 */
    function up(event:PointerEvent):void{
      if(ids.get('fire')!==event.pointerId)return;
      ids.delete('fire');input.release('fire');canvas.parentElement?.removeAttribute('data-touch-aim');
      if(event.type==='pointercancel')input.pressed.delete('fire');
    }
    /** 旋转设备或失焦后消除摇杆偏移、按下边沿及可见按态。 */
    function reset():void{
      ids.clear();input.clear();canvas.parentElement?.removeAttribute('data-touch-aim');
      base.current?.style.removeProperty('--dx');base.current?.style.removeProperty('--dy');
      canvas.parentElement?.querySelectorAll('.touch-actions [data-held]').forEach(el=>el.removeAttribute('data-held'));
    }
    /** 切后台时暂停战斗，恢复由玩家控制。 */
    function hidden():void{if(document.hidden){reset();pause.current();}}
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);
    window.addEventListener('blur',reset);window.addEventListener('resize',reset);document.addEventListener('visibilitychange',hidden);
    return ()=>{reset();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('lostpointercapture',up);window.removeEventListener('blur',reset);window.removeEventListener('resize',reset);document.removeEventListener('visibilitychange',hidden);};
  },[input,canvas]);

  /** 把摇杆位移映射到当前圆盘，越过边界也保持原方向。 */
  function steer(event:ReactPointer<HTMLDivElement>):void{
    if(owners.current.get('move')!==event.pointerId)return;
    const el=event.currentTarget,box=el.getBoundingClientRect(),r=box.width*.39;
    const x=(event.clientX-box.left-box.width/2)/r,y=(event.clientY-box.top-box.height/2)/r;
    input.stick(x,y);
    const scale=1/Math.max(1,Math.hypot(x,y));
    el.style.setProperty('--dx',x*scale*r*.60+'px');el.style.setProperty('--dy',y*scale*r*.60+'px');
  }
  /** 捕获左手，保证离开圆盘后仍可稳定转向。 */
  function startMove(event:ReactPointer<HTMLDivElement>):void{
    if(event.pointerType==='mouse'||owners.current.has('move'))return;
    event.preventDefault();owners.current.set('move',event.pointerId);event.currentTarget.setPointerCapture(event.pointerId);steer(event);
  }
  /** 左手松开时立即回到中立位。 */
  function stopMove(event:ReactPointer<HTMLDivElement>):void{
    if(owners.current.get('move')!==event.pointerId)return;
    owners.current.delete('move');input.stick(0,0);event.currentTarget.style.removeProperty('--dx');event.currentTarget.style.removeProperty('--dy');
  }
  /** 长按持续攻击，单击边沿交给固定步长处理。 */
  function attack(action:'fire'|'melee',label:string,glyph:string){
    /** 每个攻击只接受自己的一个指针。 */
    function down(e:ReactPointer<HTMLButtonElement>):void{
      if(e.pointerType==='mouse'||owners.current.has(action))return;
      e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);owners.current.set(action,e.pointerId);
      e.currentTarget.dataset.held='';input.press(action);
    }
    /** 正常释放保留短按，取消手势则撤销未消费的边沿。 */
    function up(e:ReactPointer<HTMLButtonElement>):void{
      if(owners.current.get(action)!==e.pointerId)return;
      owners.current.delete(action);input.release(action);if(e.type==='pointercancel')input.pressed.delete(action);
      delete e.currentTarget.dataset.held;
    }
    return <button className={'pad-'+action} type="button" aria-label={label} onPointerDown={down} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
      onClick={e=>{if(e.detail===0){input.press(action);input.release(action);}}}><i aria-hidden="true">{glyph}</i>{label}</button>;
  }
  /** 点击战术键只触发一次，补给菜单在选择后收起。 */
  function useSupply(code:TouchAction):void{input.press(code);setTools(false);}
  return <div className="touch-console" role="group" aria-label="触屏战斗操作">
    <header className="touch-readout">
      <OutfitPortrait outfit={p.outfit} open={p.wardrobe}/>
      <div className="touch-vitals"><b>✚ {p.hp}</b><span>{p.secondary}</span></div>
      <button className="touch-mag" type="button" aria-label="切换武器" onClick={()=>input.press('swap')}><small>{p.weapon} ⇄</small><b>{p.count}</b></button>
      <button type="button" onClick={p.map}>地图</button><button type="button" onClick={p.pause}>暂停</button>
    </header>
    <div className="touch-stick" ref={base} role="group" aria-label="移动摇杆" onPointerDown={startMove} onPointerMove={steer} onPointerUp={stopMove} onPointerCancel={stopMove} onLostPointerCapture={stopMove}><span/><b>移动</b></div>
    <div className="touch-actions">
      <button className="pad-hook" type="button" onClick={()=>input.press('hook')}>钩索</button>
      {!deep&&<button className="pad-jump" type="button" onClick={()=>input.press('jump')}>跳跃</button>}
      {attack('melee','近战','╱')}{attack('fire',deep&&p.count==='刃具'?'挥击':'开火','⌖')}
      <button className="pad-dash" type="button" onClick={()=>input.press('dash')}>闪避</button>
      <button className="pad-tools" aria-expanded={tools} type="button" onClick={()=>setTools(!tools)}>补给</button>
    </div>
    {tools&&<div className="touch-tray" aria-label="补给操作">
      <button onClick={()=>useSupply('reload')}>换弹</button><button onClick={()=>useSupply('soda')}>汽水 ×{p.soda}</button>
      {!deep&&<button onClick={()=>useSupply('slide')}>滑铲</button>}
    </div>}
    {p.prompt&&<button className="touch-interact" type="button" onClick={()=>input.press('interact')}>{p.prompt}</button>}
  </div>;
}
