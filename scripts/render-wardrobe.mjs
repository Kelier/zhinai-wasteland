import {chromium} from '@playwright/test';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

const SIZE=320,ANGLES=[160,205,250,295,340,25,70,115];
const scratch=await mkdtemp(join(tmpdir(),'milk-fitting-'));
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:SIZE,height:SIZE}});
 await page.route('**/wardrobe-studio',route=>route.fulfill({contentType:'text/html',body:'<canvas></canvas>'}));
 await page.goto((process.env.GAME_URL??'http://127.0.0.1:4672')+'/wardrobe-studio');
 const ids=await page.evaluate(async size=>{
  const [N,{createRenderer},{createCourier,animateCourier},{ARSENAL},{dressCourier,OUTFITS},{piece}]=await Promise.all([import('/src/native/index.ts'),import('/src/render.ts'),import('/src/courier.ts'),import('/src/loadout/arsenal.ts'),import('/src/loadout/wardrobe.ts'),import('/src/island/builder.ts')]);
  const canvas=document.querySelector('canvas'),engine=createRenderer(canvas),scene=new N.Scene(),camera=new N.IsometricCamera();
  engine.resize(size,size,size);
  Object.assign(engine.atmosphere,{grain:false,bloom:false,reflections:false,tilt:false,volume:false,ao:true,pixelInk:false,dither:false,exposure:1.15});
  const key=new N.DirectionalLight(0xffedce,1.31);key.position.set(-3,5,-4);
  scene.background.setHex(0x465754);scene.add(key,new N.HemisphereLight(0xe6eee8,0x968d84,.96),new N.AmbientLight(0xc8d8da,.36));
  piece(scene,0x485b57,[0,-.04,0],[20,.055,20]);
  const actor=createCourier();scene.add(actor.root);const look=new N.Vector3(0,.55,0);camera.aspect=1;
  /** 摄影棚直接使用游戏角色、蒙皮和骨架，每个角度一张独立底片。 */
  window.fitShot=(id,angle)=>{
   dressCourier(actor,id);animateCourier(actor,2.8,{},ARSENAL.find(w=>w.id==='shock-tool'));actor.tool.root.visible=false;
   camera.follow(look,1.28,1,true,0,9,angle);engine.draw(scene,camera,1.6,look);return canvas.toDataURL().split(',')[1];
  };
  return OUTFITS.map(item=>item.id);
 },SIZE);
 for(const [row,id] of ids.entries())for(const [col,angle] of ANGLES.entries()){
  const picture=await page.evaluate(([id,angle])=>window.fitShot(id,angle),[id,angle]);
  await writeFile(join(scratch,row+'-'+col+'.png'),Buffer.from(picture,'base64'));
 }
 execFileSync('python3',['-c',`from PIL import Image
import sys, pathlib
d=pathlib.Path(sys.argv[1]); n=int(sys.argv[3]); out=Image.new("RGB",(8*n,5*n))
for i in range(5):
 for j in range(8):
  with Image.open(d/f"{i}-{j}.png") as im: out.paste(im.convert("RGB").resize((n,n),Image.Resampling.NEAREST),(j*n,i*n))
out.save(sys.argv[2],lossless=True,method=6)
# 从同一张正面底片取头肩，缩小后保留领带、背带与眼镜。
portraits=Image.new("RGB",(5*72,72))
for row in range(5):
 tile=out.crop((80,row*n+6,246,row*n+172))
 portraits.paste(tile.resize((72,72),Image.Resampling.LANCZOS),(row*72,0))
portraits.save(pathlib.Path(sys.argv[2]).with_name("wardrobe-portraits.webp"),lossless=True,method=6)`,scratch,fileURLToPath(new URL('../src/assets/wardrobe-turntable.webp',import.meta.url)),String(SIZE)]);
}finally{await browser.close();await rm(scratch,{recursive:true,force:true});}
