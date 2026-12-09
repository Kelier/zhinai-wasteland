/** 世界坐标分色的盐草、潮砂和岩层，在近景按画素成簇，远景逐渐合并细笔触。 */
export const COASTAL_PAINT=`
void paintForeshore(vec2 world,float inland,inout vec3 pigment,inout vec3 n,inout float rough,inout float film){
  float footprint=max(length(dFdx(world)),length(dFdy(world)));
  vec2 p=mix(floor(world*10.)*.1,world,smoothstep(.07,.22,footprint));
  float wide=patches(p*vec2(.21,.14)),detail=patches(p*.64);
  float shore=1.-smoothstep(5.,12.,inland);
  float beach=smoothstep(56.,65.,p.y);
  float windrow=sin(p.y*.63+p.x*.52+3.4*wide);
  float meadow=wide*.57+detail*.34+.09*windrow+.12*shore+(1.-beach)*.18;
  float lane=smoothstep(2.1,5.4,abs(p.x)+wide*1.8);
  float sod=smoothstep(.48,.57,meadow)*lane;
  float wet=beach*smoothstep(.40,.68,wide*.65+detail*.35+.12*windrow)*(1.-sod);
  vec3 sand=mix(vec3(.32,.214,.126),vec3(.58,.442,.258),floor((wide*.72+detail*.28)*5.)/4.);
  float ripple=sin(p.y*8.2+p.x*3.0+2.8*patches(p*.77));
  sand+=vec3(.084,.063,.034)*smoothstep(.62,.91,ripple)*(.34+.66*wet)*(1.-smoothstep(.10,.37,footprint));
  sand=mix(sand,vec3(.146,.205,.188),wet*.70);
  vec3 sodColor=mix(vec3(.056,.128,.089),vec3(.28,.35,.126),smoothstep(.40,.75,meadow));
  // 叶片落在错行的世界格内，大块同色间留下成组的亮尖和深根。
  vec2 rows=p*vec2(1.73,2.7);
  rows.x+=.47*mod(floor(rows.y),2.);
  vec2 id=floor(rows),f=fract(rows);
  float seed=cell(id),stems=f.y+.2*f.x;
  float tuft=max(1.-smoothstep(.075,.20,abs(f.x-.33-f.y*.34)),1.-smoothstep(.05,.16,abs(f.x-.70+.19*f.y)));
  tuft*=smoothstep(.14,.34,stems)*(1.-smoothstep(.57,.92,stems))*step(.29,seed);
  float resolvable=1.-smoothstep(.115,.37,footprint);
  sodColor+=tuft*resolvable*mix(vec3(.064,.12,.049),vec3(.225,.19,.066),seed);
  float pebbles=step(.80,cell(floor(p*3.2)))*(1.-smoothstep(.12,.30,length(fract(p*3.2)-vec2(.5,.42))));
  sand+=vec3(.12,.10,.068)*pebbles*resolvable;
  pigment=mix(sand,sodColor,sod);
  float road=(1.-beach)*(1.-smoothstep(11.4,12.8,abs(p.x)));
  pigment=mix(pigment,vec3(.115,.139,.134)*(.84+.33*wide),road);
  float frost=(1.-smoothstep(-79.,-63.,p.y))*(.5+.5*wide);
  pigment=mix(pigment,vec3(.44,.56,.62),frost);
  n=normalize(n+vec3(.09*ripple*(1.-sod)+.09*tuft*sod,.0,.045*(detail-.5))*resolvable);
  rough=mix(.90,.49,wet);film=wet*.21*(1.-sod);
}
void paintRock(vec3 world,vec3 n,inout vec3 pigment,inout float rough){
  vec2 p=floor(vec2(world.x*.77+world.z,world.y)*14.)/14.;
  float bedding=p.y*17.+p.x*.49+patches(world.xz*.83)*4.;
  float ore=smoothstep(.77,.96,sin(bedding))*smoothstep(.32,.65,patches(world.xz*.58+1.7));
  pigment*=.85+.25*patches(world.xz*2.2);
  pigment+=vec3(.091,.067,.039)*ore*(1.-.6*max(0.,n.y));
  float wrack=(1.-smoothstep(-1.10,-.69,world.y))*(.3+.7*patches(world.xz*1.64));
  pigment=mix(pigment,vec3(.040,.115,.087),wrack*.79);rough=mix(.83,.37,wrack);
}`;
