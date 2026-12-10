import { focusFront, bladeAngle, BLADE_WINDUP, waveDistance } from './attackGeometry';
import { PATRONS } from './pool';
import type { Mark, Point } from './simulation';

export type Pixel = readonly [number, number];
type Project = (point: Point, height?: number) => Pixel;
type Palette = { shadow: string; ink: string; light: string };
const TAU = Math.PI * 2;
const BLACK = '#0f1923',
  WHITE = '#fff7db',
  STONE = '#68594f';
const POWDER: Palette = { shadow: '#805451', ink: '#f9af61', light: '#fff1b2' };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** 同一事件的碎片有固定发射方向，相邻帧仅推进轨迹。 */
function sample(seed: number, index: number): number {
  let n = Math.imul(seed + 17, 1597334677) ^ Math.imul(index + 29, 3812015801);
  n = Math.imul(n ^ (n >>> 16), 2246822507);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}
/** 沿世界地面圆周取样，包括相机的等轴缩短。 */
function radial(p: Point, r: number, a: number): Point {
  return { x: p.x + r * Math.cos(a), z: p.z + r * Math.sin(a) };
}
/** 两个已投影像素点之间插值。 */
function lerp(a: Pixel, b: Pixel, t: number): Pixel {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** 低分辨率攻击版画，所有轮廓从技能的世界方向、落点与判定半径生成。 */
export class AttackPrint {
  private readonly halos = new Map<string, HTMLCanvasElement>();
  constructor(
    private readonly c: CanvasRenderingContext2D,
    private readonly project: Project,
  ) {}
  /** 实色平面片保留凿刻的硬边。 */
  private face(points: readonly Pixel[], color: string): void {
    const c = this.c;
    c.fillStyle = color;
    c.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i === 0) c.moveTo(Math.round(x), Math.round(y));
      else c.lineTo(Math.round(x), Math.round(y));
    }
    c.closePath();
    c.fill();
  }
  /** 铺开一段具有起端和末端宽度的色带。 */
  private band(a: Pixel, b: Pixel, wa: number, wb: number, color: string): void {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy) || 1,
      nx = -dy / len,
      ny = dx / len;
    this.face(
      [
        [a[0] + nx * wa, a[1] + ny * wa],
        [b[0] + nx * wb, b[1] + ny * wb],
        [b[0] - nx * wb, b[1] - ny * wb],
        [a[0] - nx * wa, a[1] - ny * wa],
      ],
      color,
    );
  }
  /** 小碎片用双面切角表现翻滚，亮面始终朝向场景主光。 */
  private chip(p: Pixel, r: number, angle: number, pal: Palette): void {
    const dx = Math.cos(angle) * r,
      dy = Math.sin(angle) * r;
    const tip: Pixel = [p[0] + dx, p[1] + dy],
      tail: Pixel = [p[0] - dx, p[1] - dy],
      lo: Pixel = [p[0] - dy * 0.43, p[1] + dx * 0.43],
      hi: Pixel = [p[0] + dy * 0.43, p[1] - dx * 0.43];
    this.face([tip, lo, tail, hi], pal.shadow);
    this.face([tip, hi, tail], pal.ink);
    if (r > 3) this.band(tip, hi, 0.65, 0.6, pal.light);
  }
  /** 缓存四色阶网点光斑，透过点阵仍可读出地板纹理。 */
  private halo(p: Pixel, r: number, color: string): void {
    if (r < 2) return;
    let stamp = this.halos.get(color);
    if (!stamp) {
      stamp = document.createElement('canvas');
      stamp.width = stamp.height = 49;
      const c = stamp.getContext('2d')!;
      c.fillStyle = color;
      for (let y = 0; y < 49; y++)
        for (let x = 0; x < 49; x++) {
          const d = Math.hypot(x - 24, y - 24) / 24;
          if (d < 1 && BAYER[(y % 4) * 4 + (x % 4)] < Math.ceil((1 - d) ** 1.7 * 10)) c.fillRect(x, y, 1, 1);
        }
      this.halos.set(color, stamp);
    }
    this.c.imageSmoothingEnabled = false;
    this.c.drawImage(stamp, Math.round(p[0] - r), Math.round(p[1] - r), Math.ceil(r * 2), Math.ceil(r * 2));
  }
  /** 让画面内的主形随正交相机缩放，图鉴校样也读得清。 */
  private scale(p: Point): number {
    return Math.max(3, Math.abs(this.project(p, 1)[1] - this.project(p, 0)[1]));
  }
  /** 非对称的四尖接触星，只在击中的最初数帧出现。 */
  private snap(p: Pixel, r: number, pal: Palette, tilt = 0): void {
    const pts: Pixel[] = [];
    for (let i = 0; i < 8; i++) {
      const a = tilt + (i * Math.PI) / 4,
        s = i % 2 ? 0.15 : i % 4 === 0 ? 1 : 0.7;
      pts.push([p[0] + Math.cos(a) * r * s, p[1] + Math.sin(a) * r * s]);
    }
    this.face(pts, pal.light);
    this.band([p[0] - r * 0.27, p[1]], [p[0] + r * 0.27, p[1]], 1, 1, WHITE);
  }
  /** 琥珀色枪口焰、回缩的三层弹芯和沿射向飞出的火星。 */
  private ray(m: Mark, pal: Palette, u: number, s: number): void {
    const gun = m.god < 0,
      base = this.project(m.a, gun ? 1.48 : 0.9),
      b = this.project(m.b, gun ? 1.04 : 0.9);
    const a = m.muzzle
      ? this.project(m.muzzle, m.muzzle.y)
      : gun
        ? lerp(base, b, Math.min(0.48, (s * 1.1) / (Math.hypot(b[0] - base[0], b[1] - base[1]) || 1)))
        : base;
    const taper = Math.max(0, 1 - u),
      thick = (gun ? 0.19 : m.power >= 6 ? 0.74 : 0.27 + m.power * 0.038) * s;
    const tail = lerp(a, b, Math.max(0, (u - 0.36) / 0.64) ** 2),
      head = b;
    if (m.kind === 'pulse') {
      const segments = Math.max(4, Math.min(16, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)));
      let last = tail;
      for (let i = 1; i <= segments; i++) {
        const q = lerp(tail, b, i / segments),
          j = i === segments ? 0 : (sample(m.id + Math.floor(m.age * 13), i) - 0.5) * s * 0.9;
        const tip: Pixel = [q[0] + j * 0.55, q[1] + j];
        this.band(last, tip, thick * 0.55 + 1, thick * 0.5, pal.shadow);
        this.band(last, tip, Math.max(0.8, thick * 0.26), 0.8, pal.light);
        if (i % 3 === 1 && u < 0.64) this.band(tip, [tip[0] + j, tip[1] - s * 0.55], 1.2, 0, pal.ink);
        last = tip;
      }
      return;
    }
    const tailW = thick * (0.16 + taper * 0.9);
    this.band(tail, head, tailW * 0.85, tailW * 0.55, pal.shadow);
    this.band(tail, head, tailW * 0.6, tailW * 0.35, pal.ink);
    this.band(lerp(tail, head, 0.04), head, Math.max(0.75, tailW * 0.22), 0.65, pal.light);
    // 由后往前退出的墨节在尾段分解，轮廓的明度保持稳定。
    for (let j = 0; j < (gun ? 3 : 7); j++) {
      const f = (j + 0.6) / 7,
        at = lerp(a, b, f);
      if (u > 0.4 && f < u * 0.8) continue;
      const len = gun ? 0.025 : 0.048;
      this.band(at, lerp(a, b, Math.min(1, f + len)), tailW * 0.79, 0, pal.light);
    }
    if (u < 0.56) {
      this.halo(a, (gun ? 1 : 1.8) * s * taper, pal.ink);
      const end = lerp(a, b, Math.min(0.77, (s * 1.35) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)));
      this.band(a, end, Math.max(2, thick) * 1.1, 0, pal.light);
      this.snap(a, Math.max(2, (gun ? 0.44 : 0.66) * s * taper), pal, 0.18);
    }
    if (m.kind === 'anchor')
      for (let i = 1; i < 9; i++) {
        const q = lerp(tail, head, i / 9);
        this.chip(q, s * 0.17, 1.5, pal);
      }
    if (m.power >= 6) {
      for (let j = 0; j < 5; j++) {
        const q = lerp(tail, head, (j + 0.4) / 5);
        this.chip([q[0], q[1] - s * 0.46 * (0.4 + u)], s * 0.37 * taper, -0.8, pal);
      }
    }
  }
  /** 三片开合的镜叶先吸入墨粒，再压成白芯；炮身中的光包随后追上前锋。 */
  private cannon(m: Mark, pal: Palette, u: number, s: number): void {
    const origin = this.project(m.a, 1.15),
      end = this.project(m.b, 1.15);
    const dx = end[0] - origin[0],
      dy = end[1] - origin[1],
      length = Math.hypot(dx, dy) || 1,
      nx = -dy / length,
      ny = dx / length;
    if (m.kind === 'lens') {
      const collapse = Math.max(0, (u - 0.67) / 0.33),
        spread = (0.64 + u * 0.7) * (1 - collapse * 0.75);
      for (let k = 0; k < 3; k++) {
        let prev: Pixel | undefined;
        for (let j = 0; j <= 10; j++) {
          const angle = (k * TAU) / 3 + j * 0.17 + u * u * 2.2,
            ex = Math.cos(angle) * s * spread,
            ey = Math.sin(angle) * s * spread * 0.65;
          const p: Pixel = [origin[0] + ex, origin[1] + ey - 0.23 * ex];
          if (prev) this.band(prev, p, 1.5, 0.8, k % 2 ? pal.ink : pal.light);
          prev = p;
        }
      }
      this.gather(m, pal, u, s * (1.4 - u * 0.3));
      this.halo(origin, (0.45 + u * 0.6) * s, pal.ink);
      this.snap(origin, s * (0.15 + u * 0.38) * (1 - 0.55 * collapse), pal, -0.5);
      return;
    }
    const head = focusFront(m.age),
      tail = Math.max(0, (u - 0.58) / 0.42) ** 2;
    const width = (m.r + 0.1) * s * (1 + 0.45 * Math.max(0, 1 - Math.abs(m.age - 0.15) * 12));
    const at = (f: number, t: number): Pixel => [origin[0] + dx * f + nx * t, origin[1] + dy * f + ny * t];
    const fill = (f: number, v: number, w: number, z: number, col: string) => {
      this.face([at(f, -w), at(v, -z), at(v, z), at(f, w)], col);
    };
    for (let j = 0; j < 23; j++) {
      const f = Math.max(tail, j / 23),
        v = Math.min(head, (j + 1) / 23);
      if (v <= f) continue;
      const wave = (x: number) =>
        width *
        (0.56 + 0.4 * Math.max(0, Math.cos((x - u * 2.8) * 11)) ** 3) *
        Math.min(1, (head - x) * 11 + 0.12);
      const w = wave(f),
        z = wave(v);
      fill(f, v, w * 1.58, z * 1.58, pal.shadow);
      fill(f, v, w, z, pal.ink);
      fill(f, v, w * 0.37, z * 0.37, pal.light);
    }
    for (let i = 0; i < 3; i++) {
      const f = u * 2.5 - i * 0.32;
      if (f <= tail || f >= head) continue;
      const c = at(f, 0);
      this.halo(c, width * 1.65, pal.ink);
      this.band(at(f - 0.018, 0), at(f + 0.018, 0), width * 0.4, width * 0.24, WHITE);
    }
    const tip = at(head, 0);
    this.snap(tip, width * (u < 0.32 ? 1.6 : 0.58) * (1 - u), pal, -0.65);
    if (tail < 0.01) this.halo(origin, s * (1.27 - u), pal.ink);
  }
  /** 按照真实出刀角度铺一条外亮内暗的弧面，留下递减的第二道刃光。 */
  private sweep(m: Mark, pal: Palette, u: number): void {
    const yaw = Math.atan2(m.b.z - m.a.z, m.b.x - m.a.x),
      age = m.age;
    const current = bladeAngle(age),
      early = age < BLADE_WINDUP;
    const first = early ? current - 0.08 : Math.max(-1.28, bladeAngle(Math.max(0, age - 0.13)) - 0.1);
    const alpha = age > 0.265 ? Math.max(0, 1 - (age - 0.265) / 0.105) : 1;
    const extent = early ? 0.76 + (0.24 * age) / BLADE_WINDUP : 1;
    for (let j = 0; j < 16; j++) {
      const t0 = j / 16,
        t1 = (j + 1) / 16;
      const pt = (f: number, r: number, h: number) =>
        this.project(radial(m.a, m.r * r * extent, yaw + first + (current - first) * f), h);
      const thick = alpha * (0.09 + 0.46 * t1);
      this.face(
        [pt(t0, 1, 0.8), pt(t1, 1, 0.8), pt(t1, 1 - thick, 0.63), pt(t0, 1 - thick, 0.63)],
        pal.shadow,
      );
      this.face(
        [pt(t0, 1, 0.8), pt(t1, 1, 0.8), pt(t1, 1 - thick * 0.62, 0.75), pt(t0, 1 - thick * 0.62, 0.75)],
        pal.ink,
      );
      this.band(pt(t0, 1, 0.8), pt(t1, 1, 0.8), 1, 1, pal.light);
      if (j > 8) this.band(pt(t0, 0.7, 0.46), pt(t1, 0.7, 0.46), 1, 0.7, pal.ink);
    }
    if (!early && u < 0.75)
      this.snap(this.project(radial(m.a, m.r, yaw + current), 0.8), this.scale(m.a) * 0.36, pal, current);
  }
  /** 逐日沿位移线压出弯曲的日刃，收势时留下断开的墨尾。 */
  private sunCut(m: Mark, pal: Palette, u: number, s: number): void {
    const a = this.project(m.a, 0.65),
      b = this.project(m.b, 0.75),
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l,
      ny = dx / l,
      top = s * (m.power >= 6 ? 1.65 : 0.85),
      start = Math.max(0, (u - 0.34) / 0.66);
    for (let j = 0; j < 20; j++) {
      const f = j / 20,
        q = (j + 1) / 20;
      if (q < start) continue;
      const edge = (v: number, inner: number): Pixel => {
        const k = Math.sin(v * Math.PI),
          mid = lerp(a, b, v),
          off = k * top * (inner ? -0.36 : 1);
        return [mid[0] + nx * off, mid[1] + ny * off];
      };
      this.face([edge(f, 0), edge(q, 0), edge(q, 1), edge(f, 1)], j % 5 ? pal.ink : pal.shadow);
      this.band(edge(f, 0), edge(q, 0), 1.25, 1, pal.light);
      if (j % 3 === 1)
        this.band(edge(q, 1), [edge(q, 1)[0] - nx * s * 0.5, edge(q, 1)[1] - ny * s * 0.5], 1, 0, pal.shadow);
    }
  }
  /** 地面波锋扫到碎块才将其弹起，各块按重力回落并投出单独阴影。 */
  private ground(m: Mark, pal: Palette, u: number, s: number): void {
    const isWave = m.kind === 'wavefront',
      water = m.kind === 'ice',
      r = isWave ? waveDistance(m.r, m.age, m.life) : m.r;
    const sides = water ? 32 : 44,
      front = Math.max(0.08, r),
      fall = Math.max(0, 1 - u);
    const at = (a: number, radius: number, y: number) => this.project(radial(m.a, radius, a), y);
    for (let j = 0; j < sides; j++) {
      const a = (j * TAU) / sides,
        b = ((j + 1) * TAU) / sides,
        chip = sample(m.id, j);
      if (u > 0.67 && chip < (u - 0.67) * 2.5) continue;
      const crest = water
        ? (0.38 + 0.8 * chip) * Math.sin(Math.PI * Math.min(1, u * 1.3)) * (m.power >= 5 ? 2 : 1)
        : (0.14 + chip * 0.25) * fall;
      const inner = Math.max(0, front - (water ? 0.68 : 0.45) * (0.4 + fall));
      this.face(
        [at(a, inner, 0.04), at(b, inner, 0.04), at(b, front, crest), at(a, front, crest)],
        j % 4 ? pal.ink : pal.shadow,
      );
      this.band(at(a, front, crest), at(b, front, crest), water ? 1.4 : 0.85, 1, pal.light);
      if (water && j % 2 === 0)
        this.chip(at(a, front + 0.12, crest + 0.37 * fall), s * 0.21 * fall, -0.78, pal);
      if (!water && j % 4 === 0)
        this.band(
          at(a, front - 0.14, 0.04),
          at(a, Math.max(0.04, inner - 0.48 * fall), 0.04),
          1.3,
          0,
          pal.shadow,
        );
    }
    const debris = m.power >= 5 ? 15 : 8;
    for (let i = 0; i < debris; i++) {
      const offset = sample(m.id, i + 41),
        a = sample(m.id, i + 91) * TAU,
        age = Math.max(0, u - offset * 0.24),
        flight = Math.max(0, 4 * age * (0.89 - age));
      const pos = radial(m.a, Math.max(0.15, r * (0.75 + 0.18 * offset) + age * 0.52), a),
        foot = this.project(pos, 0.04);
      this.band([foot[0] - 2, foot[1]], [foot[0] + 2, foot[1]], 1, 1, BLACK);
      this.chip(
        this.project(pos, 0.07 + flight * (0.38 + offset)),
        s * (0.13 + offset * 0.13) * (1 - u * 0.78),
        a + age * 3,
        water ? pal : { shadow: BLACK, ink: STONE, light: pal.ink },
      );
    }
  }
  /** 沿来袭方向送出冲击片，首拍白芯、次拍碎甲、终拍下坠。 */
  private impact(m: Mark, pal: Palette, u: number, s: number): void {
    const dead = m.kind === 'remnant',
      exec = m.kind === 'flash',
      r = m.r;
    const dir = Math.atan2(m.b.z - m.a.z, m.b.x - m.a.x);
    const center = this.project(m.a, 0.85);
    if (!dead && u < 0.35) {
      const size = s * (exec ? 2.25 : 1.1) * r * (1 - u * 1.8);
      this.halo(center, size * 1.5, pal.ink);
      this.snap(center, size, pal, -0.62);
    }
    const n = exec ? 16 : dead ? 11 : 7;
    for (let j = 0; j < n; j++) {
      const h = sample(m.id, j),
        angle = dir + (dead || exec ? TAU * h : (h - 0.5) * 2.9);
      const travel = (1 - (1 - u) ** 2) * (dead ? 2.25 : 1.58) * (0.35 + sample(m.id, j + 19)) * r;
      const point = radial(m.a, travel, angle),
        height = Math.max(0.055, (dead ? 0.75 : 1.06) * (1 - u) + 4 * u * (0.85 - u) * (0.6 + h));
      const q = this.project(point, height);
      if (dead) {
        const f = this.project(point, 0.04);
        this.band(f, [f[0] + 3, f[1]], 1.2, 0.7, BLACK);
      }
      this.chip(q, s * (dead ? 0.25 : exec ? 0.34 : 0.19) * (1 - u * 0.72), angle + u * 3, pal);
    }
    if (exec) {
      const top = this.project(m.a, 1.2 + 4.8 * Math.sin(Math.PI * u));
      this.band(top, center, s * 0.05, s * 0.47 * (1 - u), pal.ink);
      this.band(top, center, 0.6, 1, pal.light);
    }
  }
  /** 起手吸入短线，于发力前压缩成一个亮点。 */
  private gather(m: Mark, pal: Palette, u: number, s: number): void {
    const p = this.project(m.a, 1.05),
      r = (1 - u * 0.86) * s * 1.22;
    for (let j = 0; j < 7; j++) {
      const a = (j * TAU) / 7 + u * 0.64,
        x = Math.cos(a),
        y = Math.sin(a) * 0.72;
      this.band([p[0] + x * r * 1.38, p[1] + y * r * 1.38], [p[0] + x * r, p[1] + y * r], 0.7, 1, pal.ink);
    }
    this.chip(p, s * (0.16 + 0.2 * Math.sin(Math.PI * u)), u * 0.75, pal);
  }
  /** 锤印以等轴钢块、熔缝和铆钉组成，最后一拍的下降位置就是判定落点。 */
  private anvil(q: Pixel, size: number, pal: Palette): void {
    const p = (x: number, y: number): Pixel => [q[0] + x * size, q[1] + y * size];
    this.face([p(-1, -0.55), p(0.12, -0.94), p(1, -0.48), p(0.04, -0.1)], pal.light);
    this.face([p(-1, -0.55), p(0.04, -0.1), p(0.04, 0.62), p(-0.94, 0.24)], pal.shadow);
    this.face([p(0.04, -0.1), p(1, -0.48), p(0.92, 0.24), p(0.04, 0.62)], pal.ink);
    this.face(
      [p(-0.53, 0.42), p(0.02, 0.68), p(0.58, 0.42), p(0.47, 0.68), p(0.02, 0.91), p(-0.48, 0.68)],
      BLACK,
    );
    for (let j = 0; j < 3; j++) {
      const x = -0.74 + j * 0.25;
      this.band(p(x, -0.31 + j * 0.09), p(x, 0.02 + j * 0.09), size * 0.045, size * 0.045, pal.ink);
      this.band(p(0.21 + j * 0.23, 0.17 - j * 0.09), p(0.24 + j * 0.23, 0.32 - j * 0.09), 1, 1, pal.light);
    }
  }
  /** 六位主神各自的场内器物，按投影落在施术人或已标记的目标上。 */
  private ritual(m: Mark, pal: Palette, u: number, s: number): void {
    const forge = m.kind === 'drop',
      center = m.a,
      active = forge ? 1 : Math.min(1, u / 0.11, (1 - u) / 0.2);
    const earth = this.project(center, 0.05),
      height = forge ? 0.42 + 4.9 * (1 - u * u * u) : 1.65 + Math.sin(Math.PI * u) * 0.85;
    const q = this.project(center, height),
      size = s * (forge ? 1.8 : 2.35) * Math.max(0.03, active);
    const p = (x: number, y: number): Pixel => [q[0] + x * size, q[1] + y * size];
    const poly = (coords: readonly Pixel[], color: string) =>
      this.face(
        coords.map(([x, y]) => p(x, y)),
        color,
      );
    const line = (a: Pixel, b: Pixel, w: number, color: string) =>
      this.band(p(...a), p(...b), Math.max(0.65, w * size), Math.max(0.5, w * size * 0.6), color);
    this.halo(q, size * 1.38, pal.ink);
    if (forge) {
      this.anvil(q, size, pal);
      for (const x of [-0.7, 0, 0.7]) line([x, -0.6], [x, -1.6 - u * 0.9], 0.025, pal.light);
      this.face(
        [
          [earth[0] - size * 0.7, earth[1]],
          [earth[0], earth[1] - size * 0.2],
          [earth[0] + size * 0.7, earth[1]],
          [earth[0], earth[1] + size * 0.2],
        ],
        pal.shadow,
      );
      return;
    }
    switch (m.god) {
      case 0: {
        // 三瓣晶棱翻转闭合，折面各吃一种印色。
        for (let j = 0; j < 3; j++) {
          const ang = -Math.PI / 2 + (j * TAU) / 3 + u * 0.37,
            dx = Math.cos(ang),
            dy = Math.sin(ang);
          const v = (t: number, w: number): Pixel => [dx * t - dy * w, dy * t + dx * w];
          const tip = v(1.05 + 0.16 * Math.sin(u * Math.PI), 0),
            left = v(0.47, -0.27),
            right = v(0.63, 0.34),
            root = v(0.1, 0);
          poly([tip, right, root, left], pal.shadow);
          poly([tip, left, root], pal.ink);
          poly([tip, v(0.67, -0.1), left], pal.light);
          line(root, right, 0.018, pal.ink);
        }
        this.snap(q, size * 0.24, pal);
        break;
      }
      case 1: {
        const pts: Pixel[] = [];
        for (let j = 0; j < 37; j++) {
          const a = (j * TAU) / 36;
          pts.push(p(Math.cos(a), Math.sin(a) * 0.88));
        }
        this.face(pts, pal.ink);
        const center: Pixel[] = [];
        for (let j = 0; j <= 36; j++) {
          const a = (j * TAU) / 36;
          center.push(p(0.16 + Math.cos(a) * 0.79, -0.08 + Math.sin(a) * 0.73));
        }
        this.face(center, BLACK);
        for (let j = 0; j < 15; j++) {
          const a = (j * TAU) / 15 + u * 0.35,
            c = Math.cos(a),
            d = Math.sin(a);
          line([c * 1.05, d * 0.94], [c * 1.25 - d * 0.16, d * 1.12 + c * 0.16], 0.034, pal.light);
        }
        for (let j = 0; j < 3; j++) line([-0.44 + j * 0.27, 0.91], [-0.93 + j * 0.2, 1.34], 0.045, pal.ink);
        break;
      }
      case 2: {
        // 铸铜井钟的吊钮、合模纹、铭钉和独立摆锤。
        poly(
          [
            [-0.7, 0.39],
            [-0.49, 0.1],
            [-0.42, -0.53],
            [-0.25, -0.76],
            [0.16, -0.82],
            [0.45, -0.61],
            [0.54, 0.09],
            [0.75, 0.42],
            [0.64, 0.59],
            [-0.57, 0.62],
          ],
          BLACK,
        );
        poly(
          [
            [-0.63, 0.39],
            [-0.41, 0.04],
            [-0.35, -0.52],
            [-0.22, -0.69],
            [0.12, -0.72],
            [0.37, -0.52],
            [0.47, 0.11],
            [0.66, 0.42],
            [0.43, 0.51],
            [-0.43, 0.54],
          ],
          pal.ink,
        );
        poly(
          [
            [-0.35, -0.48],
            [-0.18, -0.63],
            [-0.23, 0.12],
            [-0.45, 0.33],
          ],
          pal.light,
        );
        poly(
          [
            [0.08, -0.69],
            [0.34, -0.49],
            [0.44, 0.09],
            [0.63, 0.41],
            [0.16, 0.34],
          ],
          pal.shadow,
        );
        line([-0.63, 0.38], [0.63, 0.39], 0.055, pal.light);
        line([-0.41, -0.34], [0.4, -0.35], 0.035, pal.shadow);
        for (let row = 0; row < 2; row++)
          for (let j = 0; j < 3; j++)
            this.chip(p(-0.23 + j * 0.19, -0.15 + row * 0.22), size * 0.047, 0.45, {
              ...pal,
              ink: pal.shadow,
            });
        line([-0.14, -0.73], [-0.13, -0.98], 0.054, pal.light);
        line([-0.13, -0.98], [0.12, -0.98], 0.05, pal.light);
        line([0.12, -0.98], [0.13, -0.72], 0.053, pal.ink);
        const dx = 0.3 * Math.sin(u * Math.PI * 6);
        line([0, 0.51], [dx, 0.78], 0.04, pal.light);
        this.chip(p(dx, 0.8), size * 0.13, 0.45, pal);
        break;
      }
      case 3: {
        for (let j = 0; j < 3; j++) {
          const a = (j * TAU) / 3 - Math.PI / 2 + 0.22 * Math.sin(u * Math.PI);
          const c = Math.cos(a),
            d = Math.sin(a),
            v = (t: number, w: number): Pixel => [c * t - d * w, d * t + c * w];
          poly(
            [v(0.14, -0.08), v(1.14, -0.19), v(0.93, 0.2), v(0.58, 0.38), v(0.76, 0.1), v(0.14, 0.1)],
            pal.ink,
          );
          poly([v(1.14, -0.19), v(0.93, 0.2), v(0.58, 0.38)], pal.light);
          line(v(0.17, -0.08), v(0.9, -0.16), 0.04, pal.shadow);
        }
        this.chip(q, size * 0.25, 0.7, pal);
        break;
      }
      case 4: {
        // 压力炉的两个钳口朝准星咬合，实际落锤另从目标上方降下。
        for (const side of [-1, 1]) {
          const gap = (0.15 + 0.16 * (1 - u)) * side;
          poly(
            [
              [gap + side * 0.06, -0.63],
              [gap + side * 0.7, -0.85],
              [gap + side * 0.57, -0.25],
              [gap + side * 0.19, 0.05],
              [gap + side * 0.57, 0.61],
              [gap + side * 0.29, 0.72],
              [gap + side * 0.02, 0.27],
            ],
            pal.ink,
          );
          line([gap + side * 0.7, -0.85], [gap + side * 0.2, -0.26], 0.055, pal.light);
        }
        this.chip(q, size * 0.24, Math.PI / 2, pal);
        break;
      }
      case 5: {
        // 水浪剪影卷向内部并落下两道白沫，低阶潮池与此形状同源。
        poly(
          [
            [-1, 0.62],
            [-0.86, 0.19],
            [-0.61, 0.03],
            [-0.47, -0.52],
            [-0.17, -0.87],
            [0.38, -0.94],
            [0.79, -0.68],
            [0.89, -0.28],
            [0.52, -0.49],
            [0.24, -0.33],
            [0.22, -0.04],
            [0.64, 0.17],
            [0.92, 0.58],
            [0.48, 0.76],
            [-0.23, 0.58],
          ],
          pal.shadow,
        );
        poly(
          [
            [-0.97, 0.56],
            [-0.73, 0.22],
            [-0.52, 0.1],
            [-0.34, -0.45],
            [-0.13, -0.72],
            [0.37, -0.83],
            [0.64, -0.63],
            [0.24, -0.66],
            [-0.02, -0.34],
            [0.05, 0.04],
            [0.55, 0.34],
            [0.74, 0.51],
            [0.39, 0.53],
            [-0.21, 0.31],
          ],
          pal.ink,
        );
        poly(
          [
            [-0.5, -0.18],
            [-0.28, -0.65],
            [0.09, -0.9],
            [0.5, -0.87],
            [0.77, -0.63],
            [0.84, -0.36],
            [0.56, -0.57],
            [0.24, -0.57],
            [0.14, -0.39],
            [0.09, -0.6],
            [-0.17, -0.5],
          ],
          pal.light,
        );
        for (let i = 0; i < 5; i++)
          this.chip(p(-0.67 + i * 0.34, -0.8 - Math.sin(i + u * 5) * 0.19), size * 0.07, -0.9, pal);
        break;
      }
    }
  }
  /** 处理实体攻击图元，其余敌方警示与图签交由 HUD 原有印版。 */
  draw(m: Mark, quiet: boolean): boolean {
    if (m.kind === 'warn' || m.kind === 'seal') return false;
    const pal = m.god >= 0 ? PATRONS[m.god] : POWDER;
    const u = Math.max(0, Math.min(1, m.age / m.life)),
      s = this.scale(m.a),
      c = this.c;
    c.save();
    c.globalAlpha = quiet ? 0.83 : 1;
    switch (m.kind) {
      case 'lens':
      case 'lance':
        this.cannon(m, pal, u, s);
        break;
      case 'sweep':
        this.sweep(m, pal, u);
        break;
      case 'windup':
        this.gather(m, pal, u, s);
        break;
      case 'drop':
      case 'relic':
        this.ritual(m, pal, u, s);
        break;
      case 'hit':
      case 'flash':
      case 'remnant':
        this.impact(m, pal, u, s);
        break;
      case 'cut':
        this.sunCut(m, pal, u, s);
        break;
      case 'net':
        if (m.third) {
          const vertices = [m.a, m.b, m.third].map((p) => this.project(p, 0.12));
          c.globalAlpha = (quiet ? 0.19 : 0.36) * (1 - u);
          this.face(vertices, pal.ink);
          c.globalAlpha = 0.9 * (1 - u);
          for (let i = 0; i < 3; i++) {
            const a = vertices[i],
              b = vertices[(i + 1) % 3],
              back = vertices[(i + 2) % 3];
            for (const j of [0.25, 0.5, 0.75]) this.band(lerp(a, b, j), lerp(a, back, j), 1, 0.6, pal.light);
            this.chip(this.project([m.a, m.b, m.third][i], 1.55 - 1.2 * u), s * 0.7, 1.7, pal);
          }
        }
        break;
      case 'beam':
        this.ray(m, pal, u, s);
        break;
      case 'pulse':
      case 'anchor':
        if (m.a.x !== m.b.x || m.a.z !== m.b.z) {
          this.ray(m, pal, u, s);
          break;
        }
        this.ground(m, pal, u, s);
        if (m.kind === 'anchor')
          this.chip(this.project(m.a, 0.25 + 2 * (1 - u) ** 4), s * 0.75 * (1 - u), 1.8, pal);
        break;
      case 'ember':
        this.ground(m, pal, u, s);
        this.impact({ ...m, kind: 'hit', b: radial(m.a, 1, 1.1) }, pal, u, s * 0.75);
        break;
      default:
        this.ground(m, pal, u, s);
        break;
    }
    c.restore();
    return true;
  }
}
