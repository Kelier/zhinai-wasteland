import {Bone,BufferAttribute,BufferGeometry,Color,Group,Mesh,SurfaceMaterial} from '../native';

export const BUTTER=0xe4b348, CUSTARD=0xf2d69a, OLIVE=0x615135, IRIS=0x79a368, INK=0x222522;
export const NECK_Y=1.56, NECK_Z=-.055;
type Ring=readonly [height:number,width:number,depth:number,centerZ:number];
const PROFILE:readonly Ring[]=[
  [.55,.020,.025,.045],[.59,.195,.185,.045],[.67,.348,.295,.040],[.82,.454,.380,.036],
  [1.01,.488,.418,.028],[1.18,.468,.395,.026],[1.36,.405,.333,.028],[1.52,.329,.249,.019],
  [1.65,.275,.205,-.011],[1.75,.242,.198,-.052],[1.82,.237,.228,-.072],
  [1.90,.225,.213,-.079],[1.98,.181,.175,-.081],[2.035,.107,.100,-.082],[2.055,.007,.008,-.082],
];
const MATERIAL=new SurfaceMaterial({color:0xffffff,vertexColors:true,roughness:.78,tile:-24});
const SKIN_COLOR=new Color(BUTTER),BELLY_COLOR=new Color(CUSTARD);

export interface FrogSkin {mesh:Mesh;positions:Float32Array;normals:Float32Array;first:number;lastPose:number[]}

/** 三次曲线插值保证梨形轮廓在下腹、肩与后脑之间连续。 */
function curve(a:number,b:number,c:number,d:number,t:number):number{
  return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)));
}

/** 生成从下腹到头顶的连续表面，并将蛋形浅腹斑直接画在顶点上。 */
export function makeFrogSkin(parent:Group):FrogSkin{
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const sides=80,subdivisions=8,total=(PROFILE.length-1)*subdivisions;
  let first=0;
  for(let row=0;row<=total;row++){
    const seg=Math.min(PROFILE.length-2,Math.floor(row/subdivisions)),t=row/subdivisions-seg;
    const a=PROFILE[Math.max(0,seg-1)],b=PROFILE[seg],c=PROFILE[seg+1],d=PROFILE[Math.min(PROFILE.length-1,seg+2)];
    const y=b[0]+(c[0]-b[0])*t,rx=curve(a[1],b[1],c[1],d[1],t),rz=curve(a[2],b[2],c[2],d[2],t),z=curve(a[3],b[3],c[3],d[3],t);
    if(y<=1.34)first=(row+1)*sides*3;
    for(let i=0;i<sides;i++){
      const angle=(i/sides-.5)*Math.PI*2;
      positions.push(rx*Math.sin(angle),y,z-rz*Math.cos(angle));
      const field=(angle/1.16)**2+((y-1.11)/.368)**2;
      const blend=Math.max(0,Math.min(1,(1.07-field)*7));
      colors.push(SKIN_COLOR.r+(BELLY_COLOR.r-SKIN_COLOR.r)*blend,SKIN_COLOR.g+(BELLY_COLOR.g-SKIN_COLOR.g)*blend,SKIN_COLOR.b+(BELLY_COLOR.b-SKIN_COLOR.b)*blend);
      if(row>0){const bottom=(row-1)*sides+i,next=(row-1)*sides+(i+1)%sides;
        indices.push(bottom,bottom+sides,next+sides,bottom,next+sides,next);}
    }
  }
  for(let i=1;i<sides-1;i++)indices.push(0,i,i+1,total*sides,total*sides+i+1,total*sides+i);
  const geometry=new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(positions),3))
    .setAttribute('color',new BufferAttribute(new Float32Array(colors),3)).setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new Mesh(geometry,MATERIAL);parent.add(mesh);
  return {mesh,positions:Float32Array.from(positions),normals:Float32Array.from(geometry.getAttribute('normal').array),first,lastPose:[]};
}

