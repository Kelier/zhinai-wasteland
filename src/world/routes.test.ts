import {expect,test} from '@jest/globals';
import {ROADS,SITES,arrive,locateOnRoad,operate,passable,restoreJourney,validSamples,visibleSite} from './routes';

test('双环可分别走两条路，崖顶梯与货轨由对应的现场操作开启',()=>{
  let log=restoreJourney(undefined);
  expect(arrive(log,3)).toBeNull();expect(arrive(log,7)).toBeNull();
  for(const next of [1,3,2,0,2,3])log=arrive(log,next)!;
  expect(log.visited).toEqual([0,1,3,2]);log=operate(log);
  for(const next of [0,3,4,6])log=arrive(log,next)!;
  expect(arrive(log,8)).toBeNull();log=operate(log);
  for(const next of [5,3,5,6,8,7,8,6])log=arrive(log,next)!;
  expect(log.visited.length).toBe(9);expect(restoreJourney(log)).toEqual(log);
});
test('步行、攀梯、列车与航船的反向旅程踏过同一段实际道路',()=>{
  for(const road of ROADS){
    expect(locateOnRoad(road,road.a,0)).toEqual(SITES[road.a].at);
    expect(locateOnRoad(road,road.a,1)).toEqual(SITES[road.b].at);
    const a=locateOnRoad(road,road.a,.37),b=locateOnRoad(road,road.b,.63);
    expect(a[0]).toBeCloseTo(b[0]);expect(a[1]).toBeCloseTo(b[1]);
  }
});
test('旧档按已有进度点亮地表，乱序样本只接受互不重复的八种原料',()=>{
  const log=restoreJourney(undefined,4);expect(log.visited).toEqual([0,1,2,3,4]);expect(visibleSite(log,7)).toBe(false);
  expect(passable(ROADS[4],log)).toBe(false);expect(validSamples(['berry','salt','ice'])).toBe(true);
  expect(validSamples(['ice','ice'])).toBe(false);expect(validSamples(['fire'])).toBe(false);
});
