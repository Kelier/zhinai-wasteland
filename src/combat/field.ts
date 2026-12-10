import { groundPoint,PROVINCES,relocateZ } from '../island/regions';
import { Afterglow } from './afterglow';
import { BufferAttribute,Color,Group,InstancedMesh,Mesh,MeshBasicMaterial,Object3D,PointLight,SurfaceMaterial,Vector3,mergeGeometries,projectHud,type IsometricCamera,type Scene } from '../native';
import { BOX_FORM } from '../island/builder';
import type { Physics } from '../physics';
import type { DeckLayout } from '../decks/layout';
import { roomCenter } from '../decks/layout';
import { PHASES,type Phase } from './ordnance';
import { fieldDamage,infuse,phaseLabel,type Charge,type Reaction } from './reactions';

type Site=readonly [phase:Phase,x:number,z:number];
const ORIGINAL_SITES:readonly Site[]=[['wood',2.1,72.8],['metal',-1.9,58.2],['wood',3.1,31.8],['earth',-2.9,38.2],['water',4,10],['metal',-3.3,2],['fire',3.1,-29],['earth',-2.8,-39],['water',3.5,-12.5],['wood',-2.8,-16],['metal',2.45,-55.2],['earth',-2.8,-57.5],['earth',-3,-67],['water',3.4,-75.5]];
export const SHORE_SITES:readonly Site[]=[
  ...ORIGINAL_SITES.map(([phase,x,z]):Site=>[phase,x,relocateZ(z)]),
  ...PROVINCES.flatMap((p,i)=>p.flows.map(local=>{
    const [x,,z]=groundPoint(i,local);return [p.phase,x+1.4,z] as Site;
  })),
];
const DECK_PHASES:readonly Phase[]=['metal','wood','water','fire','earth'];
const TAU=Math.PI*2;
const UP=new Vector3(0,1,0);
const FORM_MATERIAL=new SurfaceMaterial({vertexColors:true,roughness:.50,metalness:.27});
const LIGHT_MATERIAL=new MeshBasicMaterial({color:0xffffff});
const STAGE_HUE={arc:0x9be8ff,bloom:0xa6ff91,geyser:0x79eafa,flare:0xffa456,fault:0xdfacf8} as const;
interface FieldSite {phase:Phase;at:Vector3;group:Group;bead:Mesh;charge:Charge;}
interface Wave {site:FieldSite;reaction:Reaction;age:number;life:number;}
export interface FieldTarget {position:Vector3;hit:(amount:number,control:number,motif:Reaction['motif'],from:Vector3)=>void;}
export interface FieldReadout {x:number;y:number;label:string;detail:string;hue:string;major:boolean;}

/** 主题决定首间地貌，后续房间沿房号轮换。地脉绕开门道和四角的障碍。 */
export function deckSites(layout:DeckLayout):Site[]{
  const terrain={concrete:'wood',truss:'metal',basalt:'earth',canopy:'wood',copper:'fire',coolant:'water'} as const;
  const base=DECK_PHASES.indexOf(terrain[layout.theme.architecture]);
  return layout.rooms.map(room=>{
    const [x,z]=roomCenter(room);
    return [DECK_PHASES[(base+room.id)%5]!,x+(room.id%2?-2.45:2.45),z-2.3];
  });
}

