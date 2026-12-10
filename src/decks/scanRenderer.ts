import {BoxGeometry} from '../native/scene';
import {SCAN_FLOORS,scanBoxes,scanProjection,type ScanCamera,type ScanBox} from './scanModel';

const VERTEX=`#version 300 es
layout(location=0) in vec3 vertex;layout(location=1) in vec3 normal;
layout(location=2) in vec3 center;layout(location=3) in vec3 size;
layout(location=4) in vec3 ink;layout(location=5) in vec2 signal;
uniform vec4 rotation;uniform vec4 frame;uniform vec4 lens;
out vec3 N;out vec3 rgb;out vec3 local;out vec3 position;flat out vec2 tag;
void main(){
 vec3 p=center+vertex*size;
 if(signal.y<0.)p.y*=lens.y;
 p.y+=(8.5-signal.x)*lens.y*(1.-lens.z);
 float d=dot(p.xz,rotation.yx),u=p.x*rotation.x-p.z*rotation.y;
 float v=p.y*rotation.z-d*rotation.w;
 gl_Position=vec4((u-frame.x)*frame.z,(v-frame.y)*frame.w,-(d*rotation.z+p.y*rotation.w)*.035,1.);
 N=normal;rgb=ink;local=vertex;position=p;tag=signal;
}`;
const FRAGMENT=`#version 300 es
precision highp float;
in vec3 N;in vec3 rgb;in vec3 local;in vec3 position;flat in vec2 tag;out vec4 color;
uniform vec4 lens;uniform float clock;
void main(){
 float chosen=1.-step(.3,abs(tag.x-lens.x));vec3 n=normalize(N);
 float light=.56+.53*max(dot(n,normalize(vec3(-.4,.92,.33))),0.)+.12*max(n.z,0.);
 vec3 dye=mix(rgb,vec3(.15,.53,.54),.31*(1.-chosen));
 vec3 lit=dye*light*(.79+.26*chosen)+vec3(.018,.042,.053);
 vec3 a=abs(local)*2.;float rim=max(min(a.x,a.y),max(min(a.x,a.z),min(a.y,a.z)));
 float line=smoothstep(.91,.995,rim);
 lit+=line*mix(vec3(.035,.082,.078),vec3(.16,.119,.056),chosen);
 // 足够大的朝上面片刻出板材接缝；缩成整井时自动淡去亚像素纹理。
 vec2 panel=position.xz*vec2(5.,8.);
 float footprint=max(fwidth(panel.x),fwidth(panel.y));
 vec2 seamDist=abs(fract(panel+.5)-.5);
 float seam=1.-smoothstep(.012,.07,min(seamDist.x,seamDist.y));
 float grain=fract(sin(dot(floor(panel*2.),vec2(31.37,73.93)))*4375.83);
 lit*=1.+max(n.y,0.)*(1.-smoothstep(.12,.43,footprint))*(grain*.11-.033-seam*.26);
 lit+=min(1.,abs(tag.y))*dye*.52;
 float band=fract((position.y+position.z*.23)*.17-clock*.13);
 lit+=vec3(.07,.23,.20)*max(0.,1.-abs(band-.5)*27.);
 lit+=chosen*(1.-lens.z)*vec3(.12,.081,.021);
 color=vec4(lit,1.);
}`;

/** 编译测绘材质，保留驱动给出的错误说明。 */
function compile(gl:WebGL2RenderingContext,type:number,code:string):WebGLShader{
  const shader=gl.createShader(type)!;gl.shaderSource(shader,code);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error(error??'测绘材质编译失败');}
  return shader;
}

