import {makeSilhouette} from './silhouette';
import {hitMaterial} from './hitMaterial';
import {surfaceDetails} from './surfaces';
import {CylinderGeometry,Group,Mesh,MeshBasicMaterial,PointLight,SphereGeometry,SurfaceMaterial,Vector3} from '../native';
import {paint,piece} from '../island/builder';
import {GUARDIANS,isGuardian,type EnemyKind,type Point} from '../rules';
import {COLONIES} from './fieldGuide';

const ORB=new SphereGeometry(.5,16,10,'outward'),SPIKE=new CylinderGeometry(.025,.5,1,5),WEDGE=new CylinderGeometry(.03,.5,1,3);
const FINISHES=new Map<string,SurfaceMaterial>();
/** 舱壳和生物外皮分别使用铆蚀、菌斑或晶纹，纹理固定在模型坐标中。 */
function finish(stage:number,hue:number):SurfaceMaterial{
  const key=stage+'/'+hue,hit=FINISHES.get(key);if(hit)return hit;
  const skin=new SurfaceMaterial({color:hue,tile:-8-stage,roughness:stage===7?.34:stage===2?.87:.65,metalness:stage===4||stage===2?.04:.34});
  FINISHES.set(key,skin);return skin;
}
const UP=new Vector3(0,1,0);
export interface EnemyRig {root:Group;body:Group;parts:Group[];lamps:Mesh[];mark?:(color:number|null)=>void;posture?:(time:number,speed:number,charge:number,stagger:number)=>void;setFlash:(enabled:boolean)=>void}
type Art=ReturnType<typeof frame>;

/** 创建共享材质、几何和活动关节，静态饰件始终随对应身体部位运动。 */
function frame(stage:number,rank:number){
  const {shell,shadow,edge,signal}=COLONIES[stage],root=new Group(),body=new Group(),rig=new Group(),core=new Group();
  root.add(body);body.add(rig);rig.add(core);
  const joints:{node:Group;phase:number;axis:'x'|'y'|'z';amount:number;rest:number}[]=[],lamps:Mesh[]=[];
  /** 安装带局部原点的活动件，记录其静止角。 */
  function hinge(parent:Group,at:Point,axis:'x'|'y'|'z',rest:number,phase:number,amount:number):Group{
    const node=new Group();node.position.set(...at);node.rotation[axis]=rest;parent.add(node);joints.push({node,phase,axis,amount,rest});return node;
  }
  /** 绘制有倒角的甲片、沉积物与带发光玻璃的部件。 */
  function part(p:Group,hue:number,at:Point,size:Point,form:'round'|'spike'|'wing'|'case'|'cylinder'|'lamp'='case'):Mesh{
    if(form==='round'||form==='spike'||form==='wing'){
      const mesh=new Mesh(form==='round'?ORB:form==='spike'?SPIKE:WEDGE,finish(stage,hue));mesh.position.set(...at);mesh.scale.set(...size);p.add(mesh);return mesh;
    }
    const mesh=piece(p,hue,at,size,form==='lamp'?'case':form,form==='lamp');if(form==='lamp')lamps.push(mesh);else mesh.material=finish(stage,hue);return mesh;
  }
  /** 沿两个铰点生成连杆，腿、卷缆和书脊共用端点约定。 */
  function rod(p:Group,hue:number,a:Point,b:Point,r:number):Mesh{
    const v=new Vector3(...b).sub(new Vector3(...a)),len=v.length();
    const mesh=part(p,hue,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[r,len,r],'cylinder');
    mesh.quaternion.setFromUnitVectors(UP,v.normalize());return mesh;
  }
  return {root,body,rig,core,joints,lamps,part,rod,hinge,shell,edge,shadow,signal,rank,fly:rank===1,brute:rank===2,boss:rank===3};
}

