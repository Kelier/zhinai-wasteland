import { EnemyScore } from './guardian';
import {
  focusFront,
  bladeAngle,
  waveDistance,
  bearing,
  BLADE_REACH,
  BLADE_LIFE,
  BLADE_WINDUP,
} from './attackGeometry';
import { pairDuration, type Letter } from './routeInk';
import { availablePacts, BRANCHES, PACTS } from './pool';

export interface Point {
  x: number;
  z: number;
}
export interface Foe extends Point {
  id: number;
  hp: number;
  max: number;
  elite: boolean;
  delay: number;
  warn: number;
  target: Point;
  slow: number;
  flash: number;
  mark: number;
  recoilDirection: Point;
}
export type Shape =
  | 'beam'
  | 'ring'
  | 'cut'
  | 'anchor'
  | 'ember'
  | 'ice'
  | 'flash'
  | 'warn'
  | 'hit'
  | 'slash'
  | 'pulse'
  | 'seal'
  | 'windup'
  | 'relic'
  | 'wavefront'
  | 'sweep'
  | 'remnant'
  | 'net'
  | 'drop'
  | 'lens'
  | 'lance';
export interface Mark {
  id: number;
  kind: Shape;
  a: Point;
  b: Point;
  r: number;
  god: number;
  age: number;
  life: number;
  power: number;
  third?: Point;
  letter?: Letter;
  muzzle?: Point & { y: number };
}
export type Phase = 'ready' | 'fight' | 'upgrade' | 'won' | 'lost';
interface Input {
  dx: number;
  dz: number;
  aim: Point | null;
  fire: boolean;
  cast: boolean;
  dash: boolean;
  blade: boolean;
  seal: boolean;
}
interface Trace {
  a: Point;
  b: Point;
}
export const ARENA_X = 8.3,
  ARENA_Z = 6.1;
const TAU = Math.PI * 2;
/** 限定舞台边界，玩家和敌人使用相同的实际护栏。 */
function clamp(p: Point): Point {
  return { x: Math.max(-ARENA_X, Math.min(ARENA_X, p.x)), z: Math.max(-ARENA_Z, Math.min(ARENA_Z, p.z)) };
}
/** 返回归一的平面方向。 */
function unit(a: Point, b: Point): Point {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  return d < 0.0001 ? { x: 0, z: -1 } : { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
}
/** 沿局部方向延长或侧移一个世界坐标。 */
function step(a: Point, d: Point, len: number, side = 0): Point {
  return { x: a.x + d.x * len - d.z * side, z: a.z + d.z * len + d.x * side };
}
/** 求线段实际覆盖范围，处理零距离落锤。 */
export function lineDistance(p: Point, a: Point, b: Point): number {
  const x = b.x - a.x,
    z = b.z - a.z,
    t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
  return Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t);
}
const CAST_WINDUPS = [0.13, 0.055, 0.14, 0.12, 0.17, 0.13] as const;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
/** 星网使用带符号面积，退化三角只命中三条边。 */
function inside(p: Point, a: Point, b: Point, c: Point): boolean {
  const cross = (i: Point, j: Point, k: Point) => (j.x - i.x) * (k.z - i.z) - (j.z - i.z) * (k.x - i.x);
  const s = [cross(a, b, p), cross(b, c, p), cross(c, a, p)];
  return Math.abs(cross(a, b, c)) > 0.15 && (!s.some((v) => v < 0) || !s.some((v) => v > 0));
}

