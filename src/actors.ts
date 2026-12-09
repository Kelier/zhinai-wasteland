import {BufferAttribute,CircleGeometry,Mesh,MeshBasicMaterial} from './native';

const SHADOW_GEOMETRY=new CircleGeometry(1,16);
const footprint=SHADOW_GEOMETRY.getAttribute('position');
const SHADOW_UV=new Float32Array(footprint.count*2);
for(let i=0;i<footprint.count;i++){SHADOW_UV[i*2]=footprint.array[i*3]*.5+.5;SHADOW_UV[i*2+1]=footprint.array[i*3+1]*.5+.5;}
SHADOW_GEOMETRY.setAttribute('uv',new BufferAttribute(SHADOW_UV,2));
// -5 对应主片元程序中的接触阴影，使中心到边缘自然变淡。
const SHADOW_MATERIAL=new MeshBasicMaterial({color:0x171c28,tile:-5,transparent:true,opacity:.51,depthWrite:false});

/** 创建细小的接触阴影，让角色可读地贴住地面。 */
export function actorShadow(radius:number,length=radius*.75): Mesh {
  const shadow=new Mesh(SHADOW_GEOMETRY,SHADOW_MATERIAL);
  shadow.scale.set(radius,length,1); shadow.rotation.x=-Math.PI/2;
  return shadow;
}

