import { ART_FILTERS, DEFAULT_ART_FILTER, filterRamp, type ArtFilter } from './artFilters';
import { Color, Matrix4, Vector3 } from './math';
import { AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, DirectionalLight, HemisphereLight, InstancedMesh, Mesh,
  Object3D, PerspectiveCamera, PointLight, Scene, ShaderMaterial, SurfaceMaterial } from './scene';
import { createMaterialAtlas } from './materials';
import { GLOW_EXTRACT,GLOW_BLUR,FULLSCREEN_VERTEX, POST_FRAGMENT, SHADOW_FRAGMENT, SHADOW_VERTEX, SURFACE_FRAGMENT, SURFACE_VERTEX } from './shaders';

interface Pipeline { program:WebGLProgram;attributes:Map<string,number>;uniforms:Map<string,WebGLUniformLocation|null>; }
interface GlowTarget {framebuffer:WebGLFramebuffer;texture:WebGLTexture;}
interface Target { framebuffer:WebGLFramebuffer;color:WebGLTexture;depth:WebGLTexture;film:WebGLTexture; }
const SHADOW_SIZE=1536;
const LAMP_SHADOW_SIZE=768;
interface LampSample {bulb:PointLight;position:Vector3;weight:number;}
const LIGHT_COUNT=7;
const ZERO=new Color(0);
const EMPTY_FILM=new Float32Array([0,0,0,0]);
const DEFAULT_FOG=new Color(0x769a93);
const DEFAULT_SUN=new Color(0xffdfb0);

/** 可独立调整的屏幕空间合成。 */
export interface Atmosphere {
  ao:boolean; reflections:boolean; volume:boolean; tilt:boolean; bloom:boolean; grain:boolean;
  pixelInk?:boolean;
  focus:number; wet:number; exposure:number; dither:boolean; tint:[number,number,number];
}

/** 野外场景仍有清楚的远距离战斗读图。 */
export const OUTDOOR_ATMOSPHERE:Atmosphere={
  ao:true,reflections:false,volume:false,tilt:false,bloom:true,grain:false,focus:36,wet:0,exposure:1,dither:true,tint:[1,1,1],
};

/** 编译原生 GLSL，兼容项目中自定义着色器的已有声明。 */
function compileShader(gl:WebGL2RenderingContext,kind:number,source:string,custom=false):WebGLShader{
  const shader=gl.createShader(kind);
  if(!shader)throw new Error('GPU 着色器分配失败。');
  const vertex=kind===gl.VERTEX_SHADER;
  let content=source;
  if(custom){
    content=content.replace(/\battribute\b/g,'in').replace(/\bvarying\b/g,vertex?'out':'in')
      .replace(/\btexture2D\b/g,'texture').replace(/#include\s+<colorspace_fragment>/g,'').replace(/\bgl_FragColor\b/g,'nativeOutput');
    if(vertex)content='in vec3 position; in vec2 uv; uniform mat4 modelMatrix,modelViewMatrix,viewMatrix,projectionMatrix; uniform vec3 cameraPosition;\n'+content;
    else {
      // 自定义高斯、海面与透明粒子不继承其下方物体的水膜；透明度决定覆盖量。
      content='layout(location=0) out vec4 nativeOutput;layout(location=1) out vec4 nativeFilm;\n'
        +content.replace(/void\s+main\s*\(/,'void customSurface(')
        +'\nvoid main(){customSurface();nativeFilm=vec4(0.,0.,0.,nativeOutput.a);}';
    }
  }
  gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+content);
  gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
    const error=gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`WebGL2 着色器编译失败: ${error}`);
  }
  return shader;
}

