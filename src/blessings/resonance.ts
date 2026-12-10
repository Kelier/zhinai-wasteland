import { type Boon } from './catalog';
import { weaponSpec, type FireMode, type HandWeapon } from '../loadout/arsenal';
import type { UpgradeId } from '../rules';
import {EFFECT_DESIGN} from '../loadout/circuitDesign';
import type {EffectId} from '../loadout/skills';
import {Color,InstancedBufferAttribute,Mesh,PlaneGeometry,ShaderMaterial,Vector3} from '../native';

const EFFECTS={
 glassWake:[0x93ecdc,0xb6a3ff,3.2,.86],palimpsest:[0xffa07b,0x92e2cc,3.0,.78],
 storm:[0x65efcd,0xffcf70,3.8,.77],steam:[0x9fdef3,0xffad72,3.7,1.03],
 fault:[0xc3a1fa,0xffba79,4.35,1.04],comet:[0xffb278,0x88e9de,3.3,.82],
 aegis:[0xaad991,0xffdf91,2.9,.94],harpoon:[0x82ded5,0xffb574,3.25,.80],
 pressure:[0xffb078,0xffdd9d,2.15,.48],conduit:[0x87e3d0,0xffdb8f,2.3,.44],
 frost:[0x9ed9f3,0xc7f4ef,2.0,.62],draw:[0xc8a8f5,0x9bdfc5,2.35,.60],
 shield:[0x72ddc4,0xcbf4da,1.48,.80],repair:[0xf19790,0xffe0bb,1.28,.87],
 overdrive:[0xff9154,0xffde85,1.43,.74],stride:[0x94da89,0xe2f6b9,1.47,.70],
 reserve:[0xedbc68,0xffe9a8,1.32,.82],recycle:[0x6ccdd7,0xf5d89d,1.39,.84],reset:[0xa6a2ef,0xe0f0ff,1.49,.76],
 volley:[0xe9b26f,0xffeaca,1.95,.78], scope:[0x84d5bf,0xe0fff3,1.84,.76],
 edge:[0xea9979,0xffe0a2,2.22,.76], lance:[0x87bbf0,0xebfaff,2.15,.85],
} as const;
type AcquisitionShape='volley'|'scope'|'edge'|'lance';
export type Resonance=Exclude<keyof typeof EFFECTS,EffectId|AcquisitionShape>;
type Effect=keyof typeof EFFECTS;
const EFFECT_INDEX=Object.keys(EFFECTS) as Effect[];
const GUN_SHAPES:Record<FireMode,Effect>={
 standard:'scope',fan:'volley',pierce:'lance',pulse:'pressure',frost:'frost',arc:'conduit',
};
const HAND_SHAPES:Record<HandWeapon['form'],Effect>={
 edge:'edge',heavy:'fault',pull:'draw',shock:'conduit',frost:'frost',
};
const CHIP_SHAPES:Record<UpgradeId,Effect>={
 rate:'overdrive',arc:'conduit',guard:'aegis',damage:'pressure',heal:'repair',reload:'recycle',dash:'stride',shield:'shield',
};
const GIFT_SHAPES:Record<string,readonly [Effect,Effect?]>={
 facets:['glassWake'],returnStep:['reset','frost'],etching:['edge','palimpsest'],fixative:['palimpsest'],
 fan:['volley'],reach:['lance'],pierce:['lance','pressure'],focus:['scope'],
 stride:['stride'],dash:['reset'],wake:['stride','conduit'],ambush:['reset','edge'],
 heart:['repair'],shell:['shield'],ward:['aegis','shield'],siphon:['draw','repair'],
 winch:['recycle','draw'],haul:['draw'],crater:['fault'],tether:['draw','conduit'],
 sweep:['edge'],relay:['edge','volley'],salvo:['volley','pressure'],tempo:['overdrive'],
 frost:['frost'],ember:['edge','steam'],vine:['draw','frost'],iron:['lance','conduit'],
};
const CAPACITY=16,LAYERS=3;
interface Impression {kind:Effect;at:Vector3;source:Vector3;angle:number;age:number;strength:number;lift?:number;bridge?:boolean;follow?:Vector3;circuit?:EffectId}

