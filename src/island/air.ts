import { BufferAttribute,BufferGeometry,Mesh,ShaderMaterial,type Scene } from '../native';
import { randomFrom } from './builder';
import { ZONES } from '../rules';

const VERTEX=`
uniform float time;
attribute vec4 motion;
attribute vec3 kernel;
varying vec2 ellipse;
varying float strength;
void main(){
  float t=fract(time*abs(motion.y)+motion.x);
  vec3 p=position;
  p.y+=motion.y<0.?kernel.z*(1.-t):kernel.z*t;
  p.x+=motion.z*t+sin(t*4.+motion.x*25.)*motion.w;
  p.z+=cos(t*5.+motion.x*30.)*motion.w;
  vec4 eye=viewMatrix*vec4(p,1.);
  eye.xy+=uv*kernel.xy;
  ellipse=uv;
  strength=smoothstep(0.,.15,t)*(1.-smoothstep(.76,1.,t));
  gl_Position=projectionMatrix*eye;
}`;
const FRAGMENT=`
uniform vec3 hue;
uniform float opacity;
varying vec2 ellipse;
varying float strength;
void main(){
  float density=exp(-dot(ellipse,ellipse)*3.8)*strength*opacity;
  if(density<.015)discard;
  gl_FragColor=vec4(hue,density);
  #include <colorspace_fragment>
}`;
// 各项依次控制笔触宽高、垂直射程、气流速度、横向漂移、扩散和覆盖密度。
const STREAMS=[
  [.21,.078,.65,.29,1.8,.32,.54], [.067,.14,1.6,-.45,.04,.04,.60],
  [1.58,.46,1.17,.19,.70,.60,.46], [.083,.39,4.5,-.81,.03,.12,.81],
  [.14,.07,1.70,-.15,.40,.31,.47], [.10,.14,2.6,.46,.62,.43,.91],
  [.31,.08,1.30,.30,1.9,.23,.47], [.095,.078,3.3,-.36,-2.36,.27,.88],
] as const;

/** 以世界空间椭圆高斯生成盐尘、漏水、毒雾、瀑流、灰尘、火星、烟和飞雪。 */
export class ExpeditionAir{
  private readonly streams:Mesh[]=[];
  constructor(scene:Scene){
    const rng=randomFrom(270709),corners=[[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]];
    for(const [i,zone] of ZONES.entries()){
      const [w,h,rise,rate,wind,drift,opacity]=STREAMS[i];
      const centers:number[]=[],uv:number[]=[],motion:number[]=[],kernels:number[]=[];
      const count=i===2?42:i===3||i===7?104:44;
      for(let j=0;j<count;j++){
        const side=j%2?-1:1;
        const x=i===3?-4.93+rng()*.22:i===2||i===5?side*(5.0+rng()*2.60):(rng()-.5)*21;
        const z=zone.position[2]+(rng()-.5)*(i===3?7.68:19);
        const y=i===0||i===2||i===5?.16:i===3?.23:.38+rng()*1.3;
        const size=.65+rng()*.78,phase=rng(),speed=rate*(.68+rng()*.65);
        for(const corner of corners){
          centers.push(x,y,z);uv.push(...corner);motion.push(phase,speed,wind,drift);kernels.push(w*size,h*size,rise);
        }
      }
      const form=new BufferGeometry();
      form.setAttribute('position',new BufferAttribute(new Float32Array(centers),3));
      form.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));
      form.setAttribute('motion',new BufferAttribute(new Float32Array(motion),4));
      form.setAttribute('kernel',new BufferAttribute(new Float32Array(kernels),3));
      const rgb=[[.83,.66,.44],[.56,.75,.76],[.49,.68,.18],[.73,.94,.98],[.84,.73,.53],[1,.47,.15],[.72,.64,.54],[.91,.98,1]][i];
      const material=new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},hue:{value:rgb},opacity:{value:opacity}},vertexShader:VERTEX,fragmentShader:FRAGMENT});
      const mesh=new Mesh(form,material);mesh.renderOrder=4;mesh.frustumCulled=false;scene.add(mesh);this.streams.push(mesh);
    }
  }
  /** 仅更新当前能看见的相邻气候带。 */
  update(time:number,z:number):void{
    this.streams.forEach((mesh,i)=>{
      mesh.visible=Math.abs(z-ZONES[i].position[2])<22;
      if(mesh.visible)(mesh.material as ShaderMaterial).uniforms.time.value=time;
    });
  }
}
