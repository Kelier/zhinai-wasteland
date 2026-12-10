import type { Point } from './simulation';

export const BLADE_REACH = 3.12;
export const BLADE_HALF_ANGLE = 1.27;
export const BLADE_LIFE = 0.37;
export const BLADE_WINDUP = 0.075;

/** 攻击时钟直接映射到刀刃方位，渲染和判定共享同一条运动曲线。 */
export function bladeAngle(age: number): number {
  const u = Math.max(0, Math.min(1, (age - BLADE_WINDUP) / 0.19));
  return -BLADE_HALF_ANGLE + 2 * BLADE_HALF_ANGLE * (u * u * (3 - 2 * u));
}
/** 与冲击波实体前缘同步，在寿命的后四分之一仅留下衰减的碎屑。 */
export function waveDistance(radius: number, age: number, life: number): number {
  const u = Math.max(0, Math.min(1, age / (life * 0.74)));
  return radius * u * (1.65 - 0.65 * u);
}
/** 返回敌人相对于出招方向的有符号夹角，避开 ±π 边界的逆向误击。 */
export function bearing(origin: Point, toward: Point, foe: Point): number {
  const dx = toward.x - origin.x,
    dz = toward.z - origin.z,
    x = foe.x - origin.x,
    z = foe.z - origin.z;
  return Math.atan2(dx * z - dz * x, dx * x + dz * z);
}

/** 蓄能光炮的前锋在 0.15 秒内加速抵达场地边界。 */
export function focusFront(age: number): number {
  const t = Math.max(0, Math.min(1, age / 0.15));
  return t * t;
}
