import {useLayoutEffect,useRef} from 'react';
import {GODS} from './catalog';

type Point=readonly [number,number];
type Form=readonly Point[];
export const ENGRAVINGS={
  fault:['#c0a8ec','#f6c58c'],storm:['#7cdecf','#f6da83'],steam:['#96d6e0','#f5a675'],
  aegis:['#bfd184','#ffdc86'],comet:['#edac73','#a6dcda'],harpoon:['#a0ceca','#e7af79'],
  glassWake:['#91ddcb','#bbacf4'],palimpsest:['#efa179','#b3e2cf'],
} as const;
export type SealId=keyof typeof ENGRAVINGS;
const INK='#15232e',CREAM='#f4e4b6';
const TAU=Math.PI*2;

/** 用固定像素版面印制合签的海港夜景与铜刻器物，缩略图仅保留中心印记。 */
export function Engraving({id,mini=false}:{id:SealId;mini?:boolean}){
  const ref=useRef<HTMLCanvasElement>(null);
  useLayoutEffect(()=>{
    const ctx=ref.current?.getContext('2d');if(!ctx)return;
    const [tone,gold]=ENGRAVINGS[id],w=mini?72:448,h=mini?72:180;
    ctx.clearRect(0,0,w,h);
    /** 各器物由闭合墨版叠印，边缘保留深色刻线。 */
    function shape(points:Form,fill:string,edge=INK,width=1.6):void{
      const c=ctx!;c.beginPath();for(const [i,[x,y]] of points.entries()){if(i)c.lineTo(x,y);else c.moveTo(x,y);}
      c.closePath();c.fillStyle=fill;c.fill();if(width){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
    }
    /** 以短线雕出光口、绳索和金属接缝。 */
    function line(points:Form,color:string,width=1):void{
      const c=ctx!;c.beginPath();for(const [i,[x,y]] of points.entries()){if(i)c.lineTo(x,y);else c.moveTo(x,y);}
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    /** 实心铆钉与空心轨道使用相同的圆心。 */
    function ring(x:number,y:number,r:number,color:string,width=1,fill=false):void{
      const c=ctx!;c.beginPath();c.arc(x,y,r,0,TAU);if(fill){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.lineWidth=width;c.stroke();}
    }
    /** 四向闪光在低分辨率仍保留尖角。 */
    function star(x:number,y:number,r:number,color:string):void{
      shape([[x,y-r],[x+r*.21,y-r*.19],[x+r*.67,y],[x+r*.20,y+r*.19],[x,y+r],[x-r*.19,y+r*.18],[x-r*.67,y],[x-r*.2,y-r*.19]],color,INK,0);
    }
    /** 锚臂、斜面与锚环来自同一枚配给锚的刻版。 */
    function anchor():void{
      ctx!.save();ctx!.rotate(.29);
      shape([[-5,-33],[5,-33],[5,21],[20,13],[27,3],[23,2],[36,-8],[35,11],[31,9],[24,26],[0,40],[-23,27],[-32,11],[-36,13],[-36,-7],[-22,2],[-27,4],[-18,15],[-5,22]],gold);
      shape([[0,-29],[5,-31],[5,21],[0,30]],tone);line([[-12,-18],[13,-18]],CREAM,4);
      ring(0,-38,8,gold,4);ring(0,-38,5,INK,2);line([[-29,10],[-20,22],[-3,30]],CREAM,1.5);
      for(let i=0;i<5;i++)line([[-4,-10+i*5],[3,-13+i*5]],INK);ctx!.restore();
    }
    /** 两侧蚀刻的碎片有自己的切面，沿断口接光。 */
    function wing(sign:number):void{
      ctx!.save();ctx!.scale(sign,1);
      shape([[1,14],[10,-4],[46,-36],[36,-9],[20,4],[37,-2],[25,15],[8,22]],tone);
      shape([[8,14],[19,-7],[45,-35],[29,-8]],CREAM);shape([[10,18],[27,2],[19,13]],gold);
      line([[11,10],[25,-13],[39,-28]],INK,1.4);ctx!.restore();
    }
    /** 铆接面甲、颊甲与领圈按海港守护犬的版形逐层套印。 */
    function figurehead():void{
      const c=ctx!;c.save();c.translate(196,91);c.scale(.90,.90);
      c.fillStyle='#233841';c.beginPath();c.arc(3,-4,48,0,TAU);c.fill();
      ring(3,-4,45,'#7a806e',.7);ring(3,-4,40,'#536863',.8);
      shape([[-51,53],[-34,31],[-27,10],[-23,-6],[-29,-30],[-37,-49],[-11,-36],[-3,-48],[2,-64],[15,-39],[21,-29],[30,-26],[42,-15],[62,-9],[64,-2],[54,4],[31,8],[20,16],[11,35],[23,48],[31,54]],'#485c59','#101f29',2);
      shape([[-34,-47],[-14,-36],[-8,-21],[-21,-27]],'#bd986b');shape([[-4,-38],[2,-58],[10,-41],[12,-29]],tone);
      shape([[-20,-18],[-5,-24],[11,-31],[26,-24],[34,-17],[20,-13],[7,-15],[-3,0],[-20,10]],'#9b9d83');
      shape([[-16,-16],[10,-29],[22,-25],[9,-22],[-4,-13]],CREAM);
      shape([[12,-15],[25,-22],[33,-15],[58,-9],[49,-6],[31,-8],[18,-4]],'#c6b28c');
      shape([[23,-10],[29,-14],[45,-10],[34,-8]],gold);
      shape([[49,-9],[61,-9],[64,-3],[55,-1],[51,-2]],INK);
      line([[57,1],[44,2],[28,1],[14,8]],INK,1.9);
      shape([[-18,10],[-6,-4],[7,-12],[13,-8],[6,1],[-1,14],[-17,28],[-30,35]],'#677e71');
      shape([[-18,19],[2,-1],[-3,9],[-16,25],[-27,32]],tone,INK,.7);
      shape([[-32,37],[-15,27],[4,15],[14,11],[9,21],[-6,34],[-24,43]],'#b49670');
      shape([[-33,43],[-15,40],[8,24],[5,33],[22,47],[2,52],[-49,55]],'#2e4548');
      line([[-34,45],[-13,39],[10,23]],gold,2);
      for(let j=0;j<8;j++)line([[-16+j*2.2,2+j*.35],[-11+j*2,-7+j*.42]],'#465a55',.8);
      for(let j=0;j<8;j++)line([[-35+j*5,49],[-23+j*4,43]],'#829186',.9);
      ring(15,-17,4,INK,1,true);ring(15,-17,2.1,tone,1,true);
      for(const [x,y] of [[8,-33],[-17,-20],[-13,23],[6,20],[-26,39]])ring(x,y,1.45,gold,1,true);
      c.restore();
    }
    ctx.save();
    if(!mini){
      const sky=ctx.createLinearGradient(0,0,w,h);sky.addColorStop(0,'#0c1823');sky.addColorStop(.62,'#223944');sky.addColorStop(1,'#15232f');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
      ctx.save();ctx.globalAlpha=.39;
      for(let i=0;i<125;i++){const x=(i*113+47)%w,y=(i*i*13+11*i+9)%134;ctx.fillStyle=i%3===0?gold:tone;ctx.fillRect(x,y,i%7===0?2:1,1);}
      for(let j=0;j<7;j++)line(Array.from({length:46},(_,i)=>[i*10,128+j*6+Math.sin(i*.46+j*.46)*(2+j*.37)] as Point),tone,.8);
      ctx.restore();
      // 远景港口与海图经纬线分开刻印，留出左侧标题区。
      for(let i=0;i<28;i++){const x=i*18,y=148-(i*13%25);shape([[x,161],[x,y],[x+5,y],[x+5,y-5],[x+10,y-5],[x+10,y],[x+15,y],[x+15,161]],'#17262e',INK,.5);}
      for(const x of [155,198,419]){line([[x,145],[x,116],[x+24,109],[x+4,121]],'#577170',1);line([[x+20,111],[x+20,125]],'#577170');}
      figurehead();ctx.translate(345,94);ctx.scale(1.27,1.27);
      ctx.save();ctx.globalAlpha=.55;ring(0,0,53,gold,.5);ring(0,0,47,tone,.6);
      for(let i=0;i<60;i++){const a=i*TAU/60,rr=i%5===0?49:52;line([[Math.sin(a)*rr,Math.cos(a)*rr],[Math.sin(a)*54,Math.cos(a)*54]],gold,.7);}
      ctx.restore();star(-58,-22,4,CREAM);star(49,27,3,tone);
    }else{ctx.translate(36,36);ctx.scale(.68,.68);}
    switch(id){
      case 'fault':
        for(const sign of [-1,1])shape([[sign*45,30],[sign*24,8],[sign*12,22],[sign*19,40]],'#48606b',gold,1);
        anchor();star(23,-30,7,CREAM);break;
      case 'glassWake':
        wing(-1);wing(1);shape([[0,-20],[11,0],[0,19],[-10,0]],gold);
        shape([[0,-15],[5,-1],[-3,6]],CREAM);break;
      case 'storm':
        for(let i=0;i<3;i++){ctx.save();ctx.rotate(i*TAU/3);
          shape([[-3,-13],[-12,-30],[-4,-47],[12,-43],[4,-30],[12,-15]],tone);line([[-6,-16],[-10,-29],[-3,-41]],CREAM,2);ctx.restore();}
        ring(0,0,17,gold,3);shape([[4,-21],[-13,4],[-2,4],[-6,23],[14,-5],[4,-4]],gold);break;
      case 'steam':
        for(let i=0;i<3;i++){const x=-18+i*17;
          shape([[x,9],[x-9,-2],[x-5,-14],[x+2,-21],[x-1,-32],[x+6,-42],[x+7,-27],[x+11,-15],[x+3,-4]],i===1?CREAM:tone);}
        shape([[-32,8],[30,8],[24,20],[10,30],[8,36],[-9,36],[-11,29],[-25,21]],gold);line([[-28,12],[23,12]],CREAM,2);
        for(let i=0;i<6;i++)line([[-18+i*6,18],[-12+i*5,25]],INK,1);break;
      case 'aegis':
        ring(0,-31,11,gold,3);shape([[-24,-17],[-11,-29],[11,-29],[24,-17],[16,-12],[-16,-12]],gold);
        shape([[-18,-12],[18,-12],[14,23],[0,32],[-14,23]],tone);shape([[0,-9],[10,16],[0,25],[-8,16]],CREAM);
        for(const x of [-15,0,15])line([[x,-12],[x*.76,22]],INK,2);shape([[-18,23],[18,23],[11,32],[0,37],[-12,32]],gold);break;
      case 'comet':
        shape([[-39,36],[-13,-3],[6,-20],[38,-37],[23,-4],[4,15]],gold);shape([[-33,30],[-7,1],[5,4]],tone);
        shape([[39,-37],[24,-8],[7,-18]],CREAM);shape([[-1,-12],[-23,-6],[-37,10],[-18,4]],tone);
        shape([[18,0],[12,22],[-4,35],[3,16]],tone);ring(11,-10,6,INK,2);break;
      case 'harpoon':
        for(let i=0;i<3;i++){ctx!.beginPath();ctx!.ellipse(-13+i*4,19-i*3,18,10,-.55,.1,TAU);ctx!.strokeStyle=i%2?gold:tone;ctx!.lineWidth=2;ctx!.stroke();}
        shape([[-30,35],[-26,37],[20,-15],[29,-17],[40,-40],[17,-32],[20,-27]],gold);shape([[39,-39],[27,-21],[21,-27]],CREAM);
        line([[-24,26],[17,-22]],tone,2);break;
      case 'palimpsest':
        for(let i=0;i<2;i++){ctx.save();ctx.translate(i?8:-7,i?-7:7);ctx.rotate(i?.32:-.29);
          shape([[-22,-22],[22,-22],[22,22],[-22,22]],i?'#29504f':'#7f5048',i?tone:gold,3);line([[-17,15],[-17,-16],[16,-16],[16,15],[-17,15]],CREAM,1);
          line([[-9,6],[-3,0],[-6,-8],[4,-3],[12,-7],[8,2],[12,7],[0,11],[-9,6]],i?tone:gold,3);ctx.restore();}break;
    }
    ctx.restore();
  },[id,mini]);
  return <canvas ref={ref} className={mini?'oracle-glyph':'oracle-engraving'} width={mini?72:448} height={mini?72:180} aria-hidden="true"/>;
}

/** 用最有辨识度的器物代表选签的主神。 */
export function godEmblem(god:number):SealId{
 const marks:readonly SealId[]=['glassWake','comet','aegis','fault','palimpsest','steam'];
 return marks[god%GODS.length]!;
}
