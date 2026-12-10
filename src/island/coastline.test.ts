import { expect,test } from '@jest/globals';
import { chartShoreline,createTideGeometry,SEA_LEVEL } from './coastline';
import { NORTH_COAST,SOUTH_COAST } from './regions';
import { islandHalfWidth } from '../physics';

test('岩唇覆盖通行边界，水线在岩唇的外侧，礁石位置可重建',()=>{
  const coast=chartShoreline();
  expect(coast).toEqual(chartShoreline());
  expect(coast.some(k=>k.reef)).toBe(true);
  const ordered=coast.every(k=>{
    const margin=Math.abs(k.x)-islandHalfWidth(k.z,k.x);
    const foot=(k.footX-k.x)*k.nx+(k.footZ-k.z)*k.nz;
    return Math.abs(Math.hypot(k.nx,k.nz)-1)<1e-6&&foot>.7&&(k.z<NORTH_COAST+1||k.z>SOUTH_COAST-1||margin>0);
  });
  expect(ordered).toBe(true);
});

test('海水三角面完整覆盖远海，北端岩脚两侧的水深朝外递增',()=>{
  const mesh=createTideGeometry(chartShoreline());
  const positions=mesh.getAttribute('position').array,depth=mesh.getAttribute('uv').array,idx=mesh.index!.array;
  const north=new Map<number,number>();
  for(let v=0;v<depth.length/2;v++){
    if(positions[v*3]===0)north.set(positions[v*3+2],depth[v*2]);
  }
  expect(north.get(117.5)).toBeLessThan(0);
  expect(north.get(120)).toBeGreaterThan(0);
  expect(north.get(128.75)).toBeGreaterThan(8);
  expect(positions[1]).toBe(Math.fround(SEA_LEVEL));
  let area=0,smallest=Infinity;
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
    const face=((positions[b+2]-positions[a+2])*(positions[c]-positions[a])-
      (positions[b]-positions[a])*(positions[c+2]-positions[a+2]))*.5;
    area+=face;smallest=Math.min(smallest,face);
  }
  expect(smallest).toBeGreaterThan(0);
  expect(area).toBeCloseTo(1100*1100,4);
});
