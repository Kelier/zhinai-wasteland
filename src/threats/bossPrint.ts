import { Vector3 } from '../native/math';
import { MACHINES } from '../decks/machinery';
import type { Beat, Telegraph } from './choreography';

type Mechanism = 'piston' | 'pendulum' | 'jaw' | 'bloom' | 'rotor' | 'drop' | 'iris' | 'rail' | 'coil';
type Edge = readonly [number, number, number, number];
export type BossStroke = (a: Vector3, b: Vector3, hue: number, width: number) => void;
const TAU = Math.PI * 2;
const MOTION: readonly Mechanism[] = [
  'piston',
  'pendulum',
  'jaw',
  'bloom',
  'rotor',
  'drop',
  'rail',
  'iris',
  'jaw',
  'coil',
  'drop',
  'rail',
  'rotor',
  'iris',
  'drop',
  'piston',
  'jaw',
  'rotor',
  'jaw',
  'piston',
  'bloom',
  'pendulum',
  'iris',
  'drop',
  'rail',
  'coil',
];
const SEALS = [
  'xx.xx/.x.x./x.o.x/.xxx./x...x',
  '..x../.xxxx/..x.x/xxxxx/.xxx.',
  '.x.x./xxoxx/x...x/.xxx./..x..',
  'x...x/xx.xx/.xox./..x../.x.x.',
  'x...x/xx.xx/x.o.x/xx.xx/xxxxx',
  '..x../.x.x./x...x/x.o.x/.xxx.',
  '.xxx./x...x/x.o.x/xxxxx/.x.x.',
  '..x../x.x.x/.xox./x.x.x/..x..',
];
const SWING = [
  0.34, 0.68, 0.83, 0.53, 0.95, 0.2, 0.58, 0.42, 0.73, 0.96, 0.44, 0.7, 0.78, 0.51, 0.27, 0.42, 0.93, 0.67,
  0.96, 0.55, 0.82, 0.83, 0.57, 0.31, 0.82, 0.98,
];
const INKS = [
  ...MACHINES.map((m) => m.lamp),
  0xffc781,
  0x9ee8ed,
  0xc1e384,
  0xb9dcff,
  0xf1d49d,
  0xffa079,
  0xffcf9e,
  0xd2ccff,
];
/** 只缓存字模的外缘，空格决定每台机构独有的镂空部位。 */
function outline(rows: readonly string[]): Edge[] {
  const out: Edge[] = [];
  const on = (x: number, y: number) => rows[y]?.[x] === 'x' || rows[y]?.[x] === 'o';
  for (let y = 0; y < rows.length; y++)
    for (let x = 0; x < rows[y].length; x++) {
      if (!on(x, y)) continue;
      for (const [dx, dy, ax, ay, bx, by] of [
        [0, -1, 0, 0, 1, 0],
        [1, 0, 1, 0, 1, 1],
        [0, 1, 1, 1, 0, 1],
        [-1, 0, 0, 1, 0, 0],
      ]) {
        if (!on(x + dx, y + dy)) out.push([x + ax - 2.5, 5 - y - ay, x + bx - 2.5, 5 - y - by]);
      }
    }
  return out;
}
const PLATES = [...MACHINES.map((m) => m.stamp), ...SEALS.map((s) => s.split('/'))].map(outline);
/** 把一拍攻击绘成抬起、落下、碎裂的机构。枪弹只在发射口喷墨，飞行交给实体碰撞。 */
export function paintBoss(
  id: number,
  beat: Beat,
  phase: number,
  fired: boolean,
  hue: number,
  draw: BossStroke,
  emblem = true,
): void {
  const t = Math.max(0, Math.min(1, phase)),
    fade = fired ? 1 - t : 1,
    mode = MOTION[id],
    foil = INKS[id];
  const dx = beat.end.x - beat.start.x,
    dz = beat.end.z - beat.start.z,
    len = Math.hypot(dx, dz) || 0.001;
  const fx = dx / len,
    fz = dx === 0 && dz === 0 ? 1 : dz / len,
    at = beat.type === 'pool' ? beat.end : beat.start;
  const r = beat.type === 'pool' ? beat.width : Math.max(0.44, beat.width + 0.22);
  const ink = fired ? hue : 0xcf7167;
  const point = (x: number, z: number, y: number) =>
    new Vector3(at.x + x * fz + z * fx, at.y + y, at.z - x * fx + z * fz);
  const plot = (a: Vector3, b: Vector3, col: number, w: number) => draw(a, b, col, w * Math.max(0.13, fade));
  // 每一条道各自占据真实宽度，只给同拍同源的第一条道加完整机构。
  if (beat.type === 'pool') {
    const n = mode === 'iris' ? 6 : mode === 'drop' ? 4 : mode === 'bloom' ? 8 : 12,
      advance = fired ? 0.17 + 0.83 * (1 - (1 - t) ** 2) : 0.92;
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n,
        b = ((i + 0.72) * TAU) / n,
        rr = r * advance;
      plot(
        point(Math.cos(a) * rr, Math.sin(a) * rr, 0.09),
        point(Math.cos(b) * rr, Math.sin(b) * rr, 0.09),
        fired ? foil : ink,
        0.075,
      );
    }
  } else {
    const far = beat.type === 'bolt' || beat.type === 'rush' ? Math.min(len, fired ? 1.26 : 0.83) : len;
    for (const sign of [-1, 1]) {
      const w = beat.width * sign;
      if (fired || beat.type === 'line' || beat.type === 'hook')
        plot(
          point(w, 0, 0.03),
          point(w, far, 0.03 + ((beat.end.y - beat.start.y) * far) / len),
          ink,
          fired ? 0.105 : 0.046,
        );
      const tip = Math.min(far, (fired ? 0.78 : 1.05) + t * 0.32);
      plot(point(w * 1.12, Math.max(0, tip - 0.35), 0.12), point(0, tip, 0.17), foil, 0.073);
    }
  }
  if (!emblem || (!fired && t < 0.41)) return;
  const swing = SWING[id],
    pulse = Math.sin(Math.PI * t),
    hit = fired ? (1 - t) ** 2 : t;
  const scale = (beat.type === 'pool' ? 0.26 : 0.215) * (1 + 0.18 * hit);
  const tilt =
    mode === 'pendulum'
      ? Math.sin((fired ? 1 + t : t) * Math.PI * 1.5) * swing
      : mode === 'rotor'
        ? (t + (fired ? 1 : 0)) * 1.45
        : 0;
  const lift =
    mode === 'drop'
      ? fired
        ? 0.15 * pulse
        : 1.12 * (1 - 0.81 * t)
      : mode === 'piston'
        ? 0.18 + 0.38 * (fired ? pulse : t)
        : 0.12;
  const part = (x: number, y: number) => {
    let ax = x * scale,
      ay = y * scale,
      depth = 0.02;
    if (mode === 'jaw') ax += Math.sign(x) * swing * (fired ? pulse : 0.63 * (1 - t));
    if (mode === 'bloom') {
      ax *= 0.72 + 0.49 * hit;
      ay += Math.abs(x) * scale * hit * 0.58;
    }
    if (mode === 'iris') {
      ax *= 1 + 0.62 * (1 - hit);
      ay *= 0.65 + 0.35 * hit;
    }
    if (mode === 'rail') depth += (y > 2.5 ? 1 : -1) * swing * (1 - hit);
    if (mode === 'coil') {
      ax += Math.sin(y * 1.31 + t * 4) * 0.25;
      depth += Math.cos(y + t * 4) * 0.19;
    }
    return point(
      ax * Math.cos(tilt) - (ay - 0.51) * Math.sin(tilt),
      depth,
      lift + 0.52 + ax * Math.sin(tilt) + (ay - 0.51) * Math.cos(tilt),
    );
  };
  // 铆轴的暗座与亮销在落地时闭合，把起势方向与机关外壳联系起来。
  const yoke = 0.65 + 0.62 * hit;
  for (const sign of [-1, 1]) {
    plot(part(sign * 1.52, 2), part(sign * yoke, 2), ink, 0.12);
    plot(part(sign * yoke, 1.77), part(sign * yoke, 2.26), foil, 0.093);
  }
  for (const [ax, ay, bx, by] of PLATES[id])
    plot(part(ax, ay), part(bx, by), ay > 3 ? foil : ink, 0.077 + 0.031 * hit);
  if (fired)
    for (let k = 0; k < 5; k++) {
      const a = (k * TAU) / 5 + swing,
        d = 0.38 + t * (0.6 + swing);
      plot(
        point(Math.cos(a) * d, Math.sin(a) * d, 0.18 + pulse * 0.42),
        point(Math.cos(a) * (d + 0.28), Math.sin(a) * (d + 0.28), 0.28 + pulse * 0.61),
        foil,
        0.082,
      );
    }
}
/** 残血时按机构追加锁点反击；在原节拍结束后明确留出换位的空当。 */
export function addLastStand(plan: Telegraph, id: number, origin: Vector3, target: Vector3): void {
  const dir = target.clone().sub(origin).setY(0).normalize();
  if (dir.lengthSq() < 0.1) dir.set(0, 0, 1);
  const side = new Vector3(dir.z, 0, -dir.x),
    mode = MOTION[id],
    offset = 1.5 + SWING[id];
  const startAt = Math.max(...plan.beats.map((b) => b.delay)) + 0.68 + SWING[id] * 0.18;
  const pool = (x: number, z: number, j: number, r: number) =>
    plan.beats.push({
      type: 'pool',
      start: origin.clone(),
      end: target.clone().addScaledVector(side, x).addScaledVector(dir, z),
      width: r,
      delay: startAt + j,
    });
  const lane = (x: number, endX: number, j: number, type: Beat['type'] = 'line') => {
    const start = origin.clone().addScaledVector(side, x),
      heading = target.clone().addScaledVector(side, endX).sub(start).normalize();
    plan.beats.push({
      type,
      start,
      end: start.clone().addScaledVector(heading, 12),
      width: type === 'bolt' ? 0.19 : 0.32,
      delay: startAt + j,
    });
  };
  switch (mode) {
    case 'jaw':
      lane(-offset, 0.8, 0);
      lane(offset, -0.8, 0.25);
      break;
    case 'rail':
      lane(-offset, -offset, 0);
      lane(offset, offset, 0.32);
      break;
    case 'piston':
      pool(0, -offset, 0, 1.08);
      pool(0, offset, 0.31, 1.28);
      break;
    case 'drop':
      pool(-offset, 0, 0, 0.94);
      pool(0, 0, 0.38, 1.36);
      break;
    case 'bloom':
      for (let k = 0; k < 3; k++)
        pool(Math.cos((k * TAU) / 3) * offset, Math.sin((k * TAU) / 3) * offset, k * 0.14, 1.02);
      break;
    case 'rotor':
      for (let k = 0; k < 5; k++) lane(0, (k - 2) * 1.56, 0.11 * k, 'bolt');
      break;
    case 'coil':
      lane(0, 0, 0, 'hook');
      pool(0, -offset, 0.43, 1.04);
      break;
    case 'iris':
      lane(-offset, -0.66, 0, 'bolt');
      lane(offset, 0.66, 0.15, 'bolt');
      pool(0, 0, 0.49, 1.05);
      break;
    case 'pendulum':
      pool(-offset, 0.61, 0, 1.12);
      pool(offset, -0.61, 0.37, 1.12);
      break;
  }
}
