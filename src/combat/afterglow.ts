import { Color,InstancedBufferAttribute,Mesh,PlaneGeometry,ShaderMaterial,Vector3 } from '../native';

const CAPACITY=192;
const VERTEX=`
  attribute vec4 cloudPoint,cloudShape,cloudColor;
  varying vec2 local;varying vec4 pigment;
  void main(){
    vec4 center=viewMatrix*modelMatrix*vec4(cloudPoint.xyz,1.);
    vec2 axis=position.xy*cloudShape.xy;
    vec2 angle=vec2(cos(cloudShape.z),sin(cloudShape.z));
    center.xy+=vec2(dot(axis,vec2(angle.x,-angle.y)),dot(axis,angle.yx));
    gl_Position=projectionMatrix*center;local=position.xy;pigment=cloudColor;
  }`;
const FRAGMENT=`
  varying vec2 local;varying vec4 pigment;
  void main(){
    float k=dot(local,local);
    if(k>1.)discard;
    float density=exp(-k*4.)*(1.-smoothstep(.68,1.,k));
    gl_FragColor=vec4(pigment.rgb*(1.+density*.35),pigment.a*density);
  }`;

/** 在游戏内部像素网格上绘制软边椭圆光团。深度测试让蒸汽和辉光受墙体遮挡。 */
export class Afterglow {
  private readonly shape=new InstancedBufferAttribute(new Float32Array(CAPACITY*4),4);
  private readonly points=new InstancedBufferAttribute(new Float32Array(CAPACITY*4),4);
  private readonly colors=new InstancedBufferAttribute(new Float32Array(CAPACITY*4),4);
  private readonly hue=new Color();
  private count=0;
  readonly mesh:Mesh;
  /** 复用单张平面与实例缓冲，开火时没有纹理加载。 */
  constructor(){
    const geometry=new PlaneGeometry(2,2);
    geometry.setAttribute('cloudPoint',this.points).setAttribute('cloudShape',this.shape).setAttribute('cloudColor',this.colors);
    this.mesh=new Mesh(geometry,new ShaderMaterial({vertexShader:VERTEX,fragmentShader:FRAGMENT,transparent:true,depthWrite:false,depthTest:true}));
    this.mesh.renderOrder=4;this.mesh.visible=false;
  }
  /** 清空上一帧而保留缓冲。 */
  reset():void{this.count=0;this.mesh.visible=false;}
  /** 写入世界位置、两条投影半轴、转角和局部密度。 */
  puff(at:Vector3,w:number,h:number,angle:number,hex:number,alpha:number):void{
    if(this.count>=CAPACITY)return;
    const i=this.count++*4;this.points.array.set([at.x,at.y,at.z,1],i);this.shape.array.set([w,h,angle,0],i);
    this.hue.setHex(hex);this.colors.array.set([this.hue.r,this.hue.g,this.hue.b,alpha],i);
  }
  /** 整帧雾团只进行一次实例绘制。 */
  commit():void{
    this.mesh.visible=this.count>0;this.mesh.geometry.instanceCount=this.count;
    if(this.count){this.points.needsUpdate=true;this.shape.needsUpdate=true;this.colors.needsUpdate=true;}
  }
}
