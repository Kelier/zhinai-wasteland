import { Group, Scene, Mesh, MeshBasicMaterial } from '../native';
import { islandHalfWidth } from '../physics';
import type { Point } from '../rules';
import { DistrictBuilder,piece,randomFrom } from './builder';
import { DetailGeometry } from './detailGeometry';
import { fieldBeat,groundPoint,PROVINCES,provincePaths,REGION_DEPTH,type GroundPoint } from './regions';

const TAU=Math.PI*2,IRON=0x46585b,RUST=0x986148,BONE=0xc9b69a;
interface ProvinceMesh {scene:Group;rotor:Group;signals:{frame:Group;effect:Group}[]}
type Local=(x:number,y:number,z:number)=>Point;

/** 把曲线两端接到同一个顶点，使钟框、轨道及潮轮保持闭合。 */
function hoop(geo:DetailGeometry,point:Local,r:number,y:number,z:number,color:number,thickness:number):void{
  for(let i=0;i<32;i++){
    const a=i*TAU/32,b=(i+1)*TAU/32;
    geo.rod(point(r*Math.cos(a),y+r*Math.sin(a),z),point(r*Math.cos(b),y+r*Math.sin(b),z),thickness,thickness,color);
  }
}

/** 在当地建造可从道路上辨认的剪影，并为支柱、崖面和基座留下碰撞体。 */
function wonder(art:DistrictBuilder,stage:number,rotor:Group):void{
  const p=PROVINCES[stage],[x,,z]=groundPoint(stage,p.nodes.wonder);
  const g=new DetailGeometry(),moving=new DetailGeometry(),rng=randomFrom(702+stage);
  const at:Local=(dx,y,dz)=>[x+dx,y,z+dz],local:Local=(dx,y,dz)=>[dx,y,dz];
  /** 静态主体和碰撞共享尺寸，小于脚爪的零件只绘制。 */
  function box(dx:number,y:number,dz:number,w:number,h:number,d:number,color:number,solid=false):void{
    if(solid)art.solid(color,at(dx,y,dz),[w,h,d],p.tile);
    else art.block(color,at(dx,y,dz),[w,h,d],p.tile);
  }
  /** 装饰锥体用有限棱面表达冰晶、岩芯或孢帽的棱线。 */
  function cone(dx:number,y:number,dz:number,r:number,h:number,color:number,tip=.06):void{
    g.rod(at(dx,y,dz),at(dx,y+h,dz),r,tip,color,9);
  }
  if(stage===0){
    rotor.position.set(x,5.6,z);
    for(const dz of [-1.25,1.25]){
      hoop(moving,local,4.8,0,dz,0xc3a888,.16);
      for(let i=0;i<12;i++){
        const a=i*TAU/12,cs=Math.cos(a),sn=Math.sin(a);
        moving.rod([0,0,dz],[cs*4.72,sn*4.72,dz],.10,.14,BONE);
        moving.rod([cs*4.55,sn*4.55,-1.31],[cs*4.55,sn*4.55,1.31],.37,.28,0x947352,4);
      }
      for(const side of [-1,1])g.rod(at(side*2.3,0,dz*1.6),at(0,5.6,dz*1.6),.31,.23,IRON);
      box(0,.35,dz*1.7,5.4,.7,.74,0x677475,true);
    }
    for(let i=0;i<6;i++)g.rod(at(-5+i*.9,.2,3),at(-4.6+i*.9,1.3+Math.sin(i*.68),3.3),.13,.032,BONE);
  }else if(stage===1){
    // 船腹在艏尖收束，暴露的横肋与倾斜舷窗可从侧面读出船体朝向。
    const hull=[[-8.4,.06],[-6.4,2.45],[-3.5,3.85],[2.8,3.8],[5.7,3.05],[8.9,.05]];
    for(let n=1;n<hull.length;n++)for(const side of [-1,1]){
      const [a,w]=hull[n-1],[b,v]=hull[n],rise=(t:number)=>3.45-t*.12;
      const lo=at(a,.4,side*w*.43),end=at(b,.4,side*v*.43),hi=at(a,rise(a),side*w),tip=at(b,rise(b),side*v);
      if(side<0||n!==3){
        g.face(lo,hi,tip,n%2?0x795950:0x926653);g.face(lo,tip,end,0x674f48);
        g.face(tip,hi,lo,0x906f5e);g.face(end,tip,lo,0x70544b);
        const spans=Math.ceil((b-a)/1.4);
        for(let j=0;j<spans;j++){
          const t=(j+.5)/spans,dx=a+(b-a)*t,width=w+(v-w)*t;
          art.physics.add(at(dx,rise(dx)*.48,side*width*.77),[(b-a)/spans,rise(dx)*.96,.64]);
        }
      }
      g.rod(hi,tip,.15,.15,BONE);
      g.rod(at(a,rise(a)+.78,side*w),at(b,rise(b)+.78,side*v),.055,.055,0xb8a08d);
      for(let f=0;f<1;f+=.32){
        const dx=a+(b-a)*f,dz=side*(w+(v-w)*f),y=rise(dx);
        g.rod(at(dx,.62,dz*.49),at(dx,y,dz),.10,.11,RUST);
        g.rod(at(dx,y,dz),at(dx,y+.78,dz),.048,.04,BONE);
      }
    }
    box(-2,1.15,-.65,4.6,2.3,2.35,IRON,true);
    box(-1,3.9,-1.1,7.4,.30,3.7,0xb0ac9d);
    for(const dx of [-2.9,-.1]){
      cone(dx,4,-1.4,.68,2.2,0xa8694a,.6);cone(dx,6.2,-1.4,.62,.38,IRON,.62);
    }
    for(let n=-3;n<3;n++)art.tube(0xf2ca8e,at(n*.96,2.6,-.92),[.49,.52,.09]);
    // 倒挂吊灯和朝断舷暴露的棋盘舞池提供第二尺度。
    for(let row=0;row<4;row++)for(let col=0;col<7;col++)
      box(-2.9+col*.9,.61,-.1+row*.78,.85,.14,.74,(row+col)%2?0xc5bcb0:0x635d60);
    const mast=at(4.3,6.4,-1.0);g.rod(at(4.3,.65,-1),mast,.11,.066,BONE);
    g.cable(mast,at(8.75,3.25,0),.45,.037,IRON);
    rotor.position.set(x+.9,3.9,z+1.15);
    moving.rod([0,.04,0],[0,-.75,0],.048,.055,BONE);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,bx=Math.cos(a)*.88,bz=Math.sin(a)*.88;
      moving.rod([0,-.68,0],[bx,-1.04,bz],.057,.065,BONE);
      piece(rotor,p.light,[bx,-.92,bz],[.17,.23,.17],'case',true);
    }
  }else if(stage===2){
    for(let i=0;i<10;i++){
      const a=i*2.4,r=i?2+rng()*3:0,dx=Math.cos(a)*r,dz=Math.sin(a)*r;
      const h=i?2+rng()*3.7:9,wide=i?.95+rng():3.4;
      cone(dx,0,dz,wide*.32,h,0x756e65,wide*.19);
      cone(dx,h-.3,dz,wide,.62,0x6a655e,wide*.91);cone(dx,h+.32,dz,wide*.94,wide*.69,0x829574);
      for(let k=0;k<7;k++){const b=k*TAU/7;g.rod(at(dx,h-.37,dz),at(dx+Math.cos(b)*wide,h-.2,dz+Math.sin(b)*wide),.08,.06,p.light);}
      art.physics.add(at(dx,h*.42,dz),[wide*.54,h*.84,wide*.54]);
    }
    rotor.position.set(x,7.7,z);for(let i=0;i<14;i++){const a=i*2.4;moving.stone(Math.cos(a)*3.5,Math.sin(i)*1.1,Math.sin(a)*3,.1,.16,.12,p.light,rng);}
  }else if(stage===3){
    const sheets=new DetailGeometry();
    for(let k=0;k<3;k++){
      const dx=-4+k*3.4,h=9-k*2.4,dz=-2+k*2.3;
      box(dx,h*.5,dz,4.2,h,3.3,0x576875,true);
      box(dx,h+.13,dz,4.45,.26,3.65,0x869088);
      for(let j=0;j<7;j++){
        const xx=dx-1.5+j*.46,lean=.19*Math.sin(j*.8);
        const top=at(xx,h+.16,dz+1.9),right=at(xx+.48,h+.16,dz+1.9);
        const low=at(xx+lean,.20,dz+2.64),next=at(xx+.49+lean,.20,dz+2.64);
        sheets.face(top,low,right,j%3?0x87c8ca:0xa7dbd4);sheets.face(right,low,next,0x759fad);
        if(j%2===0)g.rod(at(xx,1.1,dz+2.53),at(xx+.1,.17,dz+2.66),.073,.18,BONE);
      }
    }
    const foam=new Group();sheets.attach(foam,14,.25,.02);
    for(const mesh of foam.children)if(mesh instanceof Mesh)mesh.material=new MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.84,depthWrite:false});
    art.scene.add(foam);
    for(const dx of [-6.6,5.8])box(dx,3.4,-3.9,.36,6.8,.42,IRON,true);
    g.cable(at(-6.6,6.65,-3.9),at(5.8,6.65,-3.9),1.28,.085,BONE);
    rotor.position.set(x,1.1,z+3.4);
    for(let i=0;i<16;i++)moving.stone((rng()-.5)*8.4,rng()*.55,rng()*2,.23,.12,.22,0xb8dfda,rng);
  }else if(stage===4){
    box(0,1.7,0,3.6,3.4,3.4,0x82776c,true);
    for(const side of [-1,1]){
      box(side*1.12,5.3,0,.52,4.9,2.6,BONE,true);box(side*2.8,.83,0,1.7,1.66,3.4,0x796d60,true);
    }
    box(0,7.55,0,3.7,.37,3.2,RUST);cone(0,7.7,0,2.18,2.05,0x5f7679);
    hoop(g,at,1.65,5.8,1.49,0xc7a56a,.22);
    for(let i=0;i<12;i++){const a=i*TAU/12;g.rod(at(Math.cos(a)*1.42,5.8+Math.sin(a)*1.42,1.55),at(Math.cos(a)*1.15,5.8+Math.sin(a)*1.15,1.55),.069,.055,BONE);}
    rotor.position.set(x,5.8,z+1.59);moving.rod([0,0,0],[0,1.19,0],.09,.035,p.light);moving.rod([0,0,0],[.74,-.20,.04],.14,.048,BONE);
  }else if(stage===5){
    for(const dx of [-3.7,3.7]){
      box(dx,3.7,0,.95,7.4,1.4,0x575865,true);g.rod(at(dx,7.2,0),at(0,8.4,0),.38,.37,IRON);
      g.cable(at(dx,7.25,-.38),at(dx*.42,5.1,0),.31,.12,BONE);
    }
    cone(0,3.0,0,.9,2,0x774c47,2.3);cone(0,5,0,2.4,1.35,0x8c6850,2.05);
    for(let i=0;i<10;i++){const a=i*TAU/10;art.tube(p.light,at(Math.cos(a)*2,5.0,Math.sin(a)*2),[.22,.94,.22]);}
    cone(0,0,0,2.4,.52,IRON,2.8);rotor.position.set(x,2.4,z);
    moving.rod([0,-1.7,0],[0,.65,0],.4,.65,p.light,9);
    piece(rotor,0xffa55a,[0,-.34,0],[.71,2.85,.71],'cylinder',true);
    for(let i=0;i<9;i++){const a=i*TAU/9;piece(rotor,p.light,[Math.cos(a)*1.0,.6,Math.sin(a)*1.0],[.26,.26,.26],'box',true);}
  }else if(stage===6){
    for(const dz of [-.75,.75])hoop(g,at,4.8,5.3,dz,0x947957,.17);
    for(let i=0;i<24;i++){const a=i*TAU/24;g.rod(at(Math.cos(a)*4.8,5.3+Math.sin(a)*4.8,-.9),at(Math.cos(a)*4.8,5.3+Math.sin(a)*4.8,.9),.14,.14,IRON,4);}
    for(const dx of [-3.9,3.9]){box(dx,1.3,0,.62,2.6,2.1,IRON,true);g.rod(at(dx,2.5,0),at(dx*.75,4.1,0),.23,.2,BONE);}
    rotor.position.set(x,5.3,z);
    piece(rotor,0xa37655,[0,4.5,0],[2.3,.95,1.38],'case');piece(rotor,0x6d8d91,[0,4.58,.72],[1.75,.42,.05]);
  }else{
    for(let i=0;i<9;i++){
      const a=i*TAU/9,dx=Math.cos(a)*4.5,dz=Math.sin(a)*3.0,h=3.6+2.2*(1+Math.sin(a));
      cone(dx,0,dz,.8,h,0x7296a6,.52);cone(dx,h,dz,.52,1.1,0xb2cbd2);
      g.rod(at(dx*.93,h-.22,dz*.93),at(dx*.76,h+.55,dz*.76),.18,.06,p.light);
      art.physics.add(at(dx,h*.45,dz),[.95,h*.9,.95]);
    }
    rotor.position.set(x,5.55,z);
    for(let i=0;i<20;i++){const a=i*TAU/20,b=(i+1)*TAU/20;
      moving.face([3.5*Math.cos(a),Math.sin(2*a),2*Math.sin(a)],[3.5*Math.cos(b),Math.sin(2*b),2*Math.sin(b)],[2.1*Math.cos(b),1.9+Math.sin(2*b),1.3*Math.sin(b)],i%3?0x89c1b2:0x9d96ba);}
  }
  art.lamp(at(1.4,stage===3?4.8:3.5,3.5),p.light,6.5,10.5);
  if(stage===2||stage===7){
    for(let i=0;i<7;i++){
      const a=i*TAU/7,base=stage===2?8.8:4.6;
      art.tube(p.light,at(Math.cos(a)*(stage===2?2.8:3.6),base+.47*Math.sin(a),Math.sin(a)*2),[.41,.11,.24]);
    }
  }
  g.attach(art.scene,14,.64,.18);moving.attach(rotor,14,.45,.20);art.scene.add(rotor);
}

