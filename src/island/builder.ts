import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group,
  Mesh, RoundedCaseGeometry,MeshBasicMaterial, LinearMipmapLinearFilter, PlaneGeometry, PointLight, Scene, SurfaceMaterial,
  mergeGeometries, type Light } from '../native';
import type { Point } from '../rules';
import type { Physics } from '../physics';

// 发光玻璃共用独立批次，颜色值以场景线性亮度存入顶点。
const LUMINOUS_TILE=-2;
const SIGN_INK_SCALE=4;
export type Shape='box'|'cylinder'|'case';
export const BOX_FORM=new BoxGeometry(1,1,1);
export const DRUM_FORM=new CylinderGeometry(.5,.5,1,12);
const CASE_FORM=new RoundedCaseGeometry(.17);
const FORMS={box:BOX_FORM,cylinder:DRUM_FORM,case:CASE_FORM};
const COLORS=new Map<number,SurfaceMaterial>();

/** 可动画道具、人物和装配部件用共用的几何和染色材料。 */
export function piece(parent:Group,color:number,position:Point,size:Point,shape:Shape='box',glow=false):Mesh {
  const mesh=new Mesh(FORMS[shape],glow?new MeshBasicMaterial({color}):paint(color));
  mesh.position.set(...position);mesh.scale.set(...size);parent.add(mesh);return mesh;
}

/** 查找被同色机械零件复用的材质。 */
export function paint(hex:number):SurfaceMaterial{
  const stored=COLORS.get(hex);
  if(stored)return stored;
  const material=new SurfaceMaterial({color:hex,roughness:.67,metalness:.22});
  COLORS.set(hex,material);return material;
}

/** 把布局体素按材质合为单个顶点批次。 */
export class DistrictBuilder {
  private readonly buckets=new Map<number,BufferGeometry[]>();
  constructor(readonly scene:Scene,readonly physics:Physics){}

  /** 将指定尺寸和世界朝向转为材质批次。 */
  block(hex:number,at:Point,size:Point,tile=0,angle:Point=[0,0,0],shape:Shape='box'):void {
    const model=(FORMS[shape]).clone().scale(...size).rotateX(angle[0]).rotateY(angle[1]).rotateZ(angle[2]).translate(...at);
    const rgb=new Color(hex).toArray().map(channel=>tile===LUMINOUS_TILE?channel*3.8:channel);
    const colors=new Float32Array(model.getAttribute('position').count*3);
    for(let i=0;i<colors.length;i+=3) colors.set(rgb,i);
    model.setAttribute('color',new BufferAttribute(colors,3));
    const bucket=this.buckets.get(tile);
    if(bucket)bucket.push(model);else this.buckets.set(tile,[model]);
  }

  /** 给背光字、灯管和指示窗安装真实深度的发光面。 */
  tube(hue:number,at:Point,size:Point,shape:Shape='box'):void{
    this.block(hue,at,size,LUMINOUS_TILE,[0,0,0],shape);
  }

  /** 在已有发光结构旁放置有衰减范围的点光。 */
  spill(at:Point,hue:number,power:number,radius:number):void{
    const light=new PointLight(hue,power,radius,2);light.position.set(...at);this.scene.add(light);
  }

  /** 给可接触建筑同时加入物理代理。 */
  solid(hex:number,at:Point,size:Point,tile=0):void{
    this.block(hex,at,size,tile);this.physics.add(at,size);
  }

  /** 画出有安装面和灯罩的室外防水工作灯。 */
  lamp(at:Point,hue:number,power=4.2,radius=8,yaw=0):Light{
    const housing=new Group();housing.position.set(...at);housing.rotation.y=yaw;
    piece(housing,0x2b3a40,[0,.045,0],[.72,.20,.37]);
    const lens=piece(housing,hue,[0,-.08,.016],[.51,.072,.25],'box',true);
    lens.material.emissive.setHex(hue);
    const light=new PointLight(hue,power,radius,2);
    light.position.set(0,-.27,.18);housing.add(light);
    this.scene.add(housing);return light;
  }

  /** 从点阵风格的画布生成带区域编号的现场导引牌。 */
  sign(label:string,sub:string,at:Point,width:number,accent='#ffb578',backlit=false):void{
    const canvas=document.createElement('canvas');
    canvas.width=256*SIGN_INK_SCALE;canvas.height=76*SIGN_INK_SCALE;
    const ctx=canvas.getContext('2d')!;
    // 以高密度重新栅格化字形，远景由 GPU 选择相应级别的墨迹。
    ctx.scale(SIGN_INK_SCALE,SIGN_INK_SCALE);
    ctx.fillStyle='#1b292e';ctx.fillRect(0,0,256,76);ctx.fillStyle='#263c43';ctx.fillRect(3,3,250,70);
    ctx.fillStyle=accent;ctx.fillRect(14,13,3,49);ctx.fillRect(233,12,9,5);ctx.fillRect(233,18,9,3);
    ctx.fillStyle='#e9dec0';ctx.font='700 24px monospace';ctx.fillText(label,28,38);
    ctx.fillStyle='#90bebb';ctx.font='12px monospace';ctx.fillText(sub,30,57);
    if(backlit){
      // 搪瓷边框包住乳白灯箱，点阵铆钉和不透光油墨在过曝灯缘内依然清晰。
      ctx.fillStyle='#171d2b';ctx.fillRect(0,0,256,76);ctx.fillStyle=accent;ctx.fillRect(2,3,252,70);
      ctx.fillStyle='#edb575';ctx.fillRect(7,9,242,43);ctx.fillStyle='#292336';
      ctx.font='900 31px monospace';ctx.fillText(label,16,42,224);
      ctx.fillRect(7,53,242,17);ctx.fillStyle='#ffe1a1';ctx.font='bold 12px monospace';ctx.fillText(sub,17,66);
      for(let i=0;i<18;i++){ctx.fillStyle=i%6===4?'#b47744':'#fff2cb';ctx.fillRect(8+i*14,4,4,3);}
    }
    const texture=new CanvasTexture(canvas);
    texture.minFilter=LinearMipmapLinearFilter;
    const mesh=new Mesh(new PlaneGeometry(width,width*76/256),new MeshBasicMaterial({map:texture,emissive:backlit?0xffffff:0}));
    mesh.position.set(...at);this.scene.add(mesh);
  }

  /** 收束为一份按材质组织的静态 GPU 几何。 */
  commit():void{
    for(const [tile,parts] of this.buckets){
      const batch=mergeGeometries(parts);
      const material=tile===LUMINOUS_TILE?new MeshBasicMaterial({vertexColors:true}):new SurfaceMaterial({vertexColors:true,tile,roughness:tile===1?.43:tile===4?.59:.82,metalness:tile===1?.48:.14});
      const mesh=new Mesh(batch,material);mesh.userData.cutaway=tile!==LUMINOUS_TILE;this.scene.add(mesh);
      parts.forEach(part=>part.dispose());
    }
    this.buckets.clear();
  }
}

/** 通过种子在不同浏览器得到同一组岛屿细节。 */
export function randomFrom(initial:number):()=>number{
  let seed=initial>>>0;
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