/** 盐滩的横向剪钳、马蹄形背盾与盐晶背帆。 */
function shellfish(a:Art):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal,fly,brute,boss}=a;
  part(core,shadow,[0,.52,0],[1.04,.57,1.12],'round');part(core,shell,[0,.80,-.09],[fly?1.42:1.17,.64,1.19],'round');
  for(let i=0;i<5;i++)part(core,edge,[0,1.01,-.45+i*.18],[.72-i*.055,.095,.071]);
  for(const s of [-1,1]){
    for(let j=0;j<(fly?2:3);j++){
      const leg=hinge(core,[s*.39,.53,-.4+j*.30],'x',0,j*2+s,.40);
      rod(leg,shell,[0,0,0],[s*.25,-.07,.04],.12);rod(leg,shadow,[s*.25,-.07,.04],[s*.37,-.44,-.02],.084);
    }
    const claw=hinge(core,[s*.40,.72,.30],'y',s*.19,s,.27);
    const w=fly?.26:brute||boss?.48:.34;rod(claw,shadow,[0,0,0],[s*.23,.07,.34],.18);
    part(claw,shell,[s*.24,.08,.40],[w,.30,.46],'round');
    for(const j of [-1,1])part(claw,edge,[s*.24+j*w*.31,.11,.67],[w*.31,.39,.15],'spike').rotation.x=1.28;
    rod(core,shadow,[s*.20,.82,.26],[s*.35,1.12,.43],.073);part(core,signal,[s*.35,1.13,.44],[.105,.095,.105],'lamp');
    if(fly)part(core,edge,[s*.74,.73,-.02],[.73,.10,.68],'round');
  }
  if(brute||boss)for(let i=0;i<(boss?5:3);i++)part(core,i%2?shell:edge,[(i%2-.5)*.29,1.09,-.58+i*.19],[.26,.47+i*.045,.17],'wing').rotation.z=i%2?.34:-.24;
}

/** 无人的潜水器仍在服役，深水钟与浮环通过不同机构移动。 */
function bathysphere(a:Art):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal,fly,brute,boss}=a;
  part(core,shadow,[0,.56,0],[.78,.86,.66],brute?'case':'round');part(core,shell,[0,1.02,0],[brute?1.18:.83,.80,.79],brute?'case':'round');
  part(core,edge,[0,.89,0],[.93,.115,.84],'cylinder');
  const rim=part(core,edge,[0,1.06,.36],[.55,.11,.55],'cylinder');rim.rotation.x=Math.PI/2;
  part(core,shadow,[0,1.06,.408],[.42,.41,.085],'round');part(core,signal,[0,1.07,.46],[.28,.19,.048],'lamp');
  for(let i=0;i<3;i++)part(core,edge,[-.13+i*.13,1.06,.49],[.025,.26,.035]);
  for(const s of [-1,1]){
    const arm=hinge(core,[s*.39,.85,.01],'x',.09,s*1.6,.37);
    rod(arm,shadow,[0,0,0],[s*.20,-.22,.04],.18);rod(arm,shell,[s*.20,-.22,.04],[s*.18,-.35,.38],.15);
    if(!fly){const boot=hinge(core,[s*.23,.47,0],'x',0,s*1.6,.46);part(boot,shadow,[0,-.21,0],[.22,.46,.25]);part(boot,edge,[0,-.40,.095],[.31,.18,.44]);}
    else part(core,edge,[s*.62,.68,0],[.74,.14,.30],'round');
    if(brute||boss){part(core,shell,[s*.39,.93,-.39],[.30,1.11,.29],'cylinder');rod(core,edge,[s*.39,1.44,-.39],[s*.28,1.34,.04],.08);}
  }
  if(boss||fly){part(core,edge,[0,1.54,-.06],[.074,.54,.075]);part(core,signal,[0,1.80,-.06],[.18,.16,.16],'lamp');}
}

