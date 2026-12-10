import {Box3,BufferGeometry,Group,Matrix4,Mesh,Ray,Vector3} from '../native';

const BOUNDS=new WeakMap<BufferGeometry,Box3>();

/** 共享静态几何的局部边界，骨架动画只改变部件的世界矩阵。 */
function meshBounds(geometry:BufferGeometry):Box3{
  const saved=BOUNDS.get(geometry);
  if(saved)return saved;
  const box=new Box3(),positions=geometry.getAttribute('position').array;
  for(let i=0;i<positions.length;i+=3){
    box.min.set(Math.min(box.min.x,positions[i]),Math.min(box.min.y,positions[i+1]),Math.min(box.min.z,positions[i+2]));
    box.max.set(Math.max(box.max.x,positions[i]),Math.max(box.max.y,positions[i+1]),Math.max(box.max.z,positions[i+2]));
  }
  BOUNDS.set(geometry,box);
  return box;
}

/** 在部件局部空间做双面三角形求交，方向不归一化，返回值仍是世界距离。 */
function firstTriangle(geometry:BufferGeometry,ray:Ray,limit:number):number{
  const values=geometry.getAttribute('position').array,indices=geometry.index?.array;
  const count=indices?.length??values.length/3,{origin,direction}=ray;
  let closest=limit;
  for(let i=0;i<count;i+=3){
    const a=3*(indices?.[i]??i),b=3*(indices?.[i+1]??i+1),c=3*(indices?.[i+2]??i+2);
    const bx=values[b]-values[a],by=values[b+1]-values[a+1],bz=values[b+2]-values[a+2];
    const cx=values[c]-values[a],cy=values[c+1]-values[a+1],cz=values[c+2]-values[a+2];
    const px=direction.y*cz-direction.z*cy,py=direction.z*cx-direction.x*cz,pz=direction.x*cy-direction.y*cx;
    const det=bx*px+by*py+bz*pz;
    if(Math.abs(det)<1e-9)continue;
    const tx=origin.x-values[a],ty=origin.y-values[a+1],tz=origin.z-values[a+2];
    const u=(tx*px+ty*py+tz*pz)/det;
    if(u<0||u>1)continue;
    const qx=ty*bz-tz*by,qy=tz*bx-tx*bz,qz=tx*by-ty*bx;
    const v=(direction.x*qx+direction.y*qy+direction.z*qz)/det;
    if(v<0||u+v>1)continue;
    const distance=(cx*qx+cy*qy+cz*qz)/det;
    if(distance>=0&&distance<closest)closest=distance;
  }
  return closest;
}

/** 主体代理之外的蟹钳、翼尖和桅杆可按实际动作受击，镂空处仍可穿过。 */
export function makeSilhouette(body:Group){
  const pieces:{mesh:Mesh;box:Box3}[]=[],center=new Vector3(),near=new Vector3(),localRay=new Ray(),inverse=new Matrix4();
  let radius=0;
  body.traverse(node=>{
    if(!(node instanceof Mesh))return;
    const box=meshBounds(node.geometry);
    pieces.push({mesh:node,box});
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])
      radius=Math.max(radius,near.set(x,y,z).applyMatrix4(node.matrixWorld).length());
  });
  // 足部抬起、蓄势和轻微侧倾保留余量；远离射线的整具机体不进入逐件检测。
  radius=radius*1.3+.25;
  return (origin:Vector3,direction:Vector3):{distance:number;critical:false}|null=>{
    center.set(0,0,0).applyMatrix4(body.matrixWorld).sub(origin);
    const along=Math.max(0,center.dot(direction));
    if(center.addScaledVector(direction,-along).lengthSq()>radius*radius)return null;
    let distance=Infinity;
    for(const {mesh,box} of pieces){
      inverse.copy(mesh.matrixWorld).invert();
      localRay.origin.copy(origin).applyMatrix4(inverse);
      localRay.direction.copy(origin).add(direction).applyMatrix4(inverse).sub(localRay.origin);
      if(localRay.intersectBox(box,near))distance=firstTriangle(mesh.geometry,localRay,distance);
    }
    return Number.isFinite(distance)?{distance,critical:false}:null;
  };
}
