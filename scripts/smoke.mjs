import { chromium } from '@playwright/test';
const browser = await chromium.launch({
  executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'],
});
const page=await browser.newPage({viewport:{width:1440,height:900}});
page.on('pageerror',error=>console.log('PAGE',error.message));
page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='warning') console.log(msg.type(),msg.text().slice(0,1600));});
await page.goto('http://127.0.0.1:4638');
await page.getByRole('button',{name:'开始登陆'}).waitFor();
await page.waitForFunction(()=>window.sodaDebug?.().state?.splatCount===110000, {timeout:20000});
await page.screenshot({path:'../menu.png'});
await page.getByRole('button',{name:'开始登陆'}).click();
await page.waitForTimeout(1000);
console.log('playing',await page.evaluate(()=>({lock:!!document.pointerLockElement,stats:window.sodaDebug().state.fps, mode:window.sodaDebug().state.mode})));
await page.screenshot({path:'../beach.png'});
await page.keyboard.down('Shift');
await page.keyboard.down('w');
await page.waitForTimeout(3200);
await page.keyboard.up('w');
await page.keyboard.up('Shift');
await page.waitForTimeout(1600);
console.log('town',await page.evaluate(()=>window.sodaDebug()));
await page.screenshot({path:'../town.png'});
await browser.close();