/** 根须承重，伞瓣与透光气囊围绕气孔呼吸。 */
function bog(a:Art):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal,fly,brute,boss}=a;
  part(core,shadow,[0,.63,0],[.64,.91,.67],'round');
  for(let i=0;i<(boss?9:6);i++){
    const t=i*Math.PI*2/(boss?9:6),x=Math.cos(t),z=Math.sin(t),r=brute?.46:.35;
    const root=hinge(core,[x*r,.60,z*r],'z',x*.06,t,.20);
    rod(root,shadow,[0,0,0],[x*.21,-.25,z*.18],.14);rod(root,edge,[x*.21,-.25,z*.18],[x*.26,-.54,z*.38],.075);
    const pod=hinge(core,[x*.32,.85,z*.32],'z',x*.27,t,.20);
    part(pod,shell,[x*.12,.13,z*.12],[.40,fly?.33:.67,.39],'round');
    part(pod,signal,[x*.24,.22,z*.24],[.11,.14,.115],'lamp');
  }
  part(core,edge,[0,1.19,0],[fly?1.53:.86,fly?.35:.40,fly?1.37:.82],'round');
  if(boss||brute)for(let j=0;j<(boss?7:3);j++){const t=j*2.4;part(core,shadow,[Math.cos(t)*.26,1.35+j*.026,Math.sin(t)*.23],[.18,.36,.18],'cylinder');part(core,signal,[Math.cos(t)*.26,1.54+j*.026,Math.sin(t)*.23],[.12,.031,.12],'lamp');}
}

/** 水工翼械的翼骨、叠羽、长喙和可折叠落水支脚。 */
function windbird(a:Art):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal,fly,brute,boss}=a;
  part(core,shell,[0,.80,0],[.60,.68,1.12],'round');rod(core,edge,[0,.87,.18],[0,1.24,.43],.21);
  part(core,shell,[0,1.23,.43],[.43,.36,.46],'round');part(core,edge,[0,1.18,.71],[.25,.44,.24],'wing').rotation.x=Math.PI/2;
  for(const s of [-1,1]){
    part(core,signal,[s*.171,1.25,.53],[.075,.072,.08],'lamp');
    const wing=hinge(core,[s*.19,.94,.04],'z',s*(brute?.75:.19),s>0?0:Math.PI,fly?.63:.43);
    rod(wing,edge,[0,0,0],[s*.74,.10,-.17],.13);
    for(let j=0;j<(boss?7:5);j++){
      const blade=part(wing,j%2?shadow:shell,[s*(.30+.112*j),.055,-.22-j*.071],[.24,.084,.63-j*.054]);blade.rotation.y=s*(.15+j*.12);
    }
    const leg=hinge(core,[s*.16,.62,0],'x',fly?.64:0,s,.26);rod(leg,shadow,[0,0,0],[0,-.30,-.15],.10);rod(leg,edge,[0,-.30,-.15],[.025,-.56,.04],.085);
    if(boss||brute)part(core,edge,[s*.27,1.09,-.31],[.105,.49,.16],'wing').rotation.x=-.44;
  }
}

/** 纸页有错开的边、缝线和墨迹，讲台与吊钟通过悬浮书脊连接。 */
function folio(a:Art):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal,fly,brute,boss}=a;
  const count=boss?4:brute?3:fly?1:2;
  for(let j=0;j<count;j++){
    const book=hinge(core,[0,.48+j*.23,-j*.035],'y',j%2?.20:-.16,j*.8,.12);
    part(book,edge,[0,0,0],[1,.16,.64]);for(const k of [-1,1])part(book,shell,[0,k*.093,0],[1.07,.043,.71]);
    for(let k=0;k<3;k++)part(book,shadow,[k*.14-.27,.10,.03],[.083,.014,.38]);
  }
  const top=.48+(count-1)*.23;
  for(const s of [-1,1]){
    const leaf=hinge(core,[s*.34,top+.11,.03],'z',s*(fly?.45:.82),s>0?0:Math.PI,.36);
    for(let k=0;k<3;k++)part(leaf,k%2?edge:0xeae0c5,[s*(.20+.06*k),.03*k,-.035*k],[fly?.83:.56,.035,.48]).rotation.y=s*k*.14;
    rod(core,shadow,[s*.27,.40,0],[s*.39,.10,.14],.080);
  }
  if(boss||brute){part(core,edge,[0,top+.48,-.03],[.68,.63,.61],'cylinder');part(core,shadow,[0,top+.21,-.03],[.81,.11,.73],'cylinder');}
  part(core,signal,[0,top+.015,.37],[.33,.087,.04],'lamp');
}