export class Trial {
  god = 0;
  branch = 0;
  tier = 1;
  pact = 0;
  phase: Phase = 'ready';
  hp = 100;
  shield = 0;
  charge = 0;
  clock = 0;
  kills = 0;
  executions = 0;
  position: Point = { x: 0, z: 1 };
  aim: Point = { x: 2, z: -2 };
  direction: Point = { x: 0, z: -1 };
  foes: Foe[] = [];
  marks: Mark[] = [];
  readonly enemyScores = new Map<number, EnemyScore>();
  paths: Trace[] = [];
  anchors: Point[] = [];
  pools: Point[] = [];
  mirror: Point | null = null;
  mirrorUntil = 0;
  fireWait = 0;
  castWait = 0;
  dashWait = 0;
  bladeWait = 0;
  dashTime = 0;
  speed = 0;
  recoil = 0;
  slash = 0;
  guardTime = 0;
  finale = -5;
  inputSound: '' | 'shot' | 'blade' | 'pickup' | 'blast' | 'hurt' | 'dash' | 'victory' = '';
  floorHits = 0;
  private id = 0;
  private hot = 0;
  private markSerial = 0;
  private fronts: { mark: Mark; seen: Set<number>; contact: (f: Foe) => void }[] = [];
  private effectGod = -1;
  private letter?: Letter;
  private jobs: { time: number; fn: () => void }[] = [];
  private lastStepFloor = 0;
  /** 开始新签或满阶印样。两种入口均在同一试炼室重新开局。 */
  start(god: number, branch: number, proof = false): void {
    Object.assign(this, new Trial());
    this.god = god;
    this.branch = branch;
    this.pact = availablePacts(god)[0];
    this.tier = proof ? 5 : 1;
    this.wave();
    if (proof) {
      // 留下上一次试印的刻痕和两只破甲靶，进入校样即可观察真正的处决判定。
      const [left, right] = this.foes;
      for (const f of [left, right]) {
        f.hp = Math.ceil(f.max * 0.32);
        if (god === 4) f.mark = 9;
      }
      if (god <= 1)
        this.paths = [
          { a: { x: -5, z: left.z }, b: { x: 5, z: right.z } },
          { a: { ...this.position }, b: { x: 2.9, z: -2.1 } },
        ];
      if (god === 3)
        this.anchors = [
          { x: -5, z: -2.8 },
          { x: 5, z: -2.8 },
          { x: 0, z: 2.4 },
        ];
      if (god === 5)
        this.pools = [
          { x: -2.8, z: -0.9 },
          { x: 0, z: -1 },
          { x: 2.75, z: -1.1 },
        ];
    }
  }
  /** 清房只发一份升阶凭证，第四阶选择实际兼容的第二位神。 */
  promote(pact = this.pact): void {
    if (this.phase !== 'upgrade' || this.tier >= 5) return;
    if (this.tier === 3 && !availablePacts(this.god).includes(pact)) return;
    this.pact = pact;
    this.tier++;
    this.hp = Math.min(100, this.hp + 35);
    this.shield = Math.min(48, this.shield + 6);
    this.wave();
  }
  /** 以可重复的出怪座次让初阶与神临可以同机位比较。 */
  private wave(): void {
    this.phase = 'fight';
    this.enemyScores.clear();
    this.floorHits = 0;
    this.position = { x: 0, z: 2.7 };
    this.foes = [];
    this.jobs = [];
    this.fronts = [];
    this.marks = [];
    this.castWait = 0;
    this.dashWait = 0;
    this.charge = this.tier === 5 ? 100 : 0;
    this.finale = -5;
    this.guardTime = 1.2;
    this.lastStepFloor = this.clock;
    const seats = [
      [-2.8, -0.9],
      [2.75, -1.1],
      [0.7, -2.4],
      [-5.25, 1.4],
      [4.9, 1.6],
      [0.1, -4.4],
    ];
    for (let i = 0; i < Math.min(6, this.tier + 2); i++) {
      const elite = this.tier === 5 && i === 5,
        max = elite ? 240 : 24 + this.tier * 6;
      const [x, z] = seats[i];
      this.foes.push({
        id: ++this.id,
        x,
        z,
        hp: max,
        max,
        elite,
        delay: 2.4 + i * 0.35,
        warn: 0,
        target: { x, z },
        slow: 0,
        flash: 0,
        mark: 0,
        recoilDirection: { x: 0, z: 0 },
      });
    }
    this.inputSound = 'pickup';
  }
  /** 试印中所有敌人经过相同的闪避、盾值与格挡反震结算。 */
  private suffer(damage: number): boolean {
    if (this.guardTime > 0) return false;
    const absorbed = Math.min(this.shield, damage);
    this.shield -= absorbed;
    this.hp = Math.max(0, this.hp - damage + absorbed);
    this.guardTime = 0.45;
    this.inputSound = 'hurt';
    if (this.god === 2 && this.branch === 0 && this.tier >= 3 && absorbed)
      this.area(this.position, 3.4, 15, 'ring');
    return true;
  }
  /** 在主时钟上排拍，暂停和切换楼层时不会有异步回调溜入下一局。 */
  private later(after: number, fn: () => void): void {
    const patron = this.effectGod,
      letter = this.letter;
    this.jobs.push({
      time: this.clock + after,
      fn: () => {
        const previous = this.effectGod,
          previousLetter = this.letter;
        this.letter = letter;
        this.effectGod = patron;
        try {
          fn();
        } finally {
          this.effectGod = previous;
          this.letter = previousLetter;
        }
      },
    });
  }
  /** 所有像素特效由实际接触线或面积生成。 */
  private fx(
    kind: Shape,
    a: Point,
    b: Point,
    r: number,
    life = 0.36,
    god = this.effectGod >= 0 ? this.effectGod : this.god,
    power = this.tier,
  ): Mark {
    const mark = {
      id: ++this.markSerial,
      letter: this.letter,
      kind,
      a: { ...a },
      b: { ...b },
      r,
      life,
      god,
      age: 0,
      power,
    };
    this.marks.push(mark);
    return mark;
  }
  /** 命中后记录受击、死亡和能量；死亡的对象随后从战场移除。 */
  private hit(f: Foe, damage: number, execute = false, origin: Point = this.position): boolean {
    if (f.hp <= 0) return false;
    if (execute && f.hp / f.max <= (f.elite ? 0.2 : 0.42)) {
      f.hp = 0;
      this.executions++;
      this.fx('flash', f, f, 0.9, 0.58);
    } else f.hp = Math.max(0, f.hp - damage);
    f.flash = 0.16;
    f.recoilDirection = unit(origin, f);
    this.floorHits++;
    if (this.tier === 5) this.charge = Math.min(100, this.charge + (execute ? 0 : 4));
    this.fx('hit', f, step(f, f.recoilDirection, 1), Math.min(1.25, 0.3 + damage / 70), 0.28);
    if (f.hp === 0) {
      this.kills++;
      this.fx('remnant', f, step(f, f.recoilDirection, 1), f.elite ? 1.8 : 0.9, 0.78);
    }
    return true;
  }
  /** 只在真实线段里结算目标，记录最近的光路或残影供后续处决使用。 */
  private beam(a: Point, b: Point, dmg: number, width = 0.58, kind: Shape = 'beam', remember = true): void {
    b = clamp(b);
    this.fx(kind, a, b, width * 0.44, 0.31);
    for (const f of this.foes)
      if (lineDistance(f, a, b) <= width + (f.elite ? 0.42 : 0.13)) this.hit(f, dmg, false, a);
    if (remember && this.god === 0) {
      this.paths.push({ a: { ...a }, b: { ...b } });
      if (this.paths.length > 9) this.paths.shift();
    }
  }
  /** 可见半径与受击半径统一，视觉延时由调用方掌管。 */
  private area(at: Point, r: number, dmg: number, shape: Shape = 'ring', slow = 0, repel = 0): number {
    this.fx(shape, at, at, r, 0.45);
    let n = 0;
    for (const f of this.foes)
      if (dist(f, at) <= r + (f.elite ? 0.4 : 0.16) && this.hit(f, dmg, false, at)) {
        n++;
        f.slow = Math.max(f.slow, slow);
        if (repel) Object.assign(f, clamp(step(f, unit(at, f), repel * (f.elite ? 0.18 : 1))));
      }
    return n;
  }
  /** 记录潮池，按建立顺序限制数量。 */
  private pool(at: Point): void {
    this.pools.push(clamp(at));
    if (this.pools.length > 8) this.pools.shift();
  }
  /** 从起始池沿重叠区域查找真正相连的地脉。 */
  private connected(): Point[] {
    const first = this.pools[0];
    if (!first) return [];
    const seen = new Set([first]),
      q = [first];
    for (const a of q)
      for (const b of this.pools)
        if (!seen.has(b) && dist(a, b) <= 5.4) {
          seen.add(b);
          q.push(b);
        }
    return q;
  }
  /** 屏幕方向位移传入世界坐标；冲刺会沿途中真实记录日痕。 */
  private dash(d: Point, len: number): Trace {
    const a = { ...this.position },
      b = clamp(step(a, d, len));
    this.position = b;
    this.guardTime = 0.34;
    this.dashTime = 0.25;
    const path = { a, b };
    if (this.god === 1) {
      this.paths.push(path);
      if (this.paths.length > 9) this.paths.shift();
    }
    this.fx('cut', a, b, 0.46, 0.43);
    return path;
  }
  /** 普攻落点与墙面取最近的真实交点。 */
  private wall(a: Point, d: Point): Point {
    const xs = d.x > 0 ? (ARENA_X - a.x) / d.x : (-ARENA_X - a.x) / d.x,
      zs = d.z > 0 ? (ARENA_Z - a.z) / d.z : (-ARENA_Z - a.z) / d.z;
    const n = Math.min(Math.abs(d.x) > 0.0001 ? xs : Infinity, Math.abs(d.z) > 0.0001 ? zs : Infinity);
    return clamp(step(a, d, Math.max(0, n)));
  }
  /** 近距锁定只用于键盘；鼠标点击仍按指针方向结算。 */
  private nearest(at: Point): Foe[] {
    return this.foes.filter((f) => f.hp > 0).sort((a, b) => dist(a, at) - dist(b, at));
  }
  /** 执行一发普通攻击。炉印、架镜与地脉会留下可消费的世界对象。 */
  private shoot(): void {
    const a = this.position,
      d = this.direction,
      b = this.wall(a, d);
    const f = this.nearest(a).find((e) => lineDistance(e, a, b) < 0.62 + (e.elite ? 0.34 : 0));
    this.fx('beam', a, f ?? b, 0.12, 0.14, -1);
    this.fireWait = 0.26;
    this.recoil = 1;
    this.inputSound = 'shot';
    if (f) {
      this.hit(f, this.hot ? 18 : 10);
      if (this.god === 4) f.mark = 7;
      if (this.hot) this.hot--;
    }
    if (this.god === 0) {
      this.paths.push({ a: { ...a }, b: { ...(f ?? b) } });
      if (this.paths.length > 9) this.paths.shift();
    }
    if (this.mirror && this.mirrorUntil > this.clock && lineDistance(this.mirror, a, b) < 1.55) {
      const near = this.nearest(this.mirror)[0];
      if (near) this.beam(this.mirror, near, 17, 0.65);
    }
    if (this.god === 5 && f && this.pools.length === 0) this.pool(f);
  }
  /** 电弧依次选择尚未连接过的活目标。 */
  private chain(at: Point, n: number, dmg: number, onEnd?: (end: Point) => void): void {
    const used = new Set<number>();
    const hop = (last: Point): void => {
      const foe = this.nearest(last).find((f) => !used.has(f.id) && dist(last, f) < 6);
      if (!foe) {
        onEnd?.(last);
        return;
      }
      const end = { x: foe.x, z: foe.z };
      used.add(foe.id);
      this.fx('pulse', last, end, 0.3, 0.31);
      this.hit(foe, dmg, false, last);
      if (used.size < n) this.later(0.078, () => hop(end));
      else onEnd?.(end);
    };
    hop({ ...at });
  }
  /** 二十四路赐术在同一实验场使用真实位移、碰撞和延时判定。 */
  cast(): void {
    if (this.phase !== 'fight' || this.castWait > 0) return;
    const a = { ...this.position },
      d = { ...this.direction },
      aim = clamp(this.aim);
    const focus = BRANCHES[this.god * 4 + this.branch].pattern === 'focus';
    const delay = focus ? 0.28 : CAST_WINDUPS[this.god];
    this.castWait = 1.24;
    this.fx(focus ? 'lens' : 'windup', a, aim, 1, delay);
    this.later(delay, () => {
      this.letter = BRANCHES[this.god * 4 + this.branch].pattern;
      try {
        this.release(a, d, aim);
      } finally {
        this.letter = undefined;
      }
    });
  }
  /** 在起手结束时释放签印，准星和出招朝向继承自按键帧。 */
  private release(a: Point, d: Point, aim: Point): void {
    const k = BRANCHES[this.god * 4 + this.branch].pattern,
      t = Math.min(3, this.tier);
    const front = clamp(step(a, d, 3.2)),
      n = 14 + t * 3;
    if (t >= 2) this.fx('seal', a, a, t, 0.36);
    this.inputSound = 'blast';
    this.recoil = 0.7;
    if (this.god === 3) {
      this.anchors.push(aim);
      if (this.anchors.length > 3) this.anchors.shift();
    }
    if (this.god === 4) for (const f of this.nearest(aim).slice(0, 2)) if (dist(aim, f) < 3.85) f.mark = 7;
    switch (k) {
      case 'mirror': {
        let source = a,
          dir = { ...d };
        for (let i = 0; i <= (t > 1 ? 2 : 1); i++) {
          const end = this.wall(source, dir);
          this.beam(source, end, n);
          if (Math.abs(Math.abs(end.x) - ARENA_X) < 0.01) dir.x *= -1;
          if (Math.abs(Math.abs(end.z) - ARENA_Z) < 0.01) dir.z *= -1;
          source = step(end, dir, 0.02);
        }
        if (t === 3) {
          this.mirror = { ...aim };
          this.mirrorUntil = this.clock + 5;
        }
        break;
      }
      case 'pierce':
      case 'salvo': {
        const offsets =
          k === 'pierce'
            ? t === 1
              ? [0]
              : t === 2
                ? [-0.45, 0.45]
                : [-0.85, 0, 0.85]
            : t === 1
              ? [-0.64, 0.64]
              : [-1, 0, 1];
        for (const offset of offsets) {
          const p = clamp(step(a, d, 0, offset)),
            end = k === 'pierce' ? this.wall(p, d) : clamp(step(aim, d, 0, offset));
          if (k === 'salvo') this.later(offsets.indexOf(offset) * 0.056, () => this.beam(p, end, n, 0.59));
          else this.beam(p, end, n, 0.59);
          if (k === 'salvo' && t === 3)
            this.later(0.16 + Math.abs(offset) * 0.12, () => this.area(end, 1.55, 14, 'ember'));
        }
        break;
      }
      case 'fan':
        for (let j = -t; j <= t; j++) {
          const ang = Math.atan2(d.z, d.x) + j * 0.16,
            dir = { x: Math.cos(ang), z: Math.sin(ang) };
          this.later((j + t) * 0.022, () => this.beam(a, this.wall(a, dir), n * 0.75, 0.36));
        }
        break;
      case 'focus': {
        const end = this.wall(a, d),
          length = dist(a, end);
        const mark = this.fx('lance', a, end, 0.46, 0.53);
        this.paths.push({ a, b: end });
        if (this.paths.length > 9) this.paths.shift();
        this.fronts.push({
          mark,
          seen: new Set(),
          contact: (f) => {
            this.hit(f, n * 1.7, false, a);
          },
        });
        // 准星到炮口的距离决定第一下爆点的时机；光带仍按同一条射线延伸。
        const arrival = 0.15 * Math.sqrt(Math.min(1, dist(a, aim) / Math.max(0.001, length)));
        if (t > 1) this.later(arrival, () => this.area(aim, 1.5, 13));
        if (t === 3) this.later(arrival + 0.24, () => this.area(aim, 2, 18));
        break;
      }
      case 'graze':
      case 'ghost':
      case 'lunge':
      case 'return': {
        const { a: p, b } = this.dash(d, k === 'lunge' && t > 1 ? 6 : 4.25);
        this.beam(p, b, n, 0.92, 'cut', false);
        if (k === 'graze') {
          if (t > 1) this.shield = Math.min(48, this.shield + 12);
          if (t === 3 && this.nearest(b).some((f) => lineDistance(f, p, b) < 1.6))
            this.later(0.25, () => this.beam(b, p, n, 0.9, 'cut'));
        }
        if (k === 'ghost')
          for (let i = 1; i <= t; i++) this.later(0.16 * i, () => this.beam(p, b, n * 0.74, 0.9, 'cut'));
        if (k === 'lunge' && t === 3) this.beam(b, step(b, d, 4.6), n, 0.68);
        if (k === 'return')
          for (const side of t === 3 ? [-0.75, 0, 0.75] : [0])
            this.beam(b, step(b, d, t > 1 ? -6 : -4, side), n * 0.8, 0.64, 'cut');
        break;
      }
      case 'ward':
        this.shield = Math.min(48, this.shield + (t === 1 ? 13 : 24));
        this.area(a, 2.8, n, 'ring', 0, 0.95);
        break;
      case 'store':
        this.area(a, 3.9, n + (100 - this.hp) * 0.4);
        if (t > 1) this.shield = Math.min(48, this.shield + 12);
        if (t === 3) this.later(0.37, () => this.area(a, 4.5, n));
        break;
      case 'quake':
        for (let i = 0; i < t; i++)
          this.later(0.22 * i, () =>
            this.wavefront(a, 3 + i * 1.5, 0.43, (f) => {
              this.hit(f, n, false, a);
              Object.assign(f, clamp(step(f, unit(a, f), f.elite ? 0.07 : 0.4)));
            }),
          );
        break;
      case 'siphon': {
        const count = this.area(a, t === 1 ? 3.3 : 4.8, n, 'pulse');
        this.hp = Math.min(100, this.hp + count * 5);
        if (t === 3) this.shield = Math.min(48, this.shield + count * 4);
        break;
      }
      case 'pull':
        for (const f of this.nearest(aim).slice(0, t)) {
          this.beam(a, f, n, 0.46, 'anchor');
          Object.assign(f, clamp(step(f, unit(f, a), Math.min(dist(f, a) * 0.59, 3.4))));
        }
        break;
      case 'exchange': {
        const target = clamp(step(a, d, Math.min(5.5, dist(a, aim))));
        this.position = target;
        for (const f of this.nearest(target))
          if (dist(f, target) < 2.5) {
            this.hit(f, n);
            Object.assign(f, clamp(step(f, unit(f, a), 2.4)));
          }
        this.fx('anchor', a, target, 0.45, 0.45);
        if (t > 1) this.beam(a, target, n, 0.7);
        if (t === 3) {
          this.area(a, 1.9, 15);
          this.area(target, 1.9, 15);
        }
        break;
      }
      case 'wire':
        for (const s of t === 1 ? [0] : [-0.8, 0, 0.8]) {
          const p = step(a, d, 0, s),
            b = step(aim, d, 0, s);
          this.beam(p, b, n, 0.55, 'anchor');
          if (t === 3) this.later(0.4, () => this.beam(b, p, 13, 0.65, 'anchor'));
        }
        break;
      case 'anchor':
        this.area(aim, 2.3, n * 1.2, 'anchor');
        if (t > 1)
          for (const s of [-1, 1])
            this.later(0.16, () => this.area(clamp(step(aim, d, 0, s * 1.7)), 1.55, 13, 'anchor'));
        if (t === 3) this.later(0.41, () => this.area(aim, 3.2, n, 'anchor'));
        break;
      case 'maul':
        this.area(front, 2.6, n * 1.4, 'ember');
        if (t > 1) for (const s of [-1, 1]) this.area(step(front, d, 0, s * 2), 1.4, 13, 'ember');
        if (t === 3) this.later(0.35, () => this.area(front, 3, n, 'ember', 0, 1.3));
        break;
      case 'relay':
        this.area(front, 2.3, n, 'slash');
        this.later(0.105, () => this.beam(a, this.wall(a, d), n, 0.5));
        if (t > 1) this.area(aim, 2.2, 13, 'ember');
        if (t === 3) this.hot = 3;
        break;
      case 'heat':
        for (let i = 0; i < t; i++)
          this.later(0.14 + i * 0.27, () => this.area(aim, 1.95 + i * 0.53, n, 'ember'));
        break;
      case 'seed':
        this.pool(aim);
        this.area(aim, 2.2, n, 'ice');
        if (t > 1) {
          const p = clamp(step(aim, d, 2.6));
          this.pool(p);
          this.area(p, 1.6, 13, 'ice');
        }
        if (t === 3) for (const p of this.connected()) this.later(0.32, () => this.area(p, 2.05, 10, 'ice'));
        break;
      case 'conduct': {
        this.chain(aim, 2 * t - 1, n, t === 3 ? (end) => this.pool(end) : undefined);
        break;
      }
      case 'frost':
        this.pool(aim);
        this.area(aim, t > 1 ? 3.15 : 2.2, n, 'ice', t > 1 ? 3 : 1.7);
        if (t === 3) this.later(0.42, () => this.area(aim, 3.2, n, 'ice'));
        break;
      case 'delta':
        for (const s of t > 1 ? [-1, 0, 1] : [-1, 1]) {
          const at = clamp(step(aim, d, 0, s * 2));
          this.beam(a, at, n * 0.65, 0.58);
          this.pool(at);
          if (t === 3) this.later(0.32 + s * 0.12, () => this.area(at, 2.2, 15, 'ice'));
        }
        break;
    }
    if (this.tier >= 4) {
      this.effectGod = PACTS[this.pact].gods.find((id) => id !== this.god)!;
      try {
        this.letter = this.pact;
        this.fx('seal', aim, aim, 2, pairDuration(this.pact));
        this.duo(a, aim, d);
      } finally {
        this.effectGod = -1;
        this.letter = undefined;
      }
    }
  }
  /** 合签只在主动赐术时触发一次，衍生攻击不会自己重复触发。 */
  private duo(a: Point, b: Point, d: Point): void {
    switch (this.pact) {
      case 0:
        this.beam(step(a, d, 0, 0.64), step(a, d, 9, 0.64), 15);
        break;
      case 1:
        this.chain(b, 2, 13);
        break;
      case 2:
        this.shield = Math.min(48, this.shield + 9);
        this.beam(a, step(a, d, -3), 13, 0.64, 'cut');
        break;
      case 3:
        this.later(0.43, () => this.area(b, 2.65, 22, 'anchor'));
        break;
      case 4: {
        const f = this.nearest(b)[0];
        if (f) {
          this.fx('anchor', b, f, 0.45);
          this.hit(f, 14);
          Object.assign(f, clamp(step(f, unit(f, b), Math.min(2.3, dist(f, b)))));
        }
        break;
      }
      case 5:
        this.pool(b);
        this.later(0.4, () => this.area(b, 2.8, 20, 'ember'));
        break;
      case 6:
        this.beam(a, step(a, d, 10), 17, 0.71, 'cut');
        break;
      case 7:
        this.area(b, 2.3, 13, 'ice', 2);
        this.pool(b);
        break;
      case 8:
        for (let j = 0; j < 4; j++) {
          const ang = (j * TAU) / 4;
          this.beam(a, { x: a.x + Math.cos(ang) * 4, z: a.z + Math.sin(ang) * 4 }, 13, 0.44);
        }
        break;
      case 9:
        this.fx('pulse', a, a, 0.8, pairDuration(9));
        this.hp = Math.min(100, this.hp + 9);
        this.pool(a);
        break;
    }
  }
  /** 波前独立记录已命中的敌人；多圈神临再由整次裁决去重。 */
  private wavefront(a: Point, r: number, life: number, contact: (f: Foe) => void, power = this.tier): void {
    const mark = this.fx('wavefront', a, a, r, life, 2, power);
    this.fronts.push({ mark, seen: new Set(), contact });
  }
  /** 检查两个固定步之间扫过的连续范围，使斩弧和震波可以擦身而过。 */
  private advanceFronts(dt: number): void {
    for (const { mark, seen, contact } of this.fronts) {
      const next = mark.age + dt,
        sweep = mark.kind === 'sweep';
      if (sweep && (next < BLADE_WINDUP || mark.age > BLADE_WINDUP + 0.19)) continue;
      for (const f of this.foes) {
        if (f.hp <= 0 || seen.has(f.id)) continue;
        const gap = dist(mark.a, f),
          skin = f.elite ? 0.38 : 0.17;
        let touched = false;
        if (mark.kind === 'lance') {
          if (mark.age >= 0.15) continue;
          const dx = mark.b.x - mark.a.x,
            dz = mark.b.z - mark.a.z;
          const p = focusFront(mark.age),
            q = focusFront(next);
          touched =
            lineDistance(
              f,
              { x: mark.a.x + dx * p, z: mark.a.z + dz * p },
              { x: mark.a.x + dx * q, z: mark.a.z + dz * q },
            ) <=
            mark.r + skin;
        } else if (sweep) {
          const angle = bearing(mark.a, mark.b, f),
            pad = Math.min(0.18, skin / Math.max(gap, 0.1));
          touched =
            gap <= mark.r + skin && angle >= bladeAngle(mark.age) - pad && angle <= bladeAngle(next) + pad;
        } else {
          touched =
            gap >= waveDistance(mark.r, mark.age, mark.life) - skin &&
            gap <= waveDistance(mark.r, next, mark.life) + skin;
        }
        if (touched) {
          seen.add(f.id);
          contact(f);
        }
      }
    }
    this.fronts = this.fronts.filter((f) => f.mark.age + dt < f.mark.life);
  }
  /** 神临按主神留下的路径和印记逐拍处理，巨像仅在残血时接受处决。 */
  verdict(): void {
    if (this.phase !== 'fight' || this.tier !== 5 || this.charge < 100) return;
    this.charge = 0;
    this.finale = this.clock;
    this.inputSound = 'blast';
    this.guardTime = 1.15;
    const a = { ...this.position },
      d = this.direction,
      aim = { ...this.aim },
      foes = this.foes.filter((f) => f.hp > 0);
    const impacted = new Set<number>();
    this.fx('relic', a, aim, 1, 1.27, this.god, 6);
    const judge = (f: Foe) => {
      if (impacted.has(f.id) || f.hp <= 0) return;
      impacted.add(f.id);
      this.hit(f, f.elite ? 52 : 40, true);
    };
    if (this.god <= 1) {
      const paths = this.paths.slice(this.god === 0 ? -7 : -5).reverse();
      if (!paths.length) paths.push({ a, b: this.wall(a, d) });
      paths.forEach((p, i) =>
        this.later(0.26 + 0.073 * i, () => {
          this.fx(this.god ? 'cut' : 'beam', p.b, p.a, 0.61, 0.54, this.god, 6);
          for (const f of foes) if (lineDistance(f, p.a, p.b) < 1.38) judge(f);
        }),
      );
    } else if (this.god === 2) {
      for (let i = 0; i < 3; i++)
        this.later(0.22 + i * 0.24, () => {
          const r = [3.8, 7.5, 21][i];
          this.wavefront(a, r, 0.58, judge, 6);
        });
    } else if (this.god === 3) {
      const pts = [...this.anchors];
      for (const p of [a, step(aim, d, 0, -2.8), step(aim, d, 0, 2.8)])
        if (pts.length < 3) pts.push(clamp(p));
      for (let i = 0; i < 3; i++)
        this.later(0.18 + 0.12 * i, () => this.fx('anchor', pts[i], pts[(i + 1) % 3], 0.65, 0.7, 3, 6));
      this.later(0.55, () => {
        const net = this.fx('net', pts[0], pts[1], 1, 0.53, 3, 6);
        net.third = pts[2];
        for (const f of foes)
          if (
            inside(f, pts[0], pts[1], pts[2]) ||
            pts.some((p, i) => lineDistance(f, p, pts[(i + 1) % 3]) < 1.1)
          )
            judge(f);
      });
    } else if (this.god === 4) {
      const marks = foes.filter((f) => f.mark > 0).map((f) => ({ x: f.x, z: f.z }));
      if (!marks.length) marks.push(aim);
      marks.forEach((p, i) => this.fx('drop', p, p, 2.6, 0.26 + i * 0.09, 4, 6));
      marks.forEach((p, i) =>
        this.later(0.26 + i * 0.09, () => {
          this.fx('ember', p, p, 2.6, 0.64, 4, 6);
          for (const f of foes) if (dist(f, p) <= 2.6) judge(f);
        }),
      );
    } else {
      const kept = this.connected();
      if (!kept.length) kept.push(aim);
      kept.forEach((p, i) =>
        this.later(0.2 + i * 0.09, () => {
          this.fx('ice', p, p, 3.1, 0.62, 5, 6);
          for (const f of foes) if (dist(f, p) <= 3.1) judge(f);
        }),
      );
    }
  }
  /** 一步固定时间模拟敌方预警、主角操作、碰撞和关底结果。 */
  update(dt: number, i: Input): void {
    if (this.phase !== 'fight') return;
    this.inputSound = '';
    this.clock += dt;
    for (const k of [
      'fireWait',
      'castWait',
      'dashWait',
      'bladeWait',
      'guardTime',
      'dashTime',
      'slash',
      'recoil',
    ] as const)
      this[k] = Math.max(0, this[k] - dt * (k === 'recoil' ? 5 : 1));
    this.speed = Math.hypot(i.dx, i.dz) * 4.55;
    this.position = clamp({ x: this.position.x + i.dx * dt * 4.55, z: this.position.z + i.dz * dt * 4.55 });
    this.aim = i.aim ?? this.nearest(this.position)[0] ?? this.aim;
    this.aim = clamp(this.aim);
    this.direction = unit(this.position, this.aim);
    if (i.dash && this.dashWait <= 0) {
      const d = this.speed ? { x: i.dx, z: i.dz } : this.direction;
      const p = this.dash(d, 2.65);
      if (this.god === 1) this.beam(p.a, p.b, 10, 0.8, 'cut', false);
      this.dashWait = 0.88;
      this.inputSound = 'dash';
    }
    if (i.fire && this.fireWait <= 0) this.shoot();
    if (i.blade && this.bladeWait <= 0) {
      this.bladeWait = 0.48;
      this.slash = 0.36;
      this.inputSound = 'blade';
      const a = { ...this.position },
        b = step(a, this.direction, BLADE_REACH);
      const mark = this.fx('sweep', a, b, BLADE_REACH, BLADE_LIFE);
      this.fronts.push({
        mark,
        seen: new Set(),
        contact: (foe) => {
          this.hit(foe, 19, false, a);
          Object.assign(foe, clamp(step(foe, unit(a, foe), foe.elite ? 0.08 : 0.45)));
          if (this.god === 4) foe.mark = 7;
        },
      });
    }
    if (i.cast) this.cast();
    if (i.seal) this.verdict();
    const due = this.jobs.filter((j) => j.time <= this.clock);
    this.jobs = this.jobs.filter((j) => j.time > this.clock);
    for (const job of due) job.fn();
    for (const f of this.foes) {
      if (f.hp <= 0) continue;
      f.mark = Math.max(0, f.mark - dt);
      f.flash = Math.max(0, f.flash - dt);
      f.slow = Math.max(0, f.slow - dt);
      let enemyScore = this.enemyScores.get(f.id);
      if (!enemyScore) {
        enemyScore = new EnemyScore();
        this.enemyScores.set(f.id, enemyScore);
      }
      if (
        enemyScore.update(dt, this.god, f, this.position, { x: ARENA_X, z: ARENA_Z }, (damage) =>
          this.suffer(damage),
        )
      )
        continue;
      const gap = dist(f, this.position),
        d = unit(f, this.position);
      if (gap > 1.12) Object.assign(f, clamp(step(f, d, dt * (f.slow ? 0.33 : 1) * (f.elite ? 0.84 : 0.76))));
    }
    this.advanceFronts(dt);
    this.marks.forEach((m) => (m.age += dt));
    this.marks = this.marks.filter((m) => m.age < m.life);
    for (const f of this.foes) if (f.hp <= 0) this.enemyScores.delete(f.id);
    this.foes = this.foes.filter((f) => f.hp > 0);
    if (this.hp <= 0) {
      this.phase = 'lost';
      return;
    }
    if (
      !this.foes.length &&
      !this.jobs.length &&
      this.clock - this.finale > 1.38 &&
      this.clock - this.lastStepFloor > 0.65
    ) {
      this.phase = this.tier === 5 ? 'won' : 'upgrade';
      this.inputSound = 'victory';
    }
  }
}