/** 八个战区的大地表覆盖层和外围建筑群，沿海岸收边，主路留在轮廓之间。 */
function hinterland(art:DistrictBuilder,stage:number,geo:DetailGeometry):void{
  const p=PROVINCES[stage],center=groundPoint(stage,[0,0])[2],rng=randomFrom(805+stage);
  const tones=[0x94866a,0x4c575a,0x566244,0x516872,0x797067,0x584b51,0x60636a,0x91a6ac];
  // 土层缩进海岸数米，保留已有礁唇、浪花和海岸植被。
  for(let row=0;row<12;row++){
    const nz=center-33+row*5.5,sz=nz+5.5;
    const westN=islandHalfWidth(nz,-1)-5,eastN=islandHalfWidth(nz)-5,westS=islandHalfWidth(sz,-1)-5,eastS=islandHalfWidth(sz)-5;
    for(let col=0;col<8;col++){
      const u=col/8,v=(col+1)/8;
      const a:Point=[-westN+(westN+eastN)*u,.035,nz],b:Point=[-westN+(westN+eastN)*v,.035,nz],c:Point=[-westS+(westS+eastS)*v,.035,sz],d:Point=[-westS+(westS+eastS)*u,.035,sz];
      const color=(row+col)%4===0?tones[stage]:p.ground;
      geo.face(a,d,b,color);geo.face(b,d,c,color);
    }
  }
  for(const [i,node] of (['relay','vault','watch','field'] as const).entries()){
    const [x,,z]=groundPoint(stage,p.nodes[node]),side=Math.sign(x)||1;
    const bx=x+side*5,bz=z-1.5;
    if(stage===0){
      for(let n=0;n<3;n++){
        const dz=bz+n*1.85;art.block(n%2?0x8daba2:0x718f91,[bx,.06,dz],[4.8,.055,1.55],9);
        art.block(0xc7bea1,[bx,.14,dz+.86],[5.05,.21,.23],4);
      }
      for(let n=0;n<3;n++)geo.stone(bx-1.7+n*1.35,.14,bz-1.9,.8,.43+rng()*.7,.67,0xe0ddc1,rng);
    }else if(stage===1){
      for(let n=0;n<3;n++){
        const wx=bx+side*(n%2)*2.2,dz=bz+n*2.5;
        art.solid(n%2?RUST:IRON,[wx,.83,dz],[2.4,1.66,2],1);
        for(let j=-2;j<=2;j++)art.block(BONE,[wx+j*.42,.82,dz+1.04],[.05,1.45,.06],1);
      }
    }else if(stage===2){
      for(let n=0;n<18;n++){
        const a=n*2.4,r=1+rng()*3.5,wx=bx+Math.cos(a)*r,dz=bz+Math.sin(a)*r,h=.6+rng()*1.35;
        geo.rod([wx,.07,dz],[wx+.16,h,dz],.08,.04,0x888760);
        geo.rod([wx+.16,h,dz],[wx+.18,h+.26,dz],.42,.04,n%3?0x93965b:0xa6b188,7);
      }
    }else if(stage===3||stage===5||stage===7){
      for(let n=0;n<7;n++){
        const wx=bx+side*(n%3)*1.3,dz=bz+Math.floor(n/3)*1.7,h=1.2+rng()*3.1;
        if(stage===3)geo.stone(wx,.43,dz,1.4,h,1.65,n%2?0x607885:0x87928e,rng);
        else geo.rod([wx,.08,dz],[wx+(stage===7?.48:0),h,dz],.75,stage===7?.06:.67,stage===7?(n%2?0xa5c4d1:0x779aad):(n%2?0x544e55:0x73605b),6);
        art.physics.add([wx,h*.35,dz],[.85,h*.69,1]);
      }
    }else if(stage===4){
      for(let n=-1;n<=1;n++){
        art.solid(0xae9d85,[bx+n*2,2.1,bz],[.48,4.2,.58],1);
        art.block(0x897f75,[bx+n*2,4.35,bz],[2.08,.42,.94],1);
      }
      art.block(0x596b63,[bx,2.65,bz-.41],[3.5,1.1,.13],1);
    }else{
      art.solid(i%2?0x795c50:0x5e6d68,[bx,1.37,bz],[2.18,1.52,5.2],1);
      art.block(0x48535c,[bx,2.18,bz],[2.42,.19,5.4],1);
      for(let n=-1;n<=1;n++)art.block(0xa9bcad,[bx+1.1,1.52,bz+n*1.5],[.08,.53,.85],1);
    }
  }
  if(stage===1||stage===3){
    const [ax,,az]=groundPoint(stage,p.nodes.camp),[bx,,bz]=groundPoint(stage,p.nodes.entry);
    // 栈桥两端用等高小步升降；可从桥侧落到地面，实现上下两条通过方式。
    const steps=19;
    for(let n=0;n<steps;n++){
      const t=(n+.5)/steps,h=.14*(1+Math.min(n,steps-1-n));
      const x=ax+(bx-ax)*t,z=az+(bz-az)*t;
      art.solid(stage===1?0x9b836d:0x829693,[x,h/2,z],[2.18,h,1.6],4);
    }
  }
}

