import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

/** 等待换装完成，检查只有一件武器，枪的主手握点和近战咬合点各自对准对应骨架。 */
async function expectGrip(page, underground, weapon) {
  await page.waitForFunction(([below, id]) => {
    const view = below ? window.sodaDeckDebug?.() : window.sodaDebug?.();
    return view?.bite?.weapon === id;
  }, [underground, weapon]);
  const bite = await page.evaluate(below =>
    (below ? window.sodaDeckDebug() : window.sodaDebug()).bite, underground);
  assert.equal(bite.held, 1);
  assert.deepEqual(bite.grip, bite.mount);
  assert.equal(bite.hands.length, bite.slot === 'melee' ? 0 : 2);
  assert.notDeepEqual(bite.tip, bite.jaw);
}

const browser = await chromium.launch({
  executablePath: process.env.SODA_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true, args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.SODA_DEV_URL ?? 'http://127.0.0.1:4672');
  await page.getByRole('button', {name:'从沙滩出发'}).click();
  const gifts=page.locator('.boon-card:not([data-boon^="arm/"])');
  await page.locator('.boon-card').first().waitFor();
  await (await gifts.count()?gifts.first():page.locator('.boon-card').first()).click();
  await expectGrip(page, false, 'fizz');
  await page.keyboard.press('2');
  await expectGrip(page, false, 'soda');
  await page.mouse.move(1200, 470);
  await page.mouse.down();
  await page.waitForFunction(() => window.sodaDebug().state.stats.shots > 0);
  await page.mouse.up();
  await page.keyboard.press('r');
  await page.waitForFunction(() => window.sodaDebug().state.reload > 0);
  await expectGrip(page, false, 'soda');
  await page.keyboard.down('k');
  await expectGrip(page, false, 'shock-tool');
  await page.keyboard.up('k');
  await expectGrip(page, false, 'soda');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.sodaDebug().position[1] > .25);
  await expectGrip(page, false, 'soda');

  // 在隔离的浏览器存储中构造收齐材料的记录，随后从真实结算页进入深井。
  await page.evaluate(async()=>{
    const {ZONES}=await import('/src/rules.ts');
    const key='onlydog-recipe-campaign-v1',save=JSON.parse(localStorage.getItem(key));
    Object.assign(save,{stage:7,materials:ZONES.map(z=>z.specimen),complete:true,coreOff:true,
      loadout:{primary:'riveter',special:'soda',melee:'sickle',owned:['riveter','soda','sickle']}});
    localStorage.setItem(key,JSON.stringify(save));
  });
  await page.reload();
  await page.getByRole('button',{name:'查看配方'}).click();
  await page.getByRole('button',{name:'地下试炼'}).click();
  await expectGrip(page, true, 'sickle');
  const aspectError = await page.locator('.deck-app canvas.game-canvas').evaluate(canvas =>
    Math.abs(canvas.width / canvas.height - canvas.clientWidth / canvas.clientHeight));
  assert.ok(aspectError < .01, '深井首次载入时，像素画布与显示区域应保持相同宽高比');
  await page.keyboard.press('1');
  await expectGrip(page, true, 'riveter');
  await page.waitForFunction(()=>window.sodaDeckDebug().state.gun===0&&window.sodaDeckDebug().state.ammo>0);
  const initialAmmo=await page.evaluate(()=>window.sodaDeckDebug().state.ammo);
  await page.keyboard.down('j');
  await page.waitForFunction(ammo=>window.sodaDeckDebug().state.ammo<ammo,initialAmmo);
  await page.keyboard.up('j');
  await page.keyboard.down('Space');
  await expectGrip(page, true, 'sickle');
  await page.keyboard.up('Space');
  await expectGrip(page, true, 'riveter');
  await page.keyboard.press('3');
  await expectGrip(page, true, 'sickle');
  assert.deepEqual(errors, []);
  console.log('地表与深井的换装、射击、换弹、跳跃、快速近战及初始画幅通过');
} finally {
  await browser.close();
}
