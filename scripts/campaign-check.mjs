import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {move,point,walk,openSurveyRoute} from './iso-controls.mjs';
const captureDir=process.env.CAPTURE_DIR??'../onlydog-play';
await mkdir(captureDir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1180,height:768}});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
async function read(){
  let data=await page.evaluate(()=>window.sodaDebug());
  while(data.state.mode==='blessing'){
    const button=page.locator('.boon-card[data-kind="gift"]').first();
    if(await button.count())await button.click();else await page.locator('.boon-card').first().click();
    data=await page.evaluate(()=>window.sodaDebug());
  }
  return data;
}
const wait=ms=>page.waitForTimeout(ms);
const screenshot=name=>page.screenshot({path:`${captureDir}/${name}.png`});

/** 在浏览器中通过实际鼠标与按键清理一场战斗。 */
async function fight(stage){
  const targetX=0,targetZ=76-stage*22;
  const deadline=performance.now()+135000;
  let holding=false,stuck=0,lastDamage=0,lastWave=0;
  let bossName='';
  const phases=new Set();
  async function release(){
    if(holding){await page.mouse.up();holding=false;}
  }
  try{
    while(performance.now()<deadline){
      const snapshot=await read(),{state,position,actors}=snapshot;
      if(state.boss){phases.add(state.boss.phase);bossName=state.boss.name;}
      if(state.mode!=='play'||state.secured)return {...state,phases:[...phases],bossName};
      if(state.hp<66&&state.soda>0)await page.keyboard.press('Digit3');
      if(state.wave!==lastWave){
        console.log('战区',stage,'波次',state.wave,'剩余',state.remaining,'坐标',position.map(x=>x.toFixed(1)));
        lastWave=state.wave;
        if(state.wave===1)await screenshot('site-'+stage);
      }
      if(!actors.length){
        await release();
        if(!state.started)await move(page,targetX-position[0],targetZ-position[2],380,true);
        else await wait(165);
        continue;
      }
      if(state.stats.damage===lastDamage)stuck++;
      else {stuck=0;lastDamage=state.stats.damage;}
      const available=actors.filter(actor=>actor.screen.shown&&actor.screen.y>9&&actor.screen.y<83
        &&actor.screen.x>4&&actor.screen.x<94);
      const priority=(a,b)=>Math.hypot(a.point[0]-position[0],a.point[2]-position[2])-Math.hypot(b.point[0]-position[0],b.point[2]-position[2]);
      available.sort(priority);
      const desired=available.find(actor=>actor.kind==='boss')??available[stuck>=12?Math.floor(stuck/10)%available.length:0];
      if(!desired){
        await release();
        const nearest=[...actors].sort(priority)[0];
        await move(page,nearest.point[0]-position[0],nearest.point[2]-position[2],310,true);
        continue;
      }
      await point(page,desired.screen);
      if(!holding){await page.mouse.down();holding=true;}
      if(stuck>12&&stuck%8===0){
        if(stuck%16===0)await page.keyboard.press('Space');
        const towardX=desired.point[0]-position[0],towardZ=desired.point[2]-position[2];
        const distance=Math.hypot(towardX,towardZ);
        if(distance>4)await move(page,towardX,towardZ,215,true);
        else await move(page,-towardZ,towardX,170);
      }
      if(state.weapon===1&&!state.ammo&&!state.reserve)await page.keyboard.press('Digit1');
      await wait(98);
    }
    throw new Error(`战斗超时 ${stage} ${JSON.stringify((await read()).state)}`);
  }finally{await release();}
}

try{
  await page.goto(process.env.GAME_URL??'http://127.0.0.1:4672/');
  await page.getByRole('button',{name:'从沙滩出发'}).waitFor();
  await page.evaluate(()=>document.fonts.ready);await wait(1000);await screenshot('title');
  await page.getByRole('button',{name:'设置',exact:true}).click();
  await page.getByRole('radiogroup',{name:'下轮远征契约'}).getByRole('radio',{name:/^寻路/}).check();
  await page.getByRole('button',{name:'完成',exact:true}).click();
  await page.getByRole('button',{name:'从沙滩出发'}).click();
  const materialIds=['salt','sugar','berry','spring','kola','cinder','gas','ice'];
  for(let stage=0;stage<8;stage++){
    const z=76-stage*22;
    await openSurveyRoute(page,read,stage);
    const end=await fight(stage);
    assert.equal(end.mode,'play','战斗途中 '+stage);
    assert.ok(end.secured);assert.deepEqual(end.materials,materialIds.slice(0,stage));
    assert.equal((await read()).closedGates[stage],true);
    if(stage===2){
      await page.reload();await page.getByRole('button',{name:'继续回收'}).click();await wait(500);
      assert.equal((await read()).secured,true);
    }
    assert.ok(await walk(page,read,1.6,z-2,{near:1.25,jump:true}), '找到样本 '+stage);
    await page.keyboard.press('f');
    await page.waitForFunction(n=>window.sodaDebug().materials.length===n,stage+1);
    const after=await read();assert.deepEqual(after.materials,materialIds.slice(0,stage+1));
    assert.equal(after.closedGates[stage],false);
    console.log('已封存',stage+1,after.materials.at(-1));
    if(stage===3){
      await page.keyboard.press('m');await page.getByRole('dialog',{name:'原料回收图'}).waitFor();await screenshot('ledger');
      await page.keyboard.press('Escape');
      await page.reload();await page.getByRole('button',{name:'继续回收'}).click();await wait(500);
      assert.equal((await read()).stage,4);assert.equal((await read()).materials.length,4);
    }
  }
  assert.ok(await walk(page,read,0,-86,{near:1.45,jump:true}));
  await page.keyboard.press('f');
  await page.getByRole('dialog',{name:'失落可乐已复原'}).waitFor({timeout:18000});
  await screenshot('ending');await page.reload();await page.getByRole('button',{name:'查看配方'}).click();
  await page.getByRole('dialog',{name:'失落可乐已复原'}).waitFor();
  await page.getByRole('button',{name:'地下试炼'}).click();
  await page.locator('.deck-objective').waitFor({timeout:16000});
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'返回标题'}).click();
  await page.getByRole('button',{name:'查看配方'}).click();
  await page.getByRole('button',{name:'重新远征'}).click();
  await page.getByRole('button',{name:'换约并出发'}).click();
  await page.locator('.boon-card').first().waitFor();await read();await page.locator('.field-console').waitFor();
  assert.equal((await read()).materials.length,0);assert.equal((await read()).stage,0);
  assert.deepEqual(errors,[]);console.log('八站、两次中途读档、合成与结局读档通过');
}finally{await browser.close();}