const VERTEX=`
 attribute vec4 sealPoint,sealPose,sealTone,sealGold,sealStart;
 varying vec2 p;varying vec4 cue;varying vec3 ink,foil;
 void main(){
   p=position.xy;cue=sealPose;ink=sealTone.rgb;foil=sealGold.rgb;
   vec4 center=viewMatrix*vec4(sealPoint.xyz,1.);
   if(cue.z<.5){
     vec2 floorPoint=vec2(p.x*cos(cue.w)-p.y*sin(cue.w),p.x*sin(cue.w)+p.y*cos(cue.w))*sealPoint.w;
     center=viewMatrix*vec4(sealPoint.xyz+vec3(floorPoint.x,.078,floorPoint.y),1.);
   }else if(cue.z>1.5){
     vec4 start=viewMatrix*vec4(sealStart.xyz,1.);
     vec2 axis=center.xy-start.xy;vec2 side=vec2(-axis.y,axis.x)/max(.001,length(axis));
     center=mix(start,center,(p.x+1.)*.5);
     center.xy+=side*p.y*min(1.2,.24+length(axis)*.12);
   }else{
     center.yz+=vec2(sealStart.w,sealStart.w*.7);
     center.xy+=vec2(p.x,(p.y+.24)*.92)*sealPoint.w*.78;
   }
   gl_Position=projectionMatrix*center;
 }`;
