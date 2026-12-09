import { Group,PointLight,type Mesh } from '../native';
import { DistrictBuilder,randomFrom,piece } from './builder';
import { DetailGeometry } from './detailGeometry';
import { ZONES,type Point } from '../rules';

const TAU=Math.PI*2;
const TURF=[
  [0x777848,0xa39d64,0xc6b782,0x726947],[0x4b6150,0x777c53,0x9c9569,0x586244],
  [0x475a38,0x667c43,0x91a45b,0x374e36],[0x507258,0x719479,0x9eae7c,0x526b52],
  [0x666d45,0x868756,0xb0a373,0x515d45],[0x72554b,0x99836e,0x885e49,0x524641],
  [0x53643e,0x79894d,0xb1ad72,0x48523b],[0x9bb5bd,0xadc6cb,0xe5e5c9,0x90a3ab],
] as const;
const STONE=[
  [0x93846c,0x968b70,0xb2a48b],[0x655c51,0x8a7b63,0x786e5d],[0x575f43,0x766d50,0x586644],
  [0x596564,0x74837c,0x53675e],[0x998b6e,0x756e60,0x998c78],[0x3b3838,0x62504b,0x877064],
  [0x726f5d,0x57594d,0x918471],[0x88a0a9,0xb4cbd0,0xe2e5da],
] as const;
const STEEL=0x414c49,RUST=0x965b3f,CREAM=0xb8ad87,CABLE=0x393e36;

/** 实景中一盏由独立回路驱动的指示灯。 */
interface Pilot{lamp:PointLight;bulb:Mesh;phase:number;base:number;}

/** 在检修通道以外形成草带、碎石扇及被踩开的间隙。 */
function floorLife(green:DetailGeometry,mineral:DetailGeometry,index:number,rng:()=>number):void{
  const tones=TURF[index],rock=STONE[index],cold=index===7,volcanic=index===5;
  const tufts=cold?82:volcanic?56:index===2||index===6?310:235;
  for(let i=0;i<tufts;i++){
    const dz=rng()*21.7-10.85,side=i%2?1:-1;
    const x=side*(2.25+Math.sin(dz*.54+side)*.70+Math.pow(rng(),1.32)*9.3);
    const density=.5+.5*Math.sin(x*.77+dz*.44+Math.sin(dz*.74));
    const blades=Math.round((cold||volcanic?3:7)+density*(cold||volcanic?3:12));
    const color=tones[Math.floor(rng()*tones.length)];
    const height=(cold?.14:volcanic?.12:index===2?.68:.48)*(.38+rng()*1.16);
    for(let j=0;j<blades;j++){
      const a=rng()*TAU,range=rng()*.64,xx=x+Math.cos(a)*range,zz=dz+Math.sin(a)*range;
      const h=height*(.43+rng()*.83),dx=Math.cos(a)*h*.44,dzTip=Math.sin(a)*h*.44;
      // 泵站门前被爪印踩出一条干净的沙径，两侧保留完整盐草。
      if(index===0&&xx>-3.7&&xx<4.9&&Math.abs(zz-(3.65+.32*(xx+1)))<1.9)continue;
      green.leaf([xx,.072,zz],[xx+dx+h*.22,.07+h,zz+dzTip],(.018+rng()*.032)*(cold||volcanic?1.45:1),a+.6,color);
    }
  }
  for(let i=0;i<260;i++){
    const x=(i%2?-1:1)*(.65+Math.pow(rng(),.74)*12),z=rng()*21.5-10.75;
    const boulder=Math.abs(x)>4.5&&rng()>.86;
    const radius=boulder?.21+rng()*.40:.04+rng()*.12;
    mineral.stone(x,.056,z,radius,radius*(cold?.50:.67),radius*(.6+rng()*.62),rock[i%3],rng);
    if(i%9===0&&!cold&&!volcanic){
      const drift=(rng()-.5)*.75;
      mineral.rod([x,.12,z],[x+drift,.10,z+.35],.029,.012,0x675846,5);
    }
  }
}

