import type { Pattern } from './pool';
import { PATRONS } from './pool';
import type { Mark, Point } from './simulation';
import type { Pixel } from './attackPrint';

type Project = (p: Point, h?: number) => Pixel;
type Stroke = (p: Pixel, q: Pixel, w: number, color: string) => void;
const TAU = Math.PI * 2;
const PAIR_DURATION = [0.46, 0.35, 0.59, 0.6, 0.48, 0.76, 0.42, 0.63, 0.48, 0.73] as const;
export type Letter = Pattern | number;
/** 合签的显影时长与第二种材料有关，蒸汽上升比镜束消散得慢。 */
export function pairDuration(id: number): number {
  return PAIR_DURATION[id];
}

/** 用施术轨迹作局部坐标轴，表现实际攻击方式、品阶和副神材料。 */
export class RouteInk {
  /** 在战斗与签谱中复用实际相机的像素投影。 */
  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly project: Project,
  ) {}
  /** 在两端等宽或逐步收尖的局部色带。 */
  private ribbon(points: Pixel[], width: number, color: string, taper = false): void {
    const c = this.ctx;
    c.fillStyle = color;
    c.beginPath();
    const left: Pixel[] = [],
      right: Pixel[] = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        a = points[Math.max(0, i - 1)],
        b = points[Math.min(points.length - 1, i + 1)],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = Math.hypot(dx, dy) || 1;
      const w = width * (taper ? Math.sin((Math.PI * (i + 0.15)) / (points.length - 0.7)) : 1),
        nx = (-dy / len) * w,
        ny = (dx / len) * w;
      left.push([p[0] + nx, p[1] + ny]);
      right.push([p[0] - nx, p[1] - ny]);
    }
    for (const [i, p] of [...left, ...right.reverse()].entries()) {
      if (i) c.lineTo(Math.round(p[0]), Math.round(p[1]));
      else c.moveTo(Math.round(p[0]), Math.round(p[1]));
    }
    c.closePath();
    c.fill();
  }
  /** 按世界坐标铺设镜片、桩、缆、喷口；抬高的部件保留等轴缩短。 */
  draw(m: Mark, quiet: boolean): void {
    if (m.letter === undefined) return;
    const t = Math.min(1, m.age / m.life),
      v = 1 - (1 - t) ** 2,
      s = Math.max(3, Math.abs(this.project(m.a, 1)[1] - this.project(m.a)[1]));
    const level = Math.min(3, m.power),
      pal = PATRONS[m.god],
      ink = pal.ink,
      light = pal.light,
      dark = pal.shadow;
    const dx = m.b.x - m.a.x,
      dz = m.b.z - m.a.z,
      dist = Math.hypot(dx, dz),
      ax = dist > 0.01 ? dx / dist : 0,
      az = dist > 0.01 ? dz / dist : -1;
    const c = this.ctx;
    const p = (x: number, z: number, h: number = 0): Pixel =>
      this.project({ x: m.a.x + ax * x - az * z, z: m.a.z + az * x + ax * z }, h);
    const near = (h: number = 0) => p(0, 0, h),
      span = m.r,
      tip = dist;
    const w = s * (0.052 + 0.018 * level);
    const line: Stroke = (a, b, width, col) => this.ribbon([a, b], Math.max(0.58, width), col);
    const path = (fn: (u: number) => Pixel, n: number, width: number, col = ink, taper = true) =>
      this.ribbon(
        Array.from({ length: n + 1 }, (_, i) => fn(i / n)),
        Math.max(0.75, width),
        col,
        taper,
      );
    const diamond = (pt: Pixel, r: number, col = ink, tall = 1) => {
      const [x, y] = pt;
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x - r, y);
      c.lineTo(x, y - r * tall);
      c.lineTo(x + r, y);
      c.lineTo(x, y + r * tall);
      c.fill();
    };
    const ring = (x: number, z: number, r: number, h: number, n: number, col = ink) =>
      path((u) => p(x + r * Math.cos(u * TAU), z + r * Math.sin(u * TAU), h), n, w, col, false);
    const ticks = (n: number, fn: (i: number, f: number) => void) => {
      for (let i = 0; i < n; i++) fn(i, (i + 0.5) / n);
    };
    c.save();
    c.globalAlpha = (quiet ? 0.67 : 1) * Math.min(1, (1 - t) * 4);
    switch (m.letter) {
      case 'mirror':
        diamond(p(tip, 0, 0.93), s * (0.31 + 0.24 * (1 - v)), light, 1.8);
        line(p(tip, -0.48, 0.38), p(tip, 0.48, 1.48), w, dark);
        break;
      case 'pierce':
        ticks(2 + level, (_, f) => {
          const x = tip * f;
          path(
            (u) => p(x + (u - 0.5) * 0.36, Math.cos(u * TAU) * 0.25, 0.88 + Math.sin(u * TAU) * 0.45),
            9,
            w,
            light,
            false,
          );
        });
        break;
      case 'fan': {
        const x = tip * (0.55 + 0.44 * v);
        path((u) => p(x - 0.78 * (1 - u), 0.36 * Math.sin(Math.PI * u), 0.9), 7, w * 1.5);
        diamond(p(x, 0, 0.9), s * 0.23, light, 0.58);
        break;
      }
      case 'focus': {
        const x = tip * Math.min(1, (m.age / 0.15) ** 2);
        if (tip > 0.2)
          for (const k of [-1, 1]) line(p(x - 0.59, k * 0.26, 0.94), p(x, 0, 0.94), w * 0.92, light);
        break;
      }
      case 'graze':
        ticks(3, (_, f) => line(p(tip * f - 0.5, 0.5, 0.18), p(tip * f + 0.45, 0.3, 0.75), w * 1.4, light));
        break;
      case 'ghost':
        ticks(2 + level, (_, f) => {
          const x = tip * f;
          path(
            (u) =>
              p(
                x + 0.62 * Math.sin(u * Math.PI),
                0.15 * Math.cos(u * TAU),
                0.13 + 1.1 * Math.sin(u * Math.PI),
              ),
            12,
            w * 1.9,
            ink,
          );
          diamond(p(x + 0.34, 0, 1.04), s * 0.18, light);
        });
        break;
      case 'lunge': {
        const x = tip * (0.65 + 0.35 * v);
        for (const k of [-1, 1]) line(p(x - 0.94, k * 0.39, 0.72), p(x, 0, 0.94), w * 1.8, light);
        break;
      }
      case 'return':
        for (const k of [-1, 1])
          path(
            (u) => p(tip * u, 0.62 * k * Math.sin(u * Math.PI), 0.62 + 0.38 * u),
            12,
            w * (k < 0 ? 1 : 2),
            k < 0 ? light : ink,
          );
        break;
      case 'ward':
        ticks(4 + level, (_, f) => {
          const a = f * TAU,
            r = 1 + 0.25 * v,
            x = Math.cos(a) * r,
            z = Math.sin(a) * r;
          path((u) => p(x, z, 0.13 + u * 0.99), 4, w * 3.1, ink, false);
          diamond(p(x, z, 1.08), s * 0.15, light);
        });
        break;
      case 'store':
        ticks(2 + level, (i) =>
          ring(0, 0, 0.62 + i * 0.21, 0.34 + 0.4 * i - 0.22 * v, 12, i % 2 ? ink : light),
        );
        line(near(0.12), near(1.6 - v), w * 2, dark);
        break;
      case 'quake':
        ticks(8 + 2 * level, (_, f) => {
          const r = span * (0.25 + 0.72 * v),
            a = f * TAU;
          path(
            (u) =>
              p(Math.cos(a + u * 0.12) * r, Math.sin(a + u * 0.12) * r, 0.06 + 0.25 * Math.sin(u * Math.PI)),
            5,
            w * 1.8,
            light,
          );
        });
        break;
      case 'siphon':
        ticks(3 + level, (_, f) =>
          path(
            (u) => {
              const a = f * TAU + u * 2 + v,
                r = span * (1 - u) * (0.68 + 0.2 * (1 - v));
              return p(Math.cos(a) * r, Math.sin(a) * r, 0.09 + 0.96 * u);
            },
            15,
            w,
            light,
          ),
        );
        break;
      case 'pull':
        ticks(3 + level, (i, f) => {
          const x = tip * f;
          path(
            (u) => p(x + Math.sin(u * TAU) * 0.29, Math.cos(u * TAU) * 0.15, 0.72 + (i % 2) * 0.18),
            8,
            w,
            ink,
            false,
          );
        });
        for (const k of [-1, 1]) line(p(tip - 0.4, k * 0.28, 0.83), p(tip, 0, 0.71), w * 1.5, light);
        break;
      case 'exchange':
        for (const x of [0, tip])
          path(
            (u) => p(x, Math.cos(u * TAU) * 0.64, 0.85 + Math.sin(u * TAU) * 0.81),
            18,
            w * 1.6,
            x ? light : ink,
            false,
          );
        break;
      case 'wire':
        ticks(2 + level, (_, f) => {
          const x = tip * f;
          for (const k of [-1, 1]) line(p(x - 0.19, k * 0.17, 0.74), p(x + 0.15, 0, 0.81), w, light);
        });
        break;
      case 'anchor': {
        const y = 1.8 * (1 - v);
        line(near(y + 0.18), near(y + 1.49), w * 2.2, ink);
        for (const k of [-1, 1]) path((u) => p(0, k * u * 0.63, y + 0.19 + 0.39 * u * u), 7, w * 1.6, light);
        break;
      }
      case 'maul': {
        const r = span * 0.62;
        for (const k of [-1, 1])
          for (const j of [-1, 1])
            path((u) => p(k * r * u, j * r * Math.abs(Math.sin(u * 6)) * 0.29, 0.07), 7, w * 1.8, ink);
        diamond(near(0.27), s * 0.45, light, 0.44);
        break;
      }
      case 'relay':
        for (const k of [-1, 1])
          path((u) => p(tip * u, 0.46 * k * (1 - u), 0.56 + 0.36 * u), 6, w * 1.3, k < 0 ? ink : light);
        break;
      case 'salvo':
        ticks(3 + level, (i, f) => {
          const x = tip * f;
          line(
            p(x - 0.28, 0, 0.91 - (i % 2) * 0.16),
            p(x + 0.15, 0, 0.91 - (i % 2) * 0.16),
            w * 2.4,
            i % 2 ? ink : light,
          );
        });
        break;
      case 'heat':
        ticks(4 + level, (i, f) =>
          path(
            (u) => {
              const a = f * TAU + u * 0.52,
                r = span * (0.38 + 0.24 * u);
              return p(
                Math.cos(a) * r,
                Math.sin(a) * r,
                0.1 + (0.71 + (i % 3) * 0.23) * Math.sin(Math.PI * t) * u,
              );
            },
            7,
            w * 2.3,
            i % 2 ? ink : light,
          ),
        );
        break;
      case 'seed':
        ticks(3, (i, f) => {
          const a = f * TAU;
          path(
            (u) =>
              p(
                Math.cos(a) * u * 0.8,
                Math.sin(a) * u * 0.8,
                0.12 + Math.sin(u * Math.PI) * (0.68 + i * 0.13),
              ),
            9,
            w,
            light,
          );
        });
        break;
      case 'conduct':
        ticks(2 + level, (i, f) => {
          const x = tip * f,
            k = i % 2 ? 1 : -1;
          path(
            (u) => p(x + u * 0.59, k * 0.48 * Math.sin(u * 2.1), 0.94 + 0.27 * Math.sin(u * 7)),
            5,
            w,
            light,
          );
        });
        break;
      case 'frost':
        ticks(6, (_, f) => {
          const a = f * TAU,
            r = span * 0.8;
          path((u) => p(Math.cos(a) * r * u, Math.sin(a) * r * u, 0.09 + 0.54 * u * v), 5, w * 1.7, light);
          for (const k of [-1, 1])
            line(
              p(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0.18),
              p(Math.cos(a + k * 0.24) * r * 0.83, Math.sin(a + k * 0.24) * r * 0.83, 0.44),
              w,
              ink,
            );
        });
        break;
      case 'delta':
        for (const k of [-1, 1])
          path(
            (u) => p(tip * u, k * 0.32 * Math.sin(u * TAU - v), 0.14 + 0.15 * Math.sin(u * Math.PI)),
            13,
            w * 1.6,
            k < 0 ? light : ink,
          );
        break;
      case 0:
        for (const k of [-1, 1])
          path(
            (u) => p(tip * u, k * Math.sin(u * Math.PI) * 0.64, 0.78 + 0.24 * Math.sin(u * TAU)),
            12,
            w * 1.8,
            k < 0 ? light : ink,
          );
        break;
      case 1:
        ticks(5, (i, f) => {
          const x = tip * f;
          path(
            (u) => p(x + u * 0.56, (i % 2 ? 1 : -1) * u * 0.49, 0.76 + 0.26 * Math.sin(u * 9)),
            5,
            w,
            light,
          );
        });
        break;
      case 2:
        for (const k of [-1, 1])
          path(
            (u) => p(tip * u, 0.44 * k * Math.sin(u * Math.PI), 0.15 + 0.85 * Math.sin(u * Math.PI)),
            11,
            w * 1.8,
            light,
          );
        diamond(near(1.4), s * 0.3, ink, 1.6);
        break;
      case 3:
        ticks(4, (_, f) => {
          const a = f * TAU,
            x = Math.cos(a) * span * 0.65,
            z = Math.sin(a) * span * 0.65;
          line(p(x, z, 1.8 * (1 - v) + 0.25), p(x * 0.65, z * 0.65, 0.07), w * 1.7, light);
        });
        break;
      case 4:
        ticks(4, (_, f) => {
          const x = tip * f;
          for (const k of [-1, 1]) line(p(x + 0.24, 0, 0.75), p(x - 0.21, k * 0.28, 0.85), w * 1.7, ink);
        });
        break;
      case 5:
        ticks(3, (_, f) =>
          path(
            (u) =>
              p(0.6 * Math.cos(f * TAU + u * 3), 0.6 * Math.sin(f * TAU + u * 3), 0.08 + u * (0.6 + v * 1.6)),
            12,
            w * 2.45,
            light,
          ),
        );
        break;
      case 6: {
        const x = tip * v;
        diamond(p(x, 0, 1), s * 0.53, light);
        ticks(3, (i) =>
          path((u) => p(x - Math.min(tip, 1.6) * u, 0.2 * (i - 1) * u, 0.98 + 0.45 * u * u), 7, w, ink),
        );
        break;
      }
      case 7:
        for (const k of [-1, 1])
          path(
            (u) =>
              p(
                Math.cos(u * TAU) * span * 0.71,
                Math.sin(u * TAU) * span * 0.71,
                0.16 + k * 0.22 * Math.sin(u * TAU * 2),
              ),
            16,
            w,
            k < 0 ? ink : light,
            false,
          );
        break;
      case 8:
        diamond(p(tip * 0.76, 0, 0.85), s * 0.35, light);
        line(p(tip * 0.76, -0.4, 0.85), p(tip * 0.76, 0.4, 0.85), w, ink);
        break;
      case 9:
        for (const k of [-1, 1])
          path(
            (u) => p(Math.sin(u * TAU) * (0.48 - 0.2 * u) * k, Math.cos(u * TAU) * 0.35, 0.13 + u * 1.35),
            17,
            w,
            light,
          );
        diamond(near(1.42), s * 0.23, ink, 1.4);
        break;
    }
    // 二阶长出所属神明的材料结构，三阶再叠一版亮芯；沿实际轨迹分布。
    if (typeof m.letter === 'string' && level >= 2 && m.god >= 0) {
      const tiers = level === 3 ? 3 : 1;
      for (let j = 0; j < tiers; j++) {
        const u = (j + 0.58) / tiers,
          rad = tip < 0.3 ? span * (0.33 + 0.39 * u) : 0.38;
        const x = tip > 0.3 ? tip * u : Math.cos(u * TAU) * rad,
          z = tip > 0.3 ? 0 : Math.sin(u * TAU) * rad;
        switch (m.god) {
          case 0: {
            const y = 0.73 + 0.18 * u;
            diamond(p(x, z, y), s * (level === 3 ? 0.2 : 0.14), dark, 1.7);
            line(p(x - 0.11, z, y - 0.16), p(x + 0.12, z, y + 0.22), w, light);
            break;
          }
          case 1:
            for (let k = 0; k < level - 1; k++)
              path(
                (v) => p(x - 0.58 * v, z + 0.15 * k, 0.13 + Math.sin(Math.PI * v) * (0.47 + 0.18 * k)),
                8,
                w,
                k ? light : ink,
              );
            break;
          case 2:
            path(
              (v) => p(x, z + Math.cos(v * TAU) * 0.26, 0.42 + Math.sin(v * TAU) * 0.25),
              8,
              w,
              light,
              false,
            );
            break;
          case 3:
            line(p(x, z, 0.22), p(x, z, 0.8 + 0.21 * u), w * 0.84, light);
            diamond(p(x, z, 0.85 + 0.21 * u), s * 0.12, ink);
            break;
          case 4:
            for (const k of [-1, 1])
              line(p(x, z, 0.38), p(x - 0.23 * k, z + 0.24 * k, 0.84 + 0.26 * v), w, light);
            break;
          case 5:
            for (const k of [-1, 1])
              path(
                (b) => p(x + b * 0.44, z + k * b * 0.2, 0.12 + 0.29 * Math.sin(b * Math.PI)),
                5,
                w,
                k < 0 ? ink : light,
              );
            break;
        }
      }
    }
    c.restore();
  }
}