const FRAGMENT=`
 varying vec2 p;varying vec4 cue;varying vec3 ink,foil;
 const float TAU=6.2831853;
 float stroke(float distance,float width){return 1.-smoothstep(width,width+max(.004,fwidth(distance)*.8),abs(distance));}
 float band(float r,float radius,float w){return stroke(r-radius,w);}
 float segment(vec2 v,vec2 a,vec2 b,float w){vec2 d=b-a;return stroke(length(v-a-clamp(dot(v-a,d)/max(.0001,dot(d,d)),0.,1.)*d),w);}
 float star(vec2 v){return max(0.,1.-(abs(v.x)*abs(v.y)*125.+length(v)*1.8));}
 vec2 spin(vec2 v,float a){return vec2(v.x*cos(a)-v.y*sin(a),v.x*sin(a)+v.y*cos(a));}
 float crest(vec2 v,int k,float t){
   float r=length(v),a=atan(v.y,v.x),s=0.;
   if(k==0){ // 碎镜从两侧展开，三枚不同倾角的菱形构成一片镜翼。
     v.x=abs(v.x);for(int i=0;i<3;i++){float j=float(i);vec2 h=spin(v-vec2(.14+.19*j,.04+.09*j)*(.6+t*.8),-.8+j*.09);s=max(s,stroke(abs(h.x)*2.7+abs(h.y)-(.27-.037*j),.035));}
   }else if(k==1){ // 两道异色方印错转，前后盖在同一点。
     vec2 q=spin(v,.35-t*.8);s=stroke(max(abs(q.x),abs(q.y))-(.28+.14*t),.032);
     q=spin(v,-.38+t*.67);s=max(s,stroke(max(abs(q.x),abs(q.y))-(.18+.10*t),.024));
     s=max(s,segment(q,vec2(-.14,-.08),vec2(.13,.09),.027));
   }else if(k==2||k==9){ // 磁暴分三段折行，留出枝路与弹隙。
     vec2 q=spin(v,.16);s=segment(q,vec2(.17,.75),vec2(-.13,.12),.031);
     s=max(s,segment(q,vec2(-.13,.12),vec2(.12,.19),.030));s=max(s,segment(q,vec2(.12,.19),vec2(-.18,-.48),.028));
     s=max(s,segment(q,vec2(.02,.45),vec2(.30,.28),.014));
   }else if(k==3){ // 三束蒸汽随高度分流，柱顶凝结成弧冠。
     for(int i=-1;i<=1;i++){float n=float(i);float y=v.y+.42;
       float x=n*(.08+.24*y)+.075*sin(y*8.-t*6.+n);
       s=max(s,stroke(v.x-x,.028+.025*max(y,0.))*smoothstep(0.,.13,y)*(1.-smoothstep(.69,.99,y)));}
   }else if(k==4){ // 锚星下落和海床裂隙在相继的节拍出现。
     vec2 q=v-vec2(.21,-.48)*max(0.,.42-t)*2.5;q.y-=max(0.,.36-t)*1.6;
     s=max(segment(q,vec2(.06,.54),vec2(-.025,-.17),.028),segment(q,vec2(-.21,-.05),vec2(-.025,-.18),.030));
     s=max(s,segment(q,vec2(-.025,-.18),vec2(.19,-.04),.030));s=max(s,band(length(q-vec2(.064,.60)),.062,.018));
     s=max(s,star((q-vec2(-.025,-.22))*2.8));
   }else if(k==5){vec2 q=spin(v,-.77);s=star((q-vec2(.04,.23))*1.9);
     for(int i=-1;i<=1;i++){float n=float(i);s=max(s,segment(q,vec2(n*.16,-.65),vec2(n*.06,.18),.021));}
   }else if(k==6){ // 提灯有顶冠、六角灯室和独立的暖色灯芯。
     vec2 q=v;q.y-=.09*sin(t*3.14);s=segment(q,vec2(-.24,.22),vec2(0.,.38),.025);
     s=max(s,segment(q,vec2(0.,.38),vec2(.24,.22),.025));q.x=abs(q.x);
     s=max(s,segment(q,vec2(.19,.2),vec2(.14,-.17),.027));s=max(s,segment(q,vec2(.14,-.17),vec2(0.,-.29),.028));
     s=max(s,star((v-vec2(0.,.02))*2.1));s=max(s,band(length(v-vec2(0.,.48)),.077,.017));
   }else if(k==7||k==11){vec2 q=spin(v,-.7);s=segment(q,vec2(0.,-.69),vec2(0.,.42),.025);
     s=max(s,segment(q,vec2(0.,.42),vec2(-.17,.20),.026));s=max(s,segment(q,vec2(0.,.42),vec2(.12,.19),.026));
     s=max(s,stroke(length(vec2(q.x*1.4,(q.y+.29)*2.7))-.25,.02));
   }else if(k==10){ // 六枚冰棱从中心长出，每枚在两侧生刺。
     for(int i=0;i<6;i++){vec2 q=spin(v,float(i)*TAU/6.);float h=.58+.10*t;
       s=max(s,segment(q,vec2(0.),vec2(0.,h),.023));
       s=max(s,segment(vec2(abs(q.x),q.y),vec2(0.,h*.55),vec2(.12,h*.81),.021));}
   }else if(k==12){ // 拱形护片在外侧合拢，正面留出人物。
     vec2 q=v;q.x=abs(q.x);q.y+=.08;
     s=segment(q,vec2(.04,.55),vec2(.43,.38),.048);
     s=max(s,segment(q,vec2(.43,.38),vec2(.39,-.09),.047));s=max(s,segment(q,vec2(.39,-.09),vec2(.045,-.42),.04));
   }else if(k==13){ // 三枚医疗十字依次上浮。
     for(int i=0;i<3;i++){float j=float(i);vec2 q=v-vec2((j-1.)*.34,fract(t*.94+j*.32)*.82-.31);float h=.13-.018*j;
       s=max(s,max(segment(q,vec2(-h,0.),vec2(h,0.),.044),segment(q,vec2(0.,-h),vec2(0.,h),.045)));}
   }else if(k==14){ // 双列活塞相对泵动，杆头带白热的齿。
     for(int i=0;i<2;i++){vec2 q=spin(v,-.42);q.x+=(float(i)-.5)*.34;q.y+=sin(t*12.+float(i)*3.14)*.12;
       s=max(s,segment(q,vec2(0.,-.33),vec2(0.,.14),.032));s=max(s,stroke(max(abs(q.x)*1.3,abs(q.y-.22))-.15,.030));
       s=max(s,segment(q,vec2(-.1,.46),vec2(0.,.64),.029));}
   }else if(k==15||k==18){ // 推进向前，回闪以相反节奏收回三道折光。
     for(int i=0;i<3;i++){float j=float(i);vec2 q=v;q.x=(k==15?q.x:-q.x)-((j-1.)*.29+.09*sin(t*6.));
       s=max(s,segment(vec2(q.x,abs(q.y)),vec2(.1,0.),vec2(-.10,.22),.031));}
     if(k==18)s=max(s,band(r,.55,.024)*step(.12,v.y));
   }else if(k==16){ // 三发铜壳按次序滑入背包弹托。
     for(int i=0;i<3;i++){float j=float(i);vec2 q=spin(v,-.27);q-=vec2((j-1.)*.25,.15*sin(t*5.+j));
       s=max(s,stroke(max(abs(q.x)*2.6,abs(q.y))-.19,.033));s=max(s,segment(q,vec2(-.075,-.13),vec2(.075,-.13),.024));
       s=max(s,segment(vec2(abs(q.x),q.y),vec2(.061,.20),vec2(.008,.30),.023));}
   }else if(k==17){ // 弹鼓齿轮的齿与内圈反向旋转。
     vec2 q=spin(v,t*4.);float rim=.38+.062*step(.35,cos(8.*atan(q.y,q.x)));
     s=band(r,rim,.029);s=max(s,band(r,.12,.027));for(int i=0;i<3;i++){vec2 h=spin(q,float(i)*TAU/3.);s=max(s,segment(h,vec2(0.,.15),vec2(0.,.34),.024));}
   }
   else if(k==19){ // 三枚曳光弹先合后分，弹头沿各自的轨迹向外飞。
     for(int i=-1;i<=1;i++){float j=float(i);vec2 root=vec2(0.,-.37),tip=vec2(j*(.32+.23*t),.26+.36*t-.14*abs(j));
       s=max(s,segment(v,mix(root,tip,.14+.23*t),tip,.033));
       vec2 q=v-tip;s=max(s,stroke(abs(q.x)*1.35+abs(q.y)-.084,.035));}
   }else if(k==20){ // 四角准星收束，最后在命中点亮起十字。
     vec2 q=abs(v)-(.14+.36*(1.-t)*(1.-t));s=segment(q,vec2(-.13,0.),vec2(0.),.031);
     s=max(s,segment(q,vec2(0.),vec2(0.,-.13),.031));s=max(s,star(v*3.)*smoothstep(.32,.6,t));
   }else if(k==21){ // 两层月牙依次扫过，末端留下断续刀光。
     vec2 q=spin(v,t*2.4-1.2);float arc=smoothstep(-.62,.15,q.y);
     s=band(length(q),.52,.043)*arc;s=max(s,band(length(q+vec2(.08,.02)),.36,.018)*arc);
   }else if(k==22){ // 长轴穿过三道刻度，头部与尾迹分拍出现。
     vec2 q=spin(v,-.8);float head=-.36+t*1.2;s=segment(q,vec2(0.,head-.52),vec2(0.,head),.03);
     for(int i=0;i<3;i++){float z=float(i)*.24-.24;s=max(s,segment(vec2(abs(q.x),q.y),vec2(.09,z),vec2(.18,z),.021));}
   }else{s=max(star(v*1.8),band(r,.26+.23*t,.025));}
   return s;
 }
 void main(){
   int k=int(cue.x+.5);float t=cue.y,r=length(p),a=atan(p.y,p.x);
   float line=0.,hot=0.;float ease=1.-pow(1.-t,2.4);
   if(cue.z<.5){
     float edge=.16+.79*ease;
     if(k==4){for(int i=0;i<3;i++){float u=clamp((t-float(i)*.13)*1.43,0.,1.);float radius=.12+.82*(1.-pow(1.-u,2.));
       line=max(line,band(r,radius,.013+.017*(1.-u))*(1.-smoothstep(.76,1.,u))*step(.002,u));}
       float angle=abs(fract(a/TAU*7.+.5)*2.-1.);hot=stroke(angle+.09*sin(r*27.)-.16,.07)*smoothstep(.1,.28,r)*(1.-smoothstep(edge-.1,edge,r));}
     else if(k==2||k==9){line=band(r,.21+.59*ease+.065*sin(a*7.+t*14.),.018);
       hot=stroke(sin(a*3.+r*10.+t*8.)+.17*sin(r*32.),.12)*smoothstep(.1,.3,r)*(1.-smoothstep(edge-.10,edge,r));}
     else if(k==6){line=band(r,.34+.50*ease,.021);hot=band(r,.26+.46*ease,.016)*smoothstep(-.4,.55,cos(a*8.-t*2.));}
     else if(k==0||k==1){vec2 q=spin(p,t*.60);line=stroke(max(abs(q.x),abs(q.y))-.2-.49*ease,.016);hot=band(r,edge,.012)*step(.03,cos(a*6.+t));}
     else if(k==7||k==11){float coil=fract(r*2.2+a/TAU+t*.90);line=stroke(coil-.5,.048)*smoothstep(.10,.22,r)*(1.-smoothstep(.63,.85,r));}
     else if(k>=12){ // 自身回路的地面只留一小段基线，让抬头轮廓占主导。
       line=band(r,.31+.30*ease,.018)*step(.72,cos(a*3.-t*4.))*.52;}
     else{line=band(r,edge,.024);hot=band(r,edge*.7,.018)*smoothstep(-.2,.5,cos(a*5.-t*3.));}
   }else if(cue.z>1.5){
     float along=p.x*.5+.5;
     if(k==5){ // 彗尾沿真实弹道前进，冷热两股向相反的方向卷曲。
       float head=min(1.18,.19+t*2.7),wake=smoothstep(head-.54,head-.29,along)*(1.-smoothstep(head-.025,head+.04,along));
       float arc=sin(along*3.14159)*.69;
       line=stroke(p.y-arc,.035)*wake;hot=stroke(p.y+arc*.42,.022)*wake;
     }else if(k==9){float jag=(abs(fract(along*5.5+t*.8)*2.-1.)-.5)*sin(along*3.14159);
       line=stroke(p.y-jag*.76,.056);hot=stroke(p.y-jag*.76,.019)+stroke(p.y-jag*.41-.10,.014)*step(.58,along);}
     else{ // 倒刺先钉住目标，回缆时绞线的亮节向施放者移动。
       float tension=sin(along*3.14159)*(.13+.2*t)*sin(along*22.-t*10.);
       line=stroke(p.y-tension,.042);hot=stroke(p.y+tension*.77,.022)*smoothstep(-.55,.6,cos(along*38.+t*17.));
     }
   }else{
     vec2 q=p/(.75+.24*ease);line=crest(q,k,t);
     for(int i=0;i<8;i++){float j=float(i),ang=j*2.399+.47*float(k);
       vec2 c=vec2(cos(ang)*(.25+.44*ease),sin(ang)*(.16+.41*ease)+t*.27);
       vec2 d=spin(p-c,ang);hot=max(hot,max(0.,1.-(abs(d.x)*32.+abs(d.y)*67.)));}
   }
   float fade=(1.-smoothstep(.60,1.,t))*smoothstep(-.04,.07,t);
   float flash=abs(cue.z-1.)<.1?max(0.,1.-r*3.)*max(0.,1.-t*5.)*.58:0.;
   // 双神地面印在第二拍显出不同的断口，按固定像素取样，近景也能看清孔隙。
   if(k<8&&cue.z<.5){
     vec2 q=floor(p*40.+.5)/40.;float rr=length(q),aa=atan(q.y,q.x),echo=0.;
     float pulse=clamp((t-.19)*1.82,0.,1.),mask=sin(pulse*3.14159);
     if(k==0)echo=stroke(abs(q.x)+abs(q.y)*1.6-.18-.65*pulse,.027)*step(.25,cos(aa*4.));
     else if(k==1){vec2 stamp=abs(spin(q,.79-pulse*.38));echo=stroke(max(stamp.x,stamp.y)-.16-.42*pulse,.032)*step(.09,min(stamp.x,stamp.y));}
     else if(k==2)echo=stroke(fract(aa/TAU*6.+rr*1.7+sin(rr*18.)*.22)-.5,.074)*step(.24,rr)*step(rr,.25+.65*pulse);
     else if(k==3)echo=band(length(vec2(q.x,q.y+.08*sin(q.x*8.-pulse*6.))),.27+.47*pulse,.029)*step(.15,sin(aa*5.-pulse*5.));
     else if(k==4)echo=stroke(abs(q.y)-.12*abs(sin(q.x*15.))-.31*abs(q.x),.028)*step(abs(q.x),.12+.77*pulse);
     else if(k==5)echo=stroke(q.y-.71*q.x*q.x+.15,.034)*step(abs(q.x-.01),.19+.65*pulse);
     else if(k==6)echo=stroke(max(abs(q.x)*.86+abs(q.y)*.5,abs(q.y))-.29-.31*pulse,.034)*step(.03,cos(aa*6.));
     else echo=stroke(abs(q.y)-.36*abs(fract((q.x+pulse)*3.)-.5),.028)*step(abs(q.x),.1+.80*pulse);
     hot=max(hot,echo*mask);
   }
   float alpha=clamp(max(line,hot)*fade+flash,0.,.95);if(alpha<.032)discard;
   vec3 color=mix(ink,foil,clamp(hot+flash+.28*line,0.,1.));
   gl_FragColor=vec4(color*(1.00+line*.52+hot*.57)+vec3(.13)*flash,alpha);
 }`;

