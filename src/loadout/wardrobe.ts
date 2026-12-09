import {BufferAttribute,BufferGeometry,Color,Group,Mesh,SphereGeometry,SurfaceMaterial,Vector3,type Material} from '../native';
import type {Courier} from '../courier';

export const OUTFITS=[
 {id:'field',name:'原装回收员',cut:'标准装',detail:'奶黄色皮肤，露出浅色腹斑。',accent:'#e7bd68'},
 {id:'yujie',name:'东北雨姐套装',cut:'花棉袄',detail:'枣红碎花棉袄、盘扣、靛青围裙和系在脑后的印花头巾。',accent:'#e88775'},
 {id:'trump',name:'Trump 西装套装',cut:'翻领西装',detail:'深海军蓝翻领、白衬衫、长红领带，配金色侧梳发。',accent:'#eeaa89'},
 {id:'tian',name:'田一鸣套装',cut:'背带衬衫',detail:'贴头黑偏分、细框眼镜、白衬衫、黑背带与蓝色斜纹领带。',accent:'#a5cbea'},
 {id:'kun',name:'蔡徐坤套装',cut:'练习室背带装',detail:'银灰中分、黑色上衣、浅灰背带和高腰灰裤。',accent:'#c5b7d9'},
] as const;
export type OutfitId=typeof OUTFITS[number]['id'];
const KEY='onlymilk-courier-outfit-v1',EVENT='onlymilk-outfit';
let sessionOutfit:OutfitId='field',sessionOnly=false;
/** 旧档和异常设置都从标准奶蛙装束开始。 */
export function validOutfit(id:unknown):OutfitId{return OUTFITS.find(o=>o.id===id)?.id??'field';}
/** 服装独立保存，跨越角色死亡和新远征。 */
export function readOutfit():OutfitId{
 if(sessionOnly)return sessionOutfit;
 try{return validOutfit(localStorage.getItem(KEY));}catch{return sessionOutfit;}
}
/** 同一窗口内立即换装，存储不可用时仍能在本次游玩中换装。 */
export function wearOutfit(id:OutfitId):void{
 sessionOutfit=id;
 try{localStorage.setItem(KEY,id);sessionOnly=false;}catch{sessionOnly=true;}
 window.dispatchEvent(new Event(EVENT));
}
/** 试衣间与角色订阅同一衣柜，同源窗口切换样衣时一并刷新。 */
export function observeOutfit(notify:()=>void):()=>void{
 /** 只处理衣柜变更或整库清空。 */
 function changed(event:StorageEvent):void{
  if(event.key===KEY||event.key===null){sessionOnly=false;notify();}
 }
 window.addEventListener(EVENT,notify);window.addEventListener('storage',changed);
 return ()=>{window.removeEventListener(EVENT,notify);window.removeEventListener('storage',changed);};
}

