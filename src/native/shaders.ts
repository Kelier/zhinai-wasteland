import { COASTAL_PAINT } from './coastalPaint';

// 同一阵风函数用于着色和阴影，固定的草根不随叶尖移动。
const LEAF_WIND=`
  in float windWeight;uniform float windTime;
  vec3 sway(vec3 p){
    float a=sin(windTime*1.25+p.x*.67+p.z*.44)+.35*sin(windTime*2.17-p.z*.85);
    return vec3(.053*a,.007*a,.027*a)*windWeight;
  }
`;
export const SURFACE_VERTEX=`
  in vec3 position,normal,color,instanceTint;
  in vec2 uv;
  in vec4 matrix0,matrix1,matrix2,matrix3;
  uniform mat4 modelMatrix,viewMatrix,projectionMatrix,lightMatrix;
  uniform float instanceOn,paintOn;
  ${LEAF_WIND}
  out vec3 vPoint,vNormal,vColor,vLocal;
  out vec2 vUv;
  out vec4 vShadow;
  void main(){
    mat4 model=modelMatrix;
    if(instanceOn>.5) model=model*mat4(matrix0,matrix1,matrix2,matrix3);
    vec4 world=model*vec4(position,1.);
    world.xyz+=sway(world.xyz);vPoint=world.xyz;
    vNormal=normalize(transpose(inverse(mat3(model)))*normal);
    vColor=mix(vec3(1.),color,paintOn)*mix(vec3(1.),instanceTint,instanceOn);
    vUv=uv;vLocal=position;
    vShadow=lightMatrix*world;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;

export const SURFACE_FRAGMENT=`
  in vec3 vPoint,vNormal,vColor,vLocal;
  in vec2 vUv;
  in vec4 vShadow;
  uniform vec3 cameraPosition,baseColor,emissiveColor,ambientTint,groundTint,sunColor,sunDirection,fogColor,roofFocus;
  uniform vec4 lampPosition[7],lampColor[7];
  uniform vec3 orthographicEye;
  uniform float surfaceWet;
  uniform float fogDensity,roughness,metalness,tile,opacity,lit,mapOn,shadowOn,fogOn,roofReveal,cutawayHalfSpan;
  uniform sampler2D signTex,shadowTex,localShadowTex;
  uniform mat4 localLightMatrix;uniform float localLamp;
  uniform highp sampler2DArray colorAtlas,normalAtlas,roughAtlas,glowAtlas;
  layout(location=0) out vec4 outColor;layout(location=1) out vec4 outFilm;
  float cell(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float patches(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(cell(i),cell(i+vec2(1,0)),f.x),mix(cell(i+vec2(0,1)),cell(i+1.),f.x),f.y);
  }
  ${COASTAL_PAINT}
  float visibility(vec3 n){
    vec3 p=vShadow.xyz/vShadow.w *.5+.5;
    if(shadowOn<.5||any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;
    float bias=max(.00028,.0015*(1.-max(0.,dot(n,sunDirection))));
    float z=p.z-bias;
    vec2 px=1./vec2(textureSize(shadowTex,0));
    // 接触处保持硬边。遮挡体离受光面越远，半影核越宽。
    float center=texture(shadowTex,p.xy).r;
    float penumbra=clamp(.75+max(0.,z-center)*68.,.75,3.0);
    float sum=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      float weight=float((2-abs(x))*(2-abs(y)));
      float depth=texture(shadowTex,p.xy+vec2(x,y)*px*penumbra).r;
      sum+=weight*smoothstep(-.00032,.00032,depth-z);
    }
    return .09+.91*sum/16.;
  }
  // 只衰减投下这道影子的现场灯；其余照明仍显出被遮挡一侧的轮廓。
  float localVisibility(vec3 world,vec3 n,vec3 l){
    vec4 clip=localLightMatrix*vec4(world+n*.012,1.);
    if(clip.w<=0.)return 1.;
    vec3 p=clip.xyz/clip.w*.5+.5;
    if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;
    vec2 texel=1./vec2(textureSize(localShadowTex,0));
    float bias=.00042+.0007*(1.-max(0.,dot(n,l))),shade=0.;
    for(int y=0;y<2;y++)for(int x=0;x<2;x++){
      float d=texture(localShadowTex,p.xy+(vec2(x,y)-.5)*texel*1.8).r;
      shade+=smoothstep(-.00018,.00018,d-p.z+bias);
    }
    float border=clamp(min(min(p.x,1.-p.x),min(p.y,1.-p.y))*12.,0.,1.);
    return mix(1.,.14+.86*shade*.25,border);
  }
  vec3 brdf(vec3 n,vec3 eye,vec3 l,vec3 color,vec3 albedo,float r,float m){
    float nl=max(dot(n,l),0.), nv=max(dot(n,eye),.007);
    if(nl<=0.)return vec3(0.);
    vec3 h=normalize(eye+l);
    float a=r*r,b=a*a,nh=max(dot(n,h),0.),eh=max(dot(eye,h),0.);
    float d=b/(3.14159*pow(nh*nh*(b-1.)+1.,2.)+.001);
    float k=pow(r+1.,2.)*.125;
    float g=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k);
    vec3 f0=mix(vec3(.04),albedo,m);
    vec3 f=f0+(1.-f0)*pow(1.-eh,5.);
    vec3 diffuse=albedo*(1.-f)*(1.-m)*.3183;
    return (diffuse+d*g*f/(4.*nl*nv+.004))*color*nl;
  }
  void main(){
    if(roofReveal>.5){
      vec3 fromFocus=vPoint-roofFocus;
      vec3 axis=normalize(cameraPosition-roofFocus);
      // 在当前舱内剖去朝向镜头的两面前墙，保留完整的墙脚、碰撞体与投影。
      if(cutawayHalfSpan>0.){
        float pitch=cutawayHalfSpan*2.;
        vec2 room=floor(roofFocus.xz/pitch+.5)*pitch;
        vec2 local=(vPoint.xz-room)*sign(axis.xz);
        float rim=cutawayHalfSpan-1.54;
        bool front=(local.x>rim&&abs(local.y)<cutawayHalfSpan+.42)||(local.y>rim&&abs(local.x)<cutawayHalfSpan+.42);
        if(front&&max(local.x,local.y)<cutawayHalfSpan+.57&&vPoint.y>.76)discard;
      }
      float toward=dot(fromFocus,axis);
      float lateral=length(fromFocus-axis*toward);
      float edge=fract(dot(floor(gl_FragCoord.xy),vec2(.7548,.56984)));
      if(toward>1.3&&vPoint.y>roofFocus.y+.56&&lateral<2.40&&edge>smoothstep(1.14,2.40,lateral)*.88)discard;
    }
    if(tile==-5.){
      vec2 d=vUv*2.-1.;float a=opacity*pow(1.-smoothstep(.035,1.,dot(d,d)),1.6);
      outColor=vec4(baseColor,a);outFilm=vec4(0.,0.,0.,a);return;
    }
    vec3 n=normalize(vNormal);
    vec3 albedo=baseColor*vColor;
    float r=roughness,film=0.;vec3 emissive=emissiveColor;
    if(tile==-20.)paintForeshore(vPoint.xz,vUv.x,albedo,n,r,film);
    if(tile==-21.)paintRock(vPoint,n,albedo,r);
    if(tile<=-8.&&tile>=-15.){
      vec3 cell=floor(vLocal*32.);
      float salt=fract(sin(dot(cell,vec3(43.17,17.91,71.13)))*4375.23);
      float band=.5+.5*sin(vLocal.y*25.+sin(vLocal.z*11.)*1.2+vLocal.x*3.);
      float lod=1.-smoothstep(.011,.052,length(fwidth(vLocal)));
      float wear=smoothstep(.82,.98,salt)*lod;
      albedo*=.87+.17*band+.09*salt*lod;
      if(tile==-10.)albedo=mix(albedo,vec3(.19,.15,.075),wear*.39);
      else if(tile==-12.)albedo*=1.-(.18+.12*salt)*smoothstep(.89,.99,band)*lod;
      else albedo=mix(albedo,vec3(.28,.245,.19),wear*.28);
      r=clamp(r+(salt-.5)*.21*lod,.20,.94);
    }
    if(mapOn>.5){
      vec4 ink=texture(signTex,vUv);
      float phosphor=smoothstep(.17,.84,max(ink.r,max(ink.g,ink.b)));
      bool backlit=max(emissiveColor.r,max(emissiveColor.g,emissiveColor.b))>.01;
      outColor=vec4(ink.rgb*(backlit?.81+1.18*phosphor:.55+.42*phosphor),ink.a);
      // 绿通道记录搪瓷上的深色油墨，光晕合成时保留笔画内部的明暗反差。
      float lettering=1.-smoothstep(.035,.26,dot(ink.rgb,vec3(.2126,.7152,.0722)));
      outFilm=vec4(0.,lettering,0.,ink.a);return;
    }
    if(tile>=0.){
      vec3 a=abs(n);
      vec2 uvWorld=a.y>=a.x&&a.y>=a.z?vPoint.xz:a.x>=a.z?vPoint.zy:vPoint.xy;
      bool groundBand=tile>=6.&&tile<14.;
      vec2 coords=uvWorld*(tile>=16.?.21:groundBand?.30:.43);
      vec3 t=vec3(coords,tile);
      vec3 skin=texture(colorAtlas,t).rgb;
      albedo*=skin*1.49+.34;
      if(groundBand){
        float broad=patches(uvWorld*.31),pore=patches(uvWorld*1.20);
        float stain=smoothstep(.30,.76,broad*.72+pore*.28);
        float damp=(tile==8.||tile==9.)?.39:tile==13.?.11:.24;
        albedo*=mix(vec3(.63,.71,.64),vec3(1.10,1.06,.94),stain);
        if(n.y>.72&&(tile==6.||tile==8.||tile==12.)){
          float shoulder=smoothstep(1.7,4.5,abs(vPoint.x)+sin(vPoint.z*.63)*.58);
          float moss=shoulder*smoothstep(.39,.78,pore*.38+broad*.62);
          albedo*=mix(vec3(1.),vec3(.35,.49,.27),moss*.86);
        }
        r-=damp*(1.-stain);
      }
      r=clamp(r*.48+texture(roughAtlas,t).r*.52,.13,1.);
      // 潮砂、甲板和金属表面的低洼处积水，高处仍保留原来的粗糙纹理。
      if(n.y>.68&&(groundBand||tile==1.||tile==14.||tile==4.||tile==0.)){
        float basin=patches(uvWorld*vec2(.42,.21))*.66+patches(uvWorld*.95)*.34;
        float coverage=smoothstep(.38,.66,basin+.26*(surfaceWet-.52));
        film=coverage*surfaceWet*(tile==6.?.68:tile==13.?.48:tile==4.?.53:tile==0.?.40:1.);
        albedo*=1.-film*.40;r=mix(r,.145,film);
      }
      vec3 local=texture(normalAtlas,t).xyz*2.-1.;
      // 用像素在表面覆盖的世界尺寸淡出微观纹理，斜看铁轨时避免高频闪烁。
      vec2 footprintX=dFdx(uvWorld),footprintY=dFdy(uvWorld);
      float detailWeight=1.-smoothstep(.010,.043,max(length(footprintX),length(footprintY)));
      bool brushed=tile==1.||tile==14.||tile==16.||tile==18.;
      vec2 density=brushed?vec2(.9,2.7):vec2(1.7);
      vec3 micro=textureGrad(normalAtlas,vec3(uvWorld*density+vec2(.37,.23),tile),footprintX*density,footprintY*density).xyz*2.-1.;
      local.xy+=micro.xy*detailWeight*(brushed?.32:.19);
      local.xy*=1.-film*.66;
      vec3 tangent=normalize(cross(abs(n.y)>.95?vec3(0.,0.,1.):vec3(0.,1.,0.),n));
      n=normalize(n+tangent*local.x*.59+cross(n,tangent)*local.y*.59);
      emissive+=texture(glowAtlas,t).rgb*.68;
    }
    vec3 pn=cameraPosition-vPoint;
    float dist=length(pn);
    vec3 eye=length(orthographicEye)>.1?orthographicEye:pn/max(.001,dist);
    vec3 c=albedo;
    if(lit>.5){
      float skyWeight=smoothstep(-.88,.95,n.y);
      c=albedo*mix(groundTint,ambientTint,skyWeight);
      float fresnel=pow(1.-max(dot(n,eye),0.),3.);
      c+=mix(groundTint,ambientTint,skyWeight)*fresnel*(.022+.13*metalness)*(1.-.65*r);
      float sunlit=visibility(n);
      c*=mix(.52,1.0,sunlit);
      c+=brdf(n,eye,sunDirection,sunColor,albedo,r,metalness)*sunlit;
      if(tile<0.){
        // 活动机件与毛皮从冷天光获得极窄的轮廓反光，在背光面仍可辨认朝向。
        float rim=pow(1.-max(dot(n,eye),0.),2.6)*smoothstep(-.30,.73,dot(n,vec3(-.57,.72,-.39)));
        c+=vec3(.024,.048,.079)*rim;
      }
      if(tile==15.){
        float transmitted=.18+.45*abs(n.y)+.36*max(dot(-n,sunDirection),0.);
        c+=albedo*sunColor*transmitted*.19*sunlit;
      }
      for(int i=0;i<7;i++){
        vec3 ray=lampPosition[i].xyz-vPoint;
        float distance=length(ray);
        float radius=lampPosition[i].w;
        float fall=clamp(1.-distance/max(.01,radius),0.,1.);
        vec3 l=ray/max(.001,distance);
        vec3 radiance=lampColor[i].rgb*fall*fall*2.0;
        if(float(i)==localLamp&&fall>0.)radiance*=localVisibility(vPoint,n,l);
        c+=brdf(n,eye,l,radiance,albedo,r,metalness);
        if(film>.02){
          // 有限面积灯源在水平水膜上形成随镜头方向移动的倒影。
          vec3 reflected=reflect(-eye,n);
          float alignment=max(dot(reflected,l),0.);
          float lobe=pow(alignment,mix(21.,72.,film));
          c+=radiance*lobe*film*(.095+.060*pow(1.-max(0.,eye.y),3.));
        }
      }
    }
    // 蛙皮接收局部光影，但减弱环境灯对黑白肤色的染色。
    if(tile==-22.)c=vec3(dot(c*.83+albedo*.19,vec3(.2126,.7152,.0722)));
    c+=emissive;
    float fogDistance=max(0.,dist-(length(orthographicEye)>.1?25.:3.));
    c=mix(c,fogColor,(1.-exp(-pow(fogDistance*fogDensity,1.75)))*fogOn);
    float pigment=tile==-24.?.36:tile==-22.?1.:tile==-23.?.62:(lit<.5||max(emissive.r,max(emissive.g,emissive.b))>.12)?.25:0.;
    outColor=vec4(c,opacity);outFilm=vec4(film,0.,pigment,opacity);
  }`;

export const SHADOW_VERTEX=`
  in vec3 position;in vec4 matrix0,matrix1,matrix2,matrix3;
  ${LEAF_WIND}
  uniform mat4 modelMatrix,lightMatrix;uniform float instanceOn;
  void main(){mat4 model=modelMatrix;if(instanceOn>.5)model=model*mat4(matrix0,matrix1,matrix2,matrix3);vec4 world=model*vec4(position,1.);world.xyz+=sway(world.xyz);gl_Position=lightMatrix*world;}