/** 钻口前伸，外侧窑瓦露出节间的发光熔缝。 */
function furnace(a:Art):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal,fly,brute,boss}=a;
  const n=boss?7:brute?5:4;
  for(let i=0;i<n;i++){
    const t=i/(n-1),z=.48-t*1.21,y=.91-.40*t;
    const seg=hinge(core,[0,y,z],'z',0,t*3,.13);
    part(seg,shadow,[0,0,0],[.84-.32*t,.78-.29*t,.39],'round');
    part(seg,shell,[0,.095,-.05],[.90-.29*t,.68-.29*t,.29]);
    for(const sign of [-1,1]){
      part(seg,signal,[sign*(.38-.12*t),.045,.09],[.096,.19,.09],'lamp');
      if(!fly&&i%2===0)rod(seg,edge,[sign*.26,-.18,0],[sign*.58,-y+.04,.08],.145);
    }
    part(seg,edge,[0,.40-t*.09,0],[.19,.29,.16],'spike');
  }
  part(core,edge,[0,.94,.78],[.52,.54,.52],'spike').rotation.x=Math.PI/2;
  if(fly)for(const s of [-1,1])part(hinge(core,[s*.29,.99,-.14],'z',s*.17,s,.44),edge,[s*.36,0,0],[.84,.055,.36],'round');
}

/** 滚轮的轴心、道岔推板与独立信号灯体现有轨机械。 */
function railway(a:Art):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal,fly,brute,boss}=a;
  part(core,shadow,[0,.34,0],[.88,.24,1.28]);part(core,shell,[0,.68,-.04],[.85,.53,1.06]);
  for(const s of [-1,1]){
    for(let j=0;j<(boss?3:2);j++){
      const z=-.42+j*(boss?.40:.83),wh=hinge(core,[s*.43,.27,z],'x',0,j,.5);
      const wheel=part(wh,edge,[0,0,0],[.50,.14,.50],'cylinder');wheel.rotation.z=Math.PI/2;
      part(wh,shadow,[s*.073,0,0],[.037,.084,.39]);
    }
    const vane=hinge(core,[s*.37,.69,.30],'y',-s*.28,s,.22);
    part(vane,brute||boss?edge:shell,[s*.16,0,.26],[.53,.51,.19]);part(vane,shadow,[s*.16,.10,.37],[.34,.095,.029]);
  }
  rod(core,shadow,[0,.81,-.11],[0,1.36,-.11],.16);
  part(core,edge,[0,1.27,-.08],[.49,.35,.36]);part(core,signal,[0,1.28,.13],[.25,.19,.05],'lamp');
  if(fly)for(const s of [-1,1]){const vane=hinge(core,[s*.46,.69,0],'y',0,s,.7);part(vane,edge,[s*.28,0,0],[.77,.074,.19]);}
  if(boss||brute)for(let j=0;j<3;j++)part(core,shadow,[-.27+j*.27,1.07,-.34],[.15,.47,.16],'cylinder');
}

/** 透明感来自内外两层不同明度的棱面，中间留空让内核可见。 */
function specimen(a:Art):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal,fly,brute,boss}=a;
  const n=boss?8:brute?6:4;
  part(core,shadow,[0,.70,0],[.56,.89,.58],'round');part(core,signal,[0,.82,.09],[.32,.47,.35],'lamp');
  for(let j=0;j<n;j++){
    const t=j*Math.PI*2/n,x=Math.cos(t),z=Math.sin(t),radius=fly?.53:.42;
    const shard=hinge(core,[x*radius,.80,z*radius],'z',-x*.29,t,.19);
    part(shard,j%2?edge:shell,[0,.21,0],[.23,.72,.27],'spike');part(shard,shadow,[0,-.27,0],[.21,.43,.26],'wing').rotation.x=Math.PI;
    rod(core,shell,[x*.21,.56,z*.21],[x*radius,.59,z*radius],.071);
    if(brute||boss)part(shard,signal,[0,.17,.09],[.048,.21,.04],'lamp');
  }
  if(!fly)for(const s of [-1,1])for(const z of [-.26,.27]){rod(core,shadow,[s*.23,.49,z],[s*.39,.12,z],.115);part(core,shell,[s*.39,.10,z],[.18,.15,.24],'wing');}
}

