export interface Framing {
  heroScale:number;
  viewScale:number;
  projectionAngle:number|null;
}

export const DEFAULT_FRAMING:Framing={heroScale:1.2,viewScale:1,projectionAngle:null};
export const FRAMING_LIMITS={
  heroScale:{min:.85,max:1.55,step:.05},
  viewScale:{min:.8,max:1.6,step:.05},
  projectionAngle:{min:12,max:55,step:1},
} as const;

/** 将存档中的值归入可显示的刻度，旧存档或非法值使用默认构图。 */
export function restoreFraming(raw:Partial<Framing>):Framing{
  /** 用整数刻度四舍五入，滑轨末端和键盘步进结果一致。 */
  function numberAt(key:keyof Framing,fallback:number):number{
    const value=raw[key],{min,max,step}=FRAMING_LIMITS[key];
    if(typeof value!=='number'||!Number.isFinite(value))return fallback;
    const clamped=Math.min(max,Math.max(min,value));
    return Number((min+Math.round((clamped-min)/step)*step).toFixed(2));
  }
  return {
    heroScale:numberAt('heroScale',DEFAULT_FRAMING.heroScale),
    viewScale:numberAt('viewScale',DEFAULT_FRAMING.viewScale),
    projectionAngle:typeof raw.projectionAngle==='number'&&Number.isFinite(raw.projectionAngle)?numberAt('projectionAngle',15):null,
  };
}
