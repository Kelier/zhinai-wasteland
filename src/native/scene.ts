import { Color, Matrix4, Quaternion, Vector3 } from './math';

export const BackSide=1;
export const NearestFilter=9728;
export const LinearMipmapLinearFilter=9987;
export const SRGBColorSpace='srgb';

export type NumericArray=Float32Array|Uint16Array|Uint32Array;
export type UniformSet=Record<string,{value:unknown}>;

/** 一个 CPU 端顶点缓冲及其 GPU 更新标记。 */
export class BufferAttribute {
  needsUpdate=true;
  constructor(public array:NumericArray,public itemSize:number,public normalized=false,public divisor=0){}
  /** 元素数量。 */ get count():number{return this.array.length/this.itemSize;}
  /** 接收动态缓冲提示。 */ setUsage(_usage:number):this{return this;}
  /** 为可变形的几何复制数据。 */ clone():BufferAttribute{return new BufferAttribute(this.array.slice(),this.itemSize,this.normalized,this.divisor);}
}

/** 每个实例读取一次的数据流。 */
export class InstancedBufferAttribute extends BufferAttribute {
  constructor(array:Float32Array,itemSize:number,normalized=false,divisor=1){super(array,itemSize,normalized,divisor);}
}

/** 可选索引的顶点几何。 */
export class BufferGeometry {
  attributes=new Map<string,BufferAttribute>();
  index:BufferAttribute|null=null;
  instanceCount=0;
  disposed=false;
  /** 安装命名顶点流。 */ setAttribute(name:string,value:BufferAttribute):this{this.attributes.set(name,value);return this;}
  /** 取得必需的已有顶点流。 */ getAttribute(name:string):BufferAttribute{
    const item=this.attributes.get(name);
    if(!item)throw new Error(`缺少几何属性 ${name}`);
    return item;
  }
  /** 替换索引缓冲。 */ setIndex(index:number[]|BufferAttribute|null):this{
    this.index=Array.isArray(index)?new BufferAttribute(new Uint32Array(index),1):index;
    return this;
  }
  /** 创建独立几何。 */ clone():BufferGeometry{
    const next=new BufferGeometry();
    for(const [name,attribute] of this.attributes)next.setAttribute(name,attribute.clone());
    next.index=this.index?.clone()??null;return next;
  }
  /** 对位置做非均匀缩放，对法线使用相反比例。 */ scale(x:number,y:number,z:number):this{
    const pos=this.getAttribute('position').array;
    for(let i=0;i<pos.length;i+=3){pos[i]*=x;pos[i+1]*=y;pos[i+2]*=z;}
    const n=this.attributes.get('normal')?.array;
    if(n)for(let i=0;i<n.length;i+=3){
      const v=new Vector3(n[i]/x,n[i+1]/y,n[i+2]/z).normalize();n.set(v.toArray(),i);
    }
    return this;
  }
  /** 对位置和法线绕轴旋转。 */ private rotate(axis:Vector3,angle:number):this{
    if(!angle)return this;
    for(const name of ['position','normal']){
      const values=this.attributes.get(name)?.array;if(!values)continue;
      const point=new Vector3();
      for(let i=0;i<values.length;i+=3) values.set(point.set(values[i],values[i+1],values[i+2]).applyAxisAngle(axis,angle).toArray(),i);
    }
    return this;
  }
  /** 绕 X 轴旋转。 */ rotateX(angle:number):this{return this.rotate(new Vector3(1,0,0),angle);}
  /** 绕 Y 轴旋转。 */ rotateY(angle:number):this{return this.rotate(new Vector3(0,1,0),angle);}
  /** 绕 Z 轴旋转。 */ rotateZ(angle:number):this{return this.rotate(new Vector3(0,0,1),angle);}
  /** 平移位置。 */ translate(x:number,y:number,z:number):this {
    const values=this.getAttribute('position').array;
    for(let i=0;i<values.length;i+=3){values[i]+=x;values[i+1]+=y;values[i+2]+=z;}
    return this;
  }
  /** 由三角形面积加权求法线。 */
  computeVertexNormals():void{
    const p=this.getAttribute('position').array;
    const n=new Float32Array(p.length);
    const index=this.index?.array;
    const count=index?.length??p.length/3;
    for(let i=0;i<count;i+=3){
      const ia=(index?.[i]??i)*3,ib=(index?.[i+1]??i+1)*3,ic=(index?.[i+2]??i+2)*3;
      const a=new Vector3(p[ia],p[ia+1],p[ia+2]);
      const b=new Vector3(p[ib],p[ib+1],p[ib+2]).sub(a);
      const c=new Vector3(p[ic],p[ic+1],p[ic+2]).sub(a);
      const v=new Vector3().crossVectors(b,c);
      for(const at of [ia,ib,ic]){n[at]+=v.x;n[at+1]+=v.y;n[at+2]+=v.z;}
    }
    for(let i=0;i<n.length;i+=3)n.set(new Vector3(n[i],n[i+1],n[i+2]).normalize().toArray(),i);
    this.setAttribute('normal',new BufferAttribute(n,3));
  }
  /** 标记 CPU 几何已弃用。 */ dispose():void{this.disposed=true;}
}