/** 多段木质分叉与连续叶簇构成外缘树冠，下方留下斑驳的投影。 */
function shrub(wood:DetailGeometry,leaves:DetailGeometry,x:number,z:number,h:number,tones:readonly number[],rng:()=>number):void{
  const lean=(rng()-.5)*.58;
  const trunk:Point=[x+lean,h*.65,z-.22],top:Point=[x+lean+.13,h,z-.36];
  wood.rod([x,.06,z],trunk,h*.055,h*.027,0x66573e,7);
  wood.rod(trunk,top,h*.03,.024,0x74634a,6);
  for(let j=0;j<9;j++){
    const a=j*2.399+rng()*.7,reach=h*(.25+rng()*.22);
    const root:Point=[x+lean*.73,h*(.30+j*.055),z-.14],elbow:Point=[root[0]+Math.cos(a)*reach*.66,root[1]+h*.20,root[2]+Math.sin(a)*reach*.66];
    const tip:Point=[root[0]+Math.cos(a)*reach,elbow[1]+h*.13,root[2]+Math.sin(a)*reach];
    wood.rod(root,elbow,h*.024,.027,0x655b47);wood.rod(elbow,tip,.030,.011,0x7e7055);
    for(let k=0;k<43;k++){
      const t=rng(),angle=rng()*TAU,r=Math.sqrt(rng())*h*.165;
      const xx=elbow[0]+(tip[0]-elbow[0])*t+Math.cos(angle)*r,zz=elbow[2]+(tip[2]-elbow[2])*t+Math.sin(angle)*r;
      const y=elbow[1]+(tip[1]-elbow[1])*t+(rng()-.52)*h*.17;
      const span=(.15+rng()*.14)*Math.sqrt(h);
      leaves.leaf([xx,y,zz],[xx+Math.cos(angle)*span,y+.12-rng()*.21,zz+Math.sin(angle)*span],span*.20,angle+1.3,tones[k%tones.length]);
    }
  }
}

