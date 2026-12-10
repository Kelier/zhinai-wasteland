import { expect, test } from '@jest/globals';
import { Vector3 } from '../native/math';
import { prepareAttack } from './choreography';
import { COLONIES } from './fieldGuide';
import { rankAttack, surfaceClass, THREAT_CLASSES } from './encounter';

const START = new Vector3(0, .9, 0), AIM = new Vector3(0, .9, 7);
const RUNNING = new Vector3(45, 0, 0);

/** 相同起手可比较契约和敌阶引入的拍点差异。 */
function opening() { return prepareAttack(COLONIES[0].species[0], 0, 1, START, AIM); }

test('四个敌阶的追加拍不同，冻结追击落点并保留横穿缝隙', () => {
  expect(['can','heavy','ram','boss'].map(kind => surfaceClass(kind as 'can'|'heavy'|'ram'|'boss'))).toEqual(THREAT_CLASSES);
  const plans = THREAT_CLASSES.map(role => rankAttack(opening(), role, 'pressure', 1, .3, START, AIM, RUNNING));
  expect(plans.map(p => p.beats.slice(opening().beats.length).map(b=>b.type))).toEqual([
    ['bolt'], ['bolt','bolt'], ['pool','pool','bolt'], ['pool','pool','bolt'],
  ]);
  const final = plans[3].beats.slice(-3);
  expect(final[0].end.distanceTo(final[1].end)).toBeGreaterThan(final[0].width + final[1].width + .9);
  expect((final[0].end.x+final[1].end.x)/2).toBeCloseTo(1.85);
  expect(plans.every(p => p.windup === opening().windup && p.beats.every((b,i)=>i===0||b.delay>=p.beats[i-1].delay))).toBe(true);
});
test('寻路保留原招，死线弹速、收势和半血首领的第二拍随契约改变', () => {
  const base = opening();
  const easy = rankAttack(opening(),'boss','assist',1,.5,START,AIM,RUNNING);
  const normal = rankAttack(opening(),'boss','normal',1,.5,START,AIM,RUNNING);
  const hard = rankAttack(opening(),'boss','pressure',1,.5,START,AIM,RUNNING);
  expect(easy.beats).toEqual(base.beats);
  expect(hard.beats).toHaveLength(base.beats.length+3);
  expect(hard.rest).toBeLessThan(normal.rest);expect(normal.rest).toBeLessThan(easy.rest);
  expect(hard.speed).toBeGreaterThan(normal.speed);
  const first = rankAttack(opening(),'trooper','pressure',0,1,START,AIM,RUNNING);
  expect(first.beats).toEqual(base.beats);
});