export class InstancedBufferGeometry extends BufferGeometry {}

/** 将重复顶点布局合并成一个批次，保留位置和颜色。 */
export function mergeGeometries(items:readonly BufferGeometry[]):BufferGeometry{
  const merged=new BufferGeometry();
  if(!items.length)return merged;
  const segments=items.map(g=>g.index?.array??null);
  for(const [name,template] of items[0].attributes){
    const result=new Float32Array(items.reduce((sum,g,i)=>sum+(segments[i]?.length??g.getAttribute(name).count)*template.itemSize,0));
    let offset=0;
    for(const [i,geometry] of items.entries()){
      const source=geometry.getAttribute(name).array,index=segments[i],dims=template.itemSize;
      if(index)for(const vertex of index)for(let d=0;d<dims;d++)result[offset++]=source[vertex*dims+d];
      else{result.set(source,offset);offset+=source.length;}
    }
    merged.setAttribute(name,new BufferAttribute(result,template.itemSize));
  }
  return merged;
}

/** 构造由三角形组成的可独立布材质矩形。 */
export class PlaneGeometry extends BufferGeometry {
  constructor(w=1,h=1){
    super();this.setAttribute('position',new BufferAttribute(new Float32Array([-w/2,-h/2,0,w/2,-h/2,0,w/2,h/2,0,-w/2,h/2,0]),3));
    this.setAttribute('uv',new BufferAttribute(new Float32Array([0,0,1,0,1,1,0,1]),2));
    this.setIndex([0,1,2,0,2,3]);this.computeVertexNormals();
  }
}

/** 每面独立硬边法线的箱体。 */
export class BoxGeometry extends BufferGeometry {
  constructor(w=1,h=1,d=1){
    super();const a=w/2,b=h/2,c=d/2;
    const faces=[
      [-a,-b,c,a,-b,c,a,b,c,-a,b,c],[a,-b,-c,-a,-b,-c,-a,b,-c,a,b,-c],
      [-a,-b,-c,-a,-b,c,-a,b,c,-a,b,-c],[a,-b,c,a,-b,-c,a,b,-c,a,b,c],
      [-a,b,c,a,b,c,a,b,-c,-a,b,-c],[-a,-b,-c,a,-b,-c,a,-b,c,-a,-b,c],
    ];
    this.setAttribute('position',new BufferAttribute(new Float32Array(faces.flat()),3));
    this.setAttribute('uv',new BufferAttribute(new Float32Array(faces.flatMap(()=>[0,0,1,0,1,1,0,1])),2));
    this.setIndex(faces.flatMap((_,i)=>[0,1,2,0,2,3].map(j=>4*i+j)));this.computeVertexNormals();
  }
}