/** 焙制五种地表剪影。根叶、水纹、炉条、晶脊与导轨分别使用不同的体块。 */
function siteGeometry(phase:Phase){
  const parts=[] as ReturnType<typeof BOX_FORM.clone>[];
  const tone=PHASES[phase].color;
  /** 在同一烘焙网格中写入有方向的着色体块。 */
  function part(x:number,y:number,z:number,w:number,h:number,d:number,hex:number,yaw=0,lean=0):void{
    const g=BOX_FORM.clone().scale(w,h,d).rotateZ(lean).rotateY(yaw).translate(x,y,z);
    const rgb=new Color(hex).toArray(),colors=new Float32Array(g.getAttribute('position').count*3);
    for(let i=0;i<colors.length;i+=3)colors.set(rgb,i);
    g.setAttribute('color',new BufferAttribute(colors,3));parts.push(g);
  }
  for(let i=0;i<12;i++){
    const a=i*TAU/12,r=1.22+(i%2)*.24;
    part(Math.sin(a)*r,.065,Math.cos(a)*r,.31,.085,i%3===0?.38:.14,i%3===0?tone:0x405556,a);
  }
  if(phase==='wood')for(let i=0;i<7;i++){
    const a=i*2.399,r=.18+i*.062;
    part(Math.sin(a)*r,.27,Math.cos(a)*r,.14,.72,.18,0x627852,a,.36);
    part(Math.sin(a)*(r+.14),.55+(i%3)*.12,Math.cos(a)*(r+.14),.28,.13,.59,i%2?tone:0x5aab76,a,.3);
  }
  if(phase==='water')for(let i=0;i<3;i++){
    part((i-1)*.35,.11,-.05+(i%2)*.19,.22,.09,1.24-i*.10,i%2?tone:0x4eaaa7,.48);
    part((i-1)*.25,.29+i*.16,.12-i*.14,.13,.31,.14,tone,.7,.15);
  }
  if(phase==='fire')for(let i=0;i<6;i++){
    const a=i*TAU/6;
    part(Math.sin(a)*.48,.30,Math.cos(a)*.48,.31,.58,.28,0x824c3b,a,.08);
    part(Math.sin(a)*.29,.39+i%3*.15,Math.cos(a)*.29,.17,.55,.20,tone,a,-.21);
  }
  if(phase==='metal')for(let i=-1;i<=1;i++){
    part(i*.46,.17,0,.17,.25,1.62,0x586674,.18);part(i*.46,.34,0,.12,.09,1.42,tone,.18);
    part(i*.46,.46,-.53,.28,.53,.24,0xbba77e,.18);
  }
  if(phase==='earth')for(let i=0;i<7;i++){
    const a=i*2.399,r=i*.1,h=.42+(7-i)*.11;
    part(Math.sin(a)*r,h/2,Math.cos(a)*r,.24,h,.26,i%2?tone:0x94789c,a,(i-3)*.12);
  }
  const merged=mergeGeometries(parts);for(const part of parts)part.dispose();return merged;
}
const FORMS=new Map(DECK_PHASES.map(phase=>[phase,siteGeometry(phase)]));

