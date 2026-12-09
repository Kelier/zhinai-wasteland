import { chromium } from '@playwright/test';
import { mkdtemp,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const store=await mkdtemp(join(tmpdir(),'frog-plates-'));
const browser=await chromium.launch({executablePath:process.env.SODA_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:400,height:320}});
 await page.route('**/plate-studio',r=>r.fulfill({contentType:'text/html',body:'<style>*{margin:0}</style><canvas></canvas>'}));
 await page.goto((process.env.GAME_URL??'http://127.0.0.1:4672')+'/plate-studio');
 await page.evaluate(async()=>{
  const [N,{createThreat},{assembleColossus},{THEMES},{createRenderer}]=await Promise.all([import('/src/native/index.ts'),import('/src/threats/models.ts'),import('/src/decks/colossus.ts'),import('/src/decks/layout.ts'),import('/src/render.ts')]);
  const canvas=document.querySelector('canvas'),renderer=createRenderer(canvas),scene=new N.Scene(),cam=new N.IsometricCamera();
  renderer.resize(400,320,400);cam.aspect=1.25;
  Object.assign(renderer.atmosphere,{volume:false,tilt:false,reflections:false,grain:false,dither:false,bloom:false,ao:true,exposure:1.05});
  const key=new N.DirectionalLight(0xffddb4,1.62);key.position.set(-6,8,5);
  scene.add(key,new N.HemisphereLight(0xbbe7e1,0x7c5367,.77));
  const kinds=['ram','ram','array','array','ram','foundry','dredge','boss'];
  let actor;
  /** 两次相同机位拍摄的背景差值给出模型遮罩，灯光和轮廓来自游戏模型。 */
  window.plate=index=>{
    if(actor)scene.remove(actor.root);
    const i=Math.floor(index/4),j=index%4;
    actor=index<32?createThreat(['can','drone','heavy',kinds[i]][j],i):assembleColossus(THEMES[index-32]);
    scene.add(actor.root);actor.posture?.(1.05,.37,.4,0);actor.root.rotation.y=index<32?.12:-.15;
    const zero=new N.Vector3(0,1,0);
    cam.follow(zero,5,1,true,0,18,39);actor.root.updateMatrixWorld(true);
    let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
    actor.root.traverse(n=>{if(!(n instanceof N.Mesh)||!n.visible)return;const a=n.geometry.getAttribute('position');if(!a)return;
      for(let k=0;k<a.count;k++){const v=new N.Vector3(a.array[k*3],a.array[k*3+1],a.array[k*3+2]).applyMatrix4(n.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
       left=Math.min(left,v.x);right=Math.max(right,v.x);bottom=Math.min(bottom,v.y);top=Math.max(top,v.y);}});
    const ang=39*Math.PI/180;const target=zero.clone().addScaledVector(new N.Vector3(Math.cos(ang),0,-Math.sin(ang)),(left+right)*.5);
    target.y+=(bottom+top)*.5/Math.cos(Math.PI/10);
    cam.follow(target,Math.max(top-bottom,(right-left)/1.25)*1.19,1,true,0,18,39);
    return [0x013904,0xe70bef].map(bg=>{scene.background.setHex(bg);renderer.draw(scene,cam,1.4,target);return canvas.toDataURL().split(',')[1];});
  };
 });
 for(let i=0;i<50;i++){const pair=await page.evaluate(i=>window.plate(i),i);for(let k=0;k<pair.length;k++)await writeFile(join(store,i+'-'+k+'.png'),Buffer.from(pair[k],'base64'));}
 execFileSync('python3',[fileURLToPath(new URL('./ink-field-plates.py',import.meta.url)),store,fileURLToPath(new URL('../src/assets/',import.meta.url))],{stdio:'inherit'});
}finally{await browser.close();await rm(store,{recursive:true,force:true});}
