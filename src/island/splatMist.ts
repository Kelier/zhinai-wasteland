import {BufferAttribute,BufferGeometry,Color,Mesh,ShaderMaterial,Vector3} from '../native';

const VERTEX=`
uniform float clock;
uniform vec3 subject;
attribute vec2 cell;
varying vec2 ellipse;
varying float intensity;
float seed(vec2 p){return fract(sin(dot(p,vec2(41.713,87.397)))*18341.199);}
void main(){
  // 环形窗口每次只更替最外圈格点。中心由世界格子决定，走动和转动镜头时雾团留在原位。
  vec2 home=floor(subject.xz/3.8),tile=home+cell;
  float a=seed(tile),b=seed(tile+17.6);
  vec2 at=(tile+vec2(a,b))*3.8+vec2(sin(clock*.13+a*7.)*.73,cos(clock*.10+b*6.)*.45);
  vec3 center=vec3(at.x,.65+b*1.72,at.y);
  vec4 eye=viewMatrix*vec4(center,1.),focus=viewMatrix*vec4(subject+vec3(0.,.7,0.),1.);
  float behind=focus.z-eye.z;
  intensity=smoothstep(1.7,6.9,behind)*(1.-smoothstep(9.,13.,length(at-subject.xz)));
  float skew=(a-.5)*.48;
  eye.xy+=vec2(uv.x*(1.65+a*2.1),uv.y*(.36+b*.65)+uv.x*skew);
  ellipse=uv;
  gl_Position=projectionMatrix*eye;
}`;
const FRAGMENT=`
uniform vec3 tint;
varying vec2 ellipse;
varying float intensity;
void main(){
  float weight=exp(-3.6*dot(ellipse,ellipse))*intensity;
  // 固定像素网点提供印刷雾边，保留高斯核的不透明度衰减。
  float dotMask=mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),4.);
  float alpha=floor(weight*16.+dotMask*.25)/16.*.22;
  if(alpha<.012)discard;
  gl_FragColor=vec4(tint,alpha);
  #include <colorspace_fragment>
}`;

/** 一次绘制四十九个深度测试椭圆核，在镜头远侧形成有空隙的世界空间雾层。 */
export class SplatMist{
 private readonly material:ShaderMaterial;
 readonly mesh:Mesh;
 constructor(){
  const form=new BufferGeometry(),corners=[[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]],uv:number[]=[],cells:number[]=[];
  for(let z=-3;z<=3;z++)for(let x=-3;x<=3;x++)for(const corner of corners){uv.push(...corner);cells.push(x,z);}
  form.setAttribute('position',new BufferAttribute(new Float32Array(cells.length/2*3),3));
  form.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));form.setAttribute('cell',new BufferAttribute(new Float32Array(cells),2));
  this.material=new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},subject:{value:new Vector3()},tint:{value:new Color(0xb1c5bc)}},vertexShader:VERTEX,fragmentShader:FRAGMENT});
  this.mesh=new Mesh(form,this.material);this.mesh.frustumCulled=false;this.mesh.renderOrder=3;
 }
 /** 根据角色、站点光色和画质设置更新相同的雾核缓冲。 */
 update(time:number,focus:Vector3,color:number,visible:boolean):void{
  this.mesh.visible=visible;
  if(!visible)return;
  this.material.uniforms.clock.value=time;this.material.uniforms.subject.value=focus;
  (this.material.uniforms.tint.value as Color).setHex(color);
 }
}