/** 依路径距离铺满步面，在岔路间保留泥岛、盐池或支线货场。 */
function landscape(art:DistrictBuilder,stage:number):void{
  const province=PROVINCES[stage],geo=new DetailGeometry(),rng=randomFrom(9221+stage);
  hinterland(art,stage,geo);
  for(const [n,point] of Object.values(province.nodes).entries()){
    const [cx,,cz]=groundPoint(stage,point),r=5+rng()*3.8,ring:Point[]=[];
    for(let i=0;i<12;i++){const a=i*TAU/12,d=r*(.86+rng()*.26);ring.push([cx+d*Math.cos(a),.065,cz+.78*d*Math.sin(a)]);}
    for(let i=0;i<12;i++)geo.face([cx,.065,cz],ring[(i+1)%12],ring[i],province.ground);
    if(n%2===0)for(let i=0;i<7;i++){
      const a=i*2.4,dx=Math.cos(a)*(r+.8),dz=Math.sin(a)*(r+.8);
      geo.stone(cx+dx,.055,cz+dz,.33+rng()*.35,.12+rng()*.35,.6,province.path,rng);
    }
  }
  for(const path of provincePaths(stage)){
    for(let segment=1;segment<path.length;segment++){
      const [x,,z]=path[segment-1],[tx,,tz]=path[segment],dx=tx-x,dz=tz-z,length=Math.hypot(dx,dz);
      const yaw=Math.atan2(dx,dz),nx=dz/length,nz=-dx/length;
      art.block(province.path,[(x+tx)/2,.068,(z+tz)/2],[3.35,.036,length+.2],province.tile,[0,yaw,0]);
      for(let step=1;step<length;step+=stage===1||stage===2?1.16:3.7){
        const wx=x+dx*step/length,wz=z+dz*step/length;
        if(stage===1||stage===2)art.block(stage===1?0x6f6257:0x777655,[wx,.098,wz],[3.03,.025,.14],4,[0,yaw,0]);
        else if(stage===6)for(const s of [-1,1])art.block(IRON,[wx+nx*s*.7,.12,wz+nz*s*.7],[.1,.12,3.7],1,[0,yaw,0]);
        else geo.stone(wx+nx*1.48,.1,wz+nz*1.48,.22,.06,.18,province.ground,rng);
      }
    }
  }
  geo.attach(art.scene,province.tile,.89,.05);
}

