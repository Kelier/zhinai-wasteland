import { Matrix4,Vector3 } from './math';
import { PerspectiveCamera } from './scene';

const INV_DIAGONAL=Math.SQRT1_2;
export const MAP_UP:Readonly<Vector3>=new Vector3(-INV_DIAGONAL,0,-INV_DIAGONAL);
export const MAP_RIGHT:Readonly<Vector3>=new Vector3(INV_DIAGONAL,0,-INV_DIAGONAL);
const ELEVATION=Math.PI/12;
const ARM_LENGTH=Math.sqrt(3)*21;
const DEGREE=Math.PI/180;

/** 输入以屏幕方向为准，保持斜向移动的速度一致。 */
export function screenMovement(keys:ReadonlySet<string>,heading=Math.PI/4):Vector3{
  const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const y=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
  const sin=Math.sin(heading),cos=Math.cos(heading);
  return new Vector3(cos*x-sin*y,0,-sin*x-cos*y).normalize();
}

export interface ScreenRay {origin:Vector3;direction:Vector3;}
export interface PointerPosition {x:number;y:number;}

/** 默认用四十五度方位和十五度仰角创建正交相机，场景深度仍由 GPU 处理。 */
export class IsometricCamera extends PerspectiveCamera {
  private readonly shakeOffset=new Vector3();
  private readonly focus=new Vector3();
  private readonly vpInverse=new Matrix4();
  private initialized=false;
  private height=17;
  private elevation=ELEVATION;
  private azimuth=Math.PI/4;

  /** 返回当前帧的水平朝向，用于变换屏幕移动方向。 */
  get heading():number{return this.azimuth;}

  constructor(){super(55,16/9,.04,620);}

  /** 根据镜头的垂直跨度决定场景单位在屏幕上的比例。 */
  override updateProjectionMatrix():void{
    const half=(this.height||17)/2;
    this.projectionMatrix.orthographic(-half*this.aspect,half*this.aspect,-half,half,this.near,this.far);
  }

  /** 平移到目标并缓动缩放，视轴沿球弧平滑切换。 */
  follow(target:Vector3,verticalSpan:number,dt:number,snap=false,shake=0,elevationDegrees=15,azimuthDegrees=45):void{
    const direct=snap||!this.initialized;
    const amount=direct?1:1-Math.exp(-dt*11);
    const zoom=direct?1:1-Math.exp(-dt*8.3);
    this.initialized=true;
    this.focus.lerp(target,amount);
    this.height+=(verticalSpan-this.height)*zoom;
    this.shakeOffset.set(shake,0,-shake*.61);
    // 改变俯角时沿球弧绕焦点移动，保证视轴与鼠标射线同步。
    const orbit=direct?1:1-Math.exp(-dt*5.8);
    this.elevation+=(elevationDegrees*DEGREE-this.elevation)*orbit;
    this.azimuth+=(azimuthDegrees*DEGREE-this.azimuth)*orbit;
    const planar=ARM_LENGTH*Math.cos(this.elevation);
    this.position.set(planar*Math.sin(this.azimuth),ARM_LENGTH*Math.sin(this.elevation),planar*Math.cos(this.azimuth)).add(this.focus).add(this.shakeOffset);
    this.lookAt(this.focus.clone().add(this.shakeOffset));
    this.updateProjectionMatrix();this.updateMatrixWorld();
    this.vpInverse.multiplyMatrices(this.projectionMatrix,this.matrixWorldInverse).invert();
  }

  /** 从屏幕比例反投影一条平行于等轴相机方向的射线。 */
  ray(pointer:PointerPosition):ScreenRay {
    const x=pointer.x*2-1,y=1-pointer.y*2;
    const origin=new Vector3(x,y,-1).applyMatrix4(this.vpInverse);
    const far=new Vector3(x,y,1).applyMatrix4(this.vpInverse);
    return {origin,direction:far.sub(origin).normalize()};
  }

  /** 将鼠标位置解析到指定高度平面。 */
  pointAtHeight(pointer:PointerPosition,height:number):Vector3{
    const {origin,direction}=this.ray(pointer);
    const distance=(height-origin.y)/direction.y;
    return origin.addScaledVector(direction,distance);
  }
}

/** 将指针位置换算为画布比例，保持高 DPI 下的命中一致。 */
export function pointerOn(surface:HTMLCanvasElement,event:PointerPosition):PointerPosition{
  const box=surface.getBoundingClientRect();
  return {x:Math.max(0,Math.min(1,(event.x-box.left)/Math.max(1,box.width))),
    y:Math.max(0,Math.min(1,(event.y-box.top)/Math.max(1,box.height)))};
}

/** 对齐 HUD 和 GPU 的裁剪空间，正交相机的可见深度也包含负半区。 */
export function projectHud(camera:PerspectiveCamera,point:Vector3):{x:number;y:number;shown:boolean}{
  const matrix=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const ndc=point.clone().applyMatrix4(matrix);
  return {x:(ndc.x+1)*50,y:(1-ndc.y)*50,
    shown:Math.abs(ndc.z)<=1&&Math.abs(ndc.x)<1.02&&Math.abs(ndc.y)<1.02};
}
