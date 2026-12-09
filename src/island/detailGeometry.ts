import { BufferAttribute,BufferGeometry,Color,Group,Mesh,SurfaceMaterial,Vector3 } from '../native';
import type { Point } from '../rules';

type ColorTriple=readonly [number,number,number];
const LINEAR=new Map<number,ColorTriple>();

/** 同一类岩屑或枝叶仅做一次 sRGB 转换。 */
function linear(hex:number):ColorTriple{
  const cached=LINEAR.get(hex);
  if(cached)return cached;
  const {r,g,b}=new Color(hex),value:ColorTriple=[r,g,b];
  LINEAR.set(hex,value);return value;
}

/** 将一个站点的不同细部直接写入共享顶点流；每类表面只提交一次绘制。 */
export class DetailGeometry{
  private readonly positions:number[]=[];
  private readonly normals:number[]=[];
  private readonly colors:number[]=[];
  private readonly wind:number[]=[];

  /** 用可分离的顶点亮度表示苔斑、叶柄和磨亮的边缘。 */
  face(a:Point,b:Point,c:Point,hue:number,light:Point=[1,1,1],bend:Point=[0,0,0]):void{
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const len=Math.hypot(nx,ny,nz)||1,[r,g,blue]=linear(hue);
    for(const [i,p] of [a,b,c].entries()){
      this.positions.push(...p);this.normals.push(nx/len,ny/len,nz/len);
      this.colors.push(r*light[i],g*light[i],blue*light[i]);this.wind.push(bend[i]);
    }
  }

  /** 绘制可合批的实心管道、栏杆、绳索或树枝，首尾可分别收尖。 */
  rod(a:Point,b:Point,radius:number,tip:number,hue:number,sides=6):void{
    const axis=new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    const right=new Vector3().crossVectors(axis,Math.abs(axis.y)>.92?new Vector3(0,0,1):new Vector3(0,1,0)).normalize();
    const up=new Vector3().crossVectors(axis,right).normalize();
    /** 管壁按截面角度排布，所有弧段共用同一纵向坐标。 */
    function rim(p:Point,r:number,i:number):Point{
      const t=i*Math.PI*2/sides,cs=r*Math.cos(t),sn=r*Math.sin(t);
      return [p[0]+right.x*cs+up.x*sn,p[1]+right.y*cs+up.y*sn,p[2]+right.z*cs+up.z*sn];
    }
    for(let i=0;i<sides;i++){
      const a0=rim(a,radius,i),a1=rim(a,radius,i+1),b0=rim(b,tip,i),b1=rim(b,tip,i+1);
      this.face(a0,a1,b1,hue);this.face(a0,b1,b0,hue);
      this.face(b0,b1,b,hue);
    }
  }

  /** 下垂程度随端点跨度变化，线束通过中间固定夹而不穿壳。 */
  cable(a:Point,b:Point,sag:number,radius:number,hue:number):void{
    let prev=a;
    for(let j=1;j<=12;j++){
      const t=j/12,next:Point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t];
      this.rod(prev,next,radius,radius,hue,5);prev=next;
    }
  }

  /** 不规则双层岩体，斜面的高光会随实际方向光改变。 */
  stone(x:number,y:number,z:number,w:number,h:number,d:number,hue:number,rng:()=>number):void{
    const bottom:Point[]=[],rim:Point[]=[];
    for(let i=0;i<6;i++){
      const a=(i+rng()*.21)*Math.PI/3,r=.79+rng()*.21;
      const dx=Math.cos(a)*w*r,dz=Math.sin(a)*d*r;
      bottom.push([x+dx,y,z+dz]);rim.push([x+dx*.82,y+h*(.47+rng()*.35),z+dz*.76]);
    }
    const peak:Point=[x+w*.13,y+h,z-d*.15];
    for(let j=0;j<6;j++){
      const n=(j+1)%6;
      this.face(bottom[j],rim[j],rim[n],hue,[.62,.91,1]);this.face(bottom[j],rim[n],bottom[n],hue,[.64,.94,.66]);
      this.face(rim[n],rim[j],peak,hue,[.97,1,1.13]);
    }
  }

  /** 用有折面的草叶和树叶制造有方向性的细小反光。 */
  leaf(root:Point,tip:Point,width:number,angle:number,hue:number):void{
    const dx=Math.cos(angle)*width,dz=Math.sin(angle)*width;
    const mid:Point=[root[0]*.57+tip[0]*.43,root[1]*.57+tip[1]*.43,root[2]*.57+tip[2]*.43];
    const left:Point=[mid[0]+dx,mid[1],mid[2]+dz],right:Point=[mid[0]-dx,mid[1],mid[2]-dz];
    const fold:Point=[mid[0]-dz*.44,mid[1]+width*.35,mid[2]+dx*.44];
    this.face(root,left,fold,hue,[.48,.83,.96],[0,.38,.38]);this.face(left,tip,fold,hue,[.83,1.25,.96],[.38,1,.38]);
    this.face(root,fold,right,hue,[.48,.89,.71],[0,.38,.38]);this.face(fold,tip,right,hue,[.89,1.15,.71],[.38,1,.38]);
  }

  /** 带顶点色和可选摆动权重的不可变站点批次。 */
  attach(parent:Group,tile:number,roughness:number,metalness:number):void{
    if(!this.positions.length)return;
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new BufferAttribute(new Float32Array(this.positions),3));
    geometry.setAttribute('normal',new BufferAttribute(new Float32Array(this.normals),3));
    geometry.setAttribute('color',new BufferAttribute(new Float32Array(this.colors),3));
    if(this.wind.some(weight=>weight>0))geometry.setAttribute('windWeight',new BufferAttribute(new Float32Array(this.wind),1));
    parent.add(new Mesh(geometry,new SurfaceMaterial({vertexColors:true,tile,roughness,metalness})));
  }
}