/** 六个面的边缘沿短圆弧过渡，硬质外壳与活动骨架在逆光下仍有窄小的高光。 */
export class RoundedCaseGeometry extends BufferGeometry{
  constructor(radius=.13){
    super();
    const vertices:number[]=[],normals:number[]=[],tex:number[]=[],indices:number[]=[];
    const core=.5-radius,steps=[-.5,-core,core,.5];
    const axes=[[0,1,2],[1,2,0],[2,0,1]];
    for(const [axis,u,v] of axes)for(const sign of [-1,1]){
      const start=vertices.length/3;
      for(const row of steps)for(const column of steps){
        const pos=[0,0,0];pos[axis]=sign*.5;pos[u]=column*sign;pos[v]=row;
        const base=pos.map(n=>Math.min(core,Math.max(-core,n)));
        const delta=pos.map((n,i)=>n-base[i]),len=Math.hypot(...delta);
        for(let i=0;i<3;i++){const n=delta[i]/len;vertices.push(base[i]+n*radius);normals.push(n);}
        tex.push(column+.5,row+.5);
      }
      for(let j=0;j<3;j++)for(let i=0;i<3;i++){
        const k=start+j*4+i;indices.push(k,k+1,k+5,k,k+5,k+4);
      }
    }
    this.setAttribute('position',new BufferAttribute(new Float32Array(vertices),3));
    this.setAttribute('normal',new BufferAttribute(new Float32Array(normals),3));
    this.setAttribute('uv',new BufferAttribute(new Float32Array(tex),2));this.setIndex(indices);
  }
}

/** 生成带分面机加工外壳和盖板的圆柱。 */
export class CylinderGeometry extends BufferGeometry {
  constructor(top=.5,bottom=.5,height=1,sides=12){
    super();const p:number[]=[],uv:number[]=[];
    /** 写入一个位置和纹理坐标。 */
    const vertex=(x:number,y:number,z:number,u:number,v:number)=>{p.push(x,y,z);uv.push(u,v);};
    const half=height/2;
    for(let i=0;i<sides;i++){
      const a=i/sides*Math.PI*2,b=(i+1)/sides*Math.PI*2;
      const ax=Math.cos(a),az=Math.sin(a),bx=Math.cos(b),bz=Math.sin(b),u=i/sides,v=(i+1)/sides;
      vertex(ax*bottom,-half,az*bottom,u,0);vertex(ax*top,half,az*top,u,1);vertex(bx*top,half,bz*top,v,1);
      vertex(ax*bottom,-half,az*bottom,u,0);vertex(bx*top,half,bz*top,v,1);vertex(bx*bottom,-half,bz*bottom,v,0);
      vertex(0,half,0,.5,.5);vertex(bx*top,half,bz*top,.5+.5*bx,.5+.5*bz);vertex(ax*top,half,az*top,.5+.5*ax,.5+.5*az);
      vertex(0,-half,0,.5,.5);vertex(ax*bottom,-half,az*bottom,.5+.5*ax,.5+.5*az);vertex(bx*bottom,-half,bz*bottom,.5+.5*bx,.5+.5*bz);
    }
    this.setAttribute('position',new BufferAttribute(new Float32Array(p),3)).setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));this.computeVertexNormals();
  }
}

/** 生成环形危险提示的平面。 */
export class RingGeometry extends BufferGeometry {
  constructor(inner:number,outer:number,sides=24){
    super();const p:number[]=[],index:number[]=[];
    for(let i=0;i<=sides;i++){
      const a=i/sides*Math.PI*2,x=Math.cos(a),y=Math.sin(a);
      p.push(x*inner,y*inner,0,x*outer,y*outer,0);
      if(i<sides)index.push(i*2,i*2+1,i*2+3,i*2,i*2+3,i*2+2);
    }
    this.setAttribute('position',new BufferAttribute(new Float32Array(p),3)).setIndex(index);this.computeVertexNormals();
  }
}

/** 实心圆面。 */
export class CircleGeometry extends RingGeometry {
  constructor(radius:number,sides=24){super(0,radius,sides);}
}