/** 地面烫印与竖向主形共用一次实例绘制，效果按命中位置遮挡并随战斗时间消褪。 */
export class SealEffects{
 readonly mesh:Mesh;
 private readonly points=new InstancedBufferAttribute(new Float32Array(CAPACITY*LAYERS*4),4);
 private readonly starts=new InstancedBufferAttribute(new Float32Array(CAPACITY*LAYERS*4),4);
 private readonly poses=new InstancedBufferAttribute(new Float32Array(CAPACITY*LAYERS*4),4);
 private readonly tones=new InstancedBufferAttribute(new Float32Array(CAPACITY*LAYERS*4),4);
 private readonly golds=new InstancedBufferAttribute(new Float32Array(CAPACITY*LAYERS*4),4);
 private readonly active:Impression[]=[];
 private readonly colors=EFFECT_INDEX.map(key=>[new Color(EFFECTS[key][0]),new Color(EFFECTS[key][1])] as const);
 private readonly circuitColors=Object.fromEntries(Object.entries(EFFECT_DESIGN).map(([key,item])=>[key,[new Color(item.ink),new Color(item.foil)]])) as Record<EffectId,[Color,Color]>;
 /** 固定容量阻止连续满屏触发时重复创建网格和材质。 */
 constructor(){
   const geometry=new PlaneGeometry(2,2);
   geometry.setAttribute('sealStart',this.starts).setAttribute('sealPoint',this.points).setAttribute('sealPose',this.poses).setAttribute('sealTone',this.tones).setAttribute('sealGold',this.golds);
   this.mesh=new Mesh(geometry,new ShaderMaterial({vertexShader:VERTEX,fragmentShader:FRAGMENT,transparent:true,depthWrite:false,depthTest:true}));
   this.mesh.visible=false;this.mesh.frustumCulled=false;this.mesh.renderOrder=5;
 }
 /** 满池时先回收兵装小印，保留正在收尾的双神大招。 */
 emit(kind:Effect,at:Vector3,source:Vector3,strength=1,lift=0):number{
   if(this.active.length===CAPACITY){
     const small=this.active.findIndex(item=>EFFECT_INDEX.indexOf(item.kind)>=8);
     if(small<0&&EFFECT_INDEX.indexOf(kind)>=8)return EFFECTS[kind][0];
     this.active.splice(Math.max(0,small),1);
   }
   this.active.push({kind,at:at.clone(),source:source.clone(),angle:Math.atan2(at.z-source.z,at.x-source.x),age:0,strength,lift});
   return EFFECTS[kind][0];
 }
 /** 芯片安装瞬间画出对应的实物符号。 */
 install(chip:UpgradeId,hero:Vector3):void{this.emit(CHIP_SHAPES[chip],hero,hero,1,.93);}