/** 警告沿边界亮起，激活时分别显示水沫、蒸汽、菌尘、风线、声环、火舌、轨弧与冰纹。 */
function fieldMesh(art:DistrictBuilder,stage:number,local:GroundPoint):{frame:Group;effect:Group}{
  const p=PROVINCES[stage],[x,,z]=groundPoint(stage,local),[w,d]=p.size;
  const base=[0x658788,0x566066,0x596647,0x729099,0x948567,0x704d48,0x575d64,0x8baebc][stage];
  art.block(base,[x,.106,z],[2*w,.044,2*d],p.tile);
  const frame=new Group(),effect=new Group(),g=new DetailGeometry(),rng=randomFrom(321+stage);
  frame.position.set(x,.138,z);effect.position.set(x,.15,z);
  for(const sign of [-1,1]){
    piece(frame,p.light,[sign*w,0,0],[.08,.035,2*d],'box',true);
    piece(frame,p.light,[0,0,sign*d],[2*w,.035,.08],'box',true);
  }
  if(stage===1)for(let i=-3;i<=3;i++)art.block(IRON,[x+i*.29,.15,z],[.16,.08,2.35],1);
  if(stage===4){
    for(let i=0;i<24;i++){
      const a=i*TAU/24,b=(i+1)*TAU/24;
      g.rod([w*Math.cos(a),.1,d*Math.sin(a)],[w*Math.cos(b),.1,d*Math.sin(b)],.08,.08,p.light,4);
    }
  }else for(let i=0;i<14;i++){
    const dx=(rng()-.5)*w*1.55,dz=(rng()-.5)*d*1.55;
    if(stage===0||stage===3){const h=stage===0?.05:rng()*1.12;
      g.rod([dx-.7,h,dz],[dx+.2,h+.13,dz+.22],.055,.06,p.light,4);
      g.rod([dx+.2,h+.13,dz+.22],[dx+.84,h+.05,dz+.05],.06,.018,p.light,4);
    }else if(stage===1||stage===2){
      const h=rng()*1.85;g.stone(dx*.8,h+.13,dz*.7,.12+h*.085,.24+h*.09,.17+h*.08,stage===1?0xb6c8c7:p.light,rng);
    }else if(stage===5){
      g.face([dx-.22,.05,dz],[dx+.12,.07,dz+.21],[dx+.32,.7+rng()*1.2,dz],i%3?p.light:0xe4c181);
    }else{
      const h=stage===6?.2:.045;
      g.rod([dx-.42,h,dz-.45],[dx+.14,h+.1,dz],.053,.053,p.light,4);
      g.rod([dx+.14,h+.1,dz],[dx-.13,h,dz+.62],.053,.025,p.light,4);
    }
  }
  g.attach(effect,14,.41,.24);art.scene.add(frame,effect);return {frame,effect};
}