/** 将元素注入、环境状态与世界空间演出同步。爆发排队到本帧武器结算以后，避免重复击杀。 */
export class ElementField {
  private sites:FieldSite[]=[];
  private waves:Wave[]=[];
  private pending:Wave[]=[];
  private last:Wave|null=null;
  private readonly flecks=new InstancedMesh(BOX_FORM,LIGHT_MATERIAL,768);
  private readonly mist=new Afterglow();
  private readonly glow=new PointLight(0xffffff,0,12);
  private readonly stamp=new Object3D();
  private readonly lineA=new Vector3();
  private readonly lineB=new Vector3();
  private readonly lineC=new Vector3();
  private readonly strokeDelta=new Vector3();
  private readonly tint=new Color();
  readonly metrics={pairs:0,majors:0,damage:0,victims:0,last:''};
  /** 在现有场景中安装可射击地脉及共用的特效实例池。 */
  constructor(private scene:Scene,private physics:Physics,layout:readonly Site[]){
    this.resetLayout(scene,physics,layout);
  }
  /** 换层时保留实例缓冲，只重新安放当前房间的地脉。 */
  resetLayout(scene:Scene,physics:Physics,layout:readonly Site[]):void{
    this.dispose();this.scene=scene;this.physics=physics;
    this.flecks.count=0;this.scene.add(this.flecks,this.glow,this.mist.mesh);
    for(const [phase,x,z] of layout){
      const at=new Vector3(x,this.physics.floor(x,z,.48)+.025,z);
      const group=new Group();group.position.copy(at);group.add(new Mesh(FORMS.get(phase)!,FORM_MATERIAL));
      const bead=new Mesh(BOX_FORM,new MeshBasicMaterial({color:PHASES[phase].color}));bead.rotation.z=.78;bead.scale.set(.22,.22,.22);group.add(bead);
      scene.add(group);this.sites.push({at,phase,group,bead,charge:{second:null,until:0,coolUntil:0}});
    }
  }
  /** 重试或卸载时回收状态与场景节点。 */
  clear():void{this.waves=[];this.pending=[];this.last=null;this.mist.reset();this.flecks.count=0;this.glow.intensity=0;Object.assign(this.metrics,{pairs:0,majors:0,damage:0,victims:0,last:''});for(const site of this.sites)site.charge={second:null,until:0,coolUntil:0};}
  /** 新楼层移除旧节点；共享几何由渲染器统一管理。 */
  dispose():void{this.clear();this.scene.remove(this.flecks,this.glow,this.mist.mesh);for(const site of this.sites){this.scene.remove(site.group);site.bead.material.dispose();}this.sites=[];}
  /** 在现有墙体或敌人命中距离之前寻找真正穿过的地脉核心。 */
  ray(origin:Vector3,dir:Vector3,limit:number):{point:Vector3;center:Vector3;distance:number}|null{
    let nearest=limit,hitCenter:Vector3|null=null;
    for(const site of this.sites){
      const center=site.at.clone();center.y+=.64;
      const delta=center.clone().sub(origin),along=delta.dot(dir);
      if(along<0||along>nearest+.80)continue;
      const gap=delta.lengthSq()-along*along;if(gap>.64)continue;
      const distance=Math.max(.01,along-Math.sqrt(.64-Math.max(0,gap)));
      if(distance<nearest){nearest=distance;hitCenter=center;}
    }
    return hitCenter?{point:origin.clone().addScaledVector(dir,nearest),center:hitCenter,distance:nearest}:null;
  }
  /** 身旁的技能或近处的命中可导入同一地脉，但隔墙或楼板不能导通。 */
  touch(point:Vector3,phase:Phase,now:number):void{
    let selected:FieldSite|null=null,nearest=3.45;
    for(const site of this.sites){
      const source=site.at.clone();source.y+=.66;
      const delta=point.clone().sub(source),dist=delta.length();
      if(dist>=nearest||dist>.24&&this.physics.cast(source,delta.normalize(),dist-.16).collider)continue;
      nearest=dist;selected=site;
    }
    if(!selected)return;
    const result=infuse(selected.phase,selected.charge,phase,now);if(!result)return;
    const wave={site:selected,reaction:result,age:0,life:result.major?1.65:.91};
    this.waves.push(wave);this.pending.push(wave);this.last=wave;this.metrics.last=result.name;
    if(result.major)this.metrics.majors++;else this.metrics.pairs++;
  }
  /** 效果在模拟步中结算；火相余烬在半拍后追击仍留在范围内的目标。 */
  update(dt:number,now:number,focus:Vector3,targets:()=>FieldTarget[],heard:(r:Reaction,center:Vector3)=>void):void{
    const queued=this.pending.splice(0);
    const echoes=this.waves.filter(w=>w.reaction.motif==='flare'&&w.age<.44&&w.age+dt>=.44);
    for(const wave of [...queued,...echoes]){
      const echo=echoes.includes(wave);
      const source=wave.site.at.clone();source.y+=.84;
      for(const target of targets()){
        const delta=target.position.clone().sub(source),distance=delta.length(),amount=fieldDamage(wave.reaction,distance);
        if(!amount||distance>.2&&this.physics.cast(source,delta.normalize(),distance-.2).collider)continue;
        const damage=wave.reaction.motif==='flare'?(echo?amount-Math.round(amount*.63):Math.round(amount*.63)):amount;
        target.hit(damage,wave.reaction.control,wave.reaction.motif,source);this.metrics.damage+=damage;this.metrics.victims++;
      }
      if(!echo)heard(wave.reaction,source);
    }
    for(const site of this.sites){
      const nearby=site.at.distanceToSquared(focus)<31*31;site.group.visible=nearby;if(!nearby)continue;
      if(now>=site.charge.until)site.charge.second=null;
      const active=site.charge.second,spent=now<site.charge.coolUntil;
      site.bead.visible=!spent;site.bead.position.y=.98+.11*Math.sin(now*3+site.at.z);
      site.bead.rotation.y=now*(active?4:1.3);site.bead.scale.setScalar(active?.38:.20);
      site.bead.material.color.setHex(PHASES[active??site.phase].color);
      site.group.scale.y=spent?.63:1;
    }
    this.mist.reset();this.flecks.count=0;this.glow.intensity=0;
    for(const wave of this.waves){wave.age+=dt;if(wave.age<wave.life)this.draw(wave);}
    this.waves=this.waves.filter(w=>w.age<w.life);
    if(this.last&&!this.waves.includes(this.last))this.last.age+=dt;
    this.mist.commit();this.flecks.instanceMatrix.needsUpdate=true;if(this.flecks.instanceColor)this.flecks.instanceColor.needsUpdate=true;
  }
  /** 画出两点之间连续的像素棱柱，曲线从核心到波前都共用这条绘制路径。 */
  private stroke(a:Vector3,b:Vector3,width:number,depth:number,hue:number):void{
    if(this.flecks.count>=this.flecks.capacity)return;
    const delta=this.strokeDelta.copy(b).sub(a),length=delta.length();if(length<.008)return;
    this.stamp.position.set((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5);
    this.stamp.quaternion.setFromUnitVectors(UP,delta.multiplyScalar(1/length));
    this.stamp.scale.set(width,length+.012,depth);this.stamp.updateMatrix();
    const index=this.flecks.count++;this.flecks.setMatrixAt(index,this.stamp.matrix);this.flecks.setColorAt(index,this.tint.setHex(hue));
  }

  /** 生成五种方向不同的能量路径，水柱抛落，根茎贴地，电弧折返，晶棱竖起。 */
  private path(out:Vector3,wave:Wave,arm:number,count:number,s:number,p:number):void{
    const r=wave.reaction,at=wave.site.at,travel=1-(1-p)**2.8,theta=arm*TAU/count;
    let angle=theta,rad=r.radius*travel*s,y=.12;
    const envelope=Math.sin(Math.PI*s),rank=r.major?1:.60;
    if(r.motif==='arc'){angle+=Math.sin(s*34+arm*2.7)*.15*envelope;y+=envelope*(.5+.34*Math.sin(s*22+arm));}
    if(r.motif==='bloom'){angle+=s*1.32+envelope*.47*Math.sin(arm*2.4+p*3);rad*=.94+.06*Math.cos(arm);y+=envelope*(.60+rank*.45);}
    if(r.motif==='geyser'){angle+=s*.50+envelope*.27*Math.sin(arm);rad*=.72+.18*Math.sin(arm*4.8);y+=envelope*rank*(3.9+1.05*Math.sin(arm*2.4))*(.8+.2*Math.sin(Math.PI*p));}
    if(r.motif==='flare'){angle+=envelope*.40+s*.50;rad*=.75+.18*Math.sin(arm*2.4);y+=envelope*rank*(2.3+Math.sin(arm)*.8)+s*p*1.25;}
    if(r.motif==='fault'){angle+=Math.sin(s*29+arm)*envelope*.12;y+=.07*Math.sin(s*24);}
    out.set(at.x+Math.sin(angle)*rad,at.y+y,at.z+Math.cos(angle)*rad);
  }

  /** 以连贯主束、次级纹理和短余屑分层演出。外环贴地，中心留出敌我轮廓。 */
  private draw(wave:Wave):void{
    const r=wave.reaction,at=wave.site.at,p=wave.age/wave.life,travel=1-(1-p)**2.8;
    const arms=r.major?9:5,segments=r.major?13:9,hue=STAGE_HUE[r.motif];
    const accent=r.motif==='geyser'?0xffc77d:r.motif==='flare'?0xffcd62:r.motif==='arc'?0xe8faff:r.motif==='bloom'?0xe2ed8e:0xfce3ce;
    const cool=r.motif==='geyser'?0x339bb5:r.motif==='flare'?0xe77c46:r.motif==='arc'?0x689aba:r.motif==='bloom'?0x539768:0x967bb3;
    const ember=r.motif==='flare'?Math.max(0,1-Math.abs(wave.age-.44)*6):0;
    const power=(r.major?14:7)*((1-p)**2+ember*.35),fade=Math.max(.04,1-p**1.6);
    if(power>this.glow.intensity){this.glow.color.setHex(hue);this.glow.position.copy(at).y+=1.15;this.glow.distance=r.major?14:7;this.glow.intensity=power;}
    const a=this.lineA,b=this.lineB,c=this.lineC;
    for(let arm=0;arm<arms;arm++){
      for(let j=0;j<segments;j++){
        const u=j/segments,v=(j+1)/segments;
        this.path(a,wave,arm,arms,u,p);this.path(b,wave,arm,arms,v,p);
        const width=(r.major?.18:.11)*(1-u*.72)*fade;
        if(j%3===1){
          const radius=(r.major?.59:.37)*(1.2-u*.6)*(1+p*.5);
          this.mist.puff(b,radius,radius*(r.motif==='fault'?1.65:.91),u*2,hue,fade*(r.motif==='arc'?.24:.42));
        }
        // 水柱有平行的亮边，电枝、叶片与晶刺则从主方向长出。
        this.stroke(a,b,width,width*(r.motif==='fault'?.48:1),j<2?accent:arm%3===1?cool:hue);
        if(r.motif==='geyser'&&j>1&&j<segments-2){
          a.x+=.07;a.y+=.055;b.x+=.07;b.y+=.055;this.stroke(a,b,width*.40,width*.40,0xc7faf6);
        }else if(j%3===2){
          const side=arm*TAU/arms+(j%2?1:-1)*1.17,length=(r.major?1.05:.59)*(.55+u)*travel;
          c.copy(b);c.x+=Math.sin(side)*length;c.z+=Math.cos(side)*length;
          c.y+=r.motif==='fault'?1.9*fade:r.motif==='bloom'?.34:r.motif==='flare'?.8:.20;
          this.stroke(b,c,width*(r.motif==='fault'?2.3:.67),width*(r.motif==='bloom'?2.4:1),accent);
        }
      }
    }
    // 两道错时潮线分开外缘和核心，留空的扇区让红色危险预警透出。
    const sides=r.major?70:36;
    for(let band=0;band<2;band++)for(let i=0;i<sides;i++){
      if((i+band*3)%11>7)continue;
      const radius=r.radius*(band?Math.max(0,travel-.20):travel),angle=i*TAU/sides;
      const end=angle+TAU/sides*.96,level=at.y+.10+band*.05;
      a.set(at.x+Math.sin(angle)*radius,level,at.z+Math.cos(angle)*radius);
      b.set(at.x+Math.sin(end)*radius,level,at.z+Math.cos(end)*radius);
      this.stroke(a,b,(band?.048:.093)*fade,(band?.048:.093)*fade,band?cool:hue);
    }
    // 中心的蒸汽或余烬在世界空间旋升，低密度边缘逐步消散，无需全屏闪白。
    const coreCount=r.major?24:12;
    for(let i=0;i<coreCount;i++){
      const u=i/coreCount,angle=i*2.399+p*3,spread=(.22+u*.81)*(1+p*.7);
      const height=r.motif==='geyser'?4.8:r.motif==='flare'?3.5:r.motif==='fault'?1.65:1.15;
      c.set(at.x+Math.sin(angle)*spread,at.y+.26+height*u*(.33+Math.sin(p*Math.PI)*.75),at.z+Math.cos(angle)*spread);
      const size=(.48+.65*(1-u))*(r.major?1:.65);
      this.mist.puff(c,size,size*(r.motif==='geyser'?1.45:1.1),angle,i<5?accent:i%4===0?0xedf8e5:hue,fade*(i<5?.48:.32));
    }
    const drops=r.major?54:22;
    for(let i=0;i<drops;i++){
      const angle=i*2.399,seed=.5+.5*Math.sin(i*72.91),h=Math.sin(Math.PI*p)*(.35+seed*2.2);
      const rad=r.radius*travel*(.17+.76*seed),dx=Math.sin(angle),dz=Math.cos(angle);
      a.set(at.x+dx*rad,at.y+.17+h,at.z+dz*rad);
      b.set(a.x+dx*.21,a.y+(1-2*p)*(.19+seed*.45),a.z+dz*.21);
      const w=(.035+.048*seed)*fade;this.stroke(a,b,w,w,i%6===0?accent:i%3===0?0xf4f7dc:hue);
    }
  }
  /** 玩家接近地脉或刚刚引爆时才显示提示，文字固定在世界投影上。 */
  readout(camera:IsometricCamera,position:Vector3,now:number):FieldReadout|null{
    const last=this.last,show=last&&last.age<2.15;
    const site=show?last.site:this.sites.reduce<FieldSite|null>((best,s)=>s.at.distanceToSquared(position)<64&&(!best||s.at.distanceToSquared(position)<best.at.distanceToSquared(position))?s:best,null);
    if(!site)return null;
    const top=site.at.clone();top.y+=1.6;const at=projectHud(camera,top);
    if(!at.shown||at.x<7||at.x>93||at.y<13||at.y>77)return null;
    const state=site.charge,active=state.second&&state.until>now;
    const label=show?last.reaction.name:(active?phaseLabel([site.phase,state.second!]):PHASES[site.phase].name)+' · '+PHASES[site.phase].site;
    const help=state.coolUntil>now?'地脉回流 '+Math.ceil(state.coolUntil-now)+'s':active?'再注入第三相 · '+Math.ceil(state.until-now)+'s':site.phase==='wood'?'火枪点燃 · 水炮引爆':'击中核心或附近敌人';
    return {x:at.x,y:at.y,label,detail:show&&last.reaction.major?phaseLabel(last.reaction.phases)+' · 三相爆发':help,hue:'#'+(show?STAGE_HUE[last.reaction.motif]:PHASES[site.phase].color).toString(16).padStart(6,'0'),major:Boolean(show&&last.reaction.major)};
  }
  /** 地下海图使用与对应房间模型一致的底相。 */
  phaseAt(index:number):Phase{return this.sites[index]!.phase;}
  /** 只读投影可复现真正的键鼠瞄准和场景验收。 */
  inspect(camera:IsometricCamera){return {...this.metrics,instances:this.flecks.count,sites:this.sites.map(s=>({phase:s.phase,at:s.at.toArray(),screen:projectHud(camera,s.at.clone().add(new Vector3(0,.64,0))),second:s.charge.second}))};}
}
