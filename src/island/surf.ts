/** 将涌浪、回流泡沫和短波峰绘在世界空间；画面远端只保留可分辨的笔触。 */
export const SURF_PAINT=`
float tideHash(vec2 p){
  vec3 h=fract(vec3(p.xyx)*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
}
float tideNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(tideHash(i),tideHash(i+vec2(1,0)),f.x),mix(tideHash(i+vec2(0,1)),tideHash(i+1.),f.x),f.y);
}
vec3 seaColor(vec2 world,float distance,float reef,float time){
  float footprint=max(length(dFdx(world)),length(dFdy(world)));
  vec2 p=mix(floor(world*11.)/11.,world,smoothstep(.07,.22,footprint));
  float d=max(0.,distance),shallows=1.-smoothstep(.6,12.,d);
  vec2 wind=vec2(dot(p,vec2(.36,.93)),dot(p,vec2(-.93,.36)));
  float swell=sin(wind.y*1.13+.70*sin(wind.x*.46-time*.35)+time*1.46);
  float shoal=tideNoise(p*.21)+.29*tideNoise(p*.62);
  vec3 deep=mix(vec3(.012,.031,.087),vec3(.025,.085,.147),smoothstep(.30,.87,shoal+.16*swell));
  vec3 shelf=mix(vec3(.023,.124,.146),vec3(.062,.254,.225),smoothstep(.33,.80,shoal+.11*swell));
  vec3 water=mix(deep,shelf,shallows);
  // 每行短浪错开间距，波脊前亮后暗，同一波向上仍有安静水域。
  vec2 lanes=vec2(wind.x*.34,wind.y*.86+time*.29+.27*sin(wind.x*.49-time*.28));
  float rowSeed=tideHash(vec2(floor(lanes.y),9.));
  lanes.x=lanes.x*(.70+.73*rowSeed)+rowSeed;
  vec2 id=floor(lanes),f=fract(lanes);
  float seed=tideHash(id),reach=.15+.25*seed;
  float along=(f.x-.5)/reach,arc=.46+(.025+.12*seed)*along*along+.16*(rowSeed-.5)*along+.09*seed;
  float lineWidth=clamp(footprint*.36,.046,.18);
  float gate=(1.-smoothstep(.65,1.,abs(along)))*smoothstep(.12,.39,seed);
  float crest=(1.-smoothstep(lineWidth,lineWidth+.055,abs(f.y-arc)))*gate;
  float trough=(1.-smoothstep(.05,.15,abs(f.y-arc+.15)))*gate;
  water*=1.-.27*trough;
  water+=crest*mix(vec3(.023,.071,.091),vec3(.105,.200,.201),shallows)*(.54+.46*seed);
  // 推向岩脚的破浪和稍晚出现的回沫；边缘连续，外侧浪圈会断成细碎的泡沫岛。
  float drift=tideNoise(p*.86+vec2(time*.16,-time*.12));
  float surge=.5+.5*sin(time*1.32+p.x*.33+p.y*.24+2.1*shoal);
  float breaker=.38+surge*.75+(drift-.5)*.88;
  float edge=d-breaker;
  float front=(1.-smoothstep(.065,.31,abs(edge)))*(.67+.33*drift);
  float lace=(1.-smoothstep(.08,.23,abs(edge+.32)))*smoothstep(.30,.58,drift);
  float inner=(1.-smoothstep(.02,.49,d))*(.24+.32*drift);
  float wash=(1.-smoothstep(.07,.30,abs(edge-1.35-.48*shoal)))*smoothstep(.46,.72,drift+.11*surge);
  float foam=clamp(max(front,max(lace,inner))+.62*wash,0.,1.);
  water=mix(water,vec3(.35,.62,.58),foam);
  water+=vec3(.26,.28,.21)*smoothstep(.73,.92,front)*smoothstep(.30,.68,drift);
  // 浅机位会遮住崖脚，第二列碎浪在更外侧断续翻起，露出水体的厚度。
  float outer=d-(4.2+surge*1.18+shoal*.92);
  float seaBreak=(1.-smoothstep(.08,.36,abs(outer)))*smoothstep(.47,.71,drift+.15*tideNoise(p*.33));
  water=mix(water,vec3(.29,.53,.52),seaBreak*.71);
  float rockLine=reef-(.15+.16*surge+.14*drift);
  // 从水深梯度取迎浪面，背浪侧以零碎薄沫收边。
  vec2 dx=dFdx(world),dy=dFdy(world);
  float det=dx.x*dy.y-dx.y*dy.x;
  vec2 grad=vec2(dy.y*dFdx(reef)-dx.y*dFdy(reef),dx.x*dFdy(reef)-dy.x*dFdx(reef));
  grad*=sign(det)/max(length(grad),.00001);
  float windward=.5+.5*dot(grad,vec2(-.81,.586));
  float collar=(1.-smoothstep(.045,.22,abs(rockLine)))*(.15+.76*windward)*smoothstep(.18,.62,drift);
  water*=1.-.28*(1.-smoothstep(0.,1.1,reef));
  return mix(water,vec3(.48,.68,.61),collar);
}`;
