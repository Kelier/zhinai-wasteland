import { renderSize } from './native/detailZoom';
import { BrowserGpu, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OUTDOOR_ATMOSPHERE,
  PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, type Atmosphere } from './native';

export interface PixelRenderer {
  renderer: BrowserGpu;
  width: number;
  height: number;
  drawCalls: number;
  atmosphere:Atmosphere;
  resize: (displayWidth: number, displayHeight: number, pixels: number, detail?:number,integerGrid?:boolean) => void;
  draw: (world: Scene,camera: PerspectiveCamera,time:number,interest:Vector3) => void;
  dither: (enabled: boolean) => void;
  palette: (index: number) => void;
}

/** 初始化原生场景、像素像幅与后处理。 */
export function createRenderer(canvas: HTMLCanvasElement): PixelRenderer {
  const renderer = new BrowserGpu(canvas);
  const result: PixelRenderer = {
    renderer,width:640,height:360,drawCalls:0,
    atmosphere:{...OUTDOOR_ATMOSPHERE},
    resize(displayWidth,displayHeight,pixels,detail=1,integerGrid=false){
      const size=renderSize(displayWidth,displayHeight,pixels,detail,window.devicePixelRatio,integerGrid);
      result.width=size.width;result.height=size.height;
      renderer.resize(result.width,result.height);
    },
    draw(world,camera,time,interest){
      renderer.render(world,camera,result.atmosphere,time,interest);
      result.drawCalls=renderer.info.render.calls;
    },
    dither(enabled){result.atmosphere.dither=enabled;},
    palette(index){result.atmosphere.tint=[[1,1,1],[.81,.98,1.11],[1.09,.88,.70]][index] as [number,number,number];},
  };
  return result;
}

export interface SplatAsset { mesh: Mesh; count: number; }

const HEADER_END = new TextEncoder().encode('end_header');
const SPLAT_VS = `
  attribute vec3 center;
  attribute vec3 scaling;
  attribute vec4 quaternion;
  attribute vec4 pigment;
  uniform vec2 targetSize;
  uniform vec3 actorFocus;
  uniform float keepActor;
  varying float visibility;
  varying vec2 kernel;
  varying vec4 shade;
  varying vec2 seed;
  vec3 spin(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
  vec2 projected(vec3 v,vec3 c){
    vec2 factor=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    if(projectionMatrix[3][3]>.5) return factor*v.xy;
    return factor*(v.xy/(-c.z) + c.xy*v.z/(c.z*c.z));
  }
  void main(){
    vec3 c=(modelViewMatrix*vec4(center,1.)).xyz;
    visibility=1.;
    if(keepActor>.5){
      vec3 eyeFocus=(viewMatrix*vec4(actorFocus,1.)).xyz;
      vec2 delta=(c.xy-eyeFocus.xy)/vec2(1.12,1.04);
      if(c.z>eyeFocus.z+.7)visibility=mix(.045,1.,smoothstep(.70,1.26,length(delta)));
    }
    shade=pigment;
    kernel=position.xy;
    seed=center.xz;
    if(c.z>-.13){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec2 a=projected(mat3(modelViewMatrix)*spin(vec3(scaling.x,0.,0.),quaternion),c)*targetSize*.5;
    vec2 b=projected(mat3(modelViewMatrix)*spin(vec3(0.,scaling.y,0.),quaternion),c)*targetSize*.5;
    vec2 d=projected(mat3(modelViewMatrix)*spin(vec3(0.,0.,scaling.z),quaternion),c)*targetSize*.5;
    float e=a.x*a.x+b.x*b.x+d.x*d.x+.28;
    float g=a.y*a.y+b.y*b.y+d.y*d.y+.28;
    float f=a.x*a.y+b.x*b.y+d.x*d.y;
    float mid=(e+g)*.5, gap=length(vec2((e-g)*.5,f));
    vec2 axis=abs(f)>.00001?normalize(vec2(f,mid+gap-e)):(e>=g?vec2(1.,0.):vec2(0.,1.));
    vec2 minor=vec2(-axis.y,axis.x);
    float footprintLimit=max(targetSize.x,targetSize.y)*.28;
    vec2 offset=axis*min(footprintLimit,sqrt(max(.25,mid+gap)))*position.x
      +minor*min(footprintLimit,sqrt(max(.25,mid-gap)))*position.y;
    gl_Position=projectionMatrix*vec4(c,1.);
    gl_Position.xy+=offset*2./targetSize*gl_Position.w;
  }`;
