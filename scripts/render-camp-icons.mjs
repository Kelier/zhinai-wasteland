import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';

const CELL_WIDTH=48;
const CELL_HEIGHT=40;
const FRAME_SIZE=320;
const browser=await chromium.launch({
 executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 args:['--enable-unsafe-swiftshader'],
});

try{
 const page=await browser.newPage();
 await page.route('**/camp-icon-studio',route=>route.fulfill({contentType:'text/html',body:'<canvas></canvas>'}));
 await page.goto((process.env.GAME_URL??'http://127.0.0.1:4672')+'/camp-icon-studio');
 const png=await page.evaluate(async({width,height,size})=>{
  const [N,{createRenderer},{createCourier,animateCourier},{OUTFITS,dressCourier},{ARSENAL},{createThreat}]=await Promise.all([
   import('/src/native/index.ts'),import('/src/render.ts'),import('/src/courier.ts'),
   import('/src/loadout/wardrobe.ts'),import('/src/loadout/arsenal.ts'),import('/src/threats/models.ts'),
  ]);
  const canvas=document.querySelector('canvas'),engine=createRenderer(canvas),scene=new N.Scene(),camera=new N.IsometricCamera();
  engine.resize(size,size,size);camera.aspect=1;
  Object.assign(engine.atmosphere,{grain:false,bloom:false,reflections:false,tilt:false,volume:false,ao:false,pixelInk:false,dither:false});
  const light=new N.DirectionalLight(0xffe1b6,1.45);light.position.set(-3,6,-4);
  scene.add(light,new N.HemisphereLight(0xe8ede4,0x8c7e85,1.0));
  const hero=createCourier(),crab=createThreat('ram',0);
  scene.add(hero.root,crab.root);
  const plate=document.createElement('canvas');plate.width=size;plate.height=size;
  const sample=plate.getContext('2d',{willReadFrequently:true});
  const atlas=document.createElement('canvas');atlas.width=width*(OUTFITS.length+1);atlas.height=height;
  const ink=atlas.getContext('2d');ink.imageSmoothingQuality='high';

  /** 同机位用两色清屏，只有模型覆盖处的两次像素值一致。 */
  function capture(target,background){
   scene.background.setHex(background);engine.draw(scene,camera,1.4,target);
   sample.drawImage(canvas,0,0,size,size);
   return sample.getImageData(0,0,size,size);
  }
  for(let slot=0;slot<=OUTFITS.length;slot++){
   const portrait=slot<OUTFITS.length;
   hero.root.visible=portrait;crab.root.visible=!portrait;
   if(portrait){
    dressCourier(hero,OUTFITS[slot].id);animateCourier(hero,2.8,{},ARSENAL.find(item=>item.id==='shock-tool'));
    hero.tool.root.visible=false;
   }else{crab.posture?.(1.05,.37,.4,0);crab.root.rotation.y=.12;}
   const target=new N.Vector3(0,portrait?.55:1,0);
   camera.follow(target,portrait?1.45:6,1,true,0,portrait?9:18,portrait?160:39);
   const mask=capture(target,0x0be00a),other=capture(target,0xbe09d8);
   let left=size,top=size,right=-1,bottom=-1;
   for(let i=0;i<mask.data.length;i+=4){
    const changed=[0,1,2].some(k=>Math.abs(mask.data[i+k]-other.data[i+k])>8);
    if(changed){mask.data[i+3]=0;continue;}
    const x=(i/4)%size,y=Math.floor(i/(4*size));
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   }
   if(right<=left||bottom<=top)throw new Error('营地图标缺少模型轮廓');
   // 换装取头肩部，怪物保留完整双钳和桅杆；两者使用相同的透明画框。
   if(portrait)bottom=top+Math.round((bottom-top)*.63);
   sample.putImageData(mask,0,0);
   const w=right-left+1,h=bottom-top+1,scale=Math.min((width-4)/w,(height-4)/h);
   const dw=Math.round(w*scale),dh=Math.round(h*scale);
   ink.drawImage(plate,left,top,w,h,slot*width+Math.floor((width-dw)/2),Math.floor((height-dh)/2),dw,dh);
  }
  return atlas.toDataURL('image/png').split(',')[1];
 },{width:CELL_WIDTH,height:CELL_HEIGHT,size:FRAME_SIZE});
 await writeFile(new URL('../src/assets/camp-tokens.png',import.meta.url),Buffer.from(png,'base64'));
}finally{await browser.close();}
