import {expect,test} from '@jest/globals';
import {BoxGeometry,Group,Mesh,MeshBasicMaterial,Vector3} from '../native';
import {makeSilhouette} from './silhouette';

test('远离躯干的细长部件随关节转动受击，射线能穿过部件间的空隙',()=>{
  const root=new Group(),joint=new Group(),claw=new Mesh(new BoxGeometry(1,1,1),new MeshBasicMaterial({}));
  root.add(joint);joint.add(claw);claw.position.x=2;claw.scale.set(.35,.5,1.2);
  root.updateMatrixWorld();
  const hit=makeSilhouette(root),dir=new Vector3(0,0,-1);
  root.position.set(14,2,7);root.updateMatrixWorld();
  expect(hit(new Vector3(16,2,10),dir)?.distance).toBeCloseTo(2.4,4);
  expect(hit(new Vector3(15,2,10),dir)).toBeNull();
  joint.rotation.z=Math.PI/2;root.updateMatrixWorld();
  expect(hit(new Vector3(16,2,10),dir)).toBeNull();
  expect(hit(new Vector3(14,4,10),dir)?.distance).toBeCloseTo(2.4,4);
});
