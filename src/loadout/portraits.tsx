import { useEffect,useRef } from 'react';
import type { WeaponSpec } from './arsenal';
import type { Skill } from './skills';

/** 将 RGBA 填充在像素网格上，所有图案按最近邻放大。 */
type Pixel=(x:number,y:number,w:number,h:number,color:string)=>void;
const INK='#10242d';
const STEEL='#617780';
const EDGE='#bdc7b2';
const GRIP='#354957';

/** 按武器形体画出有轮廓、机构和握把的设备图。 */
function drawWeapon(px:Pixel,weapon:WeaponSpec):void{
  const hue='#'+weapon.tint.toString(16).padStart(6,'0');
  const series=[...weapon.id].reduce((sum,character)=>sum+character.charCodeAt(0),0)%4;
  if(weapon.slot!=='melee'){
    const short=weapon.art==='pistol';
    const stock=short?20:9;
    const housing=weapon.art==='launcher'?9:weapon.art==='beam'?7:5;
    const length=weapon.art==='lance'?29:weapon.art==='carbine'?24:short?15:22;
    px(stock-1,17,10,6,INK);px(stock+3,18,10,4,GRIP);
    px(stock+4,11,19,housing+4,INK);px(stock+5,12,17,housing+2,STEEL);
    px(stock+5,12,17,1,EDGE);px(stock+7,15,14,2,hue);
    px(stock+19,13,length,6,INK);px(stock+20,14,length-3,3,STEEL);
    px(stock+19,16,length-2,1,weapon.art==='beam'?hue:EDGE);
    px(stock+16,19,5,10,INK);px(stock+17,20,3,7,GRIP);
    px(stock+8,19,6,7,INK);px(stock+9,20,4,5,hue);
    if(weapon.art==='scatter')px(stock+22,18,14,3,EDGE);
    if(weapon.art==='lance'){px(stock+9,10,10,2,INK);px(stock+11,10,4,1,hue);}
    if(weapon.art==='launcher')px(stock+24,12,10,8,GRIP);
    if(weapon.art==='beam'||weapon.mode==='arc'){
      for(let i=0;i<4;i++)px(stock+10+i*3,13,1,7,hue);
    }
    px(stock+length+17,14,3,3,hue);
    for(let notch=0;notch<series+1;notch++){
      px(stock+6+notch*3,17,1,2,'#e1dbc0');px(stock+23+notch*3,14,1,2,GRIP);
    }
    px(stock+4,12,2,2,'#e8dac0');px(stock+22,17,2,1,'#92cab9');
    if(weapon.mode==='frost')for(let i=0;i<3;i++)px(stock+22+i*3,11,2,2,'#d8f3ff');
    return;
  }
  const hammer=weapon.art==='maul'||weapon.art==='gauntlet';
  const length=weapon.art==='sabre'?41:weapon.art==='hook'?37:weapon.art==='blade'?31:25;
  for(let i=0;i<length;i++){
    const x=14+i,y=27-Math.floor(i*.42),wide=hammer?2:weapon.art==='sabre'?5:3;
    px(x,y,1,wide+3,INK);
    px(x,y+1,1,wide,hammer?GRIP:STEEL);
    if(i>9&&!hammer)px(x,y+1,1,1,hue);
  }
  for(let notch=0;notch<series+2;notch++)px(15+notch*2,28,1,3,EDGE);
  px(12,28,12,4,INK);px(13,29,10,2,GRIP);px(22,22,7,3,EDGE);px(13,29,2,2,hue);
  if(hammer){
    const x=14+length-5;
    px(x,11,14,11,INK);px(x+1,12,12,9,STEEL);px(x+2,12,8,2,EDGE);px(x+10,14,3,5,hue);
  }
  if(weapon.art==='hook'){px(49,10,9,4,STEEL);px(56,11,3,8,hue);px(53,18,5,2,INK);}
  if(weapon.form==='frost')for(let i=0;i<5;i++)px(32+i*4,18-Math.floor(i*1.5),1,1,'#c2e9ff');
}

/** 画出技能的电路板纹样及与实际效果一一对应的符号。 */
function drawSkill(px:Pixel,skill:Skill,tone:string):void{
  px(6,12,51,18,INK);px(8,13,46,16,'#294953');px(10,11,42,2,STEEL);
  px(27,16,11,11,tone);px(28,17,9,9,INK);px(24,27,17,1,EDGE);
  px(21,19,4,1,tone);px(24,15,1,9,tone);px(37,22,5,1,tone);px(41,18,1,6,tone);
  const offset=skill.trigger==='dash'||skill.trigger==='melee'?2:0;
  for(let i=0;i<4;i++){
    const y=16+i*3;
    px(10,y,11+i*2,1,i%2===offset%2?tone:STEEL);
    px(42,y,11-i,1,i%2===0?STEEL:tone);
  }
  const pattern={
    pressure:['x x',' x ','x x'],conduit:[' xx',' x ','xx '],frost:['x x','xxx','x x'],
    draw:['x  ','xx ','x  '],shield:['xxx','x x',' x '],repair:[' x ','xxx',' x '],
    overdrive:['x x',' xx','x x'],stride:['   ','xxx',' xx'],reserve:['xxx','x x','xxx'],
    recycle:['xx ','x x',' xx'],reset:[' x ','x x','xxx'],
  }[skill.effect];
  pattern.forEach((line,y)=>[...line].forEach((symbol,x)=>{if(symbol==='x')px(29+x*2,18+y*2,2,2,tone);}));
}

/** 画布只呈现设备插图，名称和属性始终由可访问的文字提供。 */
export function EquipmentPortrait({weapon,skill,tone='#a4e5cd'}:{weapon?:WeaponSpec;skill?:Skill;tone?:string}){
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if(!ctx)return;
    ctx.clearRect(0,0,64,42);
    const px:Pixel=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
    if(weapon)drawWeapon(px,weapon);
    else if(skill)drawSkill(px,skill,tone);
  },[weapon,skill,tone]);
  return <canvas ref={canvas} width={64} height={42} className="equipment-portrait" aria-hidden="true"/>;
}
