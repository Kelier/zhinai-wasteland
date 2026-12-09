import {BoxGeometry,BufferAttribute,BufferGeometry,Color,Mesh,MeshBasicMaterial,Vector3,mergeGeometries} from '../native';
import {MACHINES} from './machinery';

/** 连续同色栅格合批。顶点在地面 XZ 平面，图样的逻辑边界为半径一。 */
function stencil(w:number,h:number,ink:(x:number,z:number)=>number):BufferGeometry{
  const vertex:number[]=[],colors:number[]=[];
  const tones=[[],[.08,.09,.11],[.72,.76,.76],[1.42,1.42,1.24]];
  for(let z=0;z<h;z++){
    for(let x=0;x<w;){
      const value=ink(x,z),first=x++;
      while(x<w&&ink(x,z)===value)x++;
      if(!value)continue;
      const l=2*first/w-1,r=2*x/w-1,t=2*z/h-1,b=2*(z+1)/h-1;
      vertex.push(l,0,t,l,0,b,r,0,b,l,0,t,r,0,b,r,0,t);
      for(let j=0;j<6;j++)colors.push(...tones[value]);
    }
  }
  const geometry=new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(vertex),3)).setAttribute('color',new BufferAttribute(new Float32Array(colors),3));
  geometry.computeVertexNormals();return geometry;
}
const DISK=stencil(35,35,(x,z)=>{
  const u=x-17,v=z-17,r=Math.hypot(u,v);
  if(r>17.5)return 0;
  if(r>16.3)return 1;
  if(r>14.7)return 3;
  if(r>13.8)return 1;
  if((u===0&&Math.abs(v)<4)||(v===0&&Math.abs(u)<4))return 3;
  return (x+2*z)%11===0&&r<13?2:0;
});
const LANE=stencil(9,55,(x,z)=>{
  if(x===0||x===8)return 1;
  if(x===1||x===7)return z%9<7?3:2;
  if(z%9===Math.abs(4-x)+1)return 3;
  return (x+z)%9===0?2:0;
});
const BEADS=stencil(7,65,(x,z)=>{
  const r=Math.abs(x-3)+Math.abs(z%7-3);
  return r<1.6?3:r<2.8?2:r<3.8?1:0;
});
/** 以碰撞所用半径绘制带锯齿外墨线、交叉准星和稀疏网点的危险地块。 */
export function pixelPool(center:Vector3,radius:number,color:number):Mesh{
  const material=new MeshBasicMaterial({color,vertexColors:true,transparent:true,depthWrite:false});
  const mesh=new Mesh(DISK,material);mesh.position.copy(center).setY(.078);mesh.scale.set(radius,1,radius);
  return mesh;
}
/** 双轨代表持续占用的通道，断续弹珠代表飞行中的弹丸。 */
export function pixelLane(start:Vector3,end:Vector3,radius:number,color:number,bolt:boolean):Mesh{
  const mesh=new Mesh(bolt?BEADS:LANE,new MeshBasicMaterial({color,vertexColors:true,transparent:true,depthWrite:false}));
  mesh.position.copy(start).lerp(end,.5).setY(.086);
  mesh.rotation.y=Math.atan2(start.x-end.x,start.z-end.z);
  mesh.scale.set(radius,1,Math.max(.001,Math.hypot(end.x-start.x,end.z-start.z)*.5));
  return mesh;
}
const BOLTS=new Map<number,Mesh>();
/** 每层弹体使用独有的点阵冲头及明芯，零件合并后所有弹丸共用一份网格。 */
export function pixelBolt(index:number):Mesh{
  let template=BOLTS.get(index);
  if(!template){
    const m=MACHINES[index],pieces:BufferGeometry[]=[];
    for(let row=0;row<5;row++)for(let col=0;col<5;col++){
      const cell=m.stamp[row][col];
      if(cell==='.')continue;
      const g=new BoxGeometry(.92,cell==='o'?1.85:1,.92).translate(col-2,0,row-2);
      const color=new Color(cell==='o'?0xfff6d9:m.lamp),a=new Float32Array(g.getAttribute('position').count*3);
      for(let k=0;k<a.length;k+=3)a.set(color.toArray(),k);
      pieces.push(g.setAttribute('color',new BufferAttribute(a,3)));
    }
    template=new Mesh(mergeGeometries(pieces),new MeshBasicMaterial({vertexColors:true,emissive:0x352118}));
    BOLTS.set(index,template);
  }
  const mesh=new Mesh(template.geometry,template.material);mesh.userData.sharedShot=true;return mesh;
}
