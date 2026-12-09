import { expect,test } from '@jest/globals';
import { IsometricCamera,projectHud,screenMovement } from './isometric';
import { Matrix4,Vector3 } from './math';

test('屏幕的上加右沿着岛屿轴移动，斜向输入保持单位速度',()=>{
  const direction=screenMovement(new Set(['KeyW','KeyD']));
  expect(direction.x).toBeCloseTo(0);
  expect(direction.z).toBeCloseTo(-1);
  expect(screenMovement(new Set(['ArrowDown','ArrowLeft'])).z).toBeCloseTo(1);
  expect(screenMovement(new Set(['KeyW','KeyS'])).length()).toBe(0);
});

test('正交指针的平行射线在缩放后仍命中正确的世界平面',()=>{
  const camera=new IsometricCamera();
  const target=new Vector3(0,.45,70);
  const world=new Vector3(3,1.1,67);
  for(const size of [12.8,17.2,21]){
    camera.follow(target,size,1,true);
    const vp=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const clip=world.clone().applyMatrix4(vp);
    expect(projectHud(camera,world).shown).toBe(true);
    expect(projectHud(camera,new Vector3(1000,1,67)).shown).toBe(false);
    const pointer={x:clip.x*.5+.5,y:.5-clip.y*.5};
    expect(camera.pointAtHeight(pointer,world.y).distanceTo(world)).toBeLessThan(.002);
    expect(camera.ray({x:.6,y:.39}).direction.distanceTo(camera.ray({x:.3,y:.67}).direction)).toBeLessThan(.00001);
  }
});

test('从水平面量取十五度，水平跟拍保持同一条投影轴',()=>{
  const camera=new IsometricCamera();
  for(const x of [0,2.5,-4]){
    camera.follow(new Vector3(x,.7,-1),15.5,.02);
    expect(Math.asin(-camera.ray({x:.5,y:.5}).direction.y)*180/Math.PI).toBeCloseTo(15,3);
  }
});

test('俯览转场保持屏幕轴线，过渡中途也能将准星投回原位置',()=>{
  const camera=new IsometricCamera(),focus=new Vector3(0,1,70),point=new Vector3(2,.8,68);
  camera.follow(focus,14.8,0,true,0,15);
  let previous=15;
  for(let frame=0;frame<90;frame++){
    camera.follow(focus,13.6,1/60,false,0,34,110);
    const angle=Math.asin(-camera.ray({x:.5,y:.5}).direction.y)*180/Math.PI;
    expect(angle).toBeGreaterThanOrEqual(previous-.0001);
    expect(angle-previous).toBeLessThan(2);
    const right=screenMovement(new Set(['KeyD']),camera.heading);
    const base=projectHud(camera,focus),shift=projectHud(camera,focus.clone().add(right));
    expect(shift.x).toBeGreaterThan(base.x);expect(shift.y).toBeCloseTo(base.y,3);
    const screen=projectHud(camera,point);
    expect(camera.pointAtHeight({x:screen.x/100,y:screen.y/100},point.y).distanceTo(point)).toBeLessThan(.002);
    previous=angle;
  }
  expect(previous).toBeCloseTo(34,2);
});