/** 制盐泵、压力表、罩棚和送卤管共用实体光照，设备外侧的零件不占用通道。 */
function saltPump(art:DistrictBuilder,pipe:DetailGeometry,pilots:Pilot[],z:number):void{
  const baseX=-4.45,baseZ=z+.61;
  /** 在泵房局部坐标中组装有遮挡关系的零件。 */
  function box(color:number,x:number,y:number,d:number,w:number,h:number,l:number,tile=14):void{
    art.block(color,[baseX+x,y,baseZ+d],[w,h,l],tile);
  }
  /** 现场旋钮、滤筒和测压表使用同一轴向约定。 */
  function drum(color:number,x:number,y:number,d:number,w:number,h:number,l=w,rotation:Point=[0,0,0]):void{
    art.block(color,[baseX+x,y,baseZ+d],[w,h,l],14,rotation,'cylinder');
  }
  art.physics.add([baseX-.38,.67,baseZ+.04],[2.72,1.32,1.38]);
  box(0x636459,-.45,.16,-.1,3.76,.28,2.47,9);
  for(const x of [-1.75,1.09])for(const dz of [-.88,.87]){
    box(STEEL,x,.36,dz,.38,.18,.38);box(0x967950,x,.47,dz,.14,.10,.14);
  }
  // 横置的粗滤桶、压紧箍和顶面的回水管。
  drum(0x42766b,-.96,.93,.01,1.23,1.65,1.23,[0,0,Math.PI/2]);
  for(const xx of [-1.72,-1.40,-.53,-.17])drum(xx<-.5?STEEL:CREAM,xx,.93,.01,1.29,.085,1.29,[0,0,Math.PI/2]);
  drum(RUST,-1.07,1.71,.02,.34,.46);drum(CREAM,-1.07,1.95,.02,.47,.08);
  box(0x467c77,.54,.86,.08,.98,1.17,1.12);
  box(0xc4b994,.53,1.47,.09,1.10,.14,1.22);
  box(0x364740,.55,1.07,.665,.76,.53,.075);
  for(let r=0;r<5;r++)box(0x788c7e,.62,.59+r*.066,.676,.53,.023,.061);
  for(const xx of [.26,.66]){
    drum(STEEL,xx,1.13,.701,.245,.063,.245,[Math.PI/2,0,0]);
    drum(0xe2caa2,xx,1.13,.720,.21,.054,.21,[Math.PI/2,0,0]);
    for(let tick=0;tick<7;tick++){
      const angle=(tick-3)*Math.PI*.235;
      art.block(tick===6?RUST:STEEL,[baseX+xx-.082*Math.sin(angle),1.13+.082*Math.cos(angle),baseZ+.751],[.011,.021,.008],14,[0,0,angle]);
    }
    const needle=xx<.5?-.66:.83;
    art.block(0x833a23,[baseX+xx-.032*Math.sin(needle),1.13+.032*Math.cos(needle),baseZ+.763],[.016,.070,.009],14,[0,0,needle]);
    drum(STEEL,xx,1.13,.770,.028,.012,.028,[Math.PI/2,0,0]);
  }
  box(RUST,.2,.69,.71,.096,.17,.10);
  // 顶棚有断口，阳光穿过檩条照到盐草和桶壳。
  for(const [xx,dz] of [[-2.02,-1.12],[1.15,-1.12],[-2.02,1.0]]){
    art.physics.add([baseX+xx,1.73,baseZ+dz],[.13,3.45,.15]);
    box(RUST,xx,1.73,dz,.13,3.45,.15);box(STEEL,xx,.14,dz,.32,.20,.32);
  }
  for(const dz of [-1.12,1.0])box(STEEL,-.42,3.45,dz,3.58,.15,.13);
  for(let j=0;j<14;j++){
    if(j===7||j===8||j===12)continue;
    const xx=-2.11+j*.263;const length=j%5===0?1.58:2.53;
    box(j%3?0x828074:RUST,xx,3.55+.043*(j%2),-.04,.243,.075,length);
    box(0x9c9987,xx-.102,3.61,-.04,.033,.07,length);
  }
  for(let j=0;j<3;j++){
    pipe.cable([baseX-2.0+j*.08,3.29,.96],[baseX-1.35+j*.14,1.53,.32],.41,.025,0x45493e);
    pipe.cable([baseX+.95+j*.06,1.03,-.39],[baseX+1.35+j*.10,.12,2.44],.28,.035,CABLE);
  }
  for(const dz of [-.33,.18]){
    pipe.rod([baseX-1.95,.74,dz],[baseX-2.71,.74,dz],.115,.115,0x936843,9);
    pipe.rod([baseX-2.72,.74,dz],[baseX-2.72,.17,dz+.16],.118,.118,0x7f6349,9);
  }
  // 污水由编织胶管引到收集罐，外侧卡箍和护盖螺钉反光。
  for(const xx of [.12,.94])for(const y of [.52,1.37]){
    drum(0xc9b98d,xx,y,.675,.080,.053,.080,[Math.PI/2,0,0]);
  }
  for(const xx of [-1.65,-.38]){
    box(STEEL,xx,.43,.02,.21,.46,1.23);
    for(let k=0;k<12;k++){
      const a=k*TAU/12;drum(0xa79168,xx+.047,.93+.592*Math.sin(a),.01+.592*Math.cos(a),.069,.064,.069,[0,0,Math.PI/2]);
    }
  }
  for(let k=0;k<3;k++){
    const d=.30+k*.095;
    pipe.cable([baseX+1.01,1.1,d+.61],[baseX+1.31,.14,d+2.60],.21,.047,0x41483f);
    const ang=k*.8;pipe.rod([baseX+1.31,.14,d+2.60],[baseX+1.34+.35*Math.cos(ang),.12,d+2.96],.045,.035,0x74674c);
  }
  box(0x435047,-.79,3.33,.82,1.02,.13,.19);
  box(0xb5ad85,-.79,3.25,.82,.76,.043,.14);
  // 屋檐外沿的两段信号灯与遮棚下的暖灯分别照亮金属和砂地。
  art.tube(0xff8537,[baseX-.42,3.42,baseZ+1.082],[3.48,.072,.093]);
  art.tube(0x29d8e7,[baseX+1.16,3.42,baseZ-.06],[.087,.061,2.08]);
  art.sign('BRINE','PUMP 01', [baseX-.91,3.38,baseZ+1.21],1.46,'#ff8435',true);
  art.spill([baseX+1.2,2.75,baseZ-.12],0x28c6e8,4.4,5.8);
  const under=new PointLight(0xff923a,7.0,7.2,2);under.position.set(baseX-.79,2.98,baseZ+.82);art.scene.add(under);
  const lamp=new PointLight(0x3cf4d7,1.9,4.1);lamp.position.set(baseX+.53,1.22,baseZ+.88);
  const bulb=piece(art.scene,0xa6cdb6,[baseX+.84,1.18,baseZ+.75],[.055,.071,.035],'box',true);
  art.scene.add(lamp);pilots.push({lamp,bulb,phase:1.2,base:1.9});
}

