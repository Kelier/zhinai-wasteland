import { Vector3 } from '../native/math';
import { signaturePlan } from '../decks/signatures';
import { overpressure } from '../decks/overpressure';
import { COLONIES } from '../threats/fieldGuide';
import { prepareAttack, type Beat, type Telegraph } from '../threats/choreography';
import { addLastStand } from '../threats/bossPrint';
import type { Foe, Point } from './simulation';
export const WARDEN_FLOORS = [0, 6, 8, 11, 14, 15] as const;
const SURFACES = [0, 3, 4, 6, 5, 1] as const;
export interface Frame {
  beat: Beat;
  design: number;
  emblem: boolean;
  phase: number;
  fired: boolean;
  head?: Vector3;
  elite: boolean;
}
interface Cue {
  beat: Beat;
  start: number;
  duration: number;
  hit: boolean;
  emblem: boolean;
}
/** 逐轴裁剪到台面，保留斜射角度和实际移动距离。 */
function clip(beat: Beat, bounds: Point): Beat | null {
  if (beat.type === 'pool') return beat;
  const a = beat.start,
    b = beat.end;
  let from = 0,
    to = 1;
  for (const k of ['x', 'z'] as const) {
    const v = b[k] - a[k],
      min = -bounds[k],
      max = bounds[k];
    if (Math.abs(v) < 1e-6) {
      if (a[k] < min || a[k] > max) return null;
      continue;
    }
    const lo = (min - a[k]) / v,
      hi = (max - a[k]) / v;
    from = Math.max(from, Math.min(lo, hi));
    to = Math.min(to, Math.max(lo, hi));
  }
  return to <= from ? null : { ...beat, start: a.clone().lerp(b, from), end: a.clone().lerp(b, to) };
}
/** 判断两次时刻之间移动的弹头是否划过角色。 */
function touches(p: Point, a: Point, b: Point, r: number): boolean {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - u * dx, p.z - a.z - u * dz) <= r;
}
/** 六座守卫使用普攻、签名招和超压；同场杂兵使用其实际模型对应的图鉴招式。 */
export function scoreEnemy(god: number, foe: Foe, turn: number, target: Point): Telegraph {
  const from = new Vector3(foe.x, 0.1, foe.z),
    to = new Vector3(target.x, 0.1, target.z);
  if (!foe.elite) {
    const colony = COLONIES[(god + (foe.id % 2)) % 8],
      species = colony.species[foe.id % 3 === 0 ? 2 : 0];
    const plan = prepareAttack(species, turn, foe.hp / foe.max, from, to);
    plan.damage = turn % 3 === 2 ? 7 : 5;
    plan.windup += 0.23;
    plan.rest = 2.7;
    plan.speed = 7.6;
    return plan;
  }
  const floor = WARDEN_FLOORS[god],
    step = turn % 3;
  const plan =
    step === 0
      ? prepareAttack(COLONIES[SURFACES[god]].species[3], 0, 1, from, to)
      : step === 1
        ? signaturePlan(floor, from, to)
        : overpressure(floor, from, to);
  // 桥闸守卫的常规三轨自左向右过车，学校守卫的课桌则先开中央，两侧同时落下。
  if (step === 0 && god === 3) {
    const side = new Vector3(to.z - from.z, 0, from.x - to.x).normalize();
    plan.beats.sort((a, b) => a.start.dot(side) - b.start.dot(side));
    plan.beats.forEach((beat, i) => {
      beat.delay = i * 0.23;
    });
  }
  if (step === 2 && foe.hp < foe.max * 0.34) addLastStand(plan, floor, from, to);
  plan.damage = [10, 12, 15][step];
  plan.rest = foe.hp < foe.max * 0.34 ? 1.15 : 1.76;
  return plan;
}
/** 按同一个时钟裁剪预警、推进弹体、结算命中和收招。 */
export class EnemyScore {
  private cues: Cue[] = [];
  private plan?: Telegraph;
  private turn = 0;
  private time = 0;
  frames: Frame[] = [];
  name = '';
  /** 发射器死亡、换层或重开时停止剩余节拍。 */
  clear(): void {
    this.plan = undefined;
    this.cues = [];
    this.frames = [];
    this.name = '';
  }
  /** 返回本帧是否正在出招，空闲时间交回移动控制器。 */
  update(
    dt: number,
    god: number,
    foe: Foe,
    player: Point,
    bounds: Point,
    harm: (damage: number) => boolean,
  ): boolean {
    this.frames = [];
    if (foe.hp <= 0) {
      this.clear();
      return false;
    }
    if (!this.plan) {
      foe.delay -= dt;
      const distance = Math.hypot(foe.x - player.x, foe.z - player.z);
      if (foe.delay > 0 || distance > (foe.elite ? 15 : 5.6)) return false;
      this.plan = scoreEnemy(god, foe, this.turn++, player);
      this.name = this.plan.move.name;
      this.time = 0;
      foe.target = { ...player };
      this.cues = [];
      for (const raw of this.plan.beats) {
        const beat = clip(raw, bounds);
        if (!beat) continue;
        const travel = beat.type === 'rush' || beat.type === 'bolt';
        const duration = travel
          ? Math.max(0.06, beat.start.distanceTo(beat.end) / (beat.type === 'rush' ? 12 : this.plan.speed))
          : 0.32;
        const emblem =
          beat.type === 'pool'
            ? !this.cues.some((c) => c.beat.type === 'pool' && c.beat.delay === beat.delay)
            : !this.cues.some(
                (c) =>
                  c.beat.delay === beat.delay &&
                  c.beat.start.distanceToSquared(beat.start) < 0.12 &&
                  c.beat.type !== 'pool',
              );
        this.cues.push({ beat, start: this.plan.windup + beat.delay, duration, hit: false, emblem });
      }
    }
    const plan = this.plan,
      before = this.time;
    this.time += dt;
    foe.warn = Math.max(0, plan.windup - this.time);
    const design = foe.elite ? WARDEN_FLOORS[god] : 18 + ((god + (foe.id % 2)) % 8);
    let live = false;
    for (const cue of this.cues) {
      const { beat, start, duration, emblem } = cue,
        age = this.time - start,
        travel = beat.type === 'bolt' || beat.type === 'rush';
      if (before >= start + duration) continue;
      live = true;
      const fired = age >= 0,
        phase = Math.min(1, fired ? age / duration : this.time / start);
      const frame: Frame = { beat, design, emblem: foe.elite && emblem, phase, fired, elite: foe.elite };
      if (fired) {
        let hit = false;
        if (travel) {
          const tail = beat.start.clone().lerp(beat.end, Math.max(0, (before - start) / duration));
          frame.head = beat.start.clone().lerp(beat.end, phase);
          hit = touches(player, tail, frame.head, beat.width + 0.19);
          if (beat.type === 'rush') {
            foe.x = frame.head.x;
            foe.z = frame.head.z;
          }
        } else if (before < start) {
          hit =
            beat.type === 'pool'
              ? Math.hypot(player.x - beat.end.x, player.z - beat.end.z) <= beat.width
              : touches(player, beat.start, beat.end, beat.width + 0.19);
        }
        if (hit && !cue.hit) {
          cue.hit = true;
          const connected = harm(plan.damage);
          if (connected && beat.type === 'hook') {
            const dx = foe.x - player.x,
              dz = foe.z - player.z,
              len = Math.hypot(dx, dz) || 1;
            player.x += (dx / len) * Math.min(0.72, len);
            player.z += (dz / len) * Math.min(0.72, len);
          }
        }
      }
      this.frames.push(frame);
    }
    if (!live) {
      foe.delay = plan.rest;
      foe.warn = 0;
      this.clear();
    }
    return true;
  }
}
