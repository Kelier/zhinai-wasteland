/** 三维向量及原地运算。 */
export class Vector3 {
  constructor(public x=0,public y=0,public z=0){}
  /** 替换分量。 */ set(x:number,y:number,z:number):this{this.x=x;this.y=y;this.z=z;return this;}
  /** 替换竖直分量。 */ setY(y:number):this{this.y=y;return this;}
  /** 一次填充三个分量。 */ setScalar(value:number):this{return this.set(value,value,value);}
  /** 复制另一个向量。 */ copy(v:Vector3):this{return this.set(v.x,v.y,v.z);}
  /** 创建独立副本。 */ clone():Vector3{return new Vector3(this.x,this.y,this.z);}
  /** 导出坐标。 */ toArray():[number,number,number]{return [this.x,this.y,this.z];}
  /** 向量相加。 */ add(v:Vector3):this{return this.set(this.x+v.x,this.y+v.y,this.z+v.z);}
  /** 向量相减。 */ sub(v:Vector3):this{return this.set(this.x-v.x,this.y-v.y,this.z-v.z);}
  /** 缩放所有分量。 */ multiplyScalar(n:number):this{return this.set(this.x*n,this.y*n,this.z*n);}
  /** 加入一个缩放后的方向量。 */ addScaledVector(v:Vector3,n:number):this{return this.set(this.x+v.x*n,this.y+v.y*n,this.z+v.z*n);}
  /** 点积。 */ dot(v:Vector3):number{return this.x*v.x+this.y*v.y+this.z*v.z;}
  /** 设置为两个向量的叉积。 */ crossVectors(a:Vector3,b:Vector3):this{return this.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
  /** 返回长度平方。 */ lengthSq():number{return this.dot(this);}
  /** 返回欧氏长度。 */ length():number{return Math.sqrt(this.lengthSq());}
  /** 返回点间距离平方。 */ distanceToSquared(v:Vector3):number{return (this.x-v.x)**2+(this.y-v.y)**2+(this.z-v.z)**2;}
  /** 返回点间距离。 */ distanceTo(v:Vector3):number{return Math.sqrt(this.distanceToSquared(v));}
  /** 正规化非零向量。 */ normalize():this{return this.multiplyScalar(1/(this.length()||1));}
  /** 按权重线性插值。 */ lerp(v:Vector3,t:number):this{return this.addScaledVector(v.clone().sub(this),t);}
  /** 绕已正规化的方向旋转。 */ applyAxisAngle(axis:Vector3,angle:number):this{
    const parallel=axis.clone().multiplyScalar(this.dot(axis));
    const cross=new Vector3().crossVectors(axis,this);
    return this.sub(parallel).multiplyScalar(Math.cos(angle)).addScaledVector(cross,Math.sin(angle)).add(parallel);
  }
  /** 变换齐次位置并执行透视除法。 */ applyMatrix4(matrix:Matrix4):this{
    const m=matrix.elements,{x,y,z}=this;
    const inv=1/(m[3]*x+m[7]*y+m[11]*z+m[15]||1);
    return this.set((m[0]*x+m[4]*y+m[8]*z+m[12])*inv,(m[1]*x+m[5]*y+m[9]*z+m[13])*inv,(m[2]*x+m[6]*y+m[10]*z+m[14])*inv);
  }
}

/** 四元数用于骨骼和方向装配。 */
export class Quaternion {
  constructor(public x=0,public y=0,public z=0,public w=1){}
  /** 设置从一个单位方向转换到另一个的旋转。 */
  setFromUnitVectors(from:Vector3,to:Vector3):this{
    const dot=1+from.dot(to);
    const axis=dot<1e-6 ? Math.abs(from.x)>Math.abs(from.z)?new Vector3(-from.y,from.x,0):new Vector3(0,-from.z,from.y) : new Vector3().crossVectors(from,to);
    const length=Math.hypot(axis.x,axis.y,axis.z,dot)||1;
    this.x=axis.x/length;this.y=axis.y/length;this.z=axis.z/length;this.w=dot/length;
    return this;
  }
  /** 根据 XYZ 欧拉角组合旋转。 */
  euler(value:Vector3):this {
    const x=value.x*.5,y=value.y*.5,z=value.z*.5;
    const a=Math.cos(x),b=Math.cos(y),c=Math.cos(z),d=Math.sin(x),e=Math.sin(y),f=Math.sin(z);
    this.x=d*b*c+a*e*f;this.y=a*e*c-d*b*f;this.z=a*b*f+d*e*c;this.w=a*b*c-d*e*f;
    return this;
  }
}

/** WebGL 使用的列主序矩阵。 */
export class Matrix4 {
  readonly elements=new Float32Array(16);
  constructor(){this.identity();}
  /** 重置为单位矩阵。 */ identity():this{this.elements.fill(0);this.elements[0]=this.elements[5]=this.elements[10]=this.elements[15]=1;return this;}
  /** 按列写入矩阵元素。 */ set(values:ArrayLike<number>):this{this.elements.set(values);return this;}
  /** 复制矩阵。 */ copy(matrix:Matrix4):this{return this.set(matrix.elements);}
  /** 返回独立矩阵。 */ clone():Matrix4{return new Matrix4().copy(this);}
  /** 本地矩阵右乘。 */ multiply(right:Matrix4):this{return this.multiplyMatrices(this,right);}
  /** 组合列主序矩阵，支持原地输出。 */
  multiplyMatrices(left:Matrix4,right:Matrix4):this{
    const a=left.elements,b=right.elements;
    const output=this.elements===a||this.elements===b?new Float32Array(16):this.elements;
    for(let column=0;column<4;column++){
      const c=column*4;
      for(let row=0;row<4;row++) output[c+row]=a[row]*b[c]+a[row+4]*b[c+1]+a[row+8]*b[c+2]+a[row+12]*b[c+3];
    }
    if(output!==this.elements) this.elements.set(output);
    return this;
  }
  /** 组合位置、方向和缩放。 */
  compose(p:Vector3,q:Quaternion,s:Vector3):this {
    const {x,y,z,w}=q;
    const xx=x*x,yy=y*y,zz=z*z,xy=x*y,xz=x*z,yz=y*z,wx=w*x,wy=w*y,wz=w*z;
    return this.set([
      (1-2*(yy+zz))*s.x,2*(xy+wz)*s.x,2*(xz-wy)*s.x,0,
      2*(xy-wz)*s.y,(1-2*(xx+zz))*s.y,2*(yz+wx)*s.y,0,
      2*(xz+wy)*s.z,2*(yz-wx)*s.z,(1-2*(xx+yy))*s.z,0,p.x,p.y,p.z,1,
    ]);
  }
  /** 构造右手系视图矩阵。 */
  lookAt(eye:Vector3,target:Vector3,up=new Vector3(0,1,0)):this {
    const back=eye.clone().sub(target).normalize();
    const right=new Vector3().crossVectors(up,back).normalize();
    if(right.lengthSq()<1e-7) right.set(1,0,0);
    const vertical=new Vector3().crossVectors(back,right);
    return this.set([right.x,vertical.x,back.x,0,right.y,vertical.y,back.y,0,right.z,vertical.z,back.z,0,-right.dot(eye),-vertical.dot(eye),-back.dot(eye),1]);
  }
  /** 构造透视投影。 */
  perspective(fov:number,aspect:number,near:number,far:number):this{
    const t=1/Math.tan(fov*Math.PI/360),d=1/(near-far);
    return this.set([t/aspect,0,0,0,0,t,0,0,0,0,(far+near)*d,-1,0,0,2*far*near*d,0]);
  }
  /** 构造正交投影。 */
  orthographic(l:number,r:number,b:number,t:number,n:number,f:number):this {
    return this.set([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);
  }
  /** 用主元消元求逆，供深度数值回投。 */
  invert():this{
    const a=Array.from({length:4},(_,r)=>Array.from({length:8},(_,c)=>c<4?this.elements[c*4+r]:Number(r===c-4)));
    for(let k=0;k<4;k++){
      let top=k;
      for(let row=k+1;row<4;row++) if(Math.abs(a[row][k])>Math.abs(a[top][k])) top=row;
      if(Math.abs(a[top][k])<1e-12) return this.identity();
      [a[k],a[top]]=[a[top],a[k]];
      const scale=a[k][k];
      a[k]=a[k].map(value=>value/scale);
      for(let row=0;row<4;row++){
        if(row===k) continue;
        const ratio=a[row][k];
        a[row]=a[row].map((value,i)=>value-ratio*a[k][i]);
      }
    }
    for(let row=0;row<4;row++) for(let column=0;column<4;column++) this.elements[column*4+row]=a[row][column+4];
    return this;
  }
}

/** 线性颜色，用于光照和 HDR 组合。 */
export class Color {
  r=1;g=1;b=1;
  constructor(a=0xffffff,g?:number,b?:number){if(g!==undefined&&b!==undefined)this.setRGB(a,g,b);else this.setHex(a);}
  /** 从标准 RGB 十六进制转换。 */ setHex(hex:number):this {return this.setRGB(((hex>>16)&255)/255,((hex>>8)&255)/255,(hex&255)/255).convertSRGBToLinear();}
  /** 写入颜色分量。 */ setRGB(r:number,g:number,b:number):this{this.r=r;this.g=g;this.b=b;return this;}
  /** 解码 sRGB 显示色。 */ convertSRGBToLinear():this{
    /** 对单个颜色通道做逆电光转换。 */
    const linear=(x:number)=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
    return this.setRGB(linear(this.r),linear(this.g),linear(this.b));
  }
  /** 返回三个颜色分量。 */ toArray():[number,number,number]{return [this.r,this.g,this.b];}
}

/** 轴对齐包围盒。 */
export class Box3 {
  constructor(public min=new Vector3(Infinity,Infinity,Infinity),public max=new Vector3(-Infinity,-Infinity,-Infinity)){}
  /** 复制边界。 */ copy(other:Box3):this{this.min.copy(other.min);this.max.copy(other.max);return this;}
  /** 向外膨胀。 */ expandByScalar(value:number):this{this.min.add(new Vector3(-value,-value,-value));this.max.add(new Vector3(value,value,value));return this;}
  /** 点是否处于盒体内。 */ containsPoint(v:Vector3):boolean{return v.x>=this.min.x&&v.x<=this.max.x&&v.y>=this.min.y&&v.y<=this.max.y&&v.z>=this.min.z&&v.z<=this.max.z;}
  /** 盒体中心。 */ getCenter(out:Vector3):Vector3{return out.copy(this.min).lerp(this.max,.5);}
  /** 盒体尺寸。 */ getSize(out:Vector3):Vector3{return out.copy(this.max).sub(this.min);}
}

/** 轻量的球形受击体。 */
export class Sphere {
  constructor(public center=new Vector3(),public radius=1){}
  /** 更新球心和半径。 */ set(center:Vector3,radius:number):this{this.center.copy(center);this.radius=radius;return this;}
}

/** 可重用的射线与几何相交。 */
export class Ray {
  origin=new Vector3();direction=new Vector3(0,0,-1);
  /** 设置射线起点和单位方向。 */ set(origin:Vector3,direction:Vector3):this{this.origin.copy(origin);this.direction.copy(direction);return this;}
  /** 和盒体三个轴上的区间求交。 */
  intersectBox(box:Box3,out:Vector3):Vector3|null{
    let near=-Infinity,far=Infinity;
    for(const axis of ['x','y','z'] as const){
      const o=this.origin[axis],d=this.direction[axis];
      if(Math.abs(d)<1e-9){if(o<box.min[axis]||o>box.max[axis])return null;continue;}
      const a=(box.min[axis]-o)/d,b=(box.max[axis]-o)/d;
      near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
      if(far<near)return null;
    }
    if(far<0)return null;
    return out.copy(this.origin).addScaledVector(this.direction,near>=0?near:far);
  }
  /** 求与球体最近的前向交点。 */
  intersectSphere(sphere:Sphere,out:Vector3):Vector3|null{
    const delta=sphere.center.clone().sub(this.origin);
    const along=delta.dot(this.direction),offset=delta.lengthSq()-along*along;
    if(offset>sphere.radius*sphere.radius)return null;
    const range=Math.sqrt(sphere.radius*sphere.radius-offset);
    const distance=along-range>=0?along-range:along+range;
    return distance<0?null:out.copy(this.origin).addScaledVector(this.direction,distance);
  }
}
