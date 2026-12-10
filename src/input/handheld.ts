import {Vector3,screenMovement,type PointerPosition} from '../native';

export type TouchAction='fire'|'melee'|'dash'|'jump'|'hook'|'interact'|'swap'|'reload'|'soda'|'slide';

/** 每台运行中的引擎独享触屏状态，按下边沿可跨过两次显示刷新之间的模拟间隙。 */
export class HandheldInput {
  x=0;
  y=0;
  firing=false;
  fireEpoch=0;
  striking=false;
  aim:PointerPosition|null=null;
  private lastAim:PointerPosition|null=null;
  readonly pressed=new Set<TouchAction>();

  /** 摇杆的内圈去除误触，外圈限制到单位圆。 */
  stick(x:number,y:number):void{
    const radius=Math.hypot(x,y),scale=radius<=.14?0:Math.min(1,(radius-.14)/.86)/radius;
    this.x=x*scale;this.y=y*scale;
  }

  /** 在当前镜头的水平轴上混合键盘及摇杆；桌面沿用原来的方向计算。 */
  movement(keys:ReadonlySet<string>,heading=Math.PI/4):Vector3{
    const value=screenMovement(keys,heading);
    if(!this.x&&!this.y)return value;
    const s=Math.sin(heading),c=Math.cos(heading);
    value.x+=c*this.x+s*this.y;value.z+=-s*this.x+c*this.y;
    return value.lengthSq()>1?value.normalize():value;
  }

  /** 记录短按并驱动连续攻击；空瞄点表示使用角色当前的辅助瞄准。 */
  press(action:TouchAction,aim:PointerPosition|null=null):void{
    this.pressed.add(action);
    if(action==='fire'){this.firing=true;this.aim=aim;}
    if(action==='melee')this.striking=true;
  }

  /** 只清理本次手指留下的准星，恢复时保留随后进入的真实鼠标位置。 */
  resolveAim(mouse:PointerPosition|null):PointerPosition|null{
    if(this.firing||this.pressed.has('fire')){this.lastAim=this.aim;return this.aim;}
    const point=mouse===this.lastAim?null:mouse;
    this.lastAim=null;this.aim=null;
    return point;
  }

  /** 将一次性动作送入关卡已有的交互、补给及装备路径。 */
  queueActions(keys:Set<string>,deep:boolean,slot:number|null):void{
    if(!this.pressed.size)return;
    const bindings:Partial<Record<TouchAction,string>>={
      jump:'Space',slide:'ControlLeft',interact:'KeyF',reload:'KeyR',dash:'KeyQ',
      hook:deep?'KeyG':'KeyE',soda:deep?'KeyE':'Digit3',
      swap:slot===0?'Digit2':deep&&slot===1?'Digit3':'Digit1',
    };
    for(const action of this.pressed){
      const code=bindings[action];
      if(code)keys.add(code);
    }
  }

  /** 松开攻击不撤回已经按下的边沿，确保快速轻点也能执行一次。 */
  release(action:TouchAction):void{
    if(action==='fire')this.firing=false;
    if(action==='melee')this.striking=false;
  }

  /** 系统取消与正常松手不同，连已经交给模拟器等待冷却的那一发也要撤回。 */
  cancel(action:TouchAction):void{
    this.release(action);this.pressed.delete(action);
    if(action==='fire')this.fireEpoch++;
  }

  /** 离开战斗、丢失指针或进入后台时释放全部触屏输入。 */
  clear():void{this.fireEpoch++;this.x=0;this.y=0;this.firing=false;this.striking=false;this.aim=null;this.pressed.clear();}
}
