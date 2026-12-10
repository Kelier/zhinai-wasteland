import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '@playwright/test';

const url=process.argv[2]??'http://127.0.0.1:4866';
const capture=process.env.OUTFIT_CAPTURE;
const looks=[['yujie','带派姐'],['trump','西装普'],['tian','SuperIdol'],['kun','Ikun']];
if(capture)await mkdir(capture,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
  const context=await browser.newContext({viewport:{width:1200,height:790},offline:url.startsWith('file:')});
  const page=await context.newPage(),errors=[],pictures=new Set();
  page.on('pageerror',err=>errors.push(err.message));
  const button=name=>page.getByRole('button',{name,exact:true});
  const closet=page.getByRole('dialog',{name:'套装库'}),portrait=page.locator('.outfit-switch');
  /** 用控件穿戴，并有意先确认只试穿时不会提前覆盖原装。 */
  async function choose(id,name){
    await closet.getByRole('button',{name:new RegExp(name)}).click();
    await closet.getByRole('button',{name:id==='field'?'穿回原装':'穿上套装',exact:true}).click();
    assert.ok(await closet.getByRole('button',{name:'已穿戴'}).isDisabled());
    assert.equal(await page.evaluate(()=>localStorage.getItem('onlymilk-courier-outfit-v1')),id);
  }
  /** 当前场景快照必须来自已换装的骨架；发行版通过头像与存档复核。 */
  async function checkEquipped(id){
    await page.locator('.outfit-switch[data-outfit="'+id+'"]').waitFor();
    const actual=await page.evaluate(()=>{
      const s=document.querySelector('.deck-app')?window.sodaDeckDebug?.():window.sodaDebug?.();
      return s?[s.outfit,s.state.outfit]:null;
    });
    if(actual)assert.deepEqual(actual,[id,id]);
  }
  await page.goto(url);await button('换装').click();
  assert.equal(await closet.getByLabel('套装名录').getByRole('button').count(),5);
  await closet.getByRole('button',{name:/SuperIdol/}).click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('onlymilk-courier-outfit-v1')),null);
  await button('关闭').click();await page.getByRole('button',{name:'从沙滩出发'}).click();
  await page.locator('.boon-card').first().click();await checkEquipped('field');
  for(const [id,name] of looks){
    await portrait.click();await choose(id,name);await button('关闭').click();await checkEquipped(id);
    const pic=await portrait.locator('.outfit-photo').screenshot();
    pictures.add(createHash('sha256').update(pic).digest('hex'));
    if(capture)await page.locator('.field-vitals').screenshot({path:join(capture,id+'.png')});
  }
  assert.equal(pictures.size,4);
  await page.keyboard.press('Escape');await button('换装').click();await page.keyboard.press('Escape');
  await button('继续任务').click();await checkEquipped('kun');
  await page.reload();await page.getByRole('button',{name:'继续回收'}).click();await checkEquipped('kun');
  // 测试上下文用通关记录直接进入井下，玩家浏览器里的远征独立保存。
  await page.evaluate(()=>{
    const key='onlydog-recipe-campaign-v1',save=JSON.parse(localStorage.getItem(key));
    Object.assign(save,{stage:7,materials:['salt','sugar','berry','spring','kola','cinder','gas','ice'],complete:true,coreOff:true});
    localStorage.setItem(key,JSON.stringify(save));
  });
  await page.reload();await page.getByRole('button',{name:'查看配方'}).click();await button('地下试炼').click();
  await checkEquipped('kun');
  await page.setViewportSize({width:390,height:770});
  await portrait.click();await choose('tian','SuperIdol');await button('关闭').click();await checkEquipped('tian');
  await portrait.click();await choose('field','奶娃协会一号员工');await page.keyboard.press('Escape');await checkEquipped('field');
  await page.keyboard.press('Escape');await button('换装').click();await button('关闭').click();await button('继续行动').click();
  assert.deepEqual(errors,[]);console.log('四套不同头像、实机装配、试穿取消、刷新恢复、深井与窄屏换装均通过。');
}finally{await browser.close();}
