export interface Framing {
  heroScale:number;
  viewScale:number;
  projectionAngle:number|null;
}

export const FRAMING_VERSION = 2;
export const DEFAULT_FRAMING = { heroScale: 1.35, viewScale: 1.25, projectionAngle: 26 } as const satisfies Framing;
export const FRAMING_LIMITS={
  heroScale:{min:.85,max:1.55,step:.05},
  viewScale:{min:.8,max:1.6,step:.05},
  projectionAngle:{min:12,max:55,step:1},
} as const;

/** 将存档中的值归入可显示的刻度，旧存档或非法值使用默认构图。 */
export function restoreFraming(raw:Partial<Framing> & { framingVersion?: number }):Framing{
  // 旧版首次打开就会保存整套默认值。只迁移完整匹配的旧记录，保留单独调过的滑杆。
  if (raw.framingVersion === undefined && raw.heroScale === 1.2 && raw.viewScale === 1 && raw.projectionAngle === null) {
    return { ...DEFAULT_FRAMING };
  }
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
    projectionAngle:raw.projectionAngle === null ? null : numberAt('projectionAngle', DEFAULT_FRAMING.projectionAngle),
  };
}
