import {expect,test} from '@jest/globals';
import {Vector3,screenMovement} from '../native';
import {HandheldInput} from './handheld';

test('中立摇杆与键盘原有方向完全一致，斜推不能超速',()=>{
  const pad=new HandheldInput(),keys=new Set(['KeyW','KeyD']);
  pad.stick(.04,-.03);
  expect(pad.movement(keys,.73)).toEqual(screenMovement(keys,.73));
  pad.stick(2,-2);
  expect(pad.movement(new Set(),0).length()).toBeCloseTo(1);
  expect(pad.movement(keys,.73).length()).toBeCloseTo(1);
  pad.stick(.55,0);
  expect(pad.movement(new Set(),0).distanceTo(new Vector3((.55-.14)/.86,0,0))).toBeLessThan(.0001);
});

test('指尖短按保留一帧，后台恢复不继承按态，鼠标接管后不清它的准星',()=>{
  const pad=new HandheldInput(),tip={x:.73,y:.44},mouse={x:.33,y:.88};
  pad.press('fire',tip);pad.release('fire');
  expect(pad.resolveAim(null)).toBe(tip);
  pad.pressed.clear();
  expect(pad.resolveAim(tip)).toBeNull();
  pad.press('fire',tip);pad.resolveAim(null);pad.clear();
  expect(pad.firing).toBe(false);expect(pad.resolveAim(mouse)).toBe(mouse);
});

test('补给、钩索与换枪遵循地表和深井各自的操作',()=>{
  const pad=new HandheldInput(),keys=new Set<string>();
  for(const a of ['hook','soda','swap'] as const)pad.press(a);
  pad.queueActions(keys,false,0);expect([...keys].sort()).toEqual(['Digit2','Digit3','KeyE']);
  keys.clear();pad.queueActions(keys,true,1);expect([...keys].sort()).toEqual(['Digit3','KeyE','KeyG']);
});

test('松开开火手指时，摇杆和独立的近战按态继续生效',()=>{
  const pad=new HandheldInput();
  pad.stick(.8,.2);pad.press('fire');pad.press('melee');pad.release('fire');
  expect(pad.firing).toBe(false);expect(pad.striking).toBe(true);
  expect(pad.movement(new Set()).length()).toBeGreaterThan(.5);
  pad.clear();expect(pad.movement(new Set()).lengthSq()).toBe(0);expect(pad.pressed.size).toBe(0);
});
