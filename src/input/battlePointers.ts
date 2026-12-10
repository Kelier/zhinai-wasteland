import {pointerOn} from '../native';
import type {HandheldInput} from './handheld';

type Hold = 'move' | 'fire' | 'melee';
type Contact = {role:Hold; surface:Element};

/** 将每根手指绑定到按下时的控件，松手及系统中断统一按指针编号结算。 */
export function bindBattlePointers(input:HandheldInput, canvas:HTMLCanvasElement, panel:HTMLDivElement, zone:HTMLDivElement, stick:HTMLDivElement, pause:()=>void):()=>void {
  const contacts=new Map<number,Contact>();
  const frame=canvas.parentElement;
  const orientation=matchMedia('(orientation: portrait)');
  let portrait=orientation.matches;
  let originX=0, originY=0, travel=1;

  /** 摇杆内按下立即给方向，落在外围握持区时以落指点为移动原点。 */
  function placeStick(event:PointerEvent):void {
    const box=stick.getBoundingClientRect();
    const cx=box.left+box.width/2, cy=box.top+box.height/2;
    const inside=Math.hypot(event.clientX-cx,event.clientY-cy)<=box.width/2;
    originX=inside?cx:event.clientX;
    originY=inside?cy:event.clientY;
    travel=box.width*.36;
    // 触点可落在屏幕边缘；只限制圆盘的绘制位置，输入原点仍然跟手。
    const area=zone.getBoundingClientRect(), half=box.width/2;
    const visualX=Math.max(area.left+half,Math.min(area.right-half,originX));
    const visualY=Math.max(area.top+half,Math.min(area.bottom-half,originY));
    stick.style.setProperty('--ox',visualX-cx+'px');
    stick.style.setProperty('--oy',visualY-cy+'px');
  }

  /** 鼠标与未登记的触点不参与战斗触屏输入。 */
  function move(event:PointerEvent):void {
    const contact=contacts.get(event.pointerId);
    if(!contact)return;
    if(contact.role==='move'){
      const x=(event.clientX-originX)/travel, y=(event.clientY-originY)/travel;
      input.stick(x,y);
      const thumb=travel*.72/Math.max(1,Math.hypot(x,y));
      stick.style.setProperty('--dx',x*thumb+'px');
      stick.style.setProperty('--dy',y*thumb+'px');
    }else if(contact.surface===canvas){
      const aim=pointerOn(canvas,{x:event.clientX,y:event.clientY});
      input.aim=aim;
      frame?.style.setProperty('--aim-x',aim.x*100+'%');
      frame?.style.setProperty('--aim-y',aim.y*100+'%');
    }
  }

  /** 所有持续动作都能同时持有，重复落在同一控件上的第二根手指不抢占它。 */
  function down(event:PointerEvent):void {
    if(event.pointerType==='mouse'||!(event.target instanceof Element))return;
    const button=event.target.closest<HTMLButtonElement>('button[data-hold]');
    const surface=event.currentTarget===canvas?canvas:zone.contains(event.target)?zone:button;
    if(!surface)return;
    event.preventDefault();
    const role:Hold=surface===zone?'move':button?.dataset.hold==='melee'?'melee':'fire';
    if(contacts.has(event.pointerId)||Array.from(contacts.values()).some(c=>c.role===role))return;
    contacts.set(event.pointerId,{role,surface});
    // 捕获由浏览器取消时，窗口级 move/up 仍能收尾。
    try{surface.setPointerCapture(event.pointerId);}catch(error){if(!(error instanceof DOMException&&error.name==='NotFoundError'))throw error;}
    if(role==='move'){
      placeStick(event);
    }else{
      surface.setAttribute('data-held','');
      input.press(role);
      if(surface===canvas)frame?.setAttribute('data-touch-aim','');
    }
    move(event);
  }

  /** 先注销所有权，再释放浏览器捕获，防止迟到的 lostpointercapture 结束下一次动作。 */
  function release(id:number,contact:Contact,cancelled:boolean):void {
    contacts.delete(id);
    if(contact.role==='move'){
      input.stick(0,0);
      for(const key of ['--dx','--dy','--ox','--oy'])stick.style.removeProperty(key);
    }else{
      contact.surface.removeAttribute('data-held');
      if(contact.surface===canvas)frame?.removeAttribute('data-touch-aim');
      input.release(contact.role);
      if(cancelled)input.pressed.delete(contact.role);
    }
    if(contact.surface.hasPointerCapture(id))contact.surface.releasePointerCapture(id);
  }

  /** 忽略子元素转交隐式捕获产生的旧事件。 */
  function end(event:PointerEvent):void {
    const contact=contacts.get(event.pointerId);
    if(!contact||event.type==='lostpointercapture'&&event.target!==contact.surface)return;
    release(event.pointerId,contact,event.type!=='pointerup');
  }

  /** 最后一根手指抬起时，为遗漏 pointerup 的系统手势补发释放。 */
  function touchEnd(event:TouchEvent):void {
    if(event.touches.length)return;
    for(const [id,contact] of contacts)release(id,contact,event.type==='touchcancel');
  }

  /** 失焦、卸载或跨方向切换时同时释放所有手指和待消费动作。 */
  function reset():void {
    for(const [id,contact] of contacts)release(id,contact,true);
    input.clear();
  }

  /** 地址栏收缩只改变高度，同向调整视口时保留仍按住的输入。 */
  function rotate():void {
    if(portrait===orientation.matches)return;
    portrait=orientation.matches;
    reset();
  }

  /** 后台暂停由游戏界面接管。 */
  function hidden():void {if(document.hidden){reset();pause();}}

  const listeners=new AbortController();
  const options={capture:true,signal:listeners.signal};
  /** 仅处理战场内的长按、拖选和系统菜单，设置页卸载时一并恢复。 */
  function preventNative(event:Event):void {if(event.cancelable)event.preventDefault();}
  /** 某些移动浏览器从控件边缘拖动仍会生成跨节点选区。 */
  function clearBattleSelection():void {
    const selection=canvas.ownerDocument.getSelection();
    if(selection&&!selection.isCollapsed&&(frame?.contains(selection.anchorNode)||frame?.contains(selection.focusNode)))selection.removeAllRanges();
  }
  for(const name of ['selectstart','contextmenu','dragstart'])frame?.addEventListener(name,preventNative,options);
  canvas.ownerDocument.addEventListener('selectionchange',clearBattleSelection,options);
  clearBattleSelection();
  panel.addEventListener('pointerdown',down,options);
  canvas.addEventListener('pointerdown',down,options);
  window.addEventListener('pointermove',move,options);
  window.addEventListener('pointerup',end,options);
  window.addEventListener('pointercancel',end,options);
  window.addEventListener('lostpointercapture',end,options);
  window.addEventListener('touchend',touchEnd,options);
  window.addEventListener('touchcancel',touchEnd,options);
  window.addEventListener('blur',reset,options);
  window.addEventListener('pagehide',reset,options);
  window.addEventListener('orientationchange',reset,options);
  window.addEventListener('resize',rotate,options);
  orientation.addEventListener('change',rotate,options);
  document.addEventListener('visibilitychange',hidden,options);
  return ()=>{listeners.abort();reset();};
}