/** 长轨枕有各自的垫板、螺栓和锈蚀腹板，废弃的接触网线沿轨道垂下。 */
function railway(art:DistrictBuilder,metal:DetailGeometry,z:number):void{
  for(const x of [1.90,3.12]){
    art.block(0x70624e,[x,.139,z],[.19,.080,20.3],14);
    art.block(0x826d51,[x,.205,z],[.078,.108,20.30],14);
    art.block(0xb4ad91,[x,.281,z],[.139,.055,20.3],14);
  }
  for(let j=-13;j<=13;j++){
    const dz=j*.75,old=j%4===0;
    art.block(old?0x655844:0x766750,[2.51,.112,z+dz],[2.06,.12,.24],7,[0,old?.028:0,0]);
    for(const x of [1.9,3.12]){
      art.block(0x524e40,[x,.174,z+dz],[.32,.04,.17],14);
      for(const dx of [-.122,.122])art.block(0x9c9071,[x+dx,.208,z+dz],[.056,.055,.07],14);
    }
  }
  for(const dz of [-7.4,1.7,9.2]){
    const x=-3.32;
    art.block(0x716451,[x,2.84,z+dz],[.18,5.55,.20],14);
    art.block(0x878071,[x+1.2,5.56,z+dz],[2.76,.13,.16],14);
    metal.rod([x,3.98,dz],[x+1.87,5.5,dz],.06,.06,STEEL);
    for(let k=0;k<4;k++)metal.rod([x+1.84,5.33+k*.062,dz],[x+1.84,5.37+k*.062,dz],.13,.12,CREAM);
  }
  // 红褐灯罩挡住侧向漏光，三道琥珀狭缝在湿轨上留下细长的高光。
  const signalX=-2.72,signalZ=z+1.74;
  art.block(0x404c57,[signalX,1.17,signalZ],[.16,2.30,.18],14);
  art.block(0x843f2f,[signalX,2.61,signalZ],[.47,.91,.42],1);
  art.block(0x263747,[signalX,3.09,signalZ+.07],[.65,.12,.67],14);
  for(let row=0;row<3;row++){
    art.tube(0xff9b48,[signalX,2.4+row*.19,signalZ+.225],[.33,.105,.028]);
    art.tube(0xff9841,[signalX+.247,2.4+row*.19,signalZ],[.028,.105,.23]);
  }
  art.spill([signalX+.30,2.47,signalZ+.16],0xff913d,7.8,7.6);
  art.block(0x303c48,[3.64,.36,z-.60],[.48,.66,.70],14);
  art.tube(0x38c8ef,[3.64,.64,z-.60],[.43,.10,.65]);
  art.spill([3.54,.89,z-.60],0x23b9ee,4.4,5.6);
  // 半塌雨棚搭在旧车体与立柱间，空出的锯齿形天窗允许斜光落进铁轨。
  for(const d of [-5.2,1.4,6.2]){
    art.block(STEEL,[-3.24,4.45,z+d],[4.45,.14,.14],14);
    metal.rod([-5.20,3.18,d],[-3.52,4.44,d],.062,.062,0x716952);
  }
  for(let j=-13;j<13;j++){
    const d=j*.45;
    if((j+14)%7===0||(j>0&&j<4))continue;
    const width=2.45+.64*Math.cos(j*.69);
    art.block(j%4?0x606655:0x836851,[-5.36+width*.5,4.54,z+d],[width,.083,.414],14);
    art.block(0x85846f,[-5.36+width*.5,4.607,z+d-.165],[width,.058,.048],14);
  }
  for(let k=0;k<2;k++){
    metal.cable([-1.48+k*.17,5.34,-7.4],[-1.48+k*.17,5.34,1.7],.48+k*.11,.030,CABLE);
    metal.cable([-1.48+k*.17,5.34,1.7],[-1.48+k*.17,5.34,9.2],.41+k*.1,.030,CABLE);
  }
}