 /** 接签时按收益绘制动作。兵装先展示武器类别，再沿朝向盖下其专属效果。 */
 acquire(card:Boon,hero:Vector3,yaw:number):void{
   if(card.type==='duo'){
     this.emit(card.id as Resonance,hero,hero,1.18,1.04);
     return;
   }
   const weapon=card.weapon?weaponSpec(card.weapon):undefined;
   const shapes:readonly [Effect,Effect?]=weapon
     ?[weapon.slot==='melee'?HAND_SHAPES[weapon.form]:GUN_SHAPES[weapon.mode],card.pulse]
     :GIFT_SHAPES[card.id];
   const forward=new Vector3(Math.sin(yaw),0,Math.cos(yaw));
   this.emit(shapes[0],hero,hero,1.06,.96);
   if(shapes[1])this.emit(shapes[1],hero.clone().addScaledVector(forward,1.22),hero,.73,.64);
 }

 /** 在真正的命中点或人物身上放映回路；牵引、跳电仅连接有效目标。 */
 circuit(effect:EffectId,at:Vector3,from?:Vector3,follow?:Vector3):void{
   const previous=this.active.at(-1);
   this.emit(effect,at,from??at,effect==='pressure'?1.25:1);
   const cue=this.active.at(-1);
   if(!cue||cue===previous)return;
   cue.circuit=effect;cue.bridge=Boolean(from);cue.follow=follow;
 }
 /** 切场、重开远征或关闭预览时释放所有未消散的印记。 */
 clear():void{this.active.length=0;this.mesh.visible=false;this.mesh.geometry.instanceCount=0;}
 /** 将三段节奏的进度写入实例缓冲，着色器逐像素画出不同的运动轮廓。 */
 update(dt:number):void{
   let n=0;
   for(let i=this.active.length-1;i>=0;i--){const item=this.active[i]!;
     item.age+=dt;const progress=item.age/EFFECTS[item.kind][3];
     if(progress>=1){this.active.splice(i,1);continue;}
     const k=EFFECT_INDEX.indexOf(item.kind),[ink,foil]=item.circuit?this.circuitColors[item.circuit]:this.colors[k]!;
     if(item.follow)item.at.copy(item.follow).y+=.64;
     const layers=(item.bridge||item.kind==='comet'||item.kind==='harpoon')&&item.at.distanceToSquared(item.source)>.36?3:2;
     for(let layer=0;layer<layers;layer++){const index=n++*4;
       this.points.array.set([item.at.x,item.at.y,item.at.z,EFFECTS[item.kind][2]*item.strength],index);
       this.starts.array.set([item.source.x,item.source.y+.20,item.source.z,item.lift??0],index);
       this.poses.array.set([k,progress,layer,item.angle],index);
       this.tones.array.set([ink.r,ink.g,ink.b,1],index);this.golds.array.set([foil.r,foil.g,foil.b,1],index);
     }
   }
   this.mesh.geometry.instanceCount=n;this.mesh.visible=n>0;
   if(n){for(const attr of [this.points,this.starts,this.poses,this.tones,this.golds])attr.needsUpdate=true;}
 }
}
