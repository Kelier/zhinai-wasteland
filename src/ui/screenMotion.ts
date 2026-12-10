import { useLayoutEffect, useRef } from 'react';
import './screenMotion.css';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const ARRIVE = 'cubic-bezier(.18,.72,.22,1)';

/** 给实际挂载的界面做交接；快照刷新和相同页面内的输入不会重播过场。 */
export function useScreenMotion(screen: string) {
  const root = useRef<HTMLElement>(null);
  const trail = useRef<string[]>([]);

  useLayoutEffect(() => {
    const host = root.current;
    if (!host) return;
    const dialog = Array.from(host.querySelectorAll<HTMLElement>('[role="dialog"]')).at(-1);
    const previous = trail.current.at(-1);
    const index = trail.current.indexOf(screen);
    const returning = index >= 0;
    // 回到游戏或营地即结束这一叠档案；子页返回时沿原方向退栈。
    trail.current = !dialog ? [screen] : returning ? trail.current.slice(0, index + 1) : [...trail.current, screen];
    if (!previous || previous === screen || typeof host.animate !== 'function') return;

    const preference = window.matchMedia(REDUCED_MOTION);
    if (preference.matches) return;
    const running: Animation[] = [];

    /** 以独立位移属性保留原有居中变换，滚动和按键仍交给真实控件。 */
    function enter(node: Element | null, x: number, y: number, duration: number, delay = 0): void {
      if (!node) return;
      running.push(node.animate([
        { translate: x + 'px ' + y + 'px', opacity: 0.42 },
        { translate: '0px 0px', opacity: 1 },
      ], { duration, delay, easing: ARRIVE, fill: 'backwards' }));
    }

    if (dialog) {
      const nested = trail.current.length > 2;
      const sheet = dialog.querySelector('.world-chart') ?? dialog;
      enter(sheet, returning ? -14 : nested ? 16 : 0, returning || nested ? 0 : 14, 190);
      enter(dialog.querySelector('header h2, .atlas-corner'), returning ? -6 : 8, 0, 160, 34);
    } else if (screen === 'menu') {
      enter(host.querySelector('.dispatch-enter'), 0, -5, 155);
      enter(host.querySelector('.camp-bench'), 0, 8, 185, 18);
    } else if (screen === 'play') {
      enter(host.querySelector('.field-objective'), -8, 0, 160);
      enter(host.querySelector('.field-console'), 0, 7, 180);
      // 触屏读数只淡入，拇指下的摇杆与攻击键保持原位。
      enter(host.querySelector('.touch-readout'), 0, 0, 145);
    }

    /** 立即交还样式控制，避免快速返回或中途开启减弱动态时残留上一帧。 */
    function cancel(): void {
      for (const animation of running) animation.cancel();
    }
    preference.addEventListener('change', cancel);
    return () => {
      preference.removeEventListener('change', cancel);
      cancel();
    };
  }, [screen]);

  return root;
}
