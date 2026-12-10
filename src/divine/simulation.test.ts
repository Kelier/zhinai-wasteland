import { expect, test } from '@jest/globals';
import { availablePacts, BRANCHES, CARD_COUNT, entry, PACTS } from './pool';
import { Trial, lineDistance } from './simulation';

const IDLE = { dx: 0, dz: 0, aim: null, fire: false, cast: false, dash: false, blade: false, seal: false };
/** 固定步长推进到延时打击全部结算。 */
function tick(g: Trial, seconds: number): void {
  for (let n = 0; n < seconds * 60; n++) g.update(1 / 60, IDLE);
}
test('六神的签库含七十二枚支线印、十份合签与六枚神临', () => {
  const names = BRANCHES.flatMap((b) => b.steps);
  names.push(...PACTS.map((p) => p.name));
  for (let g = 0; g < 6; g++) names.push(entry(g, 0, 5, availablePacts(g)[0]).name);
  expect(CARD_COUNT).toBe(88);
  expect(new Set(names).size).toBe(88);
});
test('所有线路三阶实战施放都结算有限坐标的打击，合签均可在两个参与神的第四阶获得', () => {
  for (let god = 0; god < 6; god++)
    for (let b = 0; b < 4; b++)
      for (let t = 1; t <= 3; t++) {
        const g = new Trial();
        g.start(god, b);
        g.tier = t;
        g.position = { x: 0, z: 2 };
        g.aim = { x: 0, z: 0 };
        g.direction = { x: 0, z: -1 };
        for (const [i, f] of g.foes.entries()) {
          f.x = [0, -2, 2][i % 3];
          f.z = 0;
          f.hp = f.max = 1000;
        }
        g.cast();
        tick(g, 0.8);
        expect([god, b, t, g.floorHits > 0]).toEqual([god, b, t, true]);
        expect(g.foes.every((f) => Number.isFinite(f.x + f.z + f.hp))).toBe(true);
      }
  for (const [id, p] of PACTS.entries())
    for (const god of p.gods) {
      const g = new Trial();
      g.start(god, 0);
      g.tier = 3;
      g.phase = 'upgrade';
      g.promote(id);
      expect(g.tier).toBe(4);
      expect(g.pact).toBe(id);
      g.cast();
      tick(g, 0.8);
    }
});
test('裁决依照真实痕迹命中，精英过斩杀线前只能受到固定伤害', () => {
  const g = new Trial();
  g.start(0, 0, true);
  const f = g.foes[0],
    miss = g.foes[1],
    boss = g.foes.at(-1)!;
  Object.assign(f, { x: 0, z: 1, hp: 12 });
  Object.assign(miss, { x: 5, z: 0, hp: miss.max });
  Object.assign(boss, { x: 0, z: -1 });
  g.paths = [{ a: { x: 0, z: 3 }, b: { x: 0, z: -3 } }];
  g.verdict();
  expect(g.charge).toBe(0);
  tick(g, 0.86);
  expect(f.hp).toBe(0);
  expect(miss.hp).toBe(miss.max);
  expect(boss.hp).toBe(boss.max - 52);
  expect(g.executions).toBe(1);
  expect(lineDistance({ x: 5, z: 0 }, g.paths[0].a, g.paths[0].b)).toBe(5);
});
test('从头清场可签满五阶并重置，模拟暂停时延时施术不会偷跑', () => {
  for (let god = 0; god < 6; god++) {
    const g = new Trial();
    g.start(god, 2);
    for (let t = 1; t <= 5; t++) {
      expect(g.tier).toBe(t);
      if (t === 5) g.update(1 / 60, { ...IDLE, seal: true });
      for (let n = 0; n < 60 * 110 && g.phase === 'fight'; n++)
        g.update(1 / 60, { ...IDLE, fire: true, cast: true, blade: true });
      expect(g.phase).toBe(t === 5 ? 'won' : 'upgrade');
      if (t < 5) {
        const time = g.clock;
        tick(g, 1);
        expect(g.clock).toBe(time);
        g.promote();
      }
    }
    g.start(god, 0);
    expect(g.kills).toBe(0);
    expect(g.tier).toBe(1);
  }
});

test('井钟的近靶先吃波锋，裁决三圈对同一目标仅结算一次', () => {
  const g = new Trial();
  g.start(2, 2, true);
  g.position = { x: 0, z: 0 };
  const [near, far] = g.foes;
  g.foes = [near, far];
  for (const f of g.foes) {
    f.z = 0;
    f.hp = f.max = 200;
    f.delay = 99;
  }
  near.x = 0.9;
  far.x = 5.4;
  g.verdict();
  tick(g, 0.18);
  expect([near.hp, far.hp]).toEqual([200, 200]);
  tick(g, 0.19);
  expect([near.hp, far.hp]).toEqual([160, 200]);
  tick(g, 0.87);
  expect([near.hp, far.hp]).toEqual([160, 160]);
});
test('挥刀有起手，穿过前方对应角度才命中，身后的目标不会受击', () => {
  const g = new Trial();
  g.start(0, 0);
  g.position = { x: 0, z: 0 };
  const [left, right, back] = g.foes;
  for (const f of g.foes) {
    f.hp = f.max = 90;
    f.delay = 99;
  }
  Object.assign(left, { x: 1.7, z: -1.1 });
  Object.assign(right, { x: 1.7, z: 1.1 });
  Object.assign(back, { x: -1.8, z: 0 });
  g.update(1 / 60, { ...IDLE, aim: { x: 4, z: 0 }, blade: true });
  tick(g, 0.05);
  expect([left.hp, right.hp, back.hp]).toEqual([90, 90, 90]);
  tick(g, 0.1);
  expect([left.hp, right.hp, back.hp]).toEqual([71, 90, 90]);
  tick(g, 0.35);
  expect([left.hp, right.hp, back.hp]).toEqual([71, 71, 90]);
});
test('折光压缩时仍能移动，释放时沿按键帧的准线打击', () => {
  const g = new Trial();
  g.start(0, 3);
  g.position = { x: 0, z: 0 };
  g.aim = { x: 4, z: 0 };
  g.direction = { x: 1, z: 0 };
  const [f] = g.foes;
  Object.assign(f, { x: 2.7, z: 0, hp: 100, max: 100, delay: 99 });
  g.cast();
  expect(g.marks[0]?.kind).toBe('lens');
  expect(f.hp).toBe(100);
  tick(g, 0.08);
  expect(f.hp).toBe(100);
  for (let i = 0; i < 19; i++) g.update(1 / 60, { ...IDLE, dz: -1, aim: { x: 0, z: -6 } });
  expect(g.position.z).toBeLessThan(0);
  expect(f.hp).toBeLessThan(100);
});

test('聚焦光炮的前锋先贯穿近靶，远靶随后受击，侧边靶存活', () => {
  const g = new Trial();
  g.start(0, 3);
  g.position = { x: 0, z: 0 };
  g.direction = { x: 1, z: 0 };
  g.aim = { x: 7.6, z: 0 };
  const [near, far, side] = g.foes;
  for (const f of g.foes) {
    f.hp = f.max = 100;
    f.delay = 99;
  }
  Object.assign(near, { x: 1.2, z: 0 });
  Object.assign(far, { x: 7.4, z: 0 });
  Object.assign(side, { x: 4.3, z: 1.9 });
  g.cast();
  tick(g, 0.37);
  expect(near.hp).toBeLessThan(100);
  expect(far.hp).toBe(100);
  const once = near.hp;
  tick(g, 0.45);
  expect(near.hp).toBe(once);
  expect(far.hp).toBe(once);
  expect(side.hp).toBe(100);
});
