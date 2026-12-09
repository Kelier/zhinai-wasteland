const ZOOM_STEPS=[1,1.35,1.75,2.25,3] as const;
const CLOSE_STEP=2;
const MAX_DETAIL_PIXELS=1920*1080;
const MAX_DETAIL_EDGE=2560;

/** 根据屏幕物理像素、玩家画幅与放大倍率决定实际渲染尺寸。 */
export function renderSize(displayWidth:number,displayHeight:number,basePixels:number,detail:number,pixelRatio:number,integerGrid=false):{width:number;height:number}{
  const w=Math.max(1,displayWidth),h=Math.max(1,displayHeight),aspect=w/h;
  const baseline=Math.min(basePixels,basePixels*aspect*9/16);
  const dpr=Number.isFinite(pixelRatio)?Math.max(.5,pixelRatio):1;
  const scale=Math.min(baseline*Math.max(1,detail)/w,dpr,MAX_DETAIL_EDGE/Math.max(w,h),Math.sqrt(MAX_DETAIL_PIXELS/(w*h)));
  // 用完整的物理屏幕像素放大画素，奇数边缘最多只余一个不满的画素。
  const fitted=integerGrid?dpr/Math.max(1,Math.ceil(dpr/scale-1e-6)):scale;
  return {width:Math.max(1,Math.floor(w*fitted+.000001)),height:Math.max(1,Math.floor(h*fitted+.000001))};
}

/** 按档改变正交视野；触控板的小量滚动累积过阈值后才申请新的帧缓冲。 */
export class DetailZoom {
  private step=0;
  private scroll=0;
  private lastWheel=-Infinity;

  /** 当前视野相对战斗全景的放大倍率。 */
  get factor():number{return ZOOM_STEPS[this.step];}

  /** 只在档位实际改变时刷新画幅与反馈。 */
  private select(next:number):boolean{
    const index=Math.min(ZOOM_STEPS.length-1,Math.max(0,next));
    if(index===this.step)return false;
    this.step=index;return true;
  }

  /** C 保留原有的全景与近景切换；加减键逐档取景。 */
  key(event:KeyboardEvent):boolean{
    if(event.repeat||event.ctrlKey||event.metaKey||event.altKey)return false;
    if(event.code==='KeyC')return this.select(this.step===0?CLOSE_STEP:0);
    if(event.code==='Equal'||event.code==='NumpadAdd')return this.select(this.step+1);
    if(event.code==='Minus'||event.code==='NumpadSubtract')return this.select(this.step-1);
    return false;
  }

  /** 归一化行、页和像素滚动，浏览器自身的缩放手势仍交给浏览器。 */
  wheel(event:WheelEvent):boolean{
    if(event.ctrlKey||event.metaKey||event.altKey||!event.deltaY)return false;
    event.preventDefault();
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?120:1);
    if(event.timeStamp-this.lastWheel>220||this.scroll*delta<0)this.scroll=0;
    this.lastWheel=event.timeStamp;this.scroll+=delta;
    if(Math.abs(this.scroll)<55)return false;
    const direction=Math.sign(this.scroll);this.scroll=0;
    return this.select(this.step-direction);
  }
}