/** 重装异物用可辨认的主要工具占据轮廓，游击体则有独立的悬浮、转舵或滤过器官。 */
function adaptBody(a:Art,stage:number):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal}=a;
  if(a.brute)switch(stage){
    case 0:{
      const hull=hinge(core,[0,.89,-.28],'z',-.25,.4,.13);
      for(let i=0;i<5;i++)part(hull,i%2?0x81583e:0xad7951,[0,.10+i*.115,-i*.065],[1.27-i*.13,.11,.95-i*.10]);
      for(const x of [-.37,.37])rod(hull,shadow,[x,-.06,.40],[x,.52,.16],.10);break;
    }
    case 1:for(const x of [-.54,.54]){
      part(core,edge,[x,.78,-.12],[.36,1.03,.56]);
      for(const y of [.55,.84,1.12])part(core,shadow,[x,y,.18],[.27,.075,.08]);}break;
    case 2:for(const s of [-1,1]){
      rod(core,shadow,[s*.25,.82,-.16],[s*.66,1.62,-.55],.19);rod(core,shell,[s*.58,1.45,-.46],[s*.78,1.68,-.20],.11);
      part(core,edge,[s*.63,1.33,-.35],[.50,.12,.38],'round');}break;
    case 3:{
      const pouch=hinge(core,[0,1.12,.53],'x',0,.2,.19);
      part(pouch,0xca9a62,[0,-.12,.27],[.52,.53,.88],'round');part(pouch,edge,[0,.07,.38],[.59,.08,.97]);break;
    }
    case 4:{
      const casework=hinge(core,[0,.95,-.12],'z',-.06,.4,.085);
      part(casework,shell,[0,0,0],[1.35,1.32,.85]);
      for(let j=0;j<3;j++){
        part(casework,shadow,[0,-.39+j*.40,.45],[1.12,.31,.085]);
        part(casework,edge,[0,-.36+j*.40,.51],[.26,.05,.06]);
      }break;
    }
    case 5:for(const s of [-1,1])for(let j=0;j<3;j++){
      const tile=part(core,j%2?0x4e4247:0x65524e,[s*.43,.80-j*.09,-.10-j*.24],[.60,.31,.45]);tile.rotation.z=s*.43;
      part(core,signal,[s*.64,.84-j*.09,-.04-j*.24],[.05,.09,.13],'lamp');}break;
    case 6:for(const s of [-1,1]){
      const plough=part(core,0xa88655,[s*.42,.43,.80],[.92,.61,.16]);plough.rotation.y=s*.49;
      for(let j=0;j<3;j++)part(core,shadow,[s*(.18+j*.21),.13,.98-j*.09],[.10,.26,.17],'spike').rotation.x=2.69;
    }break;
    case 7:for(const s of [-1,1]){
      part(core,shell,[s*.49,.84,-.06],[.16,1.31,.83]);rod(core,edge,[s*.47,1.45,-.40],[s*.47,1.45,.38],.12);
      part(core,signal,[s*.50,1.18,.396],[.07,.33,.04],'lamp');}break;
  }
  if(a.fly){
    if(stage===0)rod(core,edge,[0,.78,-.50],[0,.96,-1.37],.12);
    if(stage===1)for(const s of [-1,1]){part(core,shadow,[s*.61,.83,.15],[.26,.48,.30]);part(core,signal,[s*.61,.88,.32],[.20,.28,.04],'lamp');}
    if(stage===3||stage===5)for(const s of [-1,1]){
      const wing=hinge(core,[s*.33,.98,-.12],'z',s*.21,s>0?0:Math.PI,.43);
      for(let j=0;j<3;j++){const feather=part(wing,j%2?edge:shell,[s*(.57+j*.15),.11,-.19-j*.17],[.81,.055,.22]);feather.rotation.y=s*.34;}
    }
    if(stage===6){part(core,shadow,[0,1.58,-.14],[1.09,.103,.15]);for(const s of [-1,1])part(core,signal,[s*.47,1.59,-.12],[.14,.18,.16],'lamp');}
    if(stage===7)for(const s of [-1,1])part(core,shell,[s*.63,.90,-.02],[.44,.87,.13],'wing').rotation.z=-s*.87;
  }
}

