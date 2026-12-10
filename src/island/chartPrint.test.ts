import {expect,test} from '@jest/globals';
import {chartPoint,chartView,chartWorld} from './chartPrint';
import {groundPoint,PROVINCES} from './regions';

test('桌面和竖屏的比尺、当前位置和八处奇观共用可逆的舆图投影',()=>{
  for(const compact of [true,false])for(const detail of [true,false])PROVINCES.forEach((province,stage)=>{
    const view=chartView(stage,detail,compact);
    for(const node of Object.values(province.nodes)){
      const [x,,z]=groundPoint(stage,node),[px,py]=chartPoint(view,x,z);
      expect(px).toBeGreaterThan(0);expect(px).toBeLessThan(view.w);
      expect(py).toBeGreaterThan(0);expect(py).toBeLessThan(view.h);
      const [rx,rz]=chartWorld(view,px,py);expect(rx).toBeCloseTo(x,6);expect(rz).toBeCloseTo(z,6);
    }
  });
});