const ROUND=new SphereGeometry(1,24,16,'outward'),INK=0x25252d,IVORY=0xf3ead9;
const MATERIALS=new Map<number,SurfaceMaterial>();
/** 服装材质共用一套粗糙布面和主角的调色标识。 */
function fabric(color:number):SurfaceMaterial{
 let mat=MATERIALS.get(color);if(!mat){mat=new SurfaceMaterial({color,roughness:.82,metalness:.03,tile:-24});MATERIALS.set(color,mat);}return mat;
}
type Point=[number,number,number];
/** 按头骨坐标安置发卷、镜框或头巾打结的局部零件。 */
function oval(root:Group,color:number,at:Point,size:Point,roll=0):Mesh{
 const mesh=new Mesh(ROUND,fabric(color));mesh.position.set(...at);mesh.scale.set(...size);mesh.rotation.z=roll;root.add(mesh);return mesh;
}
/** 一段固定在面部的细金属框，镜片中空，保留蛙眼。 */
function wire(root:Group,from:Point,to:Point,width:number):void{
 const a=new Vector3(...from),b=new Vector3(...to),dir=b.clone().sub(a),length=dir.length();
 const m=oval(root,0x39404a,a.lerp(b,.5).toArray(),[width,length*.5+width*.38,width]);m.quaternion.setFromUnitVectors(new Vector3(0,1,0),dir.normalize());
}
/** 依照角色的眼睛分布，把矩形细框略微弯向两侧。 */
function spectacles(root:Group):void{
 for(const side of [-1,1]){
  const pts:Point[]=[[.063,.378,-.246],[.192,.378,-.241],[.238,.35,-.202],[.219,.267,-.203],[.094,.266,-.249],[.065,.287,-.25]];
  for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];wire(root,[a[0]*side,a[1],a[2]],[b[0]*side,b[1],b[2]],.008);}
  wire(root,[side*.235,.345,-.204],[side*.23,.338,.045],.008);
 }
 wire(root,[-.069,.344,-.25],[.069,.344,-.25],.008);
}
/** 两侧弧形发片从同一条发缝起，末端逐渐收尖并露出额心。 */
function curtainLock(root:Group,side:number,layer:number):void{
 const positions:number[]=[],indices:number[]=[],count=13,bands=8;
 for(let j=0;j<=count;j++){
  const t=j/count,bulge=Math.sin(Math.PI*t)**.65;
  const x=side*(.014+.199*t+.014*layer),y=.476+.039*bulge-.141*t*t+.012*layer;
  const z=-.153-.074*Math.sin(Math.PI*t*.82)+.040*t*t+.012*layer;
  for(let k=0;k<bands;k++){
   const a=k/bands*Math.PI*2;
   positions.push(x,y+Math.cos(a)*(.006+.029*bulge),z+Math.sin(a)*(.004+.026*bulge));
   if(j){const ix=j*bands+k,n=j*bands+(k+1)%bands;
    if(side===1)indices.push(ix-bands,ix,n,n,n-bands,ix-bands);else indices.push(ix-bands,n,ix,n,ix-bands,n-bands);}
  }
 }
 const geo=new BufferGeometry().setAttribute('position',new BufferAttribute(Float32Array.from(positions),3)).setIndex(indices);
 geo.computeVertexNormals();root.add(new Mesh(geo,fabric(layer?0x969aa7:0xbfc1c6)));
}
/** 绘制带发际线的半球罩，不遮住眼部；发块和发缝继续随头骨运动。 */
function headwear(id:OutfitId):Group{
 const root=new Group();if(id==='field')return root;
 const color=id==='yujie'?0xa53437:id==='trump'?0xd3a34d:id==='kun'?0xa3a7b2:0x24232c;
 const p:number[]=[],colors:number[]=[],idx:number[]=[];const n=44,rings=12;
 for(let j=0;j<=rings;j++)for(let i=0;i<=n;i++){
  const a=i/n*Math.PI*2,front=(1+Math.cos(a))*.5;
  const part=id==='kun'?Math.cos(a*2.4)*.026:id==='tian'?Math.sin(a+.22)*.032:Math.sin(a+.7)*.021;
  const edge=2.12-front*.85+part*6-(id==='kun'?front*.52*Math.exp(-(Math.sin(a)**2)/.12):0),lat=.001+(edge-.001)*j/rings;
  // 中分的凹缝从额顶延伸到后脑，两侧发帘沿太阳穴垂下。
  const strand=Math.sin(a)*(Math.sin(lat)),parting=Math.exp(-strand*strand/.009);
  const volume=id==='kun'?1.10+.06*Math.sin(lat)*Math.cos(a*2)-parting*.052:1.045;
  p.push(Math.sin(lat)*Math.sin(a)*.245*volume,.298+Math.cos(lat)*.226*volume,-.018-Math.sin(lat)*Math.cos(a)*.228*volume);
  const c=new Color(color);
  if(id==='kun'){const ribbon=.85+.15*Math.cos(10*strand+1.8*Math.cos(lat))-.27*parting;c.r*=ribbon;c.g*=ribbon;c.b*=ribbon;}
  const stripe=id==='yujie'?((i+Math.floor(j*.6))%7===0):Math.cos(a*(id==='kun'?12:15)+j*.19)>.62;
  if(stripe){c.r*=1.24;c.g*=1.23;c.b*=1.21;}colors.push(c.r,c.g,c.b);
  if(j&&i){const k=j*(n+1)+i;idx.push(k-n-2,k-n-1,k-1,k-n-1,k,k-1);}
 }
 const geo=new BufferGeometry().setAttribute('position',new BufferAttribute(Float32Array.from(p),3)).setAttribute('color',new BufferAttribute(Float32Array.from(colors),3)).setIndex(idx);
 geo.computeVertexNormals();root.add(new Mesh(geo,new SurfaceMaterial({vertexColors:true,roughness:.78,tile:-24,side:2})));
 if(id==='tian')spectacles(root);
 if(id==='kun')for(const side of [-1,1])for(const layer of [0,1])curtainLock(root,side,layer);
 
 if(id==='trump')oval(root,0xe9c581,[-.065,.457,-.09],[.195,.061,.143],.12);
 if(id==='yujie')for(const side of [-1,1])oval(root,0xc3514a,[side*.098,.264,.188],[.061,.122,.05],side*.51);
 return root;
}
/** 用贴身版型投影衣襟、围裙、领带与背带，表面完全跟随原角色的腹部与转身形变。 */
function textile(id:OutfitId,x:number,y:number,z:number):number{
 const a=Math.atan2(x,-(z-.025)),u=Math.abs(a),front=u<1.5;
 if(id==='yujie'){
  if(y<.76)return 0x344b50;
  if((y<1.08&&front&&u<1.02)||(y>1.04&&y<1.105))return y<.82?0x8da29c:0x496467;
  if(front&&u<.035||front&&u<.29&&Math.abs((y*8)%1-.5)<.11)return 0xe9bf87;
  const sx=Math.sin(a*17+y*4),cy=Math.cos(y*40+Math.floor((a+3.2)*3)*1.9);
  if(sx>.62&&cy>.2)return cy>.87?0xe7bd70:0xf2a4a1;
  if(sx<-.68&&cy>.70)return 0x819978;
  return Math.cos(y*53)>.93?0x8c353e:0xaa4248;
 }
 if(id==='trump'){
  if(y<.75)return 0x283346;
  const neck=Math.max(0,(y-1.03)*1.22);
  if(front&&u<neck){
   if(u<Math.min(.14,.075+(1.62-y)*.13))return 0xc6364b;
   return IVORY;
  }
  if(front&&u<neck+.16&&y>1.11)return 0x53677e;
  if(front&&a<-.45&&a>-.83&&y>1.325&&y<1.35)return 0xe4d6b4;
  if(front&&u<.05&&Math.abs(y-.98)<.02)return 0xb69461;
  return 0x253950;
 }
 const white=id==='tian',waist=white?.81:.99;
 if(y<waist)return Math.abs(y-waist)<.043?0x454854:white?0x343641:0x8e929b;
 const angle=front?u:Math.PI-u,path=front?.52+(y-1)*.37:.54+(y-1)*.62;
 if(Math.abs(angle-path)<(white?.084:.111)){
  if(!white&&front&&y>1.10&&y<1.16)return y<1.12||y>1.145?0xdcd8bf:0x585d65;
  return white?0x222733:0xc6c6cc;
 }
 if(white&&front&&u<.132&&y>1.02){
  return Math.cos(y*97+a*4)>.46?0x6683a1:0x29374f;
 }
 if(white&&front&&y>1.43&&u<.46&&y<1.57-u*.17)return 0xc1cdd7;
 return white?0xe2e6e5:0x292b34;
}
interface Fitting{original:Float32Array;shirt:Material;trousers:Material;looks:Map<OutfitId,Group>;id:OutfitId}
const FITTINGS=new WeakMap<Courier,Fitting>();
/** 改动衣料及随头骨的饰件，使用原腿部蒙皮和持枪肘腕的实际姿态。 */
export function dressCourier(c:Courier,id:OutfitId):void{
 const attr=c.skin.mesh.geometry.getAttribute('color');
 let fit=FITTINGS.get(c);if(!fit){fit={original:Float32Array.from(attr.array),shirt:c.arms[0].upper.material,trousers:c.legSkins[0].mesh.material,looks:new Map(),id:'field'};FITTINGS.set(c,fit);}
 if(fit.id===id)return;
 const old=fit.looks.get(fit.id);if(old)c.head.remove(old);fit.id=id;
 attr.array.set(fit.original);
 if(id!=='field'){
  let hair=fit.looks.get(id);if(!hair){hair=headwear(id);fit.looks.set(id,hair);}c.head.add(hair);
  const coords=c.skin.positions,color=new Color();
  for(let k=0;k<coords.length;k+=3){const x=coords[k],y=coords[k+1],z=coords[k+2];if(y>1.597)continue;color.setHex(textile(id,x,y,z));attr.array[k]=color.r;attr.array[k+1]=color.g;attr.array[k+2]=color.b;}
 }
 attr.needsUpdate=true;
 const sleeve=id==='field'?fit.shirt:fabric(id==='yujie'?0xa64147:id==='trump'?0x283d57:id==='tian'?0xe2e6e5:0x2b2c34);
 const pants=id==='field'?fit.trousers:fabric(id==='yujie'?0x344b50:id==='trump'?0x283346:id==='tian'?0x343641:0x8e929b);
 for(const a of c.arms){a.upper.material=sleeve;a.lower.material=sleeve;}
 for(const leg of c.legSkins)leg.mesh.material=pants;
}
/** 读取当前骨架实际装配的服装。 */
export function currentOutfit(c:Courier):OutfitId{return FITTINGS.get(c)?.id??'field';}
/** 同一套皮肤贯穿首页、地表和深井，并在场景销毁时释放监听器。 */
export function watchOutfit(c:Courier):()=>void{
 /** 按最新签收的服装更新骨架。 */
 function apply():void{dressCourier(c,readOutfit());}
 apply();return observeOutfit(apply);
}
