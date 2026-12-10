import { REGION_DEPTH,SOUTH_HUB } from './regions';
import { SURF_PAINT } from './surf';
import { createTideGeometry,type ShoreKnot } from './coastline';
import { HARBOR_SKY } from './harborHorizon';
import { ExpeditionAir } from './air';
import { AmbientLight, BackSide, Color, DirectionalLight, FogExp2, HemisphereLight, Mesh,
  Scene, ShaderMaterial, SphereGeometry, Vector3, type Atmosphere } from '../native';

const SKY_VERTEX=`
varying vec3 ray;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  ray=p.xyz-cameraPosition;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const SKY_FRAGMENT=`
varying vec3 ray;
uniform float time;
float noise(vec2 p){
  vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
  vec4 a=fract(sin(vec4(dot(i,vec2(47.1,33.2)),dot(i+vec2(1.,0.),vec2(47.1,33.2)),dot(i+vec2(0.,1.),vec2(47.1,33.2)),dot(i+1.,vec2(47.1,33.2))))*47538.51);
  return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
}
void main(){
  vec3 d=normalize(ray);
  float height=max(d.y,0.);
  float heading=atan(d.x,-d.z);
  float warm=max(0.,cos(heading+1.37));
  vec3 horizon=mix(vec3(.077,.172,.174),vec3(.318,.166,.100),pow(warm,4.));
  vec3 c=mix(horizon,vec3(.014,.034,.069),smoothstep(.015,.72,height));
  vec2 p=floor(vec2(heading,d.y)*190.)/190.;
  float formation=noise(p*vec2(4.45,19.)+vec2(time*.017,1.4))+.43*noise(p*vec2(11.,35.))+.14*noise(p*vec2(31.,82.));
  float cloud=smoothstep(.64,.83,formation)*(1.-smoothstep(.55,.88,height))*smoothstep(.015,.12,height);
  vec3 rim=mix(vec3(.10,.24,.25),vec3(.45,.22,.12),pow(warm,5.));
  c=mix(c,rim,cloud*.72);
  c-=vec3(.010,.020,.017)*step(.93,formation)*cloud;
  vec3 moon=normalize(vec3(.36,.15,-.94));
  float glow=pow(max(0.,dot(d,moon)),135.);
  c+=vec3(.081,.142,.131)*glow;
  c+=vec3(.90,1.16,.96)*step(.99979,dot(d,moon))*(1.-cloud*.83);
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  #include <colorspace_fragment>
}`;

const TIDE_VERTEX=`
varying vec2 backdrop;
varying vec2 shoreDepth;
varying vec2 ground;
varying vec3 world;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  ground=p.xz;world=p.xyz;shoreDepth=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
  vec2 screen=gl_Position.xy/gl_Position.w;
  float horizon=.36+3.2*(viewMatrix[1][2]-.259);
  backdrop=vec2(screen.x*projectionMatrix[1][1]/projectionMatrix[0][0],screen.y-horizon);
}`;
const TIDE_FRAGMENT=`
varying vec2 backdrop;
varying vec2 shoreDepth;
uniform float harbor;
${HARBOR_SKY}
varying vec2 ground;
varying vec3 world;
uniform float time;
uniform vec3 viewer;
${SURF_PAINT}
void main(){
  vec3 color=seaColor(ground,shoreDepth.x,shoreDepth.y,time);
  float haze=smoothstep(90.,310.,length(world-viewer));
  color=mix(color,vec3(.030,.060,.094),haze*.68);
  // 仅在露出的海水上合成远景，实景几何和角色始终由深度测试遮挡这层画。
  if(harbor>.001){
    float drift=(viewer.x+viewer.z-84.)*.94;
    vec2 cell=backdrop*145.+vec2(drift+46.,0.);
    vec3 distant=cell.y>=0.?harborSky(cell,floor(time*7.)):mix(color,vec3(.038,.071,.102),.42*smoothstep(-42.,0.,cell.y));
    color=mix(color,distant,harbor*smoothstep(3.,14.,shoreDepth.x));
  }
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`;

interface AirColor { sky:number;fog:number;ground:number; sun:number;density:number;skyEnergy:number;sunPower:number;wet:number; }
const AIR:readonly AirColor[]=[
  {sky:0x7eacd8,fog:0x31485c,ground:0x51445b,sun:0xffbd8e,density:.014,skyEnergy:.56,sunPower:.68,wet:.75},
  {sky:0x87b4dd,fog:0x303c58,ground:0x493e57,sun:0xc3caff,density:.015,skyEnergy:.51,sunPower:.70,wet:.88},
  {sky:0x7ca8ba,fog:0x263e4e,ground:0x474452,sun:0xa7c8af,density:.019,skyEnergy:.59,sunPower:.65,wet:.89},
  {sky:0x7eabc7,fog:0x2d5062,ground:0x3e526c,sun:0xb8d4fe,density:.018,skyEnergy:.60,sunPower:.90,wet:.92},
  {sky:0x9aa8cd,fog:0x393e52,ground:0x53424b,sun:0xffc58d,density:.014,skyEnergy:.58,sunPower:.76,wet:.55},
  {sky:0x9079a7,fog:0x4e2b40,ground:0x652f39,sun:0xf69472,density:.017,skyEnergy:.55,sunPower:.65,wet:.34},
  {sky:0x84a4cf,fog:0x2b3b52,ground:0x4d4553,sun:0xc8c6f5,density:.016,skyEnergy:.55,sunPower:.72,wet:.84},
  {sky:0x8baad4,fog:0x3a4c70,ground:0x526989,sun:0xa8c9ff,density:.017,skyEnergy:.57,sunPower:.78,wet:.70},
];

export const ISLAND_LOOK:Atmosphere={
  ao:true,reflections:true,volume:true,tilt:true,bloom:true,grain:true,
  focus:36,wet:.61,exposure:1.24,dither:true,tint:[1,1,1],
};

/** 把海面、天空和区段气象作为独立场景节点管理。 */
export class CoastalWeather {
  readonly water:ShaderMaterial;
  private readonly air:ExpeditionAir;
  private readonly background:Mesh;
  private readonly sky=new ShaderMaterial({side:BackSide,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:SKY_VERTEX,fragmentShader:SKY_FRAGMENT});
  private readonly light=new HemisphereLight(AIR[0].sky,AIR[0].ground,AIR[0].skyEnergy);
  private readonly sun=new DirectionalLight(AIR[0].sun,AIR[0].sunPower);
  private readonly skyTint=new Color();
  private readonly groundTint=new Color();
  private readonly fogTint=new Color();
  private readonly sunTint=new Color();

  constructor(private readonly scene:Scene,coast:readonly ShoreKnot[]){
    this.air=new ExpeditionAir(scene);
    const background=this.background=new Mesh(new SphereGeometry(460,32,16),this.sky);
    background.renderOrder=-30;background.frustumCulled=false;scene.add(background);
    scene.background=new Color(0x233d49);
    scene.fog=new FogExp2(AIR[0].fog,AIR[0].density);
    this.sun.position.set(-48,37,14);
    scene.add(this.sun,this.light,new AmbientLight(0x94b8e8,.14));
    this.water=new ShaderMaterial({uniforms:{time:{value:0},viewer:{value:new Vector3()},harbor:{value:0}},
      vertexShader:TIDE_VERTEX,fragmentShader:TIDE_FRAGMENT});
    const tide=new Mesh(createTideGeometry(coast),this.water);
    tide.frustumCulled=false;
    scene.add(tide);
  }

  /** 沿主要路线在海岸、城镇和反应堆的光色间渐变。 */
  update(time:number,z:number,viewer:Vector3,output:Atmosphere,menu:boolean):void{
    this.background.position.copy(viewer);
    this.air.update(time,z);
    this.water.uniforms.harbor.value=output.pixelInk&&!menu?Math.min(1,Math.max(0,(z-55)/10)):0;
    this.sky.uniforms.time.value=time;
    this.water.uniforms.time.value=time;this.water.uniforms.viewer.value=viewer;
    const location=Math.max(0,Math.min(AIR.length-1,(SOUTH_HUB-z)/REGION_DEPTH));
    const index=Math.floor(location),part=location-index;
    const from=AIR[index],to=AIR[Math.min(AIR.length-1,index+1)];
    const ease=part*part*(3-2*part);
    blend(this.light.color,this.skyTint,from.sky,to.sky,ease);
    blend(this.light.ground,this.groundTint,from.ground,to.ground,ease);
    blend(this.sun.color,this.sunTint,from.sun,to.sun,ease);
    const fog=this.scene.fog!;
    blend(fog.color,this.fogTint,from.fog,to.fog,ease);
    fog.density=from.density+(to.density-from.density)*ease;
    this.light.intensity=from.skyEnergy+(to.skyEnergy-from.skyEnergy)*ease;
    this.sun.intensity=from.sunPower+(to.sunPower-from.sunPower)*ease;
    output.focus=menu?35.2:36.3;
    output.exposure=menu?1.07:1.10;
    output.wet=from.wet+(to.wet-from.wet)*ease;
  }
}

/** 线性色彩插值，供跨区域光照复用。 */
function blend(output:Color,toColor:Color,a:number,b:number,t:number):void{
  output.setHex(a);toColor.setHex(b);
  output.r+=(toColor.r-output.r)*t;output.g+=(toColor.g-output.g)*t;output.b+=(toColor.b-output.b)*t;
}