/** 将同色草叶聚成草丛，并把成熟种穗伸出叶面。 */
function meadow(green:DetailGeometry,wood:DetailGeometry,index:number,rng:()=>number):void{
  const tones=TURF[index],strips=index===2?76:54;
  for(let k=0;k<strips;k++){
    const side=k%2?-1:1,dz=rng()*20-10;
    const xx=side*(2.15+rng()*4.35+.45*Math.sin(dz*.51)),r=.29+rng()*.56;
    const gold=index===0||index===6||index===1;
    for(let j=0;j<31;j++){
      const angle=rng()*TAU,range=r*Math.sqrt(rng()),x=xx+Math.cos(angle)*range,z=dz+Math.sin(angle)*range;
      const tall=(.27+rng()*.43)*(1-.42*range/r),bend=rng()*.22;
      const tint=gold&&j%6===0?0xb6ac78:tones[(k+Math.floor(rng()*3))%4];
      green.leaf([x,.065,z],[x+.08+bend*Math.cos(angle),tall,z+bend*Math.sin(angle)],.017+rng()*.013,angle+1.1,tint);
      if(j%10===0&&gold){
        const head:Point=[x+.09,tall+.16,z+.04];
        wood.rod([x,.10,z],head,.008,.005,0x958b5f,3);
        green.leaf(head,[x+.17,tall+.28,z+.08],.019,angle,0xc5b884);
      }
    }
  }
}

/** 荒废设施的藤蔓顺着墙角攀附；叶子贴近墙面，枝梢探进光线。 */
function creeper(timber:DetailGeometry,leaves:DetailGeometry,x:number,z:number,y:number,length:number,rng:()=>number):void{
  for(let s=0;s<5;s++){
    const offset=s*.19,down=length*(.48+rng()*.52);let last:Point=[x+offset,y,z];
    for(let j=1;j<=13;j++){
      const t=j/13,next:Point=[x+offset+Math.sin(t*5+s)*t*.32,y-down*t,z+.11*Math.sin(t*7+s)];
      timber.rod(last,next,.019,.014,0x55563c,4);
      for(let q=0;q<4;q++){
        const a=rng()*TAU,w=.07+rng()*.05,xx=next[0]+Math.cos(a)*.15,zz=next[2]+Math.sin(a)*.12;
        leaves.leaf([next[0],next[1],next[2]],[xx+Math.cos(a)*w,next[1]-.07-rng()*.08,zz+Math.sin(a)*w],w*.47,a+1.4,[0x485638,0x5b7044,0x76814e,0x907f4c][q]);
      }
      last=next;
    }
  }
}

