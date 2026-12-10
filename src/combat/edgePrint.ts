import { Vector3 } from '../native';
import { bladeSample, SWEEP_STEPS } from './strokes';
import type { StrikeProfile } from '../combatMotion';
import type { Stroke } from './counterplay';

interface EdgePrint {
  dark: number;
  foil: number;
  weight: number;
  trail: number;
}
export const EDGE_PRINTS: Readonly<Record<string, EdgePrint>> = {
  'shock-tool': { dark: 0x344355, foil: 0xf9edac, weight: 0.13, trail: 0.19 },
  'quay-knife': { dark: 0x293e47, foil: 0xe3ffe5, weight: 0.082, trail: 0.12 },
  ratchet: { dark: 0x604745, foil: 0xffdf98, weight: 0.22, trail: 0.21 },
  'fishing-hook': { dark: 0x465063, foil: 0xbfe5e6, weight: 0.13, trail: 0.27 },
  sickle: { dark: 0x384945, foil: 0xf5ffbc, weight: 0.2, trail: 0.16 },
  'ground-rod': { dark: 0x374b52, foil: 0xe1ffdd, weight: 0.145, trail: 0.15 },
  'brine-saw': { dark: 0x39566d, foil: 0xd8ffff, weight: 0.12, trail: 0.23 },
  'slug-hammer': { dark: 0x5d403e, foil: 0xffdb95, weight: 0.29, trail: 0.3 },
  'kelp-pole': { dark: 0x3b5146, foil: 0xe5edbc, weight: 0.16, trail: 0.24 },
  'lithic-blade': { dark: 0x44485d, foil: 0xe1dfff, weight: 0.22, trail: 0.22 },
  'heat-stamp': { dark: 0x653e50, foil: 0xffcf99, weight: 0.14, trail: 0.2 },
  tidebreaker: { dark: 0x3f5153, foil: 0xffedac, weight: 0.25, trail: 0.25 },
};
const UP = new Vector3(0, 1, 0);
/** 对每段实际刃尖采样附着材料，兼容单帧跨越多段的挥击。 */
export function weaponCut(
  id: string,
  origin: Vector3,
  yaw: number,
  profile: StrikeProfile,
  reach: number,
  hue: number,
  accent: boolean,
  draw: Stroke,
  from: number,
  to: number,
  socket?: Vector3,
): void {
  const design = EDGE_PRINTS[id];
  const forward = new Vector3(Math.sin(yaw), 0, -Math.cos(yaw)),
    side = new Vector3(-forward.z, 0, forward.x);
  const edge = (i: number, ratio = 1, y = 0) => {
    const p = bladeSample(profile, i / SWEEP_STEPS);
    return origin
      .clone()
      .addScaledVector(forward, p.z * reach * ratio)
      .addScaledVector(side, p.x * reach * ratio)
      .addScaledVector(UP, p.height + y);
  };
  const waist = design.weight * (accent ? 0.9 : 0.75),
    life = design.trail;
  // 外缘标明命中距离；内缘从当前骨架上的武器尖端起光，宽度沿惯性方向收尖。
  if (socket && to > 0) {
    const outer = edge(to),
      kind = profile.motion!.kind;
    const bend = socket
      .clone()
      .lerp(outer, 0.5)
      .addScaledVector(UP, kind === 'fall' ? 0.11 : kind === 'rise' ? -0.1 : 0.03);
    draw(socket, bend, design.foil, 0.073, 0.062);
    draw(bend, outer, hue, waist * 0.75, 0.078);
    if (kind === 'fall' || kind === 'cut' || kind === 'draw') {
      const prev = edge(Math.max(0, to - 4));
      draw(socket.clone().lerp(prev, 0.18), prev, design.dark, waist * 0.43, 0.064);
    }
  }
  for (let i = Math.max(1, from); i <= to; i++) {
    const u = i / SWEEP_STEPS,
      p = edge(i),
      q = edge(i - 1),
      weight = waist * (0.64 + 0.52 * Math.sin(Math.PI * u));
    draw(q, p, design.dark, weight * 1.12, life);
    draw(edge(i - 1, 1, 0.038), edge(i, 1, 0.038), hue, weight, life * 0.86);
    draw(edge(i - 1, 1, 0.078), edge(i, 1, 0.078), design.foil, weight * 0.28, life * 0.53);
    if (i % 3 !== 0) continue;
    const stripe = (inner: number, outer: number, h: number, k: number, color = design.foil) =>
      draw(edge(i, inner, h), edge(i, outer, h + k), color, weight * 0.66, life * 0.8);
    switch (id) {
      case 'shock-tool': {
        const mid = edge(i, 0.83, i % 6 ? 0.18 : -0.13);
        draw(edge(i, 0.62), mid, hue, 0.085, life);
        draw(mid, p, design.foil, 0.06, life);
        break;
      }
      case 'quay-knife':
        if (i > 9) {
          stripe(0.72, 0.98, 0.04, 0.06);
          draw(
            p,
            p
              .clone()
              .addScaledVector(side, profile.side * 0.18)
              .addScaledVector(forward, -0.3),
            hue,
            0.055,
            life,
          );
        }
        break;
      case 'ratchet':
        stripe(0.8, 0.81, 0.0, 0.3, hue);
        stripe(0.79, 1.05, 0.29, -0.03);
        break;
      case 'fishing-hook': {
        const mid = edge(i, 0.85, 0.22);
        draw(p, mid, hue, 0.09, life);
        draw(
          mid,
          mid
            .clone()
            .addScaledVector(side, 0.24 * profile.side)
            .addScaledVector(UP, -0.16),
          design.foil,
          0.075,
          life,
        );
        break;
      }
      case 'sickle':
        draw(edge(i - 3, 0.7, 0.12), edge(i, 0.73, 0.12), hue, weight * 0.78, life);
        stripe(0.73, 0.97, 0.12, -0.1, hue);
        break;
      case 'ground-rod':
        for (const k of [-1, 1]) {
          const peg = edge(i, 0.79).addScaledVector(side, k * 0.16);
          draw(peg, p, design.foil, 0.071, life);
          draw(peg, peg.clone().addScaledVector(UP, 0.19), hue, 0.1, life);
        }
        break;
      case 'brine-saw':
        for (const k of [-1, 1])
          draw(
            edge(i, 0.88, 0.025),
            edge(i, 0.76, 0.16).addScaledVector(side, k * 0.21),
            design.foil,
            0.083,
            life,
          );
        break;
      case 'slug-hammer':
        stripe(0.78, 1.02, -0.09, 0.03, hue);
        draw(p, p.clone().addScaledVector(UP, -0.43 * (0.4 + u)), hue, 0.12, life);
        break;
      case 'kelp-pole':
        for (const k of [-1, 1]) {
          const fin = edge(i, 0.82, 0.12).addScaledVector(side, k * 0.19);
          draw(edge(i, 0.66), fin, hue, 0.1, life);
          draw(fin, p, design.foil, 0.061, life);
        }
        break;
      case 'lithic-blade':
        draw(edge(i - 3, 0.7, 0.19), edge(i, 0.73, 0.19), design.foil, 0.084, life);
        stripe(0.74, 0.99, 0.18, -0.12, hue);
        stripe(0.55, 0.7, 0.04, 0.13, design.dark);
        break;
      case 'heat-stamp': {
        const base = edge(i, 0.9, 0.05);
        for (const k of [-1, 1])
          draw(
            base.clone().addScaledVector(side, k * 0.17),
            p.clone().addScaledVector(side, k * 0.17),
            hue,
            0.09,
            life,
          );
        draw(
          p.clone().addScaledVector(side, -0.17),
          p.clone().addScaledVector(side, 0.17),
          design.foil,
          0.065,
          life,
        );
        break;
      }
      case 'tidebreaker':
        draw(edge(i - 3, 0.68, 0.19), edge(i, 0.79, 0.12), hue, weight * 0.84, life);
        draw(edge(i, 0.79, 0.12), p, design.foil, weight * 0.288, life);
        break;
    }
  }
}
/** 只有实际接触时才喷出碎钢、盐晶、热渣或木屑。 */
export function weaponContact(
  id: string,
  point: Vector3,
  direction: Vector3,
  hue: number,
  finisher: boolean,
  draw: Stroke,
): void {
  const ink = EDGE_PRINTS[id],
    side = new Vector3(-direction.z, 0, direction.x),
    length = finisher ? 1.17 : 0.78;
  const count = id === 'slug-hammer' || id === 'tidebreaker' ? 8 : 5;
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count - 0.5,
      back = point.clone().addScaledVector(direction, 0.08);
    const tip = back
      .clone()
      .addScaledVector(direction, length * (0.24 + 0.5 * Math.cos(k * 3.5)))
      .addScaledVector(side, k * length * 1.74)
      .addScaledVector(UP, 0.16 + 0.48 * Math.sin((i + 1) * 1.67));
    draw(
      back.clone().lerp(tip, 0.2),
      tip,
      i % 3 ? hue : ink.foil,
      ink.weight * (1 - 0.48 * Math.abs(k)),
      0.12 + 0.04 * (i % 3),
    );
  }
}
