/** 在远海像素格内绘制港口剪影和独立逐帧变化的蒸汽。 */
export const HARBOR_SKY=`
float line(vec2 p,vec2 a,vec2 b,float radius){
  vec2 ab=b-a;
  float t=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);
  return step(length(p-(a+t*ab)),radius);
}
vec3 harborSky(vec2 cell,float tick){
  vec2 p=floor(cell);
  float x=mod(p.x,164.),y=p.y;
  // 远堤上的储罐和断续屋顶组成较冷的第二层剪影。
  float ridge=7.+floor(2.4*sin(p.x*.063)+1.7*cos(p.x*.11));
  float tank=mod(p.x+11.,78.);
  if(tank<26.)ridge=max(ridge,14.+floor(3.*sin(3.1416*tank/26.)));
  bool covered=y<=ridge;
  vec3 ink=vec3(.030,.061,.088);
  // 起重机的悬臂用两根交叉撑杆连接，保留中间可透光的三角形。
  vec2 q=vec2(x,y);
  float crane=max(line(q,vec2(49.,6.),vec2(51.,32.),1.5),
                  line(q,vec2(59.,6.),vec2(51.,32.),1.));
  crane=max(crane,line(q,vec2(45.,28.),vec2(81.,42.),1.2));
  crane=max(crane,line(q,vec2(51.,36.),vec2(81.,42.),.85));
  crane=max(crane,line(q,vec2(51.,36.),vec2(45.,28.),1.));
  crane=max(crane,line(q,vec2(79.,40.),vec2(79.,22.),.52));
  bool stack=x>=113.&&x<=118.&&y<36.;
  if(crane>.5||stack){covered=true;ink=vec3(.018,.035,.054);}
  if(stack&&y>=29.&&y<=31.)ink=vec3(.12,.074,.075);
  // 蒸汽以固定节拍向海面漂移，轮廓每次只前进整格。
  float drift=mod(tick,32.);
  for(int i=0;i<4;i++){
    float age=mod(drift+float(i)*8.,32.);
    vec2 delta=(q-vec2(116.+floor(age*.70),36.+floor(sqrt(age)*2.1)))/vec2(1.5,1.);
    if(dot(delta,delta)<pow(1.8+age*.105,2.)){
      covered=true;ink=mix(vec3(.087,.101,.128),vec3(.047,.076,.103),age/32.);
    }
  }
  if(x>=115.&&x<=117.&&y==36.&&mod(tick,24.)<4.){covered=true;ink=vec3(.86,.17,.078);}
  vec3 night=mix(vec3(.043,.065,.111),vec3(.009,.015,.040),smoothstep(0.,62.,y));
  float cloud=5.*sin(p.x*.032+tick*.025)+2.*cos(p.x*.083);
  if(abs(y-19.-cloud)<2.||abs(y-47.-cloud*.73)<1.)night+=vec3(.022,.013,.025);
  return covered?ink:night;
}`;
