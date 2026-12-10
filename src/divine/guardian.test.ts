import { expect, test } from '@jest/globals';
import { EnemyScore, scoreEnemy } from './guardian';
import { Trial } from './simulation';
import { BRANCHES, PACTS } from './pool';
const IDLE = { dx: 0, dz: 0, aim: null, fire: false, cast: false, dash: false, blade: false, seal: false },
  BOUNDS = { x: 8.3, z: 6.1 };
test('六座守卫各有三套真实谱，血线末段追加的反击有先兆', () => {
  const names = new Set<string>(),
    plans = new Set<string>();
  for (let god = 0; god < 6; god++) {
    const g = new Trial();
    g.start(god, 0, true);
    const foe = g.foes.at(-1)!;
    for (let turn = 0; turn < 3; turn++) {
      const plan = scoreEnemy(god, foe, turn, g.position);
      names.add(plan.move.name);
      plans.add(JSON.stringify(plan.beats.map((b) => [b.type, b.width, b.delay, b.end.x, b.end.z])));
      expect(plan.beats.every((b, i) => !i || b.delay >= plan.beats[i - 1].delay)).toBe(true);
    }
    const high = scoreEnemy(god, foe, 2, g.position);
    foe.hp = foe.max * 0.2;
    const low = scoreEnemy(god, foe, 2, g.position);
    expect(low.beats.length).toBeGreaterThan(high.beats.length);
    expect(low.beats[high.beats.length].delay - high.beats.at(-1)!.delay).toBeGreaterThan(0.6);
  }
  expect(names.size).toBe(18);
  expect(plans.size).toBe(18);
});
test('曳绳固定在起手点，移开可以避开，闪避时也不会被拖回，击倒撤除剩余拍', () => {
  for (const mode of ['hit', 'move', 'evade', 'kill']) {
    const g = new Trial();
    g.start(5, 0, true);
    const boss = g.foes.at(-1)!,
      score = new EnemyScore();
    boss.x = 0;
    boss.z = -3;
    boss.delay = 0;
    g.position = { x: 0, z: 1 };
    let hits = 0;
    const step = () =>
      score.update(1 / 60, g.god, boss, g.position, BOUNDS, () => {
        hits++;
        return mode !== 'evade';
      });
    step();
    expect(score.frames[0].beat.type).toBe('hook');
    if (mode === 'move') g.position.x = 3;
    if (mode === 'kill') boss.hp = 0;
    const start = g.position.z;
    for (let i = 0; i < 91; i++) step();
    expect(hits).toBe(mode === 'hit' || mode === 'evade' ? 1 : 0);
    if (mode === 'hit') expect(g.position.z).toBeLessThan(start);
    else expect(g.position.z).toBe(start);
    if (mode === 'kill') expect(score.frames).toHaveLength(0);
  }
});
test('七十二枚支线印与十份双向合签在延迟结算后仍保留主副神归属', () => {
  for (let god = 0; god < 6; god++)
    for (let b = 0; b < 4; b++)
      for (let tier = 1; tier <= 3; tier++) {
        const game = new Trial();
        game.start(god, b);
        game.tier = tier;
        game.position = { x: 0, z: 2 };
        game.aim = { x: 0, z: 0 };
        game.direction = { x: 0, z: -1 };
        game.foes.forEach((e, i) => {
          e.x = i - 1;
          e.z = 0;
          e.hp = e.max = 300;
        });
        game.cast();
        let found = false;
        for (let i = 0; i < 60; i++) {
          game.update(1 / 60, IDLE);
          if (
            game.marks.some(
              (m) =>
                m.letter === BRANCHES[god * 4 + b].pattern &&
                m.god === god &&
                m.power === tier &&
                m.kind !== 'seal',
            )
          )
            found = true;
        }
        expect([god, b, tier, found]).toEqual([god, b, tier, true]);
      }
  for (const [i, pair] of PACTS.entries())
    for (const god of pair.gods) {
      const game = new Trial();
      game.start(god, 0);
      game.tier = 4;
      game.pact = i;
      for(const foe of game.foes)foe.hp=foe.max=400;
      game.aim = { ...game.foes[0] };
      game.cast();
      const partner = pair.gods.find((id) => id !== god);
      let found = false;
      for (let t = 0; t < 67; t++) {
        game.update(1 / 60, IDLE);
        if (
          game.marks.some((m) => m.letter === i && m.god === partner && m.kind !== 'seal' && m.kind !== 'hit')
        )
          found = true;
      }
      expect([god, i, found]).toEqual([god, i, true]);
    }
});