/** 船肋、教学楼窗格、熔炉压力表及极地仪器形成不同的可识别建筑细部。 */
function fittings(art:DistrictBuilder,metal:DetailGeometry,wood:DetailGeometry,leaves:DetailGeometry,i:number,z:number,rng:()=>number):void{
  /** 让设备板件使用统一的局部高度和涂漆材质。 */
  function panel(hex:number,x:number,y:number,d:number,w:number,h:number,depth:number,tile=14):void{
    art.block(hex,[x,y,z+d],[w,h,depth],tile);
  }
  if(i===0){
    for(const [xx,dz,y,len] of [[-5.9,-3.49,3.1,1.8],[-5.9,1.61,3.45,1.05],[-4.2,-.52,3.54,1.32]])creeper(wood,leaves,xx,dz,y,len,rng);
    for(let q=0;q<4;q++){
      const d=.35+q*.098;
      metal.cable([-5.08,1.39,d],[-3.68,.30,2.1+q*.055],.46,.028,q===2?0x8b7054:CABLE);
    }
    for(let q=0;q<11;q++){
      const ang=q*TAU/11,ang2=(q+1)*TAU/11;
      const a:Point=[-3.42+.245*Math.cos(ang),.87+.245*Math.sin(ang),1.19],b:Point=[-3.42+.245*Math.cos(ang2),.87+.245*Math.sin(ang2),1.19];
      metal.rod(a,b,.038,.038,0xb57249,6);
      if(q%3===0)metal.rod([-3.42,.87,1.19],a,.019,.019,0x937657);
    }
    art.sign('BRINE  /  07','INTAKE   ·   3.2 BAR',[-4.02,1.05,z+1.34],.66,'#b7c3a1');
  }else if(i===1){
    for(let n=-4;n<=4;n++){
      const d=n*1.93;
      panel(0x8b6653,-4.25,1.35,d,.13,1.71,.091);
      for(const y of [.63,1.33,2.08])panel(0xb09d7b,-4.17,y,d,.079,.061,.061);
    }
    for(const d of [-3.8,.3,3.85])metal.cable([-5.18,3.63,d],[-3.42,.38,d+1.84],.30,.031,CABLE);
  }else if(i===2){
    for(let n=0;n<23;n++){
      const side=n%2?-1:1,x=side*(3.7+rng()*2.8),d=rng()*16-8;
      for(let q=0;q<12;q++){
        const a=q*TAU/12,r=.49+rng()*.24;
        leaves.leaf([x,.15,d],[x+Math.cos(a)*r,.31+rng()*.18,d+Math.sin(a)*r],.071,a+Math.PI/2,TURF[2][q%4]);
      }
    }
  }else if(i===3){
    for(let k=0;k<11;k++)creeper(wood,leaves,-5.37,-7.5+k*1.45,3.78+rng()*.58,1.15+rng()*.9,rng);
    for(let j=0;j<40;j++){const d=rng()*11-5.5;metal.rod([-5.08,.14,d],[-4.85,.24+rng()*.31,d+.1],.034,.009,0xa4cdc3,4);}
  }else if(i===4){
    for(const dx of [-1.82,-.80,.22,1.24]){
      const x=-6.10+dx;
      panel(0x718880,x,3.86,-3.7,.94,.85,.048);panel(0xb1a487,x-.47,3.79,-3.64,.058,1.19,.115);
      for(const y of [3.39,4.27])panel(CREAM,x,y,-3.64,1.01,.055,.12);
      if(dx<0)creeper(wood,leaves,x-.29,-3.48,4.17,1.24,rng);
    }
    for(let j=0;j<39;j++){
      const x=-2.95+rng()*2.9,d=rng()*10-5;
      art.block(j%2?0xaca38d:0xc2b691,[x,.075,z+d],[.17+rng()*.16,.018,.16+rng()*.14],10,[0,rng()*2.7,0]);
    }
  }else if(i===5){
    for(const d of [-5.4,3.3])for(const x of [-8.4,8.4]){
      for(let j=0;j<12;j++){
        const a=j*TAU/12,xx=x+Math.cos(a)*1.50,zz=d+Math.sin(a)*1.50;
        metal.rod([xx,2,zz],[xx,3.68,zz],.052,.052,0x8e7965);
      }
      for(let j=0;j<6;j++)panel(0xce763a,x-.50+j*.2,2.60,d+1.54,.08,.46,.07);
    }
  }else if(i===6){
    for(let j=0;j<18;j++){
      const d=-8.8+j*1.01;
      panel(0x826d52,-4.86,2.17,d,.11,1.47,.059);
      for(const y of [1.37,2.47,3.09])panel(0xaf9876,-4.785,y,d,.039,.058,.058);
    }
    for(const d of [-5.25,.20,4.75])creeper(wood,leaves,-4.78,d,3.71,2.02,rng);
    for(let j=0;j<4;j++)metal.cable([-3.29,4.6-j*.08,1.7],[-4.61,1.82,3.8+j*.10],.39,.026,CABLE);
  }else{
    for(let j=-4;j<=4;j++){
      const d=j*1.14;
      for(let k=0;k<6;k++){
        const a=k*.12,h=.18+rng()*.48;
        metal.rod([-4.57,3.46,d+a],[-4.55,3.46-h,d+a],.039+rng()*.02,.005,0xbfd7db,5);
      }
    }
    for(let j=0;j<7;j++)panel(0x7d9799,-4.60,1.37,-4.3+j*1.41,.095,2.31,.073);
  }
}

