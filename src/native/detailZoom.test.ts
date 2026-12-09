import {expect,test} from '@jest/globals';
import {DetailZoom,renderSize} from './detailZoom';

/** 模拟物理键位，保留浏览器缩放组合键的标志。 */
function key(code:string,extra:Partial<KeyboardEvent>={}):KeyboardEvent{
  return {code,...extra} as KeyboardEvent;
}

/** 模拟连续触控板滚动的时间戳和单位。 */
function wheel(deltaY:number,timeStamp:number,deltaMode=0):WheelEvent{
  return {deltaY,timeStamp,deltaMode,preventDefault:()=>{}} as WheelEvent;
}

test('逐档取景、上限和 C 快切保持一致',()=>{
  const zoom=new DetailZoom();
  for(const factor of [1.35,1.75,2.25,3]){
    expect(zoom.key(key('Equal'))).toBe(true);
    expect(zoom.factor).toBe(factor);
  }
  expect(zoom.key(key('NumpadAdd'))).toBe(false);
  zoom.key(key('KeyC'));expect(zoom.factor).toBe(1);
  zoom.key(key('KeyC'));expect(zoom.factor).toBe(1.75);
  zoom.key(key('NumpadSubtract'));expect(zoom.factor).toBe(1.35);
  expect(zoom.key(key('Equal',{metaKey:true}))).toBe(false);
  expect(zoom.key(key('Equal',{repeat:true}))).toBe(false);
});

test('触控板微量滚动可累积，反向或停顿会丢弃旧余量',()=>{
  const zoom=new DetailZoom();
  expect(zoom.wheel(wheel(-28,0))).toBe(false);
  expect(zoom.wheel(wheel(-28,30))).toBe(true);
  expect(zoom.wheel(wheel(-40,45))).toBe(false);
  expect(zoom.wheel(wheel(24,55))).toBe(false);
  expect(zoom.wheel(wheel(40,400))).toBe(false);
  expect(zoom.wheel(wheel(1,420,1))).toBe(true);
  expect(zoom.factor).toBe(1);
});

test('画幅随镜头增大，并遵守显示像素、总面积、最长边三项限制',()=>{
  expect(renderSize(1280,800,800,1,1)).toEqual({width:720,height:450});
  expect(renderSize(1280,800,800,1.75,1)).toEqual({width:1260,height:787});
  expect(renderSize(1280,800,800,3,1)).toEqual({width:1280,height:800});
  const retina=renderSize(1280,800,800,3,2);
  expect(retina.width).toBeGreaterThan(1280);
  expect(retina.width*retina.height).toBeLessThanOrEqual(1920*1080);
  expect(renderSize(3800,390,960,3,2).width).toBe(2560);
  expect(renderSize(0,0,800,3,1)).toEqual({width:1,height:1});
});

test('画素模式用整倍数放大，高清近景仍能增加真实渲染样本',()=>{
  expect(renderSize(1440,900,624,1,2,true)).toEqual({width:480,height:300});
  expect(renderSize(1440,900,624,2,2,true)).toEqual({width:960,height:600});
  expect(renderSize(960,540,624,1,1,true)).toEqual({width:480,height:270});
});