/** 守卫携带与场地相连的主机构，远景剪影也能指出出招方式。 */
function crown(a:Art,stage:number):void{
  const {core,part,rod,hinge,shell,edge,shadow,signal}=a;
  switch(stage){
    case 0:{
      const yard=hinge(core,[0,1.10,-.19],'z',-.14,0,.13);
      rod(yard,shadow,[0,-.24,0],[0,.75,0],.067);rod(yard,edge,[-.64,.48,0],[.49,.64,0],.067);
      for(let j=0;j<5;j++)part(yard,j%2?edge:shell,[-.46+j*.19,.28+j*.039,0],[.185,.48-j*.046,.055]).rotation.z=-.17;break;
    }
    case 1:{
      for(const s of [-1,1])rod(core,edge,[s*.66,.3,-.31],[s*.55,1.64,-.31],.095);
      rod(core,edge,[-.56,1.64,-.31],[.56,1.64,-.31],.13);
      const bell=hinge(core,[0,1.64,-.28],'z',0,0,.25);part(bell,shell,[0,-.18,0],[.70,.51,.56],'round');part(bell,edge,[0,-.39,0],[.82,.12,.69],'cylinder');break;
    }
    case 2:for(let j=0;j<7;j++){
      const t=j*Math.PI*2/7,x=Math.cos(t),z=Math.sin(t),polyp=hinge(core,[x*.40,.84,z*.40],'z',-x*.42,t,.25);
      rod(polyp,shell,[0,0,0],[x*.29,.51,z*.29],.17);part(polyp,edge,[x*.29,.52,z*.29],[.29,.18,.29],'round');
      part(polyp,signal,[x*.30,.62,z*.29],[.14,.025,.14],'lamp');
    }break;
    case 3:for(const s of [-1,1]){
      const vane=hinge(core,[s*.77,.96,-.10],'x',0,s,.24);
      for(let j=0;j<4;j++){const t=j*Math.PI/2;rod(vane,edge,[0,.16,0],[Math.cos(t)*.45,.16+Math.sin(t)*.45,0],.065);}
      part(vane,signal,[0,.16,0],[.18,.18,.10],'lamp');
    }break;
    case 4:{
      const board=hinge(core,[0,1.05,-.24],'x',-.12,1,.15);
      part(board,shell,[0,.29,0],[1.45,.84,.14]);part(board,0x344e4b,[0,.29,.08],[1.31,.71,.044]);
      for(let i=0;i<4;i++)part(board,i===2?signal:edge,[-.34+i*.21,.22,.111],[.041,.30,.018],i===2?'lamp':'case').rotation.z=i===3?-.69:.13;
      rod(core,edge,[-.71,.39,-.39],[-.64,1.71,-.26],.09);break;
    }
    case 5:for(const s of [-1,1]){
      const jaw=hinge(core,[s*.39,.85,.35],'y',s*.29,s,.2);
      for(let j=0;j<4;j++)part(jaw,j%2?shell:edge,[s*.16,0,.16+j*.17],[.23,.31-j*.025,.18],'spike').rotation.z=-s*.66;
      part(core,shadow,[s*.39,1.27,-.32],[.27,.62,.27],'cylinder');part(core,signal,[s*.39,1.60,-.32],[.19,.05,.19],'lamp');
    }break;
    case 6:{
      const tender=hinge(core,[0,.58,-.67],'y',.08,1,.24);part(tender,shell,[0,0,-.38],[.93,.61,.88]);
      for(const s of [-1,1])part(tender,edge,[s*.46,-.24,-.43],[.45,.14,.45],'cylinder').rotation.z=Math.PI/2;
      part(core,shadow,[0,1.28,.13],[.36,.87,.36],'cylinder');part(core,edge,[0,1.73,.13],[.50,.12,.50],'cylinder');break;
    }
    case 7:for(let j=0;j<8;j++){
      const t=j*Math.PI/4,x=Math.cos(t)*.68,y=1.13+Math.sin(t)*.62;
      const mirror=hinge(core,[x,y,-.12],'y',t,j,.31);part(mirror,j%2?edge:shell,[0,0,0],[.18,.41,.15],'spike').rotation.z=-t;
      part(mirror,signal,[0,.03,.08],[.044,.13,.024],'lamp');
    }break;
  }
}

