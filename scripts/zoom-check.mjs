import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from '@playwright/test';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']});
const gameUrl=pathToFileURL(resolve(process.argv[2]??'dist/index.html')).href;
const errors=[];
try{
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,offline:true});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(gameUrl);
  await page.getByRole('button',{name:'从沙滩出发'}).click();
  await page.locator('.boon-card').first().click();
  await page.locator('.field-console').waitFor();
  /** 读取浏览器实际的 WebGL 帧缓冲尺寸。 */
  async function size(){
    return page.locator('.game-canvas').evaluate(canvas=>[canvas.width,canvas.height]);
  }
  assert.deepEqual(await size(),[900,562]);
  await page.keyboard.press('c');assert.deepEqual(await size(),[1280,800]);
  await page.keyboard.press('Minus');assert.deepEqual(await size(),[1215,759]);
  await page.mouse.move(620,430);await page.mouse.wheel(0,-100);
  await page.waitForFunction(()=>document.querySelector('.game-canvas').width===1280);
  await page.keyboard.press('Equal');await page.keyboard.press('Equal');
  assert.deepEqual(await size(),[1280,800]);
  await page.keyboard.press('F3');
  assert.match(await page.locator('.telemetry').innerText(),/1280 × 800/);
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.getByRole('button',{name:'设置',exact:true}).click();
  await page.getByLabel('近景高清').uncheck();
  assert.deepEqual(await size(),[720,450]);
  await page.getByLabel('近景高清').check();
  assert.deepEqual(await size(),[1280,800]);
  await page.getByRole('button',{name:'完成',exact:true}).click();
  await page.getByRole('button',{name:'继续任务',exact:true}).click();
  await page.keyboard.press('c');assert.deepEqual(await size(),[900,562]);
  await page.close();

  const plates=[];
  for(const dpr of [1,2]){
    const archive=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:dpr,offline:true});
    archive.on('pageerror',error=>errors.push(error.message));
    await archive.goto(gameUrl);
    const sizes=[];
    for(const name of ['武器库','技能回路']){
      await archive.getByRole('button',{name,exact:true}).click();
      const art=name==='武器库'?archive.locator('.rack-plate canvas'):archive.locator('.fx-frames img').first();
      sizes.push(await art.evaluate(async element=>{
        if(element instanceof HTMLImageElement)await element.decode();
        return {source:element.naturalWidth??element.width,css:Math.round(element.getBoundingClientRect().width)};
      }));
      await archive.getByRole('button',{name:'关闭',exact:true}).click();
    }
    plates.push(sizes);await archive.close();
  }
  for(let i=0;i<2;i++){
    assert.equal(plates[0][i].css,plates[1][i].css);
    assert.ok(plates[0][i].source>0);
  }
  assert.ok(plates[1][0].source>plates[0][0].source);
  assert.equal(plates[1][1].source,plates[0][1].source);
  assert.deepEqual(errors,[]);
  console.log('已验证五档控制、高清开关、F3 画幅与离线双密度图鉴。',JSON.stringify(plates));
}finally{await browser.close();}