/** 链接着色器并缓存活跃属性。 */
function pipeline(gl:WebGL2RenderingContext,vertex:string,fragment:string,custom=false):Pipeline{
  const program=gl.createProgram();
  if(!program)throw new Error('GPU 管线分配失败。');
  const vs=compileShader(gl,gl.VERTEX_SHADER,vertex,custom),fs=compileShader(gl,gl.FRAGMENT_SHADER,fragment,custom);
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)??'GLSL 链接失败。');
  const attributes=new Map<string,number>();
  const count=Number(gl.getProgramParameter(program,gl.ACTIVE_ATTRIBUTES));
  for(let i=0;i<count;i++){
    const attribute=gl.getActiveAttrib(program,i);
    if(attribute)attributes.set(attribute.name,gl.getAttribLocation(program,attribute.name));
  }
  return {program,attributes,uniforms:new Map()};
}

/** WebGL2 绘制后端。图元、材质、阴影和合成由项目自身维护。 */
export class BrowserGpu {
  readonly gl:WebGL2RenderingContext;
  readonly info={render:{calls:0,shadowCalls:0,instances:0,triangles:0}};
  private readonly atlas;
  private readonly surface;
  private readonly shadowProgram;
  private readonly post;
  private artPreset = DEFAULT_ART_FILTER.preset;
  private artRamp = filterRamp(this.artPreset);
  private readonly artParams = new Float32Array(3);

  /** 只在更换色卡时准备颜色；左右对照复用同一帧。 */
  configureArtFilter(filter: ArtFilter, compare = false): void {
    if (this.artPreset !== filter.preset) {
      this.artPreset = filter.preset;
      this.artRamp = filterRamp(filter.preset);
    }
    this.artParams[0] = ART_FILTERS[filter.preset].mode;
    this.artParams[1] = filter.strength / 100;
    this.artParams[2] = Number(compare);
  }
  private readonly extract;
  private readonly blur;
  private glowTargets:GlowTarget[]=[];
  private glowWidth=1;
  private glowHeight=1;
  private readonly shadowFbo;
  private readonly shadowDepth;
  private readonly lampDepth;
  private readonly lampMatrix=new Matrix4();
  private shadowLamp:PointLight|null=null;
  private readonly vao;
  private readonly hdr:boolean;
  private readonly custom=new WeakMap<ShaderMaterial,Pipeline>();
  private readonly buffers=new WeakMap<BufferAttribute,WebGLBuffer>();
  private readonly canvasTextures=new WeakMap<CanvasTexture,WebGLTexture>();
  private readonly handles=new Set<WebGLBuffer>();
  private readonly programs=new Set<WebGLProgram>();
  private readonly textures=new Set<WebGLTexture>();
  private readonly lightMatrix=new Matrix4();
  private readonly viewProduct=new Matrix4();
  private readonly invProjection=new Matrix4();
  private readonly invView=new Matrix4();
  private target:Target|null=null;
  private width=0;
  private height=0;
  private boundProgram:WebGLProgram|null=null;
  private frame=0;
  private lastScene:Scene|null=null;

