import { paintBoss } from '../threats/bossPrint';
import { RouteInk } from './routeInk';
import { AttackPrint } from './attackPrint';
import { printPlate } from './plates';
import { IsometricCamera, Vector3 } from '../native';
import { PATRONS } from './pool';
import { type Point, Trial } from './simulation';

type Pixel = readonly [number, number];
const TAU = Math.PI * 2;
/** 在低分辨率透明画布上合成丝印状法术。世界中的作用范围由实战相机逐点投影。 */
export class Ink {
  private readonly projectScratch = new Vector3();
  private readonly routes: RouteInk;
  private readonly attacks: AttackPrint;
  private readonly c: CanvasRenderingContext2D;
  private readonly seals = new Map<number, HTMLCanvasElement>();
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: IsometricCamera,
  ) {
    this.c = canvas.getContext('2d')!;
    this.routes = new RouteInk(this.c, (p, y) => this.at(p, y));
    this.attacks = new AttackPrint(this.c, (p, y) => this.at(p, y));
  }
  /** 以固定像素网格叠印，放大时保留阶梯轮廓。 */
  resize(): void {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight,
      scale = Math.max(1.6, w / 660);
    this.canvas.width = Math.round(w / scale);
    this.canvas.height = Math.round(h / scale);
  }
  /** 使用世界位置投影到像素版面。 */
  private at(p: Point, y = 0): Pixel {
    const v = this.projectScratch
      .set(p.x, y, p.z)
      .applyMatrix4(this.camera.matrixWorldInverse)
      .applyMatrix4(this.camera.projectionMatrix);
    return [
      Math.round(((v.x + 1) * this.canvas.width) / 2),
      Math.round(((1 - v.y) * this.canvas.height) / 2),
    ];
  }
  /** 整数像素线，按版面距离控制点划。 */
  private line(a: Pixel, b: Pixel, col: string, n = 1, dash = 0): void {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      steps = Math.max(1, Math.abs(dx), Math.abs(dy));
    this.c.fillStyle = col;
    for (let i = 0; i <= steps; i++) {
      if (dash && Math.floor(i / dash) % 2) continue;
      this.c.fillRect(Math.round(a[0] + (dx * i) / steps), Math.round(a[1] + (dy * i) / steps), n, n);
    }
  }
  /** 构造地面像素环，包含实体几何的等轴缩短。 */
  private ring(p: Point, r: number, col: string, n = 1, seg = 48, shift = 0, broken = false): void {
    let last: Pixel | null = null;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * TAU + shift,
        b = this.at({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }, 0.07);
      if (last && (!broken || j % 4 !== 0)) this.line(last, b, col, n);
      last = b;
    }
  }
  /** 填充手绘轮廓，逐层加内缘，避免连续透明径向模糊。 */
  private polygon(points: Pixel[], col: string): void {
    const c = this.c;
    c.fillStyle = col;
    c.beginPath();
    for (const [i, p] of points.entries()) i ? c.lineTo(...p) : c.moveTo(...p);
    c.closePath();
    c.fill();
  }
  /** 六种终阶在画面边缘展开不同的剪影板，中央仍能看到主角和预警。 */
  private overprint(g: Trial, t: number, quiet: boolean): void {
    const c = this.c,
      w = this.canvas.width,
      h = this.canvas.height,
      p = PATRONS[g.god],
      ease = Math.max(0, Math.sin(Math.min(1, t / 1.33) * Math.PI));
    c.save();
    c.globalAlpha = ease * (quiet ? 0.21 : 0.5);
    c.fillStyle = '#07141e';
    c.fillRect(0, 0, w, h);
    c.globalAlpha = ease * (quiet ? 0.13 : 0.33);
    const mid: Pixel = [w * 0.5, h * 0.49],
      tick = Math.floor(t * 13);
    switch (g.god) {
      case 0:
        for (let j = 0; j < 20; j++) {
          const a = (j * TAU) / 20 + 0.16,
            x = mid[0] + Math.cos(a) * w * 0.55,
            y = mid[1] + Math.sin(a) * h * 0.6;
          const tip: Pixel = [
            mid[0] + (x - mid[0]) * (0.71 - 0.14 * ease),
            mid[1] + (y - mid[1]) * (0.71 - 0.14 * ease),
          ];
          this.polygon([[x - 13, y - 5], [x + 15, y + 8], tip], j % 2 ? p.shadow : p.ink);
          this.line([x - 13, y - 5], tip, p.light);
        }
        break;
      case 1: {
        const x = w * 0.77,
          y = h * 0.27,
          r = (0.065 + 0.025 * ease) * w;
        for (let j = 0; j < 32; j++) {
          const a = (j * TAU) / 32 - t * 0.14;
          this.line(
            [x + Math.cos(a) * r, y + Math.sin(a) * r],
            [x + Math.cos(a) * r * (j % 2 ? 1.15 : 1.42), y + Math.sin(a) * r * (j % 2 ? 1.15 : 1.42)],
            p.ink,
            2,
          );
        }
        for (let j = -r; j <= r; j++) {
          const xx = Math.sqrt(r * r - j * j);
          c.fillStyle = j % 3 ? p.shadow : p.ink;
          c.fillRect(x - xx, y + j, xx * 2, 1);
        }
        c.fillStyle = '#111825';
        c.beginPath();
        c.arc(x + r * 0.24, y - r * 0.06, r * 0.91, 0, TAU);
        c.fill();
        break;
      }
      case 2:
        for (let j = 0; j < 4; j++) {
          const m = (1 - ease) * 10 + j * 5 + 3;
          this.line([m, h * 0.77], [m, h * 0.32], p.ink, 2);
          this.line([m, h * 0.32], [w * 0.15, h * 0.08 + m], p.ink, 2);
          this.line([w - m, h * 0.77], [w - m, h * 0.32], p.ink, 2);
          this.line([w - m, h * 0.32], [w * 0.85, h * 0.08 + m], p.ink, 2);
        }
        for (let i = 0; i < w; i += 9) {
          const dy = Math.sin(i * 0.026 - t * 9) * h * 0.026 * ease;
          c.fillStyle = p.light;
          c.fillRect(i, h * 0.87 + dy, 4, 2);
        }
        break;
      case 3: {
        let last: Pixel | null = null;
        for (let i = 0; i < 10; i++) {
          const a = (i * TAU) / 10 - 0.2,
            point: Pixel = [mid[0] + Math.cos(a) * w * 0.53, mid[1] + Math.sin(a) * h * 0.47];
          if (last) this.line(last, point, p.ink, 1, 4);
          last = point;
          this.line([point[0] - 4, point[1]], [point[0] + 4, point[1]], p.light, 2);
          this.line([point[0], point[1] - 4], [point[0], point[1] + 4], p.light, 2);
          if (i % 3 === 0)
            this.line(point, [mid[0] + Math.sin(a) * w * 0.26, mid[1] - Math.cos(a) * h * 0.32], p.shadow);
        }
        break;
      }
      case 4:
        for (const s of [-1, 1]) {
          const x = s < 0 ? 0 : w;
          for (let i = 0; i < 10; i++) {
            const y = (i * h) / 10,
              deep = (6 + ((i * 17) % 31)) * ease;
            this.polygon(
              [
                [x, y],
                [x - s * (deep + 7), y],
                [x - s * deep, y + 8],
                [x - s * 4, y + 13],
              ],
              i % 3 ? p.shadow : p.ink,
            );
          }
          for (let i = 0; i < 8; i++)
            this.line([x, ySafe((i * h) / 8)], [x - s * (w * 0.18 * ease), (i * h) / 8 - 9], p.ink, 1, 3);
        }
        break;
      case 5:
        for (let j = 0; j < 6; j++) {
          let last: Pixel | null = null;
          for (let x = -4; x < w; x += 4) {
            const pnt: Pixel = [
              x,
              h * (0.76 + j * 0.048) + Math.sin(x * 0.036 - t * 4 + j * 0.46) * h * 0.052 * ease,
            ];
            if (last) this.line(last, pnt, j % 2 ? p.shadow : p.ink, 2, j % 3 ? 0 : 3);
            last = pnt;
          }
        }
        break;
    }
    if (!quiet)
      for (let j = 0; j < 34; j++) {
        const edge = j % 2 ? w : 0,
          advance = ((t * (45 + (j % 5) * 13) + j * 7) % 89) / 89,
          xx = edge + (j % 2 ? -1 : 1) * advance * w * 0.21;
        const yy = ((j * 53) % Math.max(1, h)) - advance * 9;
        c.fillStyle = j % 4 ? p.ink : p.light;
        c.fillRect(Math.round(xx), Math.round(yy), (j % 5) + 1, 1 + (j % 2));
      }
    // 印刷滚筒的齿孔只在处决过场进纸时出现。
    c.globalAlpha = ease * 0.85;
    for (let x = 8; x < w; x += 13) {
      c.fillStyle = (x + tick) % 3 ? p.ink : p.light;
      c.fillRect(x, 4, 5, 2);
      c.fillRect(x, h - 6, 5, 2);
    }
    c.restore();
  }
  /** 同一个接触事件按品阶增加内芯、拖痕、回纹与散落像素。 */
  draw(g: Trial, quiet: boolean): void {
    const c = this.c,
      w = this.canvas.width,
      h = this.canvas.height;
    c.clearRect(0, 0, w, h);
    const finale = g.clock - g.finale;
    if (finale >= 0 && finale < 1.33) this.overprint(g, finale, quiet);
    const p = PATRONS[g.god];
    if (g.god === 5) for (const pool of g.pools) this.ring(pool, 1.1, p.ink, 1, 12, 0.12, true);
    if (g.god === 3)
      for (const a of g.anchors) {
        this.ring(a, 0.36, p.ink, 1, 4);
        this.line(this.at(a), this.at(a, 1.1), p.light, 1, 2);
      }
    if (g.mirror && g.mirrorUntil > g.clock) {
      const [x, y] = this.at(g.mirror, 0.65);
      this.polygon(
        [
          [x - 5, y + 7],
          [x - 4, y - 5],
          [x + 4, y - 10],
          [x + 5, y + 2],
        ],
        p.shadow,
      );
      this.line([x - 4, y - 5], [x + 4, y - 10], p.light, 2);
    }
    for (const m of g.marks) {
      if (this.attacks.draw(m, quiet)) {
        if (
          m.letter !== undefined &&
          !['hit', 'flash', 'remnant', 'windup', 'lens', 'relic'].includes(m.kind)
        )
          this.routes.draw(m, quiet);
        continue;
      }
      const u = m.age / m.life,
        cl = m.god < 0 ? (m.god === -2 ? '#f6a46b' : '#eee0a5') : PATRONS[m.god].ink;
      c.globalAlpha = Math.max(0.14, 1 - u * 0.86);
      if (m.kind === 'seal') {
        let glyph = this.seals.get(m.god);
        if (!glyph) {
          glyph = document.createElement('canvas');
          glyph.width = 40;
          glyph.height = 40;
          printPlate(glyph, m.god, 3, false);
          this.seals.set(m.god, glyph);
        }
        const [x, y] = this.at(m.a, 0.9 + u * 0.79),
          size = Math.round((10 + m.r * 3) * (1 + 0.3 * u));
        c.imageSmoothingEnabled = false;
        c.drawImage(glyph, x - size / 2, y - size, size, size);
        this.ring(m.a, 0.45 + u * 0.7, cl, 1, 4, u * 0.32);
      } else if (m.kind === 'warn') {
        this.ring(m.a, m.r, cl, 1, 32, 0, true);
      }
    }
    c.globalAlpha = 1;
    for (const f of g.foes) {
      const score = g.enemyScores.get(f.id);
      for (const frame of score?.frames ?? []) {
        const { beat, phase, fired } = frame;
        // 敌对预警最后印，合签和神临的满屏套色也盖不住边界。
        if (!fired) {
          if (beat.type === 'pool') this.ring(beat.end, beat.width, '#fa9b78', 1, 32, 0, true);
          else {
            const dx = beat.end.x - beat.start.x,
              dz = beat.end.z - beat.start.z,
              len = Math.hypot(dx, dz) || 1;
            for (const sign of [-1, 1]) {
              const x = (-dz / len) * beat.width * sign,
                z = (dx / len) * beat.width * sign;
              this.line(
                this.at({ x: beat.start.x + x, z: beat.start.z + z }, 0.07),
                this.at({ x: beat.end.x + x, z: beat.end.z + z }, 0.07),
                '#dc7e68',
                1,
                phase > 0.79 ? 2 : 4,
              );
            }
          }
        }
        paintBoss(
          frame.design,
          beat,
          phase,
          fired,
          0xfba16f,
          (a, b, color, width) => {
            this.line(
              this.at(a, a.y),
              this.at(b, b.y),
              '#' + color.toString(16).padStart(6, '0'),
              width > 0.085 ? 2 : 1,
            );
          },
          frame.emblem,
        );
        if (frame.head) {
          const [x, y] = this.at(frame.head, 0.48);
          this.line([x - 3, y], [x + 3, y], '#732f37', 3);
          this.line([x - 2, y], [x + 2, y], '#ffd3a2', 2);
          this.line([x, y - 2], [x, y + 2], '#fff1c7');
        }
      }
      const [x, y] = this.at(f, f.elite ? 3.6 : 1.9);
      if (f.hp < f.max || f.elite) {
        const ww = f.elite ? 32 : 16;
        c.fillStyle = '#18252a';
        c.fillRect(x - ww / 2 - 1, y - 1, ww + 2, 4);
        c.fillStyle = f.hp / f.max < 0.4 ? '#ed9067' : '#cbc599';
        c.fillRect(x - ww / 2, y, Math.ceil((ww * f.hp) / f.max), 2);
      }
      if (f.mark > 0) {
        c.fillStyle = '#f1a16e';
        c.fillRect(x - 2, y - 6, 4, 3);
      }
    }
    this.ring(g.position, 0.55, g.shield > 0 ? '#c9e7a0' : p.light, 1, 12, 0.1, true);
    if (g.aim) {
      const [x, y] = this.at(g.aim, 0.12);
      this.line([x - 6, y], [x - 2, y], p.light);
      this.line([x + 2, y], [x + 6, y], p.light);
      this.line([x, y - 4], [x, y - 2], p.light);
    }
  }
}
/** 对齐版面边缘的齿纹。 */
function ySafe(y: number): number {
  return Math.round(y);
}