/** 背景与装饰使用的经纬球面。 */
export class SphereGeometry extends BufferGeometry {
  constructor(radius:number,width=24,height=12,facing:'inward'|'outward'='inward'){
    super();const p:number[]=[],uv:number[]=[],indices:number[]=[];
    for(let j=0;j<=height;j++)for(let i=0;i<=width;i++){
      const lat=j*Math.PI/height,lon=i*2*Math.PI/width;
      p.push(radius*Math.sin(lat)*Math.cos(lon),radius*Math.cos(lat),radius*Math.sin(lat)*Math.sin(lon));
      uv.push(i/width,1-j/height);
      if(j<height&&i<width){const at=j*(width+1)+i;indices.push(at,at+width+1,at+1,at+1,at+width+1,at+width+2);}
    }
    this.setAttribute('position',new BufferAttribute(new Float32Array(p),3)).setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));
    if(facing==='outward'){
      // 实体球使用朝外的绕序与径向法线，消除眼缘、指节和肘窝的反面阴影。
      for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
      this.setIndex(indices);
      this.setAttribute('normal',new BufferAttribute(Float32Array.from(p,v=>v/(radius||1)),3));
    }else{this.setIndex(indices);this.computeVertexNormals();}
  }
}

/** 场景装配节点。 */
export class Object3D {
  parent:Object3D|null=null;
  children:Object3D[]=[];
  position=new Vector3();
  scale=new Vector3(1,1,1);
  rotation=new Vector3();
  quaternion=new Quaternion();
  matrix=new Matrix4();
  matrixWorld=new Matrix4();
  userData:Record<string,unknown>={};
  visible=true;
  renderOrder=0;
  frustumCulled=true;
  /** 添加或重设节点父级。 */ add(...items:Object3D[]):this{
    for(const item of items){item.parent?.remove(item);item.parent=this;this.children.push(item);}
    return this;
  }
  /** 解除场景节点关系。 */ remove(...items:Object3D[]):this{
    for(const item of items){const at=this.children.indexOf(item);if(at>=0){this.children.splice(at,1);item.parent=null;}}
    return this;
  }
  /** 深度遍历。 */ traverse(visit:(node:Object3D)=>void):void{visit(this);for(const child of this.children)child.traverse(visit);}
  /** 计算本地矩阵。 */ updateMatrix():void{
    const r=this.rotation;
    const q=r.lengthSq()>1e-10?new Quaternion().euler(r):this.quaternion;
    this.matrix.compose(this.position,q,this.scale);
  }
  /** 从父节点刷新整个部件层级。 */ updateMatrixWorld(_force=false):void{
    this.updateMatrix();
    if(this.parent)this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);else this.matrixWorld.copy(this.matrix);
    for(const child of this.children)child.updateMatrixWorld();
  }
  /** 将节点坐标转换到场景空间。 */ localToWorld(point:Vector3):Vector3{return point.applyMatrix4(this.matrixWorld);}
}

export class Group extends Object3D {}
export class Bone extends Object3D {}

/** 由 GPU 采样的标牌图像。 */
export class CanvasTexture {
  minFilter=NearestFilter;magFilter=NearestFilter;colorSpace=SRGBColorSpace;
  constructor(public image:HTMLCanvasElement){}
}

export interface MaterialOptions {
  color?:number;opacity?:number;depthWrite?:boolean;depthTest?:boolean;transparent?:boolean;vertexColors?:boolean;
  roughness?:number;metalness?:number;emissive?:number;tile?:number;side?:number;wireframe?:boolean;map?:CanvasTexture;
}

/** 共享材质参数，可由渲染后端选择 PBR 或自定义管线。 */
export class Material {
  readonly color:Color;
  readonly emissive:Color;
  opacity:number; depthWrite:boolean; depthTest:boolean; transparent:boolean; vertexColors:boolean;
  roughness:number;metalness:number;tile:number;side:number;wireframe:boolean;map?:CanvasTexture;disposed=false;
  constructor(options:MaterialOptions={}){
    this.color=new Color(options.color);
    this.emissive=new Color(options.emissive??0);
    this.opacity=options.opacity??1;this.depthWrite=options.depthWrite??true;this.depthTest=options.depthTest??true;
    this.transparent=options.transparent??false;this.vertexColors=options.vertexColors??false;
    this.roughness=options.roughness??.78;this.metalness=options.metalness??.18;this.tile=options.tile??-1;
    this.side=options.side??0;this.wireframe=options.wireframe??false;this.map=options.map;
  }
  /** 允许后端回收对应的资源。 */ dispose():void{this.disposed=true;}
}
export class MeshBasicMaterial extends Material {}
export class SurfaceMaterial extends Material {}

