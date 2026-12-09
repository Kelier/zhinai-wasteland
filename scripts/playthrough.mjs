import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { move,point,walk } from './iso-controls.mjs';
import { playDepths } from './decks-check.mjs';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1400,height:900}});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
const read=()=>page.evaluate(()=>window.sodaDebug());
const wait=ms=>page.waitForTimeout(ms);
const screenshot=name=>page.screenshot({path:`../iso-${name}.png`});

/** 在浏览器中通过实际鼠标与按键清理一场战斗。 */
async function fight(stage){
  const [targetX,targetZ]=[[0,42],[0,6],[0,-32],[19,-56],[0,-70]][stage];
  const deadline=performance.now()+[50000,62000,70000,70000,65000][stage];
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
      if(state.mode!=='play'||state.title==='关闭反应堆核心'||state.stage>stage)return {...state,phases:[...phases],bossName};
      if(state.hp<66&&state.soda>0)await page.keyboard.press('Digit3');
      if(state.wave!==lastWave){
        console.log('战区',stage,'波次',state.wave,'剩余',state.remaining,'坐标',position.map(x=>x.toFixed(1)));
        lastWave=state.wave;
        if(stage===4&&state.boss)await screenshot('reactor');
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
  await page.goto(process.env.SODA_DEV_URL??'http://127.0.0.1:4638');
  await page.waitForFunction(()=>window.sodaDebug?.().state?.splatCount===110000,null,{timeout:20000});
  await page.getByRole('button',{name:'设置',exact:true}).click();
  await page.getByLabel('战斗难度').selectOption('assist');
  await page.getByRole('button',{name:'完成',exact:true}).click();
  assert.equal(await page.getByRole('list',{name:'远征进度'}).getByRole('listitem').count(),7);
  await page.getByRole('button',{name:'开始登陆'}).click();
  assert.deepEqual((await read()).closedGates,[true,true,true,true,true]);
  await wait(250);
  const original=(await read()).position;
  await page.keyboard.press('Space');await wait(175);
  assert.ok((await read()).position[1]>.7);
  await page.keyboard.press('Space');await wait(185);
  assert.ok((await read()).position[1]>1.6);
  await wait(900);
  await page.keyboard.press('Digit2');await wait(180);
  await page.mouse.click(868,328);await wait(170);
  assert.equal((await read()).state.ammo,5);
  await page.keyboard.press('KeyR');await wait(1670);
  assert.equal((await read()).state.ammo,6);
  await page.keyboard.press('Digit1');
  await move(page,0,-1,2680,true);
  assert.ok((await read()).position[2]<original[2]-17);
  let grapple=false;
  for(const hook of (await read()).hooks.filter(item=>item.screen.shown)){
    await point(page,hook.screen);
    await wait(95);
    if((await read()).state.grappleReady){
      await page.keyboard.press('KeyE');await wait(180);
      grapple=(await read()).state.grapple>0;break;
    }
  }
  assert.ok(grapple,'至少一个可达钩索可以在等轴准星下交互');
  await wait(930);
  const landing=(await read()).position;
  assert.ok(await walk(page,read,0,landing[2],{near:1.18,jump:true}),'钩索落点返回小镇主路');
  assert.ok(await walk(page,read,0,52,{near:1.75,jump:true}),'进入已加载的战区');
  for(let stage=0;stage<5;stage++){
    const entrance=[48,15,-24,-55,-64][stage];
    if(stage===4)assert.ok(await walk(page,read,0,-58.7,{near:1.85,jump:true}));
    if(stage>0)assert.ok(await walk(page,read,0,entrance,{near:stage===3?1.35:2.8,jump:true}),`前往战区 ${stage}`);
    if(stage===3){
      assert.ok(await walk(page,read,16.8,-55.5,{near:1.85,jump:true}));
      await screenshot('wreck-harbor');
    }
    if(stage===1){
      assert.equal((await read()).scanVisible,true);
      await screenshot('plaza-gameplay');
    }
    if(stage===2)await screenshot('factory-gameplay');
    const result=await fight(stage);
    if(stage<4){
      assert.equal(result.mode,'play');
      assert.equal(result.stage,stage+1);
      assert.match(result.bossName,[/角闩/,/回声阵列/,/倒瓶炉/,/锚索蟹/][stage]);
      const gateReadback=(await read()).closedGates;
      assert.ok(gateReadback.slice(0,stage+1).every(closed=>!closed));
      assert.ok(gateReadback.slice(stage+1).every(closed=>closed));
      assert.ok(result.boss===null);
      assert.equal(result.installed.length,stage+1+Number(stage>0&&process.env.SODA_WORKSHOP_CHECK==='1'));
      assert.equal(await page.locator('.chip-tray').count(),0);
      await page.getByText('芯片已安装',{exact:true}).waitFor();
      await screenshot('expedition-reward-'+stage);
      if(stage===0&&process.env.SODA_WORKSHOP_CHECK==='1'){
        assert.ok(await walk(page,read,3.4,29,{near:1.45,jump:true}),'可步行进入已通电维修台');
        await page.waitForFunction(()=>window.sodaDebug().state.prompt==='维修台 · 兑换芯片');
        const before=(await read()).state.caps;
        await page.keyboard.press('KeyF');
        await page.getByRole('dialog',{name:'现场维修台'}).waitFor();
        await page.getByRole('button',{name:/超压弹仓/}).click();
        assert.ok((await read()).state.installed.includes('rate'));
        assert.equal((await read()).state.caps,before-9);
        assert.ok(await page.getByRole('button',{name:/超压弹仓/}).isDisabled());
        await page.screenshot({path:'../expedition-workshop.png'});
        await page.keyboard.press('Escape');
        await page.locator('.field-console').waitFor();
        await page.reload();
        await page.getByRole('button',{name:'继续远征'}).click();
        await page.waitForFunction(()=>window.sodaDebug().state.installed.includes('rate'));
        assert.equal((await read()).state.caps,before-9);
        console.log('维修台实际购买、扣除瓶盖、防止重复安装、恢复检查点通过');
        
      }
      if(stage===0&&process.env.SODA_WORKSHOP_ONLY==='1')break;
      if(process.env.SODA_STATE_OUTPUT)await page.context().storageState({path:process.env.SODA_STATE_OUTPUT});
    }else{
      assert.equal(result.title,'关闭反应堆核心');
      assert.deepEqual(result.phases,[1,2,3]);
      await walk(page,read,0,-78,{near:1.8,jump:true});
      await page.waitForFunction(()=>window.sodaDebug().state.prompt==='关闭核心',null,{timeout:5000});
      await page.keyboard.press('KeyF');
      await page.waitForFunction(()=>window.sodaDebug().state.coreOff);
      assert.ok(await walk(page,read,0,-83.7,{near:1.35,jump:true}));
      await page.waitForFunction(()=>window.sodaDebug().state.prompt==='进入深井升降机',null,{timeout:6500});
      await page.keyboard.press('KeyF');
      await page.getByText('深井回声 · 下行',{exact:true}).waitFor();
      await page.locator('.deck-objective').waitFor({timeout:15000});
      const first=await page.evaluate(()=>window.sodaDeckDebug().state);
      assert.equal(first.index,0);
      await wait(950);
      await page.screenshot({path:'../expedition-first-depth.png'});
      await page.keyboard.press('KeyM');
      await page.getByRole('dialog',{name:'深井海图'}).waitFor();
      await page.keyboard.press('Escape');
      await page.reload();
      await page.getByRole('button',{name:'继续远征'}).click();
      await page.locator('.deck-objective').waitFor();
      assert.equal((await page.evaluate(()=>window.sodaDeckDebug().state)).index,0);
      const floors=Number(process.env.SODA_DEPTH_CHECK_COUNT??1);
      await playDepths(page,floors,process.env.SODA_STATE_OUTPUT);

    }
  }
  assert.deepEqual(errors,[]);
  if(process.env.SODA_WORKSHOP_ONLY!=='1')console.log('连续远征从登陆、战区自动解锁、反应堆关停到升降机及跨刷新续玩通过');
}finally{if(errors.length)console.log(errors);await browser.close();}