/** 八站各自的风化层只在靠近镜头时参与阴影与主场景绘制。 */
export class Habitat{
  private readonly sectors:Group[]=[];
  private readonly pilots:Pilot[]=[];
  constructor(art:DistrictBuilder){
    for(const [i,zone] of ZONES.entries()){
      const group=new Group(),leaves=new DetailGeometry(),stone=new DetailGeometry(),pipe=new DetailGeometry(),timber=new DetailGeometry();
      const z=zone.position[2],rng=randomFrom(61731+i*143);
      group.position.z=z;art.scene.add(group);this.sectors.push(group);
      floorLife(leaves,stone,i,rng);
      if(i===0){
        saltPump(art,pipe,this.pilots,z);
        for(const [x,dz,h] of [[-5.1,-1.9,3.4],[-7.3,2.2,3.1],[5.8,-5.0,2.55],[-9.1,-5.4,4.1]])shrub(timber,leaves,x,dz,h,[0x5a694d,0x71815a,0x8c9062],rng);
      }else if(i===1){
        for(let j=-4;j<5;j++){
          for(const side of [-1,1]){
            pipe.rod([side*3.9,.10,j*1.9],[side*3.9,.93,j*1.9],.042,.034,0x89816b);
            if(j<4)pipe.cable([side*3.9,.91,j*1.9],[side*3.9,.91,(j+1)*1.9],.056,.022,CREAM);
          }
        }
        for(const d of [-5.6,4.2]){
          for(const x of [-3.63,-3.36]){pipe.rod([x,.15,d],[x,3.02,d-.17],.065,.049,STEEL);pipe.rod([x,3.02,d-.17],[x+.92,3.43,d-.19],.05,.035,CREAM);}
          pipe.cable([-2.55,3.43,d-.19],[-2.48,1.62,d+.04],.13,.023,CABLE);
        }
      }else if(i===2||i===3||i===4||i===6){
        const points=i===2?[[-4.5,-4,5],[-6.4,2,4.1],[5.3,-1,3.5],[8,6.8,4.1],[-8.4,-7,4.8]]:
          i===3?[[-6.2,4.8,3.4],[-5.9,-6.3,3.5],[7.4,-3,3.3]]:
          i===4?[[-8,-4.2,4.7],[5.4,-6,3.25],[-7.5,5.6,3.7]]:[[-4.0,-.8,4.9],[-3.9,6.7,3.7],[7.9,-4.5,3.4]];
        for(const [x,dz,h] of points)shrub(timber,leaves,x,dz,h,TURF[i],rng);
        if(i===2)for(let j=0;j<20;j++){
          const x=(j%2?-1:1)*(3.35+rng()*2.7),dz=rng()*17-8.5;
          timber.cable([x,.48,dz],[x+.74,.10,dz+.53],-.19,.072,0x514a38);
        }
        if(i===3)for(let j=0;j<52;j++)stone.stone(-4.5+rng()*1.4,.06,rng()*14-7,.21+rng()*.4,.16+rng()*.27,.28+rng()*.35,STONE[3][j%3],rng);
        if(i===4)for(const x of [-8.7,-6.3,-3.9]){
          art.block(STEEL,[x,3.67,z-3.7],[.095,1.51,.10],14);
          for(const y of [3.31,4.32])art.block(0x918a70,[x+.68,y,z-3.7],[1.4,.09,.12],14);
          for(let k=0;k<3;k++)pipe.cable([x+k*.29,3.52,-3.45],[x+.18+k*.26,1.68,-3.12],.34,.023,0x4e5b3e);
        }
        if(i===6){
          railway(art,pipe,z);
          for(const [x,d,h] of [[-4.4,-3.9,4.7],[-4.5,3.5,4.2],[-7.1,.2,5.3]])shrub(timber,leaves,x,d,h,[0x354a35,0x4b6242,0x71804d,0x45573a],rng);
        }
      }else if(i===5){
        for(const side of [-1,1])for(const offset of [0,.36,.69]){
          const x=side*(4.17+offset);
          for(const dz of [-5.5,1.0,6.5]){
            pipe.rod([x,.60,dz-2.5],[x,.60,dz+2.36],.13,.13,offset===0?0x946344:STEEL,9);
            for(const d of [-1.93,.72,2.11])pipe.rod([x,.60,dz+d],[x,.60,dz+d+.09],.17,.17,CREAM,9);
          }
        }
      }else{
        for(let j=0;j<32;j++){
          const x=(j%2?-1:1)*(4.5+rng()*6),dz=rng()*20-10;
          stone.stone(x,.095,dz,1.0+rng()*.66,.15+rng()*.44,.43+rng()*.46,0xd3dbd3,rng);
        }
        for(const dz of [-3.9,1.8,6.1]){
          pipe.rod([-4.12,.12,dz],[-4.12,2.79,dz],.07,.056,0x954f3d);
          pipe.cable([-4.12,2.65,dz],[-2.78,.13,dz+1.89],.12,.024,STEEL);
        }
      }
      fittings(art,pipe,timber,leaves,i,z,rng);
      if(i!==5&&i!==7)meadow(leaves,timber,i,rng);
      stone.attach(group,-1,.88,.06);pipe.attach(group,14,.47,.45);timber.attach(group,7,.91,.02);leaves.attach(group,15,.87,.02);
    }
  }
  /** 更新活动区段并为指示灯赋予小幅、连续的亮度变化。 */
  update(time:number,z:number):void{
    for(const [i,group] of this.sectors.entries())group.visible=Math.abs(ZONES[i].position[2]-z)<29;
    for(const {lamp,bulb,phase,base} of this.pilots){
      const pulse=.88+.12*Math.sin(time*3.4+phase);
      lamp.intensity=base*pulse;bulb.scale.y=.071*pulse;
    }
  }
}
