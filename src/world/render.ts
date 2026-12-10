import type {Frame} from './relief';
const VERTEX=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 ink;
uniform vec4 view;
out vec3 colour;
void main(){
  float x=(point.x-view.x)*view.z;
  float y=(view.y-point.z*.82+point.y)*view.w;
  gl_Position=vec4(x,y,-(point.z+point.y*.82)*.003,1.);
  colour=ink;
}`;
const FRAGMENT=`#version 300 es
precision highp float;
in vec3 colour;out vec4 outColour;
void main(){outColour=vec4(colour,1.);}`;
/** 地图与纵剖面使用相同的 WebGL2 深度缓冲，静止镜头复用已提交的网格。 */
export class ReliefRenderer{
  private gl:WebGL2RenderingContext;
  private program:WebGLProgram;
  private buffer:WebGLBuffer;
  private view:WebGLUniformLocation|null;
  private count=0;
  private dirty=true;
  private lastView='';
  /** 创建本地图台的专用材质。 */
  constructor(private canvas:HTMLCanvasElement){
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true});
    if(!gl)throw new Error('浏览器未提供 WebGL2 上下文');
    this.gl=gl;this.program=gl.createProgram()!;
    for(const [kind,source] of [[gl.VERTEX_SHADER,VERTEX],[gl.FRAGMENT_SHADER,FRAGMENT]] as const){
      const shader=gl.createShader(kind)!;gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader)??'测绘着色器错误');
      gl.attachShader(this.program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(this.program);if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error('地形材质链接失败');
    gl.useProgram(this.program);this.view=gl.getUniformLocation(this.program,'view');this.buffer=gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    for(const i of [0,1]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);}
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.clearColor(.080,.147,.167,1);
  }
  /** 切换地表状态或纵剖层时再上传顶点。 */
  upload(mesh:Float32Array):void{this.gl.bufferData(this.gl.ARRAY_BUFFER,mesh,this.gl.STATIC_DRAW);this.count=mesh.length/6;this.dirty=true;}
  /** 按实际像素密度绘制，位置、路线与点击标记共享同一投影。 */
  draw(frame:Frame):void{
    const gl=this.gl,w=this.canvas.clientWidth,h=this.canvas.clientHeight,d=Math.min(1.6,devicePixelRatio||1);
    if(!w||!h)return;
    const pw=Math.round(w*d),ph=Math.round(h*d);
    if(pw!==this.canvas.width||ph!==this.canvas.height){this.canvas.width=pw;this.canvas.height=ph;this.dirty=true;}
    const viewKey=[frame.cx,frame.cy,frame.width,frame.height].join(',');
    if(!this.dirty&&this.lastView===viewKey)return;
    this.lastView=viewKey;
    this.dirty=false;const s=Math.min(w/frame.width,h/frame.height);gl.viewport(0,0,pw,ph);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(this.view,frame.cx,frame.cy,s*2/w,s*2/h);gl.drawArrays(gl.TRIANGLES,0,this.count);
  }
  /** 回营地或投入实战时归还显存和画布上下文。 */
  dispose():void{this.gl.deleteBuffer(this.buffer);this.gl.deleteProgram(this.program);this.gl.getExtension('WEBGL_lose_context')?.loseContext();}
}
