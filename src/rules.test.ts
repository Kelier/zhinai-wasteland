import { expect, test } from '@jest/globals';
import { bossPhase, recoverShells, reloadRounds, rollUpgrades, timeLabel } from './rules';

test('反应堆在规定生命阈值进入下一阶段', () => {
  expect([100, 71, 70, 36, 35, 0].map(hp => bossPhase(hp, 100))).toEqual([1, 1, 2, 2, 3, 3]);
});

test('强化抽取互异且排除已拥有芯片', () => {
  const first = rollUpgrades(['rate'], () => 0);
  expect(first).toHaveLength(3);
  expect(new Set(first).size).toBe(3);
  expect(first).not.toContain('rate');
  expect(rollUpgrades(['rate'], () => 0, first).filter(id => first.includes(id))).toHaveLength(0);
});

test('时间标签支持跨分钟', () => {
  expect(timeLabel(125.99)).toBe('02:05');
});

test('主武器零备弹也能装满，副武器遵守库存', () => {
  expect(reloadRounds(0, 0, 0)).toBe(24);
  expect(reloadRounds(0, 22, 0)).toBe(2);
  expect(reloadRounds(1, 0, 0)).toBe(0);
  expect(reloadRounds(1, 1, 3)).toBe(3);
  expect(reloadRounds(1, 6, 30)).toBe(0);
});

test('击毁单位回收霰弹，库存有上限', () => {
  expect(recoverShells(0, 'can')).toBe(2);
  expect(recoverShells(0, 'heavy')).toBe(4);
  expect(recoverShells(29, 'heavy')).toBe(1);
  expect(recoverShells(30, 'heavy')).toBe(0);
});
