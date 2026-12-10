import {expect,test} from '@jest/globals';
import {makeDeck,seedFromString} from './layout';
import {pickScanFloor,scanBoxes,scanLabel,scanProjection,SCAN_DEFAULT,SCAN_FLOORS,SCAN_SEED} from './scanModel';

test('十八个剖面使用试玩种子的实战房间、闸控站和陈设',()=>{
  expect(SCAN_FLOORS).toHaveLength(18);
  for(const floor of SCAN_FLOORS){
    const live=makeDeck(seedFromString(SCAN_SEED),floor.index);
    expect(floor).toEqual(live);
    expect(scanLabel(floor.index)).toContain(live.theme.title);
    const boxes=scanBoxes(floor,true);
    expect(boxes.length).toBeGreaterThan(scanBoxes(floor,false).length);
    expect(boxes.every(b=>b.every(Number.isFinite)&&b[3]>0&&b[4]>0&&b[5]>0)).toBe(true);
  }
});

test('旋转与改变井距后，各层可见的最前方房间可按投影位置拾取',()=>{
  // 拉开层距，使每个样本点只落在一个舱面上，再检验互相遮挡的默认井距。
  for(const yaw of [0,.67,1.6,-.9]){
    const view={...SCAN_DEFAULT,yaw,pitch:.20,gap:2.1},p=scanProjection(view,780,680);
    for(const floor of SCAN_FLOORS){
      const start=floor.rooms[floor.start],spot=p.project(start.x,(8.5-floor.index)*view.gap,start.z);
      expect(pickScanFloor(view,780,680,spot.x,spot.y)).toBe(floor.index);
    }
    expect(pickScanFloor(view,780,680,-5000,-5000)).toBeNull();
  }
  const view=SCAN_DEFAULT,p=scanProjection(view,780,680);
  const room=SCAN_FLOORS[0].rooms[0],spot=p.project(room.x,8.5*view.gap,room.z);
  expect(pickScanFloor(view,780,680,spot.x,spot.y)).toBe(0);
});

test('横屏与竖屏下，整层房间都落在默认剖视取景框中',()=>{
  for(const [w,h] of [[650,320],[325,600]]){
    for(const deck of SCAN_FLOORS){
      const p=scanProjection({...SCAN_DEFAULT,index:deck.index,detail:true},w,h);
      expect(deck.rooms.every(r=>{const c=p.project(r.x,0,r.z);return c.x>0&&c.x<w&&c.y>0&&c.y<h;})).toBe(true);
    }
  }
});
