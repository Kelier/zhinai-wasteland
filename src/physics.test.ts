import { expect, test } from '@jest/globals';
import { Vector3 } from './native/math';
import { Physics } from './physics';

test('墙体同时阻挡角色、弹道和膨胀相机代理', () => {
  const physics = new Physics();
  const wall = physics.add([0,1,0],[2,2,1]);
  const actor = new Vector3(0,0,1.2);
  physics.move(actor,0,-1.1);
  expect(actor.z).toBeCloseTo(.81);
  const origin = new Vector3(0,1,3);
  const direction = new Vector3(0,0,-1);
  expect(physics.cast(origin,direction,6).collider).toBe(wall);
  expect(physics.cast(origin,direction,6,.2).distance).toBeCloseTo(2.3);
  physics.enable(wall,false);
  physics.move(actor,0,-1.1);
  expect(actor.z).toBeCloseTo(-.29);
});

test('导航从封闭掩体一侧绕行到另一侧', () => {
  const physics = new Physics();
  physics.add([0,1,0],[6,2,1.3]);
  const route=physics.path(new Vector3(0,0,6),new Vector3(0,0,-6));
  expect(route.some(point=>Math.abs(point.x)>3)).toBe(true);
  expect(route.at(-1)?.z).toBeLessThan(-3);
  expect(route.every(point=>!physics.blocked(point.x,point.z,point.y,.52,1.4))).toBe(true);
});

test('冲刺、后坐与斜向贴墙移动扫过薄障碍；枪口嵌入时在原地命中',()=>{
  const physics=new Physics(),wall=physics.add([0,.9,0],[.10,1.8,6]);
  for(const sign of [-1,1]){
    const at=new Vector3(sign*3,0,-1);
    physics.move(at,-sign*9,2,.30,1.4,0);
    expect(at.x).toBeCloseTo(sign*.35);expect(at.z).toBeCloseTo(1);
  }
  expect(physics.cast(new Vector3(0,1,0),new Vector3(1,0,0),40,.04,true)).toEqual({distance:0,collider:wall});
});

test('圆腹从任意一端接近墙时都能停住，空中目标可越过头顶',()=>{
  const physics=new Physics();physics.add([0,1,-3],[6,2,.15]);
  for(const yaw of [0,Math.PI]){
    const at=new Vector3();physics.moveCourier(at,0,-12,yaw);
    expect(at.z).toBeCloseTo(-2.6702);
  }
  expect(physics.courierContact(new Vector3(),0,new Vector3(0,0,-.28),.24)?.length()).toBeGreaterThan(.20);
  expect(physics.courierContact(new Vector3(),0,new Vector3(0,2,-.9),.43)).toBeNull();
});

test('高速对角线穿过细柱的两轴同时受检，碰面后可继续贴边滑行',()=>{
  const physics=new Physics();physics.add([0,1,0],[.12,2,.12]);
  const at=new Vector3(-5,0,-5);physics.move(at,10,10,.31,1.4,0);
  expect(at.x).toBeCloseTo(-.37);expect(at.z).toBeCloseTo(5);
});

test('横移货柜推开蛙身且在另一侧实墙夹住蛙体时停下',()=>{
  const physics=new Physics(),wall=physics.add([0,1,0],[1,2,3]);
  physics.add([3,1,0],[1,2,4]);
  const at=new Vector3(1.2,0,0),travel=physics.pushCourierX(at,0,wall,4);
  expect(at.x).toBeCloseTo(2.2452);expect(.5+travel).toBeCloseTo(at.x-.2548);
});


test('掠过蛙背的弹道留空，正对胸口的弹道逐段命中并尊重中途的墙体',()=>{
  const physics=new Physics(),at=new Vector3(),ray=new Vector3(1,0,0);
  for(const yaw of [0,Math.PI/2,Math.PI]){
    expect(physics.hitsCourier(at,yaw,new Vector3(-2,.34,0),ray,4,.06)).toBe(true);
    expect(physics.hitsCourier(at,yaw,new Vector3(-2,1.19,0),ray,4,.06)).toBe(false);
    expect(physics.hitsCourier(at,yaw,new Vector3(-2,.34,0),ray,1,.06)).toBe(false);
  }
});
