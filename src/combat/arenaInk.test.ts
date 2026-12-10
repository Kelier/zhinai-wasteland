import { expect, test } from '@jest/globals';
import { Vector3 } from '../native/math';
import { ArenaInk, carriesEmblem } from './arenaInk';
import { paintBoss } from '../threats/bossPrint';
import type { Beat } from '../threats/choreography';
import { handStrike } from './counterplay';
import { weaponCut, weaponContact, EDGE_PRINTS } from './edgePrint';
import { bladeSample, SWEEP_STEPS } from './strokes';
import { getHandWeapon, STARTING_LOADOUT } from '../loadout/arsenal';
const START = new Vector3(2, 0.9, -1),
  END = new Vector3(4, 0.9, 5);
const BEAT: Beat = { type: 'pool', start: START, end: END, width: 1.45, delay: 0 };
test('廿六种机构在相同颜色、方位与作用半径下仍有不同轮廓', () => {
  const prints = new Set<string>();
  for (let i = 0; i < 26; i++) {
    const edges: string[] = [];
    paintBoss(i, BEAT, 0.48, false, 0xffffff, (a, b) =>
      edges.push([...a.toArray(), ...b.toArray()].map((x) => x.toFixed(2)).join('/')),
    );
    expect(edges.length).toBeGreaterThan(22);
    prints.add(edges.join(' '));
  }
  expect(prints.size).toBe(26);
});
test('停表、打断、同源齐射和切场不留下幽灵实例', () => {
  const renderer = new ArenaInk();
  let progress = 0.55,
    alive = true;
  const bolt = { ...BEAT, type: 'bolt' } as Beat;
  const delayed = { ...bolt, delay: 0.3 },
    parallel = { ...bolt };
  expect([bolt, parallel, delayed].map((b) => carriesEmblem([bolt, parallel, delayed], b))).toEqual([
    true,
    false,
    true,
  ]);
  renderer.forecast(
    4,
    bolt,
    0xff9850,
    () => progress,
    () => alive,
  );
  renderer.update(0);
  const n = renderer.mesh.count;
  expect(n).toBeGreaterThan(15);
  renderer.update(0);
  expect(renderer.mesh.count).toBe(n);
  alive = false;
  renderer.update(0.01);
  expect(renderer.mesh.count).toBe(0);
  renderer.release(4, bolt, 0xff9850);
  renderer.update(0.08);
  expect(renderer.mesh.count).toBeGreaterThan(15);
  progress = 1;
  renderer.update(0.6);
  expect(renderer.mesh.count).toBe(0);
  renderer.dispose();
});
test('十二把武器的三式均经过判定曲线的原始刃尖，分帧挥击重合处不丢段', () => {
  const all = new Set<string>();
  for (const id of Object.keys(EDGE_PRINTS)) {
    const grip = getHandWeapon({ ...STARTING_LOADOUT, melee: id });
    for (let i = 0; i < 3; i++) {
      const profile = handStrike(grip, i, { dash: false, perfect: false }),
        reach = grip.reach * profile.reach;
      const log: string[] = [],
        tips: Vector3[] = [];
      const draw = (a: Vector3, b: Vector3, h: number, w: number) => {
        log.push([...a.toArray(), ...b.toArray(), w].map((n) => n.toFixed(3)).join('/'));
        if (h === EDGE_PRINTS[id].dark) tips.push(b);
      };
      weaponCut(id, START, 0, profile, reach, grip.tint, i === 2, draw, 0, 11);
      weaponCut(id, START, 0, profile, reach, grip.tint, i === 2, draw, 12, SWEEP_STEPS);
      for (let j = 1; j <= SWEEP_STEPS; j++) {
        const p = bladeSample(profile, j / SWEEP_STEPS),
          expected = START.clone().add(new Vector3(p.x * reach, p.height, -p.z * reach));
        expect(tips.some((q) => q.distanceTo(expected) < 0.001)).toBe(true);
      }
      all.add(log.join(' '));
      const debris: number[] = [];
      weaponContact(id, END, new Vector3(0, 0, -1), grip.tint, i === 2, (_a, _b, _h, w) => debris.push(w));
      expect(debris.length).toBeGreaterThanOrEqual(5);
    }
  }
  expect(all.size).toBe(36);
});