const SPLAT_FS = `
  varying float visibility;
  varying vec2 kernel;
  varying vec4 shade;
  varying vec2 seed;
  void main(){
    float q=dot(kernel,kernel);
    if(q>6.25) discard;
    float alpha=shade.a*exp(-q*.5)*visibility;
    float coverage=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+floor(seed*735.),vec2(.06711056,.00583715))));
    if(alpha<coverage || alpha<.095) discard;
    gl_FragColor=vec4(shade.rgb,1.);
    #include <colorspace_fragment>
  }`;

/** 读取预处理的真实高斯 PLY，投影三维协方差并在共享像素深度中合成。 */
export async function loadFountain(pixel: PixelRenderer): Promise<SplatAsset> {
  // 在线版在游戏启动后加载扫描数据，离线构建仍将数据嵌入单文件。
  const { default: fountainUrl } = await import('./assets/fountain.ply.gz?inline');
  const response = await fetch(fountainUrl);
  if (!response.ok || !response.body) throw new Error('无法读取喷泉扫描。');
  const decompressed = response.body.pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(decompressed).arrayBuffer();
  const data = new Uint8Array(buffer);
  let offset = -1;
  for(let i=0;i<Math.min(data.length,65536);i++){
    if(HEADER_END.every((byte,j)=>data[i+j]===byte)) { offset=i+HEADER_END.length; break; }
  }
  if(offset<0) throw new Error('扫描的 PLY 文件头无效。');
  if(data[offset]===13) offset++;
  if(data[offset++]!==10) throw new Error('扫描 PLY 字段分隔无效。');
  const header = new TextDecoder().decode(data.subarray(0,offset));
  const count=Number(header.match(/element vertex (\d+)/)?.[1]);
  if(!Number.isInteger(count)||count<1||offset+count*56!==buffer.byteLength) throw new Error('扫描 PLY 数据长度不匹配。');

  const coordinates = new Float32Array(count*3);
  const scales = new Float32Array(count*3);
  const orientation = new Float32Array(count*4);
  const pigment = new Float32Array(count*4);
  const view = new DataView(buffer,offset);
  const rgb = new Color();
  for(let i=0;i<count;i++){
    const at=i*56;
    for(let axis=0;axis<3;axis++){
      coordinates[i*3+axis]=view.getFloat32(at+axis*4,true);
      scales[i*3+axis]=Math.max(.012,Math.min(.7,Math.exp(view.getFloat32(at+(7+axis)*4,true))));
    }
    const w=view.getFloat32(at+40,true), x=view.getFloat32(at+44,true);
    const y=view.getFloat32(at+48,true), z=view.getFloat32(at+52,true);
    const length=Math.hypot(w,x,y,z)||1;
    orientation.set([x/length,y/length,z/length,w/length],i*4);
    rgb.setRGB(...[3,4,5].map(channel=>Math.max(.03,Math.min(1,.5+.282095*view.getFloat32(at+channel*4,true)))) as [number,number,number]).convertSRGBToLinear();
    const opacity = 1/(1+Math.exp(-view.getFloat32(at+24,true)));
    pigment.set([rgb.r,rgb.g,rgb.b,opacity],i*4);
  }
  return splatMesh(pixel,coordinates,scales,orientation,pigment);
}

/** 上传实景扫描或程序地标的统一高斯缓冲区。 */
export function splatMesh(pixel:PixelRenderer,coordinates:Float32Array,scales:Float32Array,orientation:Float32Array,pigment:Float32Array):SplatAsset{
  const count=coordinates.length/3;
  const geometry = new InstancedBufferGeometry();
  // 四个基础顶点共用一套坐标，中心、颜色和协方差每实例独立读取。
  const base = new PlaneGeometry(5,5);
  geometry.setAttribute('position',base.getAttribute('position'));
  geometry.setIndex(base.index);
  geometry.setAttribute('center',new InstancedBufferAttribute(coordinates,3));
  geometry.setAttribute('scaling',new InstancedBufferAttribute(scales,3));
  geometry.setAttribute('quaternion',new InstancedBufferAttribute(orientation,4));
  geometry.setAttribute('pigment',new InstancedBufferAttribute(pigment,4));
  geometry.instanceCount=count;
  const material=new ShaderMaterial({
    uniforms:{targetSize:{value:[pixel.width,pixel.height]}},
    vertexShader:SPLAT_VS,fragmentShader:SPLAT_FS,depthTest:true,depthWrite:true,
  });
  const mesh=new Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=5;
  mesh.onBeforeRender=()=>{material.uniforms.targetSize.value=[pixel.width,pixel.height];};
  return {mesh,count};
}

export { projectHud } from './native';