const FORMS=[shellfish,bathysphere,bog,windbird,folio,furnace,railway,specimen] as const;

/** 从关卡生境和职责生成完整敌人，并将可见弱点置于实际命中球心。 */
export function createThreat(kind:EnemyKind,stage=0):EnemyRig & {silhouette:ReturnType<typeof makeSilhouette>}{
  const rank=kind==='can'?0:kind==='drone'?1:kind==='heavy'?2:3;
  const a=frame(stage,rank),{root,body,rig,core,lamps}=a;FORMS[stage](a);adaptBody(a,stage);if(a.boss)crown(a,stage);
  const guardian=isGuardian(kind),scale=guardian?GUARDIANS[kind].height/1.78:rank===2?1.46:rank===1?.82:1;
  rig.scale.setScalar(scale);const base=rank===1?-.65:0;rig.position.y=base;
  if(guardian){
    const g=GUARDIANS[kind];a.rod(body,a.shadow,[0,g.weakY*.86,g.weakZ*.48],[0,g.weakY,g.weakZ],.19*scale);
    const socket=a.part(body,a.shadow,[0,g.weakY,g.weakZ-.07],[.34*scale,.16*scale,.34*scale],'cylinder');socket.rotation.x=Math.PI/2;
    const bezel=a.part(body,a.edge,[0,g.weakY,g.weakZ],[.29*scale,.075*scale,.29*scale],'cylinder');bezel.rotation.x=Math.PI/2;
    a.part(body,a.signal,[0,g.weakY,g.weakZ+.04*scale],[.18*scale,.16*scale,.044*scale],'lamp');
  }
  root.updateMatrixWorld();
  const silhouette=makeSilhouette(body);
  surfaceDetails(core,stage,rank);
  const lamp=new PointLight(a.signal,1.1,guardian?5:2.5);lamp.position.set(0,1.05,.44);rig.add(lamp);
  const surfaces:{mesh:Mesh;base:Mesh['material']}[]=[];root.traverse(node=>{if(node instanceof Mesh&&!lamps.includes(node))surfaces.push({mesh:node,base:node.material});});
  const enamel=new Mesh(WEDGE,new MeshBasicMaterial({color:0xffffff,emissive:0xffffff}));
  enamel.position.set(0,guardian?GUARDIANS[kind].height+.24:rank===1?.72:1.65*scale,0);enamel.scale.set(.18,.24,.18);enamel.visible=false;body.add(enamel);
  let flash=false;
  return {root,body,silhouette,parts:[],lamps,mark(color){enamel.visible=color!==null;if(color!==null){enamel.material.color.setHex(color);enamel.material.emissive.setHex(color);}},posture(t,speed,charge,stagger){
    const pace=Math.min(1,speed*.30),phase=t*(rank===1?4.5:3.8+pace*3);
    core.rotation.x=-charge*.16+Math.sin(phase)*pace*.048;
    core.rotation.z=Math.sin(phase*.5)*pace*.045+Math.min(.14,stagger)*.59;
    rig.position.y=base+(rank===1?.045:.018)*Math.sin(phase)-charge*.09;
    for(const j of a.joints)j.node.rotation[j.axis]=j.rest+Math.sin(phase+j.phase)*j.amount*(rank===1?.85:.16+pace*.84)+charge*j.amount*.55;
    lamp.intensity=.70+charge*3.0;
  },setFlash(active){if(flash===active)return;flash=active;for(const s of surfaces)s.mesh.material=active?hitMaterial(s.base):s.base;}};
}