  constructor(private readonly canvas:HTMLCanvasElement){
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
    if(!gl)throw new Error('WebGL 2 不可用。');
    this.gl=gl;
    this.hdr=Boolean(gl.getExtension('EXT_color_buffer_float'));
    const vao=gl.createVertexArray();
    if(!vao)throw new Error('无法初始化顶点阵列。');
    this.vao=vao;
    gl.bindVertexArray(vao);
    gl.clearDepth(1);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    this.surface=pipeline(gl,SURFACE_VERTEX,SURFACE_FRAGMENT);
    this.shadowProgram=pipeline(gl,SHADOW_VERTEX,SHADOW_FRAGMENT);
    this.post=pipeline(gl,FULLSCREEN_VERTEX,POST_FRAGMENT);
    this.extract=pipeline(gl,FULLSCREEN_VERTEX,GLOW_EXTRACT);
    this.blur=pipeline(gl,FULLSCREEN_VERTEX,GLOW_BLUR);
    for(const current of [this.surface,this.shadowProgram,this.post,this.extract,this.blur])this.programs.add(current.program);
    this.atlas=createMaterialAtlas(gl);
    for(const texture of Object.values(this.atlas))this.textures.add(texture);
    const shadowFbo=gl.createFramebuffer();
    if(!shadowFbo)throw new Error('无法初始化阴影帧缓冲。');
    this.shadowFbo=shadowFbo;
    this.shadowDepth=this.texture2d(SHADOW_SIZE,SHADOW_SIZE,true);
    this.lampDepth=this.texture2d(LAMP_SHADOW_SIZE,LAMP_SHADOW_SIZE,true);
    gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.shadowDepth,0);
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }

  /** 创建 HDR 色缓冲或世界深度。 */
  private texture2d(w:number,h:number,depth=false,mask=false):WebGLTexture {
    const gl=this.gl,t=gl.createTexture();
    if(!t)throw new Error('无法分配渲染纹理。');
    this.textures.add(t);
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(depth)gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    else if(mask)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    else gl.texImage2D(gl.TEXTURE_2D,0,this.hdr?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,this.hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
    return t;
  }

  /** 根据游戏像素幅面同步色彩与深度附件。 */
  resize(width:number,height:number):void{
    if(this.width===width&&this.height===height)return;
    this.width=width;this.height=height;this.canvas.width=width;this.canvas.height=height;
    const gl=this.gl;
    if(this.target){
      gl.deleteFramebuffer(this.target.framebuffer);
      for(const target of [this.target.color,this.target.depth,this.target.film]){gl.deleteTexture(target);this.textures.delete(target);}
    }
    const color=this.texture2d(width,height),depth=this.texture2d(width,height,true),film=this.texture2d(width,height,false,true),framebuffer=gl.createFramebuffer();
    if(!framebuffer)throw new Error('无法创建像素帧缓冲。');
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,film,0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('像素帧缓冲附件不受此设备支持。');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.target={color,depth,film,framebuffer};
    this.releaseGlow();
    this.glowWidth=Math.max(1,Math.ceil(width/4));this.glowHeight=Math.max(1,Math.ceil(height/4));
    for(let i=0;i<2;i++){
      const texture=this.texture2d(this.glowWidth,this.glowHeight);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      const fbo=gl.createFramebuffer();if(!fbo)throw new Error('灯光缓冲分配失败。');
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
      this.glowTargets.push({texture,framebuffer:fbo});
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }

  /** 缓存统一变量位置。 */
  private uniform(pipe:Pipeline,name:string):WebGLUniformLocation|null{
    if(!pipe.uniforms.has(name))pipe.uniforms.set(name,this.gl.getUniformLocation(pipe.program,name));
    return pipe.uniforms.get(name)??null;
  }

  /** 根据值的维度写入统一变量。 */
  private set(pipe:Pipeline,name:string,value:unknown):void{
    const loc=this.uniform(pipe,name),gl=this.gl;
    if(loc===null)return;
    if(value instanceof Matrix4){gl.uniformMatrix4fv(loc,false,value.elements);return;}
    if(value instanceof Vector3){gl.uniform3f(loc,value.x,value.y,value.z);return;}
    if(value instanceof Color){gl.uniform3f(loc,value.r,value.g,value.b);return;}
    if(typeof value==='number'||typeof value==='boolean'){gl.uniform1f(loc,Number(value));return;}
    if(Array.isArray(value)||value instanceof Float32Array){
      if(value.length===2)gl.uniform2fv(loc,value);
      else if(value.length===3)gl.uniform3fv(loc,value);
      else if(value.length%4===0)gl.uniform4fv(loc,value);
    }
  }

  /** 将一个浏览器纹理绑定到可预测的采样槽。 */
  private bind(pipe:Pipeline,name:string,id:number,value:WebGLTexture,type:number=this.gl.TEXTURE_2D):void {
    const loc=this.uniform(pipe,name),gl=this.gl;
    if(loc===null)return;
    gl.activeTexture(gl.TEXTURE0+id);gl.bindTexture(type,value);gl.uniform1i(loc,id);
  }

  /** 仅在需要时切换程序。 */
  private use(pipe:Pipeline):void{
    if(this.boundProgram===pipe.program)return;
    this.gl.useProgram(pipe.program);this.boundProgram=pipe.program;
  }

  /** 将顶点缓冲直接绑定到指定的着色器输入。 */
  private attribute(index:number,data:BufferAttribute|null,parts=0,offset=0,fallback=1):void{
    const gl=this.gl;
    if(!data){
      gl.disableVertexAttribArray(index);
      gl.vertexAttribDivisor(index,0);
      gl.vertexAttrib4f(index,fallback,fallback,fallback,1);
      return;
    }
    const gpu=this.buffer(data,gl.ARRAY_BUFFER);
    gl.bindBuffer(gl.ARRAY_BUFFER,gpu);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,parts||data.itemSize,gl.FLOAT,data.normalized,parts?data.itemSize*4:0,offset);
    gl.vertexAttribDivisor(index,data.divisor);
  }

  /** 缓存并按变化更新每个顶点流。 */
  private buffer(data:BufferAttribute,type:number):WebGLBuffer{
    const gl=this.gl;
    let gpu=this.buffers.get(data);
    if(!gpu){
      const resource=gl.createBuffer();
      if(!resource)throw new Error('无法创建顶点缓冲。');
      gpu=resource;this.buffers.set(data,gpu);this.handles.add(gpu);data.needsUpdate=true;
    }
    if(data.needsUpdate){
      gl.bindBuffer(type,gpu);gl.bufferData(type,data.array,data.divisor?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);data.needsUpdate=false;
    }
    return gpu;
  }

  /** 发出普通、索引或实例化绘制。 */
  private draw(mesh:Mesh,pipe:Pipeline,shadow=false):void {
    const gl=this.gl,g=mesh.geometry;
    if(g.disposed)return;
    const instances=mesh instanceof InstancedMesh?mesh.count:g.instanceCount;
    if(mesh instanceof InstancedMesh&&instances===0)return;
    for(const [name,location] of pipe.attributes){
      if(mesh instanceof InstancedMesh&&name.startsWith('matrix')){
        this.attribute(location,mesh.instanceMatrix,4,Number(name.at(-1))*16);
      }else if(mesh instanceof InstancedMesh&&name==='instanceTint')this.attribute(location,mesh.instanceColor);
      else this.attribute(location,g.attributes.get(name)??null,0,0,name==='windWeight'?0:1);
    }
    if(!g.attributes.has('position'))return;
    const primitive=mesh.material.wireframe?gl.LINE_STRIP:gl.TRIANGLES;
    let vertices=g.getAttribute('position').count;
    if(g.index){
      vertices=g.index.count;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.buffer(g.index,gl.ELEMENT_ARRAY_BUFFER));
      const type=g.index.array instanceof Uint16Array?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
      if(instances>0)gl.drawElementsInstanced(primitive,vertices,type,0,instances);
      else gl.drawElements(primitive,vertices,type,0);
    }else if(instances>0)gl.drawArraysInstanced(primitive,0,vertices,instances);
    else gl.drawArrays(primitive,0,vertices);
    if(shadow)this.info.render.shadowCalls++;
    else {this.info.render.calls++;this.info.render.instances+=instances;this.info.render.triangles+=Math.round(vertices/3)*Math.max(1,instances);}
  }

  /** 使用光源自身的投影绘制深度，日光和现场主灯共用阴影绘制代码。 */
  private drawShadow(meshes:Mesh[],matrix:Matrix4,texture:WebGLTexture,size:number,time:number):void{
    const gl=this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,texture,0);
    gl.viewport(0,0,size,size);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const pipe=this.shadowProgram;
    this.use(pipe);this.set(pipe,'lightMatrix',matrix);this.set(pipe,'windTime',time);
    for(const mesh of meshes) {
      if(!(mesh.material instanceof SurfaceMaterial)||mesh.material.transparent)continue;
      this.set(pipe,'instanceOn',mesh instanceof InstancedMesh);
      this.set(pipe,'modelMatrix',mesh.matrixWorld);this.draw(mesh,pipe,true);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  /** 按可见性整理可绘制节点和照明节点。 */
  private gather(node:Object3D,meshes:Mesh[],lights:Object3D[]):void{
    if(!node.visible)return;
    if(node instanceof Mesh)meshes.push(node);
    if(node instanceof PointLight||node instanceof AmbientLight||node instanceof DirectionalLight||node instanceof HemisphereLight)lights.push(node);
    for(const child of node.children)this.gather(child,meshes,lights);
  }

  /** 按需上传只含标牌或界面像素的画布颜色。 */
  private canvasImage(map:CanvasTexture):WebGLTexture {
    const existing=this.canvasTextures.get(map);
    if(existing)return existing;
    const gl=this.gl,texture=gl.createTexture();
    if(!texture)throw new Error('无法分配标牌纹理。');
    this.textures.add(texture);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,map.image);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,0);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,map.minFilter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,map.magFilter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(map.minFilter===gl.LINEAR_MIPMAP_LINEAR){
      gl.generateMipmap(gl.TEXTURE_2D);
      // 等轴视角斜看灯牌时，沿字面保留更窄的采样范围。
      const ext=gl.getExtension('EXT_texture_filter_anisotropic');
      if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    this.canvasTextures.set(map,texture);
    return texture;
  }

  /** 选取影响当前行动区域的灯，供直接照明和现场投影使用。 */
  private rankLamps(lights:Object3D[],interest:Vector3):LampSample[]{
    return lights.filter((node):node is PointLight=>node instanceof PointLight&&node.intensity>.005)
      .map(bulb=>{
        const position=new Vector3().applyMatrix4(bulb.matrixWorld);
        const distance=position.distanceTo(interest);
        // 长射程建筑灯可以覆盖相邻镜头，近距离道具则不会被远处高亮灯替换。
        const proximity=Math.max(.03,1-distance/(bulb.distance+11));
        return {bulb,position,weight:bulb.intensity*proximity*proximity};
      }).sort((left,right)=>right.weight-left.weight).slice(0,LIGHT_COUNT);
  }

  /** 以光空间纹素为单位稳定日光投影；近景让阴影纹素集中在角色四周。 */
  private sunProjection(direction:Vector3,interest:Vector3,camera:PerspectiveCamera):void{
    const span=2/Math.max(.001,camera.projectionMatrix.elements[5]);
    const extent=Math.min(30,Math.max(10,Math.ceil((span*Math.max(1,camera.aspect)*.66+5)/2)*2));
    const view=new Matrix4().lookAt(interest.clone().addScaledVector(direction,42),interest);
    const texel=extent*2/SHADOW_SIZE;
    for(const i of [12,13])view.elements[i]=Math.round(view.elements[i]/texel)*texel;
    this.lightMatrix.multiplyMatrices(new Matrix4().orthographic(-extent,extent,-extent,extent,.06,102),view);
  }

  /** 从漫反射、镜面与面积限制光源构建本帧的材质统一变量。 */
  private lighting(pipe:Pipeline,lights:Object3D[],scene:Scene,camera:PerspectiveCamera,sunDirection:Vector3,bulbs:LampSample[]){
    const gl=this.gl;
    const sun=lights.find((node):node is DirectionalLight=>node instanceof DirectionalLight);
    const sky=lights.find((node):node is HemisphereLight=>node instanceof HemisphereLight);
    const ambient=lights.find((node):node is AmbientLight=>node instanceof AmbientLight);
    const c=new Color();
    const fill=sky?.color??DEFAULT_FOG;
    const a=ambient?.color??DEFAULT_FOG;
    const power=sky?.intensity??.7, extra=ambient?.intensity??.19;
    c.setRGB(fill.r*power*.40+a.r*extra*.52,fill.g*power*.40+a.g*extra*.52,fill.b*power*.40+a.b*extra*.52);
    this.set(pipe,'ambientTint',c);
    const ground=sky?.ground??fill;
    this.set(pipe,'groundTint',[ground.r*power*.34+a.r*extra*.53,ground.g*power*.34+a.g*extra*.53,ground.b*power*.34+a.b*extra*.53]);
    const d=sun?.color??DEFAULT_SUN,raw=sun?.intensity??1;
    this.set(pipe,'sunColor',[d.r*raw*2.43,d.g*raw*2.43,d.b*raw*2.43]);this.set(pipe,'sunDirection',sunDirection);
    this.set(pipe,'fogColor',scene.fog?.color??ZERO);this.set(pipe,'fogDensity',scene.fog?.density??0);this.set(pipe,'fogOn',scene.fog!==null);
    const lamp=new Float32Array(LIGHT_COUNT*4),colors=new Float32Array(LIGHT_COUNT*4);
    for(const [i,{bulb,position}] of bulbs.entries()){
      lamp.set([...position.toArray(),bulb.distance],i*4);
      colors.set([bulb.color.r*bulb.intensity,bulb.color.g*bulb.intensity,bulb.color.b*bulb.intensity,1],i*4);
    }
    this.set(pipe,'lampPosition[0]',lamp);this.set(pipe,'lampColor[0]',colors);
    this.set(pipe,'viewMatrix',camera.matrixWorldInverse);this.set(pipe,'projectionMatrix',camera.projectionMatrix);
    this.set(pipe,'cameraPosition',camera.position);
    const view=camera.matrixWorld.elements;
    this.set(pipe,'orthographicEye',camera.projectionMatrix.elements[15]===1?[view[8]!,view[9]!,view[10]!]:[0,0,0]);
    this.set(pipe,'lightMatrix',this.lightMatrix);
    this.set(pipe,'shadowOn',Boolean(sun));
    this.bind(pipe,'shadowTex',1,this.shadowDepth);
    this.bind(pipe,'colorAtlas',2,this.atlas.color,gl.TEXTURE_2D_ARRAY);
    this.bind(pipe,'normalAtlas',3,this.atlas.normal,gl.TEXTURE_2D_ARRAY);
    this.bind(pipe,'roughAtlas',4,this.atlas.roughness,gl.TEXTURE_2D_ARRAY);
    this.bind(pipe,'glowAtlas',5,this.atlas.emissive,gl.TEXTURE_2D_ARRAY);
    return {lamp,colors};
  }

  /** 绘制共享 HDR 深度的场景，并运行所有后处理阶段。 */
  render(scene:Scene,camera:PerspectiveCamera,atmosphere:Atmosphere,time:number,interest:Vector3):void {
    if(!this.target)return;
    const gl=this.gl,target=this.target;
    const meshes:Mesh[]=[],lights:Object3D[]=[];
    scene.updateMatrixWorld();this.gather(scene,meshes,lights);
    const sun=lights.find((node):node is DirectionalLight=>node instanceof DirectionalLight);
    const direction=(sun?.position.clone()??new Vector3(-.4,1,.7)).normalize();
    this.info.render.calls=0;this.info.render.shadowCalls=0;this.info.render.triangles=0;this.info.render.instances=0;
    this.frame++;
    const bulbs=this.rankLamps(lights,interest);
    if(sun&&(this.frame%2===1||this.lastScene!==scene)){
      this.sunProjection(direction,interest,camera);this.drawShadow(meshes,this.lightMatrix,this.shadowDepth,SHADOW_SIZE,time);
    }
    // 给覆盖行动区的一盏高位灯分配独立深度图。其余灯仍参与正常的颜色混合。
    const lampIndex=bulbs.findIndex(({bulb,position})=>position.y>interest.y+1.15&&position.distanceTo(interest)<bulb.distance*.95&&bulb.intensity>2.0);
    const key=bulbs[lampIndex];
    if(key&&(this.frame%3===0||this.shadowLamp!==key.bulb||this.lastScene!==scene)){
      const target=interest.clone().setY(interest.y+.12),up=Math.hypot(key.position.x-target.x,key.position.z-target.z)<.08?new Vector3(0,0,1):new Vector3(0,1,0);
      this.lampMatrix.multiplyMatrices(new Matrix4().perspective(120,1,.19,Math.max(4,key.bulb.distance+3)),new Matrix4().lookAt(key.position,target,up));
      this.drawShadow(meshes,this.lampMatrix,this.lampDepth,LAMP_SHADOW_SIZE,time);
    }
    this.shadowLamp=key?.bulb??null;
    this.lastScene=scene;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target.framebuffer);gl.viewport(0,0,this.width,this.height);
    gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
    gl.clearColor(scene.background.r,scene.background.g,scene.background.b,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.clearBufferfv(gl.COLOR,1,EMPTY_FILM);
    meshes.sort((a,b)=>Number(a.material.transparent)-Number(b.material.transparent)||a.renderOrder-b.renderOrder);
    const shared=this.surface;
    this.use(shared);this.set(shared,'windTime',time);this.set(shared,'surfaceWet',atmosphere.wet);const illumination=this.lighting(shared,lights,scene,camera,direction,bulbs);
    this.set(shared,'localLightMatrix',this.lampMatrix);this.set(shared,'localLamp',lampIndex);this.bind(shared,'localShadowTex',6,this.lampDepth);
    for(const mesh of meshes){
      const material=mesh.material;
      gl.depthMask(material.depthWrite);
      if(material.depthTest)gl.enable(gl.DEPTH_TEST);else gl.disable(gl.DEPTH_TEST);
      if(material.transparent)gl.enable(gl.BLEND);else gl.disable(gl.BLEND);
      mesh.onBeforeRender();
      if(material instanceof ShaderMaterial){
        let pipe=this.custom.get(material);
        if(!pipe){pipe=pipeline(gl,material.vertexShader,material.fragmentShader,true);this.custom.set(material,pipe);this.programs.add(pipe.program);}
        this.use(pipe);
        this.set(pipe,'keepActor',atmosphere.pixelInk&&scene.roofFocus!==null&&mesh.userData.cutaway===true);
        if(scene.roofFocus)this.set(pipe,'actorFocus',scene.roofFocus);
        this.set(pipe,'modelMatrix',mesh.matrixWorld);this.set(pipe,'viewMatrix',camera.matrixWorldInverse);
        this.set(pipe,'modelViewMatrix',this.viewProduct.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld));
        this.set(pipe,'projectionMatrix',camera.projectionMatrix);this.set(pipe,'cameraPosition',camera.position);
        for(const [name,entry] of Object.entries(material.uniforms))this.set(pipe,name,entry.value);
        this.draw(mesh,pipe);continue;
      }
      this.use(shared);
      this.set(shared,'modelMatrix',mesh.matrixWorld);
      this.set(shared,'baseColor',material.color);this.set(shared,'emissiveColor',material.emissive);
      this.set(shared,'opacity',material.opacity);this.set(shared,'roughness',material.roughness);this.set(shared,'metalness',material.metalness);this.set(shared,'tile',material.tile);
      this.set(shared,'lit',material instanceof SurfaceMaterial);this.set(shared,'paintOn',material.vertexColors);
      this.set(shared,'roofReveal',scene.roofFocus!==null&&mesh.userData.cutaway===true);
      this.set(shared,'roofFocus',scene.roofFocus??camera.position);
      this.set(shared,'cutawayHalfSpan',mesh.userData.roomFrame===true?scene.cutawayHalfSpan:0);
      this.set(shared,'instanceOn',mesh instanceof InstancedMesh);this.set(shared,'mapOn',Boolean(material.map));
      // 即使关闭标牌分支，也先绑定有效的二维纹理供 GPU 验证程序。
      this.bind(shared,'signTex',0,material.map?this.canvasImage(material.map):this.shadowDepth);
      this.draw(mesh,shared);
    }
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(false);
    if(atmosphere.bloom)this.bloom(target.color);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.width,this.height);
    const post=this.post;
    this.use(post);
    this.bind(post,'sceneColor',0,target.color);
    this.bind(post,'sceneDepth',1,target.depth);this.bind(post,'halation',2,this.glowTargets[0].texture);this.bind(post,'filmMask',3,target.film);
    this.set(post,'invProjection',this.invProjection.copy(camera.projectionMatrix).invert());
    this.set(post,'projection',camera.projectionMatrix);
    this.set(post,'invView',this.invView.copy(camera.matrixWorld));
    this.set(post,'texel',[1/this.width,1/this.height]);this.set(post,'tint',atmosphere.tint);
    this.set(post,'fogColor',scene.fog?.color??DEFAULT_FOG);
    this.set(post,'volumeLamp[0]',illumination.lamp.subarray(0,12));
    this.set(post,'volumeTint[0]',illumination.colors.subarray(0,12));
    this.set(post,'artParams',this.artParams);
    if (this.artParams[0] > 0) this.set(post,'artRamp[0]',this.artRamp);
    this.set(post,'pixelInk',Boolean(atmosphere.pixelInk));
    this.set(post,'dither',atmosphere.dither);this.set(post,'grain',atmosphere.grain);
    this.set(post,'time',time);this.set(post,'aoOn',atmosphere.ao);this.set(post,'ssrOn',atmosphere.reflections);
    this.set(post,'dofOn',atmosphere.tilt);this.set(post,'bloomOn',atmosphere.bloom);this.set(post,'fogOn',atmosphere.volume);
    // 以犬身或当前拍摄主体为清晰平面，跟拍时焦带随主体投影移动。
    const subject=interest.clone();subject.y+=.72;
    const eye=subject.applyMatrix4(camera.matrixWorldInverse);
    this.set(post,'focus',-eye.z+atmosphere.focus-36.3);
    this.set(post,'focusLine',Math.max(.25,Math.min(.75,eye.applyMatrix4(camera.projectionMatrix).y*.5+.5)));this.set(post,'exposure',atmosphere.exposure);
    gl.drawArrays(gl.TRIANGLES,0,3);
    this.info.render.calls++;
    gl.depthMask(true);
  }

  /** 层切换时回收只属于旧关卡的合并几何。 */
  releaseGeometry(geometry:BufferGeometry):void{
    const sources=[...geometry.attributes.values(),geometry.index].filter(source=>source!==null);
    for(const source of sources){
      const buffer=this.buffers.get(source);
      if(buffer){this.gl.deleteBuffer(buffer);this.handles.delete(buffer);this.buffers.delete(source);}
    }
    geometry.dispose();
  }

  /** 在尺寸变化或退出游戏时释放辉光的两块交换缓冲。 */
  private releaseGlow():void{
    for(const target of this.glowTargets){
      this.gl.deleteFramebuffer(target.framebuffer);this.gl.deleteTexture(target.texture);this.textures.delete(target.texture);
    }
    this.glowTargets=[];
  }

  /** 降采样后各做一次横向与纵向卷积，横向稍宽以模拟港灯玻璃的光晕。 */
  private bloom(color:WebGLTexture):void{
    const gl=this.gl,[a,b]=this.glowTargets;
    gl.viewport(0,0,this.glowWidth,this.glowHeight);
    gl.bindFramebuffer(gl.FRAMEBUFFER,a.framebuffer);this.use(this.extract);
    this.bind(this.extract,'source',0,color);this.set(this.extract,'sampleStep',[1/this.width,1/this.height]);
    this.set(this.extract,'threshold',this.hdr?.88:.70);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,b.framebuffer);this.use(this.blur);this.bind(this.blur,'source',0,a.texture);
    this.set(this.blur,'sampleStep',[1.31/this.glowWidth,0]);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,a.framebuffer);this.bind(this.blur,'source',0,b.texture);
    this.set(this.blur,'sampleStep',[0,.91/this.glowHeight]);gl.drawArrays(gl.TRIANGLES,0,3);
    this.info.render.calls+=3;
  }

  /** 释放整个 GPU 后端持有的缓冲。 */
  dispose():void {
    const gl=this.gl;
    this.releaseGlow();
    for(const buffer of this.handles)gl.deleteBuffer(buffer);
    for(const program of this.programs)gl.deleteProgram(program);
    for(const texture of this.textures)gl.deleteTexture(texture);
    gl.deleteVertexArray(this.vao);gl.deleteFramebuffer(this.shadowFbo);
    if(this.target)gl.deleteFramebuffer(this.target.framebuffer);
  }
}
