import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:960,height:600}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/fauna-check.html',route=>route.fulfill({contentType:'text/html',body:'<style>*{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>'}));
  await page.goto((process.env.GAME_URL??'http://127.0.0.1:4672')+'/fauna-check.html');
  const report=await page.evaluate(async()=>{
    const [{Game,DEFAULT_SETTINGS},{Vector3},{COLONIES},{ZONES}]=await Promise.all([import('/src/game.ts'),import('/src/native/index.ts'),import('/src/threats/fieldGuide.ts'),import('/src/rules.ts')]);
    const canvas=document.querySelector('canvas'),g=new Game(canvas,{...DEFAULT_SETTINGS,volume:0},()=>{},()=>{});
    await g.scanReady;cancelAnimationFrame(g.renderFrame);
    const patterns=[];
    // 使用游戏内普通状态机，观察每次释放之前的可见预警和释放后的子判定。
    const reader=g.playBeat.bind(g);let fired=[];
    g.playBeat=(unit,plan,beat,hue)=>{fired.push(beat.type);reader(unit,plan,beat,hue);};
    for(let i=0;i<8;i++){
      g.stage=i;g.resetStage(false);g.mode='play';g.started=true;g.elapsed=5;
      const bossKind=ZONES[i].waves.flat().find(k=>!['can','heavy','drone'].includes(k));
      for(const [rank,kind] of ['can','drone','heavy',bossKind].entries()){
        g.spawnEnemy(kind,[0,0,76]);const mob=g.enemies.at(-1);mob.position.set(0,0,76);
        for(const [tier,sequence] of [0,1,3].entries()){
          g.mode='play';g.position.set(0,0,82);g.prevDamage=5;mob.pattern=sequence;mob.attack=0;mob.rush=0;mob.flinch=0;mob.plan=null;mob.hp=mob.max;
          const origin=mob.position.clone().setY(.96),target=g.position.clone().setY(.96);
          fired=[];g.conduct(mob,.001,origin,target,6,false);
          const plan=mob.plan,before=fired.length;
          const visible=g.effects.filter(e=>e.mesh.userData.tell===plan).length;
          const expected=plan.beats.map(b=>b.type),windup=plan.windup;
          g.conduct(mob,windup+plan.beats.at(-1).delay+.001,origin,target,6,false);
          patterns.push({move:COLONIES[i].species[rank].moves[tier].name,ready:before,visible,correct:visible===expected.length&&JSON.stringify(fired)===JSON.stringify(expected),exposed:mob.exposed});
        }
      }
    }
    // 真实弹丸命中产生擦弹奖励；墙后与空闪都不授予。
    g.stage=0;g.resetStage(false);g.mode='play';g.started=true;g.position.set(0,0,80);g.elapsed=4;g.prevDamage=-4;
    const before=g.hp;g.counter.dash(4);g.dashTimer=.23;
    g.enemyShot(new Vector3(0,.92,79),new Vector3(0,0,1),12,8);g.updateProjectiles(.08);
    const graze=g.counter.consume(4.01,true);
    g.counter.dash(5);const empty=g.counter.consume(5.05,true);
    const cover=g.world.physics.add([0,1,79],[3,2,.18]);
    g.elapsed=6;g.counter.dash(6);g.dashTimer=.22;
    g.enemyShot(new Vector3(0,.92,78.65),new Vector3(0,0,1),12,8);g.updateProjectiles(.14);
    const safe=g.counter.consume(6.01,true);g.world.physics.enable(cover,false);
    const damage=g.hp!==before;
    g.stage=0;g.resetStage(false);g.mode='paused';g.shot=null;g.position.set(-3.28,0,79.08);
    g.courier.root.position.copy(g.position);g.courier.root.rotation.y=-1.95;
    g.updateCamera=()=>g.camera.follow(new Vector3(-3.60,1.18,77.78),5.35,0,true);
    g.world.scene.roofFocus=g.position.clone().setY(.73);
    const renderer=g.pixel.renderer,original=renderer.set.bind(renderer);
    let option='all';
    renderer.set=(pipeline,name,value)=>{
      if(option==='sun'&&name==='shadowOn')value=0;
      if(option==='lamp'&&name==='localLamp')value=-1;
      if(option==='glow'&&name==='bloomOn')value=0;
      original(pipeline,name,value);
    };
    /** 用同一相机、模型和时刻读回 RGBA。 */
    function sample(which){
      option=which;
      for(let j=0;j<4;j++){g.clock=6;g.lastFrame=1000;g.frame(1000);cancelAnimationFrame(g.renderFrame);}
      const gl=renderer.gl,bytes=new Uint8Array(canvas.width*canvas.height*4);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return bytes;
    }
    sample('all');const baseline=sample('all'),pixels={};
    for(const key of ['sun','lamp','glow']){
      const other=sample(key);let changed=0;
      for(let i=0;i<other.length;i+=4){
        if(Math.max(...[0,1,2].map(k=>Math.abs(other[i+k]-baseline[i+k])))>6)changed++;
      }
      pixels[key]=changed;
    }
    const glError=renderer.gl.getError();g.dispose();return {patterns,pixels,glError,graze,empty,safe,damage};
  });
  assert.equal(report.patterns.length,96);assert.equal(new Set(report.patterns.map(p=>p.move)).size,96);
  assert.ok(report.patterns.every(p=>p.ready===0&&p.visible>0&&p.correct&&p.exposed>0));
  assert.deepEqual(report.graze,{dash:true,perfect:true});assert.equal(report.empty.perfect,false);
  assert.equal(report.safe.perfect,false);assert.equal(report.damage,false);
  assert.equal(report.glError,0);assert.deepEqual(errors,[]);
  for(const count of Object.values(report.pixels))assert.ok(count>20,JSON.stringify(report.pixels));
  console.log('96 套招式均先显示预警再依次结算；擦弹、空闪和掩体均通过。光照读回',report.pixels);
  await page.goto(process.env.GAME_URL??'http://127.0.0.1:4672');
  await page.getByRole('button',{name:'异物志',exact:true}).click();
  const guide=page.getByRole('dialog',{name:'八站异物志'});
  await guide.locator('nav button').nth(1).click();await guide.getByRole('button',{name:'守卫',exact:true}).click();
  assert.equal(await guide.locator('h3').textContent(),'末班潜钟');
  assert.equal(await guide.locator('ol li').count(),3);
  if(process.env.GUIDE_CAPTURE)await page.screenshot({path:process.env.GUIDE_CAPTURE});
  await guide.getByRole('button',{name:'深井 · 十八层'}).click();
  await guide.getByRole('button',{name:'18 碳酸心室'}).click();
  assert.equal(await guide.locator('h3').textContent(),'极夜母盘');
  assert.ok((await guide.textContent()).includes('极夜开瓶'));
  await page.keyboard.press('Escape');await page.getByRole('button',{name:'从沙滩出发'}).waitFor();
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'异物志',exact:true}).click();
  const width=await guide.evaluate(el=>({scroll:el.scrollWidth,width:el.clientWidth}));assert.ok(width.scroll<=width.width+1,JSON.stringify(width));
  assert.deepEqual(errors,[]);console.log('地表与深井图鉴在标题菜单可查阅，窄屏没有水平溢出。');
}finally{await browser.close();}