/** 同一组灯面用作危险范围、预警和活动期；区域离镜后整组剔除。 */
export class ProvinceArt {
  private readonly meshes:ProvinceMesh[]=[];
  constructor(art:DistrictBuilder){
    for(const [i,p] of PROVINCES.entries()){
      const section=new Scene(),local=new DistrictBuilder(section,art.physics),rotor=new Group();
      landscape(local,i);wonder(local,i,rotor);
      const signals=p.flows.map(point=>fieldMesh(local,i,point));
      local.commit();const scene=new Group();scene.add(...[...section.children]);art.scene.add(scene);
      this.meshes.push({scene,rotor,signals});
    }
  }

  /** 各奇观的转速、周期灯号和泼雾起伏由远征时钟统一驱动。 */
  update(time:number,z:number):void{
    for(const [i,m] of this.meshes.entries()){
      const hub=groundPoint(i,[0,0])[2];m.scene.visible=Math.abs(z-hub)<REGION_DEPTH+13;
      if(!m.scene.visible)continue;
      if(i===0||i===4||i===6)m.rotor.rotation.z=time*[.16,0,0,0,-.18,0,-.29][i];
      else if(i===2||i===7)m.rotor.rotation.y=time*(i===7?.13:.25);
      else if(i===1)m.rotor.rotation.z=.29*Math.sin(time*1.4);
      else if(i===3)m.rotor.scale.x=1+.12*Math.sin(time*2.4);
      else m.rotor.scale.y=1+.18*Math.sin(time*3);
      m.signals.forEach(({frame,effect},index)=>{
        const beat=fieldBeat(i,index,time),phase=time*(i===4?1.65:.82)+index*.45;
        frame.visible=beat==='active'||beat==='warning'&&Math.sin(time*15)>0;
        effect.visible=beat==='active';
        if(i===0||i===3)effect.position.x=PROVINCES[i].flows[index][0]+Math.sin(phase*3)*.72;
        if(i===1||i===2)effect.position.y=.17+(phase%1)*.88;
        if(i===4){const scale=.35+.65*(phase%1);effect.scale.set(scale,1,scale);}
        if(i===5||i===6)effect.scale.y=1+.34*Math.sin(time*9);
      });
    }
  }
}
