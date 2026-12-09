import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const URL=process.env.SODA_DEV_URL??'http://127.0.0.1:4638';
const CHROME=process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=await chromium.launch({executablePath:CHROME,headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(URL);
  await page.getByRole('button',{name:'开始登陆'}).waitFor();
  await page.waitForFunction(()=>window.sodaDebug?.().postalSplats.some(item=>item.visible));
  assert.equal(await page.locator('.stamp-mount canvas').count(),7);
  assert.equal(await page.locator('.dispatch-current').count(),0);
  const scene=await page.evaluate(()=>window.sodaDebug());
  assert.deepEqual(scene.postalSplats.map(item=>item.visible),[true,true,false]);
  assert.ok(scene.postalSplats.every(item=>item.count>400));
  const proofs=await page.evaluate(async()=>{
    const {printBitmap}=await import('/src/post/print.tsx');
    const {ARSENAL}=await import('/src/loadout/arsenal.ts');
    const {SKILLS}=await import('/src/loadout/skills.ts');
    /** 验证真实输出像素的覆盖率和差异，而非只检查资料 ID。 */
    async function fingerprint(bitmap){
      const pixels=bitmap.getContext('2d').getImageData(0,0,bitmap.width,bitmap.height).data;
      let covered=0;
      for(let i=3;i<pixels.length;i+=4)if(pixels[i])covered++;
      if(covered<bitmap.width*bitmap.height*.055)throw new Error('图版未覆盖足够像素');
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels))).join(',');
    }
    const weapons=[],skills=[];
    for(const weapon of ARSENAL)weapons.push(await fingerprint(printBitmap({weapon})));
    for(const skill of SKILLS)skills.push(await fingerprint(printBitmap({skill})));
    return {weapons:new Set(weapons).size,skills:new Set(skills).size};
  });
  assert.deepEqual(proofs,{weapons:30,skills:88});
  await page.getByRole('button',{name:'开始登陆'}).click();
  await page.waitForFunction(()=>window.sodaDebug().state.mode==='play');
  assert.ok((await page.evaluate(()=>window.sodaDebug().state.footprints.length))>25);
  await page.keyboard.press('F3');
  await page.getByRole('checkbox',{name:'扫描外观'}).uncheck();
  await page.waitForFunction(()=>window.sodaDebug().postalSplats.every(item=>!item.visible));
  await page.getByRole('checkbox',{name:'扫描外观'}).check();
  await page.waitForFunction(()=>window.sodaDebug().postalSplats.some(item=>item.visible));
  assert.deepEqual(errors,[]);
  console.log('7 枚航线邮票、3 件场景高斯、地图基底、30 件武器图和 88 块回路图均通过。');
}finally{await browser.close();}
