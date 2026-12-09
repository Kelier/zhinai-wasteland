/** 原创物件的表面高斯。两个切向量各自表示一倍标准差，保留曲面朝向。 */
export type Vec = readonly [number,number,number];
export interface Grain { p:Vec; u:Vec; v:Vec; n:Vec; rgb:Vec }
/** 点积用于投影、定向照明和背面剔除。 */
export function dot(a:Vec,b:Vec):number{return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
/** 单位化工作台上的任意方向。 */
function unit(a:Vec):Vec{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l];}
/** 计算曲面切向基的垂直方向。 */
function cross(a:Vec,b:Vec):Vec{return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
/** 沿给定方向缩放高斯长短轴。 */
function scaled(a:Vec,s:number):Vec{return [a[0]*s,a[1]*s,a[2]*s];}
const LIGHT=unit([-.38,.84,.52]);


/** 用小块金属、陶瓷与灯罩表面采样出同一批可用于场景及邮票的三维椭圆。 */
export class Cloud {
  readonly grains:Grain[]=[];
  private seed=167;
  /** 图鉴近景使用更密的椭圆，远景按屏幕像幅选取较疏的采样间距。 */
  constructor(private readonly pitch=.34){}
  /** 固定的搪瓷细斑在近景和缩略图中保持一致。 */
  private noise():number{this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
  /** 将切面光、冷色暗部及少量颜料颗粒烘入点云。 */
  private emit(p:Vec,u:Vec,v:Vec,n:Vec,color:number):void{
    const noise=this.noise(),f=.68+.32*Math.max(-.65,dot(n,LIGHT))+(noise-.5)*.073+(noise>.984?.10:0);
    const shade=(c:number,blue:number)=>Math.max(0,Math.min(255,Math.round(c*f+blue*(1-f))));
    this.grains.push({p,u,v,n,rgb:[shade(color>>16,10),shade(color>>8&255,23),shade(color&255,35)]});
  }
  /** 对矩形面按世界尺寸均匀分格，长短轴随格距变化。 */
  private face(center:Vec,a:Vec,b:Vec,n:Vec,color:number):void{
    const ca=Math.max(1,Math.ceil(Math.hypot(...a)/this.pitch)),cb=Math.max(1,Math.ceil(Math.hypot(...b)/this.pitch));
    const u=scaled(a,.63/ca),v=scaled(b,.63/cb);
    for(let j=0;j<cb;j++)for(let i=0;i<ca;i++){
      const t=(i+.42+.16*this.noise())/ca-.5,s=(j+.42+.16*this.noise())/cb-.5;
      this.emit([center[0]+a[0]*t+b[0]*s,center[1]+a[1]*t+b[1]*s,center[2]+a[2]*t+b[2]*s],u,v,n,color);
    }
  }
  /** 创建三轴可以倾斜的实心外壳。 */
  private caseAt(center:Vec,axes:readonly Vec[],color:number):void{
    for(let i=0;i<3;i++)for(const sign of [-1,1]){
      const a=axes[i],d=scaled(a,sign*.5);
      this.face([center[0]+d[0],center[1]+d[1],center[2]+d[2]],axes[(i+1)%3],axes[(i+2)%3],unit(scaled(a,sign)),color);
    }
  }
  /** 画一个轴对齐的盒子。坐标为中心和三个边长。 */
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number):void{
    this.caseAt([x,y,z],[[w,0,0],[0,h,0],[0,0,d]],color);
  }
  /** 在两个端点之间画实心方杆，用于桅杆、工具柄和铜箔走线。 */
  bar(a:Vec,b:Vec,width:number,depth:number,color:number):void{
    const delta:Vec=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],axis=unit(delta);
    const side=unit(cross(Math.abs(axis[2])>.9?[0,1,0]:[0,0,1],axis));
    this.caseAt([(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5],[delta,scaled(side,width),scaled(cross(axis,side),depth)],color);
  }
  /** 采样带盖的锥台或圆筒，可压成椭圆平面。 */
  drum(x:number,y:number,z:number,r1:number,r2:number,h:number,color:number,depth=1):void{
    const rings=Math.max(1,Math.ceil(h/this.pitch)),steps=Math.max(10,Math.ceil(2*Math.PI*Math.max(r1,r2)/this.pitch));
    for(let j=0;j<rings;j++)for(let i=0;i<steps;i++){
      const t=(j+.5)/rings,ang=(i+.5)*Math.PI*2/steps,cs=Math.cos(ang),sn=Math.sin(ang),r=r1+(r2-r1)*t;
      this.emit([x+cs*r,y+t*h,z+sn*r*depth],scaled([-sn,0,cs*depth],Math.max(.12,r*2*Math.PI/steps*.75)),
        scaled([(r2-r1)*cs,h,(r2-r1)*sn*depth],.75/rings),unit([cs,(r1-r2)/h,sn/depth]),color);
    }
    for(const [r,sign] of [[r1,-1],[r2,1]]){
      const steps=Math.max(1,Math.ceil(r/this.pitch));
      for(let j=-steps;j<=steps;j++)for(let i=-steps;i<=steps;i++){
        if((i*i+j*j)>(steps+.15)**2)continue;
        const s=r/steps;this.emit([x+i*s,y+(sign===1?h:0),z+j*s*depth],[s*.76,0,0],[0,0,s*.76*depth],[0,sign,0],color);
      }
    }
  }
}

/** 岛上邮务器物共用的搪瓷、旧铜、灯芯及导线色。 */
export const PAINT={ink:0x26343f,metal:0x5a7881,slate:0x385862,mint:0x7ccfc0,foam:0xe6f0d0,
  coral:0xec6243,brick:0xa14233,sand:0xdbb77d,lemon:0xffdd81,paper:0xf4e7bd,brass:0xc18d53,sea:0x417d85} as const;
