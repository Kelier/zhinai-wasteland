import { Vector3 } from '../native/math';
import { isGuardian, type EnemyKind, type Grade } from '../rules';
import type { Telegraph } from './choreography';

export type ThreatClass = 'trooper' | 'elite' | 'captain' | 'boss';
export const THREAT_CLASSES = ['trooper', 'elite', 'captain', 'boss'] as const;
export const THREAT_LABELS: Record<ThreatClass, string> = {
  trooper: 'Ⅰ 小兵', elite: 'Ⅱ 精英', captain: 'Ⅲ 小首领', boss: 'Ⅳ 首领',
};
export const CONTRACT_DRILLS = {
  assist: '单招 · 长收势', normal: '交叉火力 · 延迟封路', pressure: '预判追击 · 错拍封路',
} as const;
const UP = new Vector3(0, 1, 0);

/** 地表重装及区域守卫有独立等阶，最终样本使用首领编排。 */
export function surfaceClass(kind: EnemyKind): ThreatClass {
  if (kind === 'boss') return 'boss';
  if (isGuardian(kind)) return 'captain';
  return kind === 'heavy' ? 'elite' : 'trooper';
}

/** 有限前瞻固定在起手的一刻，冲刺不会把落点推到镜头外。 */
function intercept(target: Vector3, velocity: Vector3, seconds: number): Vector3 {
  const offset = new Vector3(velocity.x, 0, velocity.z);
  return target.clone().addScaledVector(offset, Math.min(seconds, 1.85 / Math.max(.01, offset.length())));
}

/** 只在编排阶段追加拍子，之后预警、释放和命中一同消费冻结的坐标。 */
export function rankAttack(plan: Telegraph, role: ThreatClass, grade: Grade, sequence: number,
  health: number, origin: Vector3, target: Vector3, velocity: Vector3): Telegraph {
  if (grade === 'assist') {
    plan.rest *= 1.15;
    return plan;
  }
  const pressure = grade === 'pressure';
  const chief = role === 'captain' || role === 'boss';
  plan.rest = Math.max(chief ? .80 : .72, plan.rest * (pressure ? .68 : .86));
  plan.speed *= pressure ? 1.18 : 1.06;
  // 小兵只在固定拍点补射。精英、首领增添侧翼或封路，保留原招的辨识度。
  if (role === 'trooper' && sequence % (pressure ? 2 : 3) !== 1) return plan;
  const last = plan.beats[plan.beats.length - 1]?.delay ?? 0;
  const follow = last + (pressure ? .38 : .54);
  const aim = intercept(target, velocity, pressure ? .32 : .14);
  const facing = target.clone().sub(origin).setY(0);
  if (facing.lengthSq() < .001) facing.set(0, 0, 1);
  facing.normalize();
  const side = new Vector3(facing.z, 0, -facing.x);
  /** 以真实发射点为起点，弹道穿过预告的拦截点。 */
  function bolt(angle: number, delay: number): void {
    const direction = aim.clone().sub(origin);
    if (direction.lengthSq() < .001) direction.copy(facing);
    direction.normalize().applyAxisAngle(UP, angle);
    plan.beats.push({type: 'bolt', start: origin.clone(), end: origin.clone().addScaledVector(direction, 14), width: .18, delay});
  }
  if (role === 'trooper') {
    bolt(0, follow);
  } else if (role === 'elite') {
    const flank = sequence % 2 ? -1 : 1;
    bolt(flank * .23, follow);
    bolt(-flank * .23, follow + .20);
  } else {
    // 两翼错拍落下，中间留路。后半血的首领再用一道瞄准弹要求玩家横移。
    const sign = sequence % 2 ? -1 : 1;
    for (const [index, flank] of [sign, -sign].entries()) {
      plan.beats.push({type: 'pool', start: origin.clone(), end: aim.clone().addScaledVector(side, flank * 2.05),
        width: role === 'boss' ? 1.29 : 1.07, delay: follow + index * .28});
    }
    if (role === 'boss' && health <= .55 || pressure && health <= .35) bolt(0, follow + .78);
  }
  return plan;
}