/** 将转头的权重从肩头渐变到面部，眼睛与近战咬合点跟随同一个头骨。 */
export function poseFrogSkin(skin:FrogSkin,head:Bone):void{
  const pose=[...head.rotation.toArray(),...head.position.toArray()];
  if(pose.every((v,i)=>Math.abs(v-skin.lastPose[i])<.00001))return;
  skin.lastPose=pose;head.updateMatrix();
  const m=head.matrix.elements,geo=skin.mesh.geometry,pos=geo.getAttribute('position'),norm=geo.getAttribute('normal');
  for(let i=skin.first;i<skin.positions.length;i+=3){
    const x=skin.positions[i],y=skin.positions[i+1],z=skin.positions[i+2],ly=y-NECK_Y,lz=z-NECK_Z;
    const k=Math.max(0,Math.min(1,(y-1.34)/.40)),w=k*k*(3-2*k);
    pos.array[i]=x+w*(m[0]*x+m[4]*ly+m[8]*lz+m[12]-x);
    pos.array[i+1]=y+w*(m[1]*x+m[5]*ly+m[9]*lz+m[13]-y);
    pos.array[i+2]=z+w*(m[2]*x+m[6]*ly+m[10]*lz+m[14]-z);
    const nx=skin.normals[i],ny=skin.normals[i+1],nz=skin.normals[i+2];
    norm.array[i]=nx+w*(m[0]*nx+m[4]*ny+m[8]*nz-nx);
    norm.array[i+1]=ny+w*(m[1]*nx+m[5]*ny+m[9]*nz-ny);
    norm.array[i+2]=nz+w*(m[2]*nx+m[6]*ny+m[10]*nz-nz);
  }
  pos.needsUpdate=true;norm.needsUpdate=true;
}

type LimbSection=readonly [along:number,radius:number,depth:number];
export interface LegSkin {mesh:Mesh;rest:Float32Array;normals:Float32Array}
const LEG_MATERIAL=new SurfaceMaterial({color:0xffffff,vertexColors:true,tile:-24,roughness:.80});
const LEG_PROFILE:readonly LimbSection[]=[
  [0,.032,.046],[.066,.124,.131],[.155,.152,.157],[.23,.142,.144],[.31,.118,.12],
  [.365,.102,.108],[.43,.091,.096],[.52,.075,.083],[.625,.061,.070],[.693,.055,.064],[.724,.032,.037],
];

/** 生成连续的短腿表面，从髋部逐渐细到深色脚踝，两块腿骨在膝部混合。 */
export function makeLegSkin(parent:Group):LegSkin{
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],toeColor=new Color(OLIVE);
  const sides=28;
  for(let j=0;j<LEG_PROFILE.length;j++){
    const [s,rx,rz]=LEG_PROFILE[j],w=Math.min(1,Math.max(0,(s-.53)/.15));
    for(let i=0;i<sides;i++){
      const a=Math.PI*2*i/sides;
      positions.push(rx*Math.cos(a),-s,rz*Math.sin(a));
      colors.push(SKIN_COLOR.r+(toeColor.r-SKIN_COLOR.r)*w,SKIN_COLOR.g+(toeColor.g-SKIN_COLOR.g)*w,SKIN_COLOR.b+(toeColor.b-SKIN_COLOR.b)*w);
      if(j){const prev=(j-1)*sides+i,next=(j-1)*sides+(i+1)%sides;indices.push(prev,next,prev+sides,next,next+sides,prev+sides);}
    }
  }
  const last=(LEG_PROFILE.length-1)*sides;
  for(let i=1;i<sides-1;i++)indices.push(0,i+1,i,last,last+i,last+i+1);
  const geometry=new BufferGeometry().setAttribute('position',new BufferAttribute(Float32Array.from(positions),3)).setAttribute('color',new BufferAttribute(Float32Array.from(colors),3)).setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new Mesh(geometry,LEG_MATERIAL);parent.add(mesh);
  return {mesh,rest:Float32Array.from(positions),normals:Float32Array.from(geometry.getAttribute('normal').array)};
}

/** 将脚底解算出的髋、膝姿态用于同一片皮肤，膝盖弯折时两段不会分开。 */
export function poseLegSkin(skin:LegSkin,hip:Bone,shin:Bone):void{
  hip.updateMatrix();shin.updateMatrix();
  const a=hip.matrix.elements,b=shin.matrix.elements,geo=skin.mesh.geometry,pos=geo.getAttribute('position'),normal=geo.getAttribute('normal');
  for(let i=0;i<skin.rest.length;i+=3){
    const x=skin.rest[i],y=skin.rest[i+1],z=skin.rest[i+2],sy=y+.365,w=Math.max(0,Math.min(1,(-y-.265)/.20));
    for(let j=0;j<3;j++){
      pos.array[i+j]=(a[j]*x+a[j+4]*y+a[j+8]*z+a[j+12])*(1-w)+(b[j]*x+b[j+4]*sy+b[j+8]*z+b[j+12])*w;
      const nx=skin.normals[i],ny=skin.normals[i+1],nz=skin.normals[i+2];
      normal.array[i+j]=(a[j]*nx+a[j+4]*ny+a[j+8]*nz)*(1-w)+(b[j]*nx+b[j+4]*ny+b[j+8]*nz)*w;
    }
  }
  pos.needsUpdate=true;normal.needsUpdate=true;
}
