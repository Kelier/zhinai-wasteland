import {ROADS,SITES,passable,visibleSite,type Coordinate,type TravelLog} from './routes';
import {scanBoxes} from '../decks/scanModel';
import {makeDeck,type DeckLayout} from '../decks/layout';

type Triple=readonly [number,number,number];
export type SurveyMesh=number[];
export const MAP_FRAME={cx:83,cy:40,width:164,height:84};
export interface Frame {cx:number;cy:number;width:number;height:number}
/** 生成可复现的地貌纹理，镜头移动时盐斑和苔藓保持原位。 */
function noise(x:number,z:number):number{
  const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);
}
/** 岸形由相交的海岬、陆桥和独立冰架决定。 */
function coast(x:number,z:number):number{
  let field=-5;
  for(const [cx,cz,rx,rz] of [[34,56,36,31],[62,51,27,28],[82,39,31,35],[98,57,31,31],[123,50,17,21],[153,27,15,18]]){
    field=Math.max(field,1-Math.hypot((x-cx)/rx,(z-cz)/rz));
  }
  const inlet=Math.max(0,1-Math.hypot((x-36)/14,(z-18)/14));
  return field-inlet*.64+.046*Math.sin(x*.48+z*.36)+.062*Math.sin(z*.39-x*.22);
}
/** 瀑布的落差、研究所火山台与极地冰架共用一张离散高程场。 */
export function heightAt(x:number,z:number):number{
  const field=coast(x,z);
  if(field<0)return 0;
  const peak=(cx:number,cz:number,rx:number,rz:number)=>Math.max(0,1-Math.hypot((x-cx)/rx,(z-cz)/rz));
  const riverBank=Math.abs(x-(52+7*Math.sin((z-50)*.115)));
  const h=(x>139?3.0:1.2)+7.8*peak(65,41,23,24)+5.8*peak(91,72,14,13)+3.5*peak(84,18,24,14);
  return Math.ceil(h*.92)/.92*Math.min(1,field*14)*Math.min(1,.40+riverBank*.17);
}
/** 将色值、三角面朝向和材质明暗一次写入静态顶点。 */
function face(mesh:SurveyMesh,verts:Triple[],color:number,light=1):void{
  const rgb=[(color>>16&255)/255*light,(color>>8&255)/255*light,(color&255)/255*light];
  for(const i of verts.length===3?[0,1,2]:[0,1,2,0,2,3])mesh.push(...verts[i],...rgb);
}
/** 绘制硬表面零件，尺寸是图上米制比例，局部坐标支持旋转。 */
function box(mesh:SurveyMesh,x:number,h:number,z:number,w:number,dy:number,d:number,color:number,yaw=-.42):void{
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([a,b])=>[x+c*a-s*b,z+s*a+c*b]);
  const vertices=(y:number):Triple[]=>corners.map(([u,v])=>[u,y,v]);
  const top=vertices(h+dy),base=vertices(h);
  for(let i=0;i<4;i++){const j=(i+1)%4;face(mesh,[base[i],base[j],top[j],top[i]],color,[.52,.63,.78,.82][i]);}
  face(mesh,top,color,1.05);
}
/** 绘制沿任意地形边延伸的实体轨枕、路面或缆桥横板。 */
function strip(m:SurveyMesh,a:Coordinate,b:Coordinate,width:number,ha:number,hb:number,color:number):void{
  const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz)||1,ox=-dz/n*width/2,oz=dx/n*width/2;
  face(m,[[a[0]-ox,ha,a[1]-oz],[b[0]-ox,hb,b[1]-oz],[b[0]+ox,hb,b[1]+oz],[a[0]+ox,ha,a[1]+oz]],color);
}
/** 从海面向山麓选择盐滩、草甸、泥炭、炉渣或冰层的调色板。 */
function tileColor(x:number,z:number,field:number):number{
  if(field<-.13)return 0x204550;
  if(field<-.045)return 0x2a5660;
  if(field<0)return 0x41777b;
  if(x>139)return field<.10?0x90b5b3:0xc2d1bd;
  if(field<.1)return 0xb3a778;
  if(x<33&&z<62)return 0xb0aa80;
  if(z>57+3.2*Math.sin(x*.34)&&x<56+2*Math.cos(z*.4))return 0x667e63;
  if(Math.hypot((x-93)/22,(z-72)/15)<1+.11*Math.sin(x*.4))return 0x80665b;
  return heightAt(x,z)>5?0x889171:0x78896b;
}
/** 同一地标从小比例就能凭轮廓认出：船桥、芦苇、跌水、校舍和锅炉各有独立结构。 */
function landmark(mesh:SurveyMesh,i:number):void{
  const [x,z]=SITES[i].at,y=heightAt(x,z)+.17;
  const steel=0x485759,cream=0xd1c5a2,rust=0xaa6d4e,lamp=0xf1c582,glass=0x83b7b4,night=0x32444b;
  const part=(u:number,v:number,h:number,w:number,dy:number,d:number,c:number)=>box(mesh,x+u,y+h,z+v,w,dy,d,c);
  switch(i){
    case 0:
      for(let j=0;j<4;j++)part(-4+j,1,0,.92,.45,3,rust);
      part(0,0,0,2.35,3,2.5,cream);part(0,0,2.5,2.48,.7,2.6,rust);part(0,0,3.2,1.4,1.1,1.4,glass);part(0,0,4.3,2,.4,2,night);
      break;
    case 1:
      for(let j=0;j<7;j++){const w=[2.4,4.2,5.6,5.8,5.2,4,2.2][j];part((j-3)*1.21,(3-j)*.54,0,1.9,1.8,w,night);part((j-3)*1.21,(3-j)*.54,1.8,1.9,.46,w,rust);}
      part(0,0,2.25,6,1.65,3.6,cream);part(-.4,0,3.9,4.2,.35,3.8,steel);
      for(let j=0;j<4;j++)part(-2+j*1.07,1-j*.45,3.15,.6,.43,.55,glass);
      for(let j=0;j<2;j++){part(-1+j*2,0,4.2,.91,1.7,.95,rust);part(-1+j*2,0,5.9,1,.34,1,night);}
      break;
    case 2:
      for(let j=0;j<13;j++){const a=noise(j,3)*6.28,r=2+noise(j,9)*2;part(Math.cos(a)*r,Math.sin(a)*r,0,.25,1.3+noise(j,2)*2,.24,0x839457);}
      part(0,0,0,3.2,.65,2.5,night);part(0,0,.7,2.4,1.5,1.5,0x838952);part(-1.35,0,1.25,.6,2,.6,rust);
      break;
    case 3:
      for(let j=0;j<5;j++){const h=3.5+.7*Math.cos(j);part(j*.94-2,-1.8,0,1.5,h,3,0x777a66);
        part(j*.94-2,-.34,.06,.79,h-.12,.45,j%2?0xb8dbcc:0x77b4af);part(j*.94-2,.35,.01,.99,.22,1.35,0xcde4d0);}
      for(const u of [-2.5,2.5])part(u,1.6,0,.31,3.4,.33,steel);
      part(0,1.6,3.3,5.8,.42,.5,rust);break;
    case 4:
      part(0,0,0,6,3.2,3.7,cream);part(0,0,3.2,6.5,.55,4.1,0x5d7475);part(-2,-1.1,3.5,1.4,1.5,1.55,cream);
      for(let j=0;j<5;j++)part(-2.1+j*.95,2.24-j*.43,1.45,.52,.9,.4,night);break;
    case 5:
      for(let j=0;j<3;j++){part(j*1.6-2,j*.53,0,1.7,2+j*.7,2,rust);part(j*1.6-2,j*.53,2+j*.7,1.1,2.2,.9,steel);part(j*1.6-2,j*.53,4.2+j*.7,1.3,.4,1.2,0xea9d63);}
      part(1.5,-1,0,2.7,1.7,2.5,night);break;
    case 6:case 8:
      for(let j=0;j<8;j++)part(-3.6+j,-1+j*.33,0,1.6,.25,3.4,steel);
      part(-.4,0,.3,5.8,1.35,2.0,i===6?0xa86e54:0x85ac9c);part(-.4,0,1.65,6.05,.46,2.2,cream);
      for(let j=0;j<4;j++)part(-2.1+j*1.02,.9-j*.3,1,.52,.48,.42,night);
      if(i===8){part(2,-2,0,.45,5.8,.46,steel);part(1.2,-2,5.5,2.4,.4,.42,lamp);}break;
    case 7:
      part(0,0,0,6,1.2,4.6,steel);part(0,-.2,1.2,5.6,2,3.8,cream);part(0,-.2,3.25,5.9,.4,4,glass);
      for(const u of [-1.3,1.3])part(u,1.7,0,.46,5.3,.45,night);
      part(0,1.7,5.3,3.5,.5,.65,rust);part(0,1.7,1.2,1.4,2.3,1.4,night);part(0,1.7,3.4,1.9,.34,1.7,lamp);break;
  }
}
/** 烘焙带高差的海陆网格与可通行路面。水边立面保留沉积岩层。 */
export function surfaceMesh(log:TravelLog):Float32Array{
  const mesh:SurveyMesh=[],step=1.25;
  const echoes=SITES.filter((site,i)=>i!==7&&!visibleSite(log,i)).map(site=>site.at);
  for(let z=2;z<92;z+=step)for(let x=0;x<170;x+=step){
    const h=heightAt(x+step/2,z+step/2),f=coast(x+1,z+1),color=tileColor(x,z,f),n=noise(x,z);
    // 未测站点周围用交错的雾色像素隐去纹理，邻站被测到时随地图网格一起揭开。
    const mist=echoes.some(([cx,cz])=>Math.hypot((x-cx)/10,(z-cz)/8)<.85+n*.22);
    face(mesh,[[x,h,z],[x+step,h,z],[x+step,h,z+step],[x,h,z+step]],mist?(n>.68?0x586e68:0x465c59):color,.95+n*.07);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const lo=heightAt(x+step/2+dx*step,z+step/2+dz*step);if(h<=lo+.03)continue;
      const ax=x+(dx===1?step:0),az=z+(dz===1?step:0),bx=ax+(dz?step:0),bz=az+(dx?step:0);
      face(mesh,[[ax,lo,az],[bx,lo,bz],[bx,h,bz],[ax,h,az]],x>139?0x699795:0x586957,dx===1?.84:1);
    }
    if(f<-.04&&n>.976)strip(mesh,[x,z],[x+1.5,z],.11,.03,.03,0x6f9fa0);
    if(f>.12&&z>20&&x<124&&n>.94&&SITES.every(s=>Math.hypot(x-s.at[0],z-s.at[1])>5)){
      const tree=x<57||x>74&&z<46;box(mesh,x,h,z,.4,tree?1.5:.5,.45,0x625e4a);
      if(tree){box(mesh,x,h+.7,z,1.53,1.25,1.48,0x4e6553);box(mesh,x+.31,h+1.42,z-.13,1.09,1.01,1.1,0x738364);}
    }
  }
  // 瀑布沿岩台跌入河口，浅水和反光窄条提供连续的地形参照。
  const river:Coordinate[]=[[66,45],[63,49],[59,51],[56,55],[53,57],[54,61],[51,63],[47,65],[47,69],[42,74],[42,79],[39,83],[35,86]];
  for(let j=1;j<river.length;j++){
    const a=river[j-1],b=river[j],length=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2.4);
    for(let k=0;k<length;k++){
      const p=(n:number):Coordinate=>[a[0]+(b[0]-a[0])*n/length,a[1]+(b[1]-a[1])*n/length];
      const u=p(k),v=p(k+1),h=heightAt(...u)+.28,hy=heightAt(...v)+.28;
      strip(mesh,u,v,1.1+j*.115,h,hy,0x53888b);
      if(k%4<2)strip(mesh,u,v,.26,h+.1,hy+.1,0x9abcb0);
    }
  }
  for(let i=0;i<74;i++){
    const x=8+noise(i,11)*153,z=13+noise(i,18)*70,h=heightAt(x,z);
    if(coast(x,z)<.09||SITES.some(site=>Math.hypot(x-site.at[0],z-site.at[1])<4))continue;
    if(x>141){box(mesh,x,h,z,1.7,.5,1.1,0xc7d8cd);box(mesh,x+.2,h+.44,z,1,.54,.58,0xa4beb4);}
    else if(z>55&&x<59){for(let j=0;j<4;j++)box(mesh,x+j*.23,h,z+j*.08,.10,.8+noise(i,j)*.55,.11,0x989669);}
    else{box(mesh,x,h,z,1.45,.42,.84,0x879079);box(mesh,x+.5,h+.33,z,.72,.35,.65,0x9ba08b);}
  }
  for(const road of ROADS){
    const open=passable(road,log),signal=visibleSite(log,road.a)||visibleSite(log,road.b);
    const points=road.points;
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j],count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.48);
      for(let k=0;k<count;k++){
        const pos=(f:number):Coordinate=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
        const p=pos(k/count),q=pos((k+1)/count);
        const level=(s:Coordinate)=>Math.max(heightAt(s[0],s[1]),heightAt(Math.floor(s[0]/step)*step+step/2,Math.floor((s[1]-2)/step)*step+2+step/2))+.23;
        const h=level(p),hy=level(q),kind=road.kind;
        if(!open&&j===Math.ceil(points.length/2)&&k>count*.25&&k<count*.75)continue;
        if(kind==='ferry'){if(k%5<2)strip(mesh,p,q,.38,h,hy,0xa6c6bc);continue;}
        const paint=!open?0x5d6663:!signal?0x878776:kind==='rail'?0x4b5b60:kind==='bridge'?0xae855e:kind==='ladder'?0xca9c64:0xb6a77e;
        strip(mesh,p,q,kind==='rail'?1.8:1.35,h,hy,paint);
        if(kind==='rail'||kind==='bridge'||kind==='ladder'){
          if(k%3===0)strip(mesh,p,q,1.8,h+.03,hy+.03,open?0x8e806a:0x65685e);
          for(const sign of [-1,1]){const dx=q[0]-p[0],dz=q[1]-p[1],n=Math.hypot(dx,dz),ox=-dz/n*.72*sign,oz=dx/n*.72*sign;
            strip(mesh,[p[0]+ox,p[1]+oz],[q[0]+ox,q[1]+oz],.14,h+.06,hy+.06,open?0xc9bd94:0x74766b);}
        }
      }
    }
  }
  SITES.forEach((_,i)=>{
    const offset=mesh.length;
    landmark(mesh,i);
    if(i===7||visibleSite(log,i))return;
    // 保留剪影与正常的遮挡关系，将未测建筑的明暗压到两级雾色。
    for(let v=offset;v<mesh.length;v+=6){
      const shade=mesh[v+4]>.45?.08:0;
      mesh[v+3]=.22+shade;mesh[v+4]=.31+shade;mesh[v+5]=.30+shade;
    }
  });
  return new Float32Array(mesh);
}
/** 将实战布局投影成已探楼层的剖切模型，下一层仅保留轮廓。 */
export function undergroundMesh(seed:number,deep:number,selected:number,known?:readonly number[]):{mesh:Float32Array;frame:Frame}{
  const mesh:SurveyMesh=[];
  const last=Math.min(17,deep+1),floors:DeckLayout[]=[];
  for(let i=0;i<=last;i++)floors.push(makeDeck(seed,i));
  const gap=5.4;
  /** 将一格地板和它的门墙按同一个轴测基底投影，边界不会互相错位。 */
  function deckBlock(u:number,h:number,v:number,w:number,dy:number,d:number,color:number):void{
    const quad=(y:number):Triple[]=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
      const x=u+a*w/2,z=v+b*d/2;return [22+(x-z)*2.6,y,39+(x+z)*2.3];
    });
    const bottom=quad(h-dy/2),top=quad(h+dy/2);
    for(let j=0;j<4;j++){const k=(j+1)%4;face(mesh,[bottom[j],bottom[k],top[k],top[j]],color,[.55,.76,.84,.59][j]);}
    face(mesh,top,color);
  }
  for(const f of floors){
    const base=(last-f.index)*gap;
    if(f.index>deep){
      const footprint=new Set(f.rooms.map(r=>r.x+','+r.z));
      for(const r of f.rooms)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        if(!footprint.has((r.x+dx)+','+(r.z+dz)))deckBlock(r.x+dx*.5,base-.2,r.z+dz*.5,dx?.042:1,.25,dx?1:.042,0x83a99d);
      }
    }else if(f.index===selected){
      const rooms=f.index===deep&&known?f.rooms.filter(r=>known.includes(r.id)):f.rooms;
      const part={...f,rooms};
      for(const [u,y,v,w,h,d,color] of scanBoxes(part,true))deckBlock(u,base+y*3.7,v,w,h*3.7,d,color);
    }else for(const r of f.rooms)deckBlock(r.x,base-.45,r.z,.98,.50,.98,0x759087);
  }
  // 井口绞车、地表截层与双导轨为裸露的深井提供方向和尺度。
  const top=last*gap+6;
  for(let j=0;j<3;j++)box(mesh,11,top-j*.67,36,10,.65,4,[0xa6b7a3,0x9c8469,0x6d675a][j],-.10);
  for(const x of [10,12.4]){box(mesh,x,top,36,.33,3.2,.46,0x63716a,0);box(mesh,x,-1,36,.12,top+1,.14,0x8d9886,0);}
  box(mesh,11.2,top+3.12,36,3.1,.54,.75,0xdca36e,0);
  const height=last*gap+33;
  return {mesh:new Float32Array(mesh),frame:{cx:23,cy:29-last*gap*.50,width:Math.max(50,height*1.52),height}};
}
/** 固定正交投影与图面标签共用视窗留白。 */
export function projectMap(frame:Frame,width:number,height:number,x:number,h:number,z:number):[number,number]{
  const scale=Math.min(width/frame.width,height/frame.height);
  return [width/2+(x-frame.cx)*scale,height/2+(z*.82-h-frame.cy)*scale];
}