/** 将每种扫描模式一次提交为一个实例化批次，拖动镜头只更新投影矩阵。 */
export class ScanRenderer{
  private readonly gl:WebGL2RenderingContext;
  private readonly program:WebGLProgram;
  private readonly vao:WebGLVertexArrayObject;
  private readonly mesh:WebGLBuffer;
  private readonly instances:WebGLBuffer;
  private readonly locations:Record<string,WebGLUniformLocation|null>;
  private readonly batches=new Map<number,Float32Array>();
  private key=-2;
  private count=0;
  /** 在独立画布中创建正交扫描器，离开即释放上下文。 */
  constructor(private readonly canvas:HTMLCanvasElement){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:true});
    if(!gl)throw new Error('当前浏览器无法开启三维扫描。');
    this.gl=gl;
    const vs=compile(gl,gl.VERTEX_SHADER,VERTEX),fs=compile(gl,gl.FRAGMENT_SHADER,FRAGMENT);
    const program=gl.createProgram()!;this.program=program;gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)??'测绘程序链接失败');
    this.locations=Object.fromEntries(['frame','lens','rotation','clock'].map(name=>[name,gl.getUniformLocation(program,name)]));
    this.vao=gl.createVertexArray()!;gl.bindVertexArray(this.vao);
    this.mesh=gl.createBuffer()!;this.instances=gl.createBuffer()!;
    const cube=new BoxGeometry(),data:number[]=[],v=cube.getAttribute('position').array,n=cube.getAttribute('normal').array;
    for(const i of cube.index!.array)data.push(v[i*3],v[i*3+1],v[i*3+2],n[i*3],n[i*3+1],n[i*3+2]);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.mesh);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);}
    gl.bindBuffer(gl.ARRAY_BUFFER,this.instances);
    for(const [i,dim,offset] of [[2,3,0],[3,3,12],[4,3,24],[5,2,36]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,dim,gl.FLOAT,false,44,offset);gl.vertexAttribDivisor(i,1);
    }
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  }
  /** 整井采用简化建筑，单层使用全部构件与真实的门宽。 */
  private loadBatch(key:number):void{
    if(key===this.key)return;
    const gl=this.gl;let buffer=this.batches.get(key);
    if(!buffer){
      const data:number[]=[],detail=key>=0;
      for(const floor of detail?[SCAN_FLOORS[key]]:SCAN_FLOORS){
        const boxes=scanBoxes(floor,detail);
        if(!detail&&floor.index<17)for(const off of [-.15,.15]){
          const strut:ScanBox=[off,-.50,-.13,.036,1,.036,0x70a596,-.4];boxes.push(strut);
        }
        for(const [x,y,z,w,h,d,hue,glow] of boxes)data.push(x,y,z,w,h,d,(hue>>16&255)/255,(hue>>8&255)/255,(hue&255)/255,floor.index,glow);
      }
      buffer=new Float32Array(data);this.batches.set(key,buffer);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,this.instances);gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW);
    this.key=key;this.count=buffer.length/11;
  }
  /** 按视窗尺寸与观察角度绘制当前切片。 */
  draw(view:ScanCamera,time:number):void{
    const gl=this.gl,w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(w<2||h<2)return;
    const density=Math.min(1.5,window.devicePixelRatio||1);
    if(this.canvas.width!==Math.round(w*density)||this.canvas.height!==Math.round(h*density)){
      this.canvas.width=Math.round(w*density);this.canvas.height=Math.round(h*density);
    }
    gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);gl.bindVertexArray(this.vao);this.loadBatch(view.detail?view.index:-1);
    const p=scanProjection(view,w,h),u=this.locations;
    gl.uniform4f(u.frame,p.midX,p.midY,p.scale*2/w,p.scale*2/h);
    gl.uniform4f(u.rotation,Math.cos(view.yaw),Math.sin(view.yaw),Math.cos(view.pitch),Math.sin(view.pitch));
    gl.uniform4f(u.lens,view.index,view.gap,Number(view.detail),0);
    gl.uniform1f(u.clock,time);gl.drawArraysInstanced(gl.TRIANGLES,0,36,this.count);
  }
  /** 释放顶点、实例缓存和上下文，避免切换试玩和扫描时积累 GPU 资源。 */
  dispose():void{
    const gl=this.gl;gl.deleteVertexArray(this.vao);gl.deleteBuffer(this.mesh);gl.deleteBuffer(this.instances);gl.deleteProgram(this.program);
    this.batches.clear();gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
