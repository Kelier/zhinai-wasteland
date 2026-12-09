import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const browser=await chromium.launch({
  executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader'],
});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},offline:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error') errors.push(message.text());});
  const file=process.argv[2]??'dist/index.html';
  await page.goto(pathToFileURL(resolve(file)).href);
  await page.getByRole('button',{name:'开始登陆'}).waitFor();
  await page.waitForTimeout(950);
  await page.screenshot({path:'../menu-final.png'});
  await page.getByRole('button',{name:'操作指南'}).click();
  await page.getByRole('dialog',{name:'操作指南'}).waitFor();
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.getByRole('button',{name:'武器库'}).click();
  await page.getByRole('button',{name:/特种武器/}).click();
  await page.getByRole('button',{name:/苏打霰弹炮/}).first().click();
  await page.getByText('近距离打出六束能量，削弱重甲，击毁敌人回收炮弹。').waitFor();
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.getByRole('button',{name:'开始登陆'}).click();
  await page.getByRole('heading',{name:'前往废弃小镇'}).waitFor();
  await page.screenshot({path:'../beach-final.png'});
  await page.keyboard.press('KeyM');
  await page.getByRole('dialog',{name:'泡泡岛'}).waitFor();
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.keyboard.press('F3');
  await page.getByRole('dialog',{name:'性能与战斗调试'}).waitFor();
  await page.getByText('110,000').waitFor({timeout:20000});
  for(const [width,height] of [[1024,768],[768,1024],[390,844]]){
    const narrow=await browser.newPage({viewport:{width,height},offline:true});
    await narrow.goto(pathToFileURL(resolve(file)).href);
    await narrow.getByRole('button',{name:'开始登陆'}).waitFor();
    await narrow.waitForTimeout(800);
    assert.equal(await narrow.evaluate(()=>document.documentElement.scrollWidth),width);
    const launch=await narrow.getByRole('button',{name:'开始登陆'}).boundingBox();
    assert.ok(launch&&launch.x+launch.width<=width&&launch.y+launch.height<=height);
    if(width===390){
      await narrow.screenshot({path:'../title-narrow.png'});
      await narrow.getByRole('button',{name:'技能回路',exact:true}).click();
      const dialog=narrow.getByRole('dialog',{name:'技能回路'});
      const layout=await dialog.boundingBox();
      assert.ok(layout&&layout.x>=0&&layout.x+layout.width<=width);
      assert.equal(await narrow.getByLabel('技能回路类别').getByRole('button').count(),8);
      await narrow.screenshot({path:'../archive-skills-narrow.png'});
    }
    await narrow.close();
  }
  const locked=await browser.newPage({viewport:{width:1200,height:800},offline:true});
  await locked.goto(pathToFileURL(resolve(file)).href+'#depths');
  await locked.getByRole('button',{name:'开始登陆',exact:true}).waitFor();
  assert.equal(await locked.getByRole('list',{name:'远征进度'}).getByRole('listitem').count(),7);
  assert.equal(await locked.getByRole('combobox',{name:'起始层'}).count(),0);
  await locked.close();
  assert.deepEqual(errors,[]);
  console.log('离线 HTML、菜单、地图、调试、110,000 高斯与三档视口通过');
} finally { await browser.close(); }
