import { Vector3 } from '../native/math';
const UP=new Vector3(0,1,0);

/** 单束按圆盘散布，扇形首束对准中心；表层和深井使用同一套真弹道。 */
export function pelletDirection(facing:Vector3,index:number,count:number,spread:number,random:()=>number):Vector3{
  const ray=facing.clone();if(index===0&&count>1)return ray;
  const right=new Vector3().crossVectors(facing,UP).normalize(),vertical=new Vector3().crossVectors(right,facing).normalize();
  const angle=random()*Math.PI*2,radius=spread*Math.sqrt(random());
  return ray.addScaledVector(right,Math.sin(angle)*radius).addScaledVector(vertical,Math.cos(angle)*radius).normalize();
}
