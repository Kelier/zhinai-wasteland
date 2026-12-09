import {expect,test} from '@jest/globals';
import {tracerEnvelope,Tracers} from './tracers';
import {Group,Vector3} from '../native';
import {getGun,STARTING_LOADOUT} from '../loadout/arsenal';

test('近墙和长距离弹的尾锥与弹头均不越过命中点',()=>{
  for(const d of [.04,2.8,45])for(const beam of [true,false]){
    let previous=0;
    for(let i=0;i<=100;i++){
      const [tail,head]=tracerEnvelope(d,i/100,3.55,beam);
      expect(head).toBeGreaterThanOrEqual(previous);expect(head).toBeLessThanOrEqual(d);
      expect(tail).toBeGreaterThanOrEqual(0);expect(tail).toBeLessThanOrEqual(head);previous=head;
    }
  }
  const pool=new Tracers(),scene=new Group();
  pool.launch(scene,new Vector3(),new Vector3(0,0,-5),getGun(STARTING_LOADOUT,0),0xff0000);
  expect(scene.children[0].children).toHaveLength(3);pool.update(.35);expect(scene.children).toHaveLength(0);
});