`;
export const SHADOW_FRAGMENT=`void main(){}`;

export const FULLSCREEN_VERTEX=`
  out vec2 texCoord;
  void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));texCoord=p;gl_Position=vec4(p*2.-1.,0.,1.);}
`;

// 四分之一宽高的亮部缓冲保留小灯丝，先逐像素取亮再缩小。
export const GLOW_EXTRACT=`
  in vec2 texCoord;out vec4 result;
  uniform sampler2D source;uniform vec2 sampleStep;uniform float threshold;
  void main(){
    vec3 sum=vec3(0.);
    for(int y=0;y<4;y++)for(int x=0;x<4;x++){
      vec3 c=texture(source,texCoord+(vec2(x,y)-1.5)*sampleStep).rgb;
      float power=mix(dot(c,vec3(.2126,.7152,.0722)),max(c.r,max(c.g,c.b)),.64);
      float mask=smoothstep(threshold*.64,threshold*1.32,power);
      sum+=c*mask*min(1.,5.0/max(.001,power));
    }
    result=vec4(sum/16.,1.);
  }`;

// 分离高斯核在小缓冲上卷积；主色缓冲继续使用最近邻像素采样。
export const GLOW_BLUR=`
  in vec2 texCoord;out vec4 result;
  uniform sampler2D source;uniform vec2 sampleStep;
  void main(){
    vec3 c=texture(source,texCoord).rgb*.183;
    for(int i=1;i<=5;i++){
      float f=float(i),weight=exp(-f*f/9.6)*.183;
      c+=(texture(source,texCoord+sampleStep*f).rgb+texture(source,texCoord-sampleStep*f).rgb)*weight;
    }
    result=vec4(c,1.);
  }`;

export const POST_FRAGMENT=`
  in vec2 texCoord;
  out vec4 displayColor;
  uniform sampler2D sceneColor,sceneDepth,halation,filmMask;
  uniform mat4 invProjection,projection,invView;
  uniform vec2 texel;
  uniform vec3 tint,fogColor,artParams;
  uniform vec4 artRamp[4];
  uniform vec4 volumeLamp[3],volumeTint[3];
  uniform float dither,grain,pixelInk,time,aoOn,ssrOn,dofOn,bloomOn,fogOn,focus,focusLine,exposure;
  float rand(vec2 p){return fract(sin(dot(p,vec2(27.13,71.29)))*43758.545);}
  float bayer(vec2 p){
    vec2 q=mod(floor(p),2.);float i=q.x+q.y*2.;
    return (i==0.?0.:i==1.?2.:i==2.?3.:1.);
  }
  vec3 viewPos(vec2 uv,float d){
    vec4 v=invProjection*vec4(uv*2.-1.,d*2.-1.,1.);
    return v.xyz/v.w;
  }
  vec3 sampleP(vec2 p){return texture(sceneColor,clamp(p,texel*.5,1.-texel*.5)).rgb;}
  float luminance(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  vec3 bright(vec3 c){float l=luminance(c),k=clamp(l-.56,0.,.56);return c*max(l-.84,k*k/.99)/(l+.001);}
  // 四段色卡使用显示空间明度，纸张、胶片和荧光屏各自保留不同的层次。
  vec3 lookupArtRamp(float y){
    float t=clamp(y,0.,1.)*3.;
    if(t<1.)return mix(artRamp[0].rgb,artRamp[1].rgb,t);
    if(t<2.)return mix(artRamp[1].rgb,artRamp[2].rgb,t-1.);
    return mix(artRamp[2].rgb,artRamp[3].rgb,t-2.);
  }
  vec3 artGrade(vec3 color,float ordered){
    float y=clamp(luminance(color),0.,1.);
    if(artParams.x<1.5){
      // 更浅的中间调形成留白，暗部按三像素斜线排刀，固定纹路不会随时间闪烁。
      float cut=mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),4.)==0.?-.42:.14;
      float paper=clamp((y-.07)*1.22,0.,1.);
      float plate=floor(5.*paper+.5+(ordered*.52+cut)*dither)/5.;
      return lookupArtRamp(plate);
    }
    if(artParams.x<2.5){
      float curve=y*.55+smoothstep(0.,1.,y)*.45;
      return lookupArtRamp(curve)+(color-y)*.52;
    }
    if(artParams.x<3.5){
      float scan=mod(floor(gl_FragCoord.y),3.)==0.?.90:1.;
      return lookupArtRamp(pow(y,.90))*scan;
    }
    vec3 night=lookupArtRamp(y);
    float warm=smoothstep(.015,.24,color.r-color.b)*smoothstep(.19,.75,y);
    return mix(night,vec3(.95,.32,.66)*(.38+y*.70),warm*.85)+(color-y)*.24;
  }
  void main(){
    vec2 uv=texCoord;
    vec3 c=sampleP(uv);
    vec3 surfaceMask=texture(filmMask,uv).rgb;
    float d=texture(sceneDepth,uv).r;
    vec3 p=viewPos(uv,d);
    if(d<.99997){
      vec3 right=viewPos(uv+vec2(texel.x,0.),texture(sceneDepth,uv+vec2(texel.x,0.)).r)-p;
      vec3 up=viewPos(uv+vec2(0.,texel.y),texture(sceneDepth,uv+vec2(0.,texel.y)).r)-p;
      vec2 leftUv=uv-vec2(texel.x,0.),downUv=uv-vec2(0.,texel.y);
      vec3 left=p-viewPos(leftUv,texture(sceneDepth,leftUv).r),down=p-viewPos(downUv,texture(sceneDepth,downUv).r);
      // 轮廓处使用同一表面的深度导数，减少物体边缘的黑晕和漏光。
      vec3 normalCross=cross(abs(right.z)<abs(left.z)?right:left,abs(up.z)<abs(down.z)?up:down);
      vec3 n=dot(normalCross,normalCross)>1e-12?normalize(normalCross):vec3(0.,0.,1.);
      if(aoOn>.5){
        float occlusion=0.;
        for(int i=0;i<8;i++){
          float t=(float(i)+.31)*.785398;
          vec2 around=uv+vec2(cos(t),sin(t))*texel*(i<4?3.2:7.2);
          vec3 s=viewPos(around,texture(sceneDepth,around).r)-p;
          float range=length(s);
          occlusion+=max(0.,dot(s/(range+.002),n)-.085)*(1.-smoothstep(.10,2.0,range));
        }
        c*=1.-min(.36,occlusion*.11);
      }
      float reflectance=surfaceMask.r;
      if(ssrOn>.5&&reflectance>.055&&-p.z<58.){
        vec3 w=(invView*vec4(n,0.)).xyz;
        if(abs(w.y)>.58){
          vec3 ray=reflect(projection[3][3]>.5?vec3(0.,0.,-1.):normalize(p),n);
          vec3 pt=p+n*.08;
          for(int j=0;j<13;j++){
            float stepSize=.13+float(j)*.113;
            pt+=ray*stepSize;
            vec4 proj=projection*vec4(pt,1.);
            vec2 st=proj.xy/proj.w*.5+.5;
            if(pt.z>=-.04||any(lessThan(st,vec2(.007)))||any(greaterThan(st,vec2(.993))))break;
            float dd=texture(sceneDepth,st).r;
            float diff=viewPos(st,dd).z-pt.z;
            if(dd<.9999&&diff>.055&&diff<stepSize*1.65){
              float edges=smoothstep(.0,.22,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
              vec3 image=sampleP(st);
              float luminous=smoothstep(.16,1.0,max(image.r,max(image.g,image.b)));
              c=mix(c,image,reflectance*edges*(.15+.43*luminous)*(1.-float(j)/18.));break;
            }
          }
        }
      }
      if(fogOn>.5){
        vec3 world=(invView*vec4(p,1.)).xyz;
        vec3 origin=(invView*vec4(viewPos(uv,0.),1.)).xyz;
        vec3 ray=normalize(world-origin);
        float distanceToGround=min(9.,length(world-origin));
        vec3 veil=vec3(0.);
        float opacity=0.;
        for(int i=0;i<5;i++){
          vec3 t=world-ray*distanceToGround*(float(i)+.35)/5.;
          float density=exp(-abs(t.y-1.25)*.56)*(.72+.28*sin(t.x*.32+t.z*.28+time*.38));
          vec3 scatter=fogColor*.14;
          for(int lamp=0;lamp<3;lamp++){
            float around=length(volumeLamp[lamp].xyz-t);
            float reach=clamp(1.-around/max(.02,volumeLamp[lamp].w),0.,1.);
            scatter+=volumeTint[lamp].rgb*reach*reach*.107;
          }
          veil+=scatter*density;
          opacity+=density;
        }
        c=c*exp(-opacity*.021)+veil*(.058+distanceToGround*.0055);
      }
      if(dofOn>.5&&pixelInk<.5){
        float k=smoothstep(.22,.50,abs(uv.y-focusLine-.065*(uv.x-.5)))*smoothstep(3.,16.,abs(-p.z-focus))*1.35;
        k*=1.-.75*smoothstep(.22,.40,projection[1][1]);
        vec2 delta=texel*2.5;
        vec3 soft=(sampleP(uv+delta)+sampleP(uv-delta)+sampleP(uv+vec2(delta.x,-delta.y))+sampleP(uv+vec2(-delta.x,delta.y)))*.25;
        c=mix(c,soft,k*.39);
      }
    }
    if(bloomOn>.5){
      vec3 halo=texture(halation,uv).rgb;
      // 近灯芯保留锐利亮边，远晕由低分辨率光学卷积生成。
      vec3 core=(bright(sampleP(uv+vec2(texel.x*1.5,0.)))+bright(sampleP(uv-vec2(texel.x*1.5,0.)))
                +bright(sampleP(uv+vec2(0.,texel.y*1.5)))+bright(sampleP(uv-vec2(0.,texel.y*1.5))))*.095;
      // 高亮灯芯显出很窄的横向眩光，字面仍由油墨遮罩保护。
      vec2 wing=vec2(texel.x*12.,0.);
      vec3 streak=(bright(texture(halation,uv+wing).rgb)+bright(texture(halation,uv-wing).rgb))*.095;
      c+=(halo*.94+core+streak)*(1.-.92*surfaceMask.g);
    }
    c=max(vec3(0.),c*tint*exposure);
    float lum=luminance(c);
    // 收低场景色度；带发光材质的弹道与警示仍保留独立的信号色。
    c=max(vec3(0.),mix(vec3(lum),c,surfaceMask.b>.16?.94:.53));
    c*=mix(vec3(.84,.94,1.14),vec3(1.035,1.00,.975),smoothstep(.012,.29,lum));
    float peak=max(c.r,max(c.g,c.b));
    float shoulder=peak<.64?peak:.64+.36*(1.-exp(-(peak-.64)/.54));
    c*=shoulder/max(peak,.00001);
    c=mix(c,vec3(1.,.975,.93),smoothstep(2.0,6.0,peak)*.57);
    vec3 gamma=pow(clamp(c,0.,1.),vec3(1./2.2));
    gamma*=mix(.72,1.035,smoothstep(.015,.52,luminance(gamma)));
    gamma*=1.-.19*smoothstep(.2,.76,length((uv-.5)*vec2(1.,.83)));
    float ordered=(bayer(gl_FragCoord.xy)*4.+bayer(gl_FragCoord.xy*.5))/16.-.47;
    if(pixelInk>.5){
      // 以明度分阶保留灯色和阵营色，避免每个颜色通道独立取整后发生色相跳变。
      float inkLum=luminance(gamma);
      float band=floor(inkLum*14.+.5+ordered*dither*.56)/14.;
      gamma*=mix(1.,band/max(.018,inkLum),.86);
      gamma+=vec3(-.012,-.002,.022)*(1.-smoothstep(.13,.47,inkLum));
    }else{
      gamma=floor(gamma*89.+.5+ordered*dither*.64)/89.;
      gamma+=(rand(floor(gl_FragCoord.xy)+floor(time*17.)*.319)-.5)*grain*.007;
    }
    // 比较线左右共用同一次绘制；材质遮罩为弹道、衣料及预警保留识别色。
    if(artParams.x>.5 && artParams.y>0. && (artParams.z<.5 || uv.x>=.5)){
      float signal=smoothstep(.08,.23,surfaceMask.b);
      gamma=mix(gamma,clamp(artGrade(gamma,ordered),0.,1.),artParams.y*(1.-signal));
    }
    // 八阶肤色只作用于蛙身，红领巾另用朱红色阶，在冷暖灯下都保持识别色。
    float value=luminance(gamma);
    if(surfaceMask.b>.83){
      float level=floor(clamp(value,0.,1.)*7.+.5+ordered*.18)/7.;
      gamma=vec3(.055+.91*level);
    }else if(surfaceMask.b>.49){
      float level=floor(clamp(.18+value,0.,1.)*5.+.5)/5.;
      gamma=mix(vec3(.32,.075,.068),vec3(.96,.33,.26),level);
    }
    displayColor=vec4(clamp(gamma,0.,1.),1.);
  }`;