/** 场景内专用程序化着色器。 */
export class ShaderMaterial extends Material {
  readonly uniforms:UniformSet;
  readonly vertexShader:string;readonly fragmentShader:string;
  constructor(options:MaterialOptions&{uniforms?:UniformSet;vertexShader:string;fragmentShader:string}){
    super(options);this.uniforms=options.uniforms??{};this.vertexShader=options.vertexShader;this.fragmentShader=options.fragmentShader;
  }
}

/** 一个几何与材质的渲染实例。 */
export class Mesh extends Object3D {
  onBeforeRender:()=>void=()=>{};
  constructor(public geometry:BufferGeometry,public material:Material){super();}
}

/** 在单个 GPU 批次内渲染共享几何。 */
export class InstancedMesh extends Mesh {
  count:number;
  readonly instanceMatrix:BufferAttribute;
  instanceColor:BufferAttribute|null=null;
  constructor(geometry:BufferGeometry,material:Material,readonly capacity:number){
    super(geometry,material);this.count=capacity;
    this.instanceMatrix=new InstancedBufferAttribute(new Float32Array(capacity*16),16);
  }
  /** 写入一帧的实例变换。 */ setMatrixAt(index:number,matrix:Matrix4):void{this.instanceMatrix.array.set(matrix.elements,index*16);}
  /** 写入独立的实例颜色。 */ setColorAt(index:number,color:Color):void{
    this.instanceColor??=new InstancedBufferAttribute(new Float32Array(this.capacity*3).fill(1),3);
    this.instanceColor.array.set(color.toArray(),index*3);
  }
}

/** 大气消光。 */
export class FogExp2 {
  readonly color:Color;
  constructor(hex:number,public density:number){this.color=new Color(hex);}
}

/** 场景根节点同时保存世界底色。 */
export class Scene extends Group {
  background=new Color(0x18272c);
  fog:FogExp2|null=null;
  roofFocus:Vector3|null=null;
  cutawayHalfSpan=0;
}

/** 提供灯光强度和颜色。 */
export class Light extends Object3D {
  readonly color:Color;
  constructor(hex:number,public intensity:number){super();this.color=new Color(hex);}
}
export class AmbientLight extends Light {}
export class DirectionalLight extends Light {}
export class PointLight extends Light {
  constructor(hex:number,intensity:number,public distance=10,public decay=2){super(hex,intensity);}
}
export class HemisphereLight extends Light {
  readonly ground:Color;
  constructor(hex:number,ground:number,intensity:number){super(hex,intensity);this.ground=new Color(ground);}
}

/** 自由相机保存相互独立的视图和透视投影。 */
export class PerspectiveCamera extends Object3D {
  readonly projectionMatrix=new Matrix4();
  readonly matrixWorldInverse=new Matrix4();
  private readonly target=new Vector3(0,0,-1);
  constructor(public fov:number,public aspect:number,public near:number,public far:number){super();this.updateProjectionMatrix();}
  /** 根据镜头参数刷新投影。 */ updateProjectionMatrix():void{this.projectionMatrix.perspective(this.fov,this.aspect,this.near,this.far);}
  /** 注视场景目标。 */ lookAt(target:Vector3|number,y=0,z=0):void{
    if(typeof target==='number')this.target.set(target,y,z);else this.target.copy(target);
    this.matrixWorldInverse.lookAt(this.position,this.target);
  }
  /** 刷新视图以及 HUD 使用的矩阵。 */ override updateMatrixWorld(_force=false):void{this.lookAt(this.target);this.matrixWorld.copy(this.matrixWorldInverse).invert();}
  /** 取得准星的世界方向。 */ getWorldDirection(out:Vector3):Vector3{return out.copy(this.target).sub(this.position).normalize();}
}
