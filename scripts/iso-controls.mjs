const MOVES=[
  {keys:['s','d'],x:1,z:0},{keys:['s'],x:Math.SQRT1_2,z:Math.SQRT1_2},{keys:['a','s'],x:0,z:1},
  {keys:['a'],x:-Math.SQRT1_2,z:Math.SQRT1_2},{keys:['w','a'],x:-1,z:0},{keys:['w'],x:-Math.SQRT1_2,z:-Math.SQRT1_2},
  {keys:['w','d'],x:0,z:-1},{keys:['d'],x:Math.SQRT1_2,z:-Math.SQRT1_2},
];

/** 模拟一段按屏幕方向的移动。 */
export async function move(page,dx,dz,millis,running=false){
  const heading=MOVES.reduce((a,b)=>a.x*dx+a.z*dz>=b.x*dx+b.z*dz?a:b);
  if(running)await page.keyboard.down('Shift');
  for(const key of heading.keys)await page.keyboard.down(key);
  await page.waitForTimeout(millis);
  for(const key of heading.keys)await page.keyboard.up(key);
  if(running)await page.keyboard.up('Shift');
}

/** 将正常的屏幕鼠标事件送到目标投影。 */
export async function point(page,target){
  const size=page.viewportSize();
  await page.mouse.move(Math.max(4,Math.min(size.width-4,target.x*size.width/100)),
    Math.max(4,Math.min(size.height-4,target.y*size.height/100)));
}

/** 逐段使用按键穿过路口，读坐标仅用于控制测试。 */
export async function walk(page,read,x,z,{speed=8,near=1.8,steps=32,jump=false,sustain}={}){
  for(let attempt=0;attempt<steps;attempt++){
    const scene=await read(),[px,,pz]=scene.position;
    const dx=x-px,dz=z-pz,distance=Math.hypot(dx,dz);
    if(distance<near)return true;
    if(sustain)await sustain(scene);
    await move(page,dx,dz,Math.min(600,Math.max(95,distance/speed*1000*.83)),speed>=7);
    const after=await read();
    if(Math.hypot(after.position[0]-px,after.position[2]-pz)<.38){
      if(jump)await page.keyboard.press('Space');
      await move(page,attempt%2?dz:-dz,attempt%2?-dx:dx,Math.min(340,120+attempt*12),speed>=7);
    }
  }
  return false;
}

/** 从现场舱口走维修支路，用正式交互给本区开闸，可接回地表战斗测试。 */
export async function openSurveyRoute(page,read,stage){
  const hatchZ=83-stage*22;
  if(!await walk(page,read,0,hatchZ,{near:1.4,jump:true}))throw Error('未抵达测绘舱口 '+stage);
  await page.keyboard.press('f');
  /** 读取实物门向，再通过移动和 F 键穿门。 */
  async function cross(to){
    const current=await read(),d=current.doors.find(door=>door.to===to);
    if(!d||!await walk(page,read,36+d.dx*6.75,d.dz*6.75,{near:1.55,speed:5}))throw Error('未抵达房门 '+to);
    await page.keyboard.press('f');
    await page.waitForFunction(id=>(window.sodaDebug().survey.inside??'arena')===id,to);
  }
  await page.waitForFunction(()=>window.sodaDebug().survey.inside==='entry');
  await cross('relay');
  if(!await walk(page,read,36,0,{near:1.75,speed:5}))throw Error('未抵达阀轮');
  await page.keyboard.press('f');await page.waitForFunction(n=>window.sodaDebug().survey.stations[n].relay,stage);
  await cross('split');await cross('arena');
}
