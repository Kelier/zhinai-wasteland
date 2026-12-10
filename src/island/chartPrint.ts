import {islandHalfWidth} from '../physics';
import type {Footprint} from '../post/chart';
import {groundPoint,NORTH_COAST,PROVINCES,provincePaths,REGION_DEPTH,regionAt,SOUTH_COAST,SOUTH_HUB} from './regions';

type Pair=readonly [number,number];
export interface ChartView {w:number;h:number;cx:number;cy:number;z:number;xx:number;xz:number;yx:number;yz:number}

/** 舆图投影保留真实坐标，竖屏将纵贯地表的行程转向上方。 */
export function chartView(stage:number,detail:boolean,compact:boolean):ChartView{
  if(detail)return {w:384,h:216,cx:192,cy:109,z:SOUTH_HUB-stage*REGION_DEPTH,xx:2.42,xz:-.8,yx:.33,yz:1.92};
  return compact?{w:308,h:342,cx:154,cy:171,z:(NORTH_COAST+SOUTH_COAST)/2,xx:1.05,xz:-.11,yx:.16,yz:.55}
    :{w:488,h:224,cx:244,cy:119,z:(NORTH_COAST+SOUTH_COAST)/2,xx:.46,xz:-.78,yx:.72,yz:.17};
}
/** 地形、实测路径与动态指针共用同一投影。 */
export function chartPoint(view:ChartView,x:number,z:number):Pair{
  return [view.cx+x*view.xx+(z-view.z)*view.xz,view.cy+x*view.yx+(z-view.z)*view.yz];
}
/** 逐像素反投影到实际海岸，剖面的厚度仅在海岸以外显现。 */
export function chartWorld(v:ChartView,sx:number,sy:number):Pair{
  const dx=sx-v.cx,dy=sy-v.cy,d=v.xx*v.yz-v.xz*v.yx;
  return [(v.yz*dx-v.xz*dy)/d,v.z+(v.xx*dy-v.yx*dx)/d];
}

export const WONDER_PLATES:readonly string[][]=[
 ['      hh       ','    hhhchh     ','   hcddcdch    ','  hcdhdcdhch   ','  hdddhchddh   ','  hccccccccch  ','  hcddhchddh   ','   hchdcdhch   ','   dhhdcdhhd   ','   dd hhh dd   ','  dhd  c  dhd  ',' dhhd  c  dhhd ','dddddcccccddddd'],
 ['     dd   dd    ','     hh   hh    ','   hhhhhhhhh    ','  dcdhdhdhdhh   ','hhcccccccccccchh',' ddddddhhhhhhd  ','  dchcdccdccd   ','   dcdccdcd     ','    cchhhc      ','      chc       ','       h        '],
 ['       hhh      ','    hhchhchh    ','  hhccchdccchh  ',' hchddchchddcch ','hhccchhcchcchchh',' dddcddccdcddd  ','    cdcchcdc    ','    d dhcd c    ','     dchd       ','    dchd        ','  ddcchchdd     ',' dddcdccdcdd    '],
 ['ddhhhhhh       ','dcdhhchd       ','ddchchhdhh     ',' dchchchch     ','  dchccchhhhh  ','   hhchchhchd  ','   dccchchch   ','    dddchchchh ','       chchchhd','      chhhchhhd','  cccchhhhhchhc'],
 ['      hh       ','     hcch      ','     dhhd      ','    dchhcd     ','   dhhhhchd    ','   hccchcch    ','   hcddhcch    ','   hccchhch    ','   dhcccchd    ','   ddhchhdd    ','   dcdhhccd    ','  dhcdhhcdhd   ','ddhhhhhhhhhhdd '],
 ['hd           dh','hch         hch',' hch  hhh  hch ','  hchddcddhch  ','   hhcchcchh   ','   dhhhhhhc    ','    hchhhch    ','     hchch     ','      hch      ','       h       ','      chc      ','  dddchhhcddd  ',' ddccdddddccdd '],
 ['     hhhhh      ','   hhccdcchh    ','  hcd     dch   ',' hcd       dch  ',' hc    hh   ch  ',' hc   hch   ch  ',' hcd dhhd  dch  ','  hcdhh   dch   ','   hch   hch    ','  hcdhhhchh     ','hhchhccchh      ','dddccddccddddd  '],
 ['        h       ','       hch      ','   h   hch   h  ','  hch hcch  hch ','  hch hcch hcch ',' hcdh hcch hcch ',' hcdh hcdh hcdh ','  hch hcdh hcdh ','  hch  hch hch  ','   hch hch ch   ','    hhchchch    ',' ddchhhhhhhhcdd ','ddccccdddddccddd']
];

const QUARTER_PLATES:readonly string[][]=[
 ['  dhhccchhhh   ',' hccccddddddh  ',' ddhhhhhccchh  ','hccccdddddddh  ','ddhhhhhhcccchh ',' hccccdddddddh ',' ddhhhhhhhhhhh '],
 ['   hhhhh   ',' hhcccchh  ',' hcddcchd  ',' hccdcchdd ',' dddhddddh ','   hcccchd ','   dddddd  '],
 [' h     h   ','chc h chc  ',' d chccdcc ','  h d cd   ',' chch  d h ','  dchch chc','    dd   d '],
 ['    hh     ','  hhcch    ','  hcdddhh  ','hhcccddchh ',' hdddcccdh ','   hhccddd ','    dddddd '],
 [' hhhhhhhhh ',' hccccccch ',' dhddhddhd ','  hd ch hd ','  hd cc hd ','  hd ch hd ',' hhhhhhhhh '],
 ['   hhh     ','   hch  hh ',' hhdcd hch ',' hchdd hch ',' hcdhhdhdd ',' dcdhcdddd ',' dddccddd  '],
 ['      hhhhc','   hhhcccch','hhhcchddddh','hcccdddchdd','hdhddcccd  ','ddcccdd    ',' ddd       '],
 ['     h  h  ','  h hch ch ',' ch hch hch',' hchdch hch',' hchdch ch ','  dchcchd  ','   dddd    ']
];

const SPRITE_INKS=[
 ['#374a48','#9aab91','#d9d3a6'],['#303c43','#a8765a','#d8b98c'],
 ['#2f4541','#789252','#bfd283'],['#3b505e','#7f9c9d','#c1e2d6'],
 ['#493f45','#9b805f','#dfc794'],['#3f3442','#966650','#edac71'],
 ['#394447','#8e8869','#ddc18b'],['#3b5966','#8dbdbd','#d8ece0']
] as const;

/** 盐池、货柜、菌丛等图例按现场建筑群的坐标盖印。 */
function vignette(ctx:CanvasRenderingContext2D,v:ChartView,stage:number):void{
  const p=PROVINCES[stage],rows=QUARTER_PLATES[stage];
  for(const node of ['relay','vault','watch','field'] as const){
    const [x,,z]=groundPoint(stage,p.nodes[node]);
    const [sx,sy]=chartPoint(v,x+Math.sign(x)*5,z-1.5);
    for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){
      const ink='dch'.indexOf(rows[r][c]);if(ink<0)continue;
      ctx.fillStyle=SPRITE_INKS[stage][ink];ctx.fillRect(Math.round(sx)-5+c,Math.round(sy)-5+r,1,1);
    }
  }
}


const INKS=[
 [0x514b41,0x827357,0xb59c71,0xdfcc98],[0x34434b,0x675953,0xa17b66,0xd5af80],
 [0x263e40,0x4b6251,0x81906a,0xb2ba82],[0x364959,0x506b75,0x77959c,0xafccbe],
 [0x4e454c,0x776466,0xaa8a76,0xd0b997],[0x383744,0x594b53,0x86605b,0xd89569],
 [0x37434a,0x54646a,0x84918a,0xbdb99a],[0x3c5c69,0x628391,0x94b3ba,0xc8ded6]
] as const;
export const PHASE_NAME={water:'水',metal:'金',wood:'木',earth:'土',fire:'火'} as const;

/** 生成稳定的像素网点，不随暂停面板重绘闪烁。 */
function grain(x:number,y:number):number{
  let key=Math.imul(x,73856093)^Math.imul(y,19349663);
  key=Math.imul(key^(key>>>16),0x45d9f3b);return (key>>>0)/4294967296;
}
/** 根据墨层覆盖率混合两种固定色。 */
function blend(a:number,b:number,t:number):number{
  const s=1-t;
  return (Math.round((a>>16)*s+(b>>16)*t)<<16)|(Math.round(((a>>8)&255)*s+((b>>8)&255)*t)<<8)|Math.round((a&255)*s+(b&255)*t);
}
/** 真实海岸的内侧有符号距离，减少海端尖角处的轮廓断裂。 */
function inland(x:number,z:number):number{
  return Math.min(islandHalfWidth(z,x<0?-1:1)-Math.abs(x),SOUTH_COAST-z,z-NORTH_COAST);
}
/** 各地貌用不同方向的短线雕出沙脊、甲板、根须、崖阶、铺砖、熔缝、轨枕与冰裂。 */
function relief(i:number,x:number,z:number):number{
  switch(i){
    case 0:return Math.sin(z*.37+.68*Math.sin(x*.17)+x*.11);
    case 1:return Math.cos((z+x*.28)*1.06)+.45*Math.cos(x*.24);
    case 2:return Math.cos(Math.hypot(x*.49+2*Math.sin(z*.34),z*.40)*1.28)+.45*Math.sin(z*.29+x*.35);
    case 3:return Math.cos(x*.49+Math.sin(z*.19)*2)+.43*Math.sin(z*.27);
    case 4:return Math.min(Math.cos(x*.58),Math.cos(z*.51));
    case 5:return Math.cos(z*.34+Math.abs(Math.sin(x*.14+z*.17))*4)+.47*Math.cos(x*.37-z*.18);
    case 6:return Math.cos((x-z*.34)*.52)+.3*Math.cos((z+x*.34)*1.8);
    default:return Math.min(Math.cos(x*.43-z*.23),Math.cos(z*.46+Math.sin(x*.16)*2));
  }
}
/** 单个奇观用有限色印刷，切换比尺时仍落在同一坐标。 */
function stamp(ctx:CanvasRenderingContext2D,index:number,x:number,y:number,scale:number,known:boolean):void{
  const rows=WONDER_PLATES[index],w=Math.max(...rows.map(row=>row.length));
  x=Math.round(x-w*scale/2);y=Math.round(y-rows.length*scale);
  const inks=known?SPRITE_INKS[index]:['#20323a',SPRITE_INKS[index][1],'#c8ccb8'];
  for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){
    const k='dch'.indexOf(rows[r][c]);if(k<0)continue;
    ctx.fillStyle=inks[k];ctx.fillRect(x+c*scale,y+r*scale,scale,scale);
  }
}
/** 数字直线逐格落墨，坡道和斜桥在放大时保留台阶。 */
function inkLine(ctx:CanvasRenderingContext2D,a:Pair,b:Pair,color:string,width=1):void{
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]))));
  ctx.fillStyle=color;
  for(let j=0;j<=n;j++){const t=j/n;ctx.fillRect(Math.round(a[0]+(b[0]-a[0])*t),Math.round(a[1]+(b[1]-a[1])*t),width,width);}
}

/** 图记外沿用六级网点逐步退墨，给像素版心和四周透明留白留出空间。 */
function imprintOpacity(x:number,y:number,view:ChartView):number{
  const dx=(x+.5-view.w/2)/(view.w*.48);
  const dy=(y+.5-view.h/2)/(view.h*.47);
  const coverage=Math.min(1,Math.max(0,(1-dx*dx-dy*dy)/.5));
  if(coverage===0||coverage===1)return coverage;
  const level=6*coverage*coverage*(3-2*coverage);
  return Math.floor(level+grain(x,y))/6;
}

/** 静态舆图只在开图、换省或发现新地物时重印；位置符号由独立图层更新。 */
export function printChart(ctx:CanvasRenderingContext2D,v:ChartView,stage:number,detail:boolean,visited:readonly number[],footprints:readonly Footprint[],edge:'atlas'|'imprint'='atlas'):void{
  const img=ctx.createImageData(v.w,v.h),pixels=img.data,depth=detail?7:5;
  for(let py=0;py<v.h;py++)for(let px=0;px<v.w;px++){
    const [x,z]=chartWorld(v,px,py),shore=inland(x,z),i=regionAt(z),hash=grain(px,py);
    let color=0,alpha=255;
    if(shore<0){
      const behind=chartWorld(v,px,py-depth);
      if(inland(...behind)>=0)color=hash>.76?0x5d665d:hash>.30?0x3a4c4c:0x263c40;
      else{
        const water=-shore,band=detail?3.5:8;
        const foam=water%band<band*.17&&water<band*4;
        if(foam){color=0x63938b;alpha=Math.round((1-water/(band*5))*122);}
        else if(water<band*3){color=0x2d545a;alpha=Math.round((1-water/(band*3))*115);}
        else if(px%27<3&&py%13===0&&grain(Math.floor(px/27),py)>.66){color=0x658680;alpha=47;}
        else continue;
      }
    }else{
      const p=INKS[i],height=relief(i,x,z)+.66*Math.sin(x*.099+z*.071)+.34*Math.sin(z*.123-x*.063);
      const level=height<-.92?0:height<.38?1:height<1.18?2:3;
      color=blend(p[1],p[level],detail?.44:.63);
      if(Math.abs(height-.38)<.1||Math.abs(height+.92)<.09)color=blend(color,p[0],.4);
      if(shore<(detail?1.5:2.8))color=blend(p[3],0x83a89c,.38);
      else if(hash>.93)color=blend(color,p[3],.31);
      const seam=Math.abs(((SOUTH_HUB+REGION_DEPTH/2-z)%REGION_DEPTH+REGION_DEPTH)%REGION_DEPTH-REGION_DEPTH/2);
      const neighbor=i+(z>SOUTH_HUB-i*REGION_DEPTH?-1:1);
      if(seam>27&&neighbor>=0&&neighbor<8)color=blend(color,INKS[neighbor][1],(seam-27)/13);
      if(!visited.includes(i)){
        color=blend(color,0x465961,.32);
        if((px+py)%11===0&&hash>.28)color=blend(color,0x73857d,.28);
      }
    }
    const k=(py*v.w+px)*4;pixels[k]=color>>16;pixels[k+1]=(color>>8)&255;pixels[k+2]=color&255;pixels[k+3]=alpha;
  }
  ctx.putImageData(img,0,0);
  if(detail&&visited.includes(stage)){
    for(const [x,z,r,b] of footprints){
      if(regionAt((z+b)*.5)!==stage)continue;
      const a=chartPoint(v,x,z),q=chartPoint(v,r,z),s=chartPoint(v,r,b),t=chartPoint(v,x,b);
      ctx.fillStyle='#344846';ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...q);ctx.lineTo(...s);ctx.lineTo(...t);ctx.fill();
      inkLine(ctx,a,q,'#b2af8e');inkLine(ctx,a,t,'#87988a');
    }
    vignette(ctx,v,stage);
    const p=PROVINCES[stage];
    for(const [fx,fz] of p.flows){
      const [, ,cz]=groundPoint(stage,[fx,fz]),color='#'+p.light.toString(16).padStart(6,'0');
      // 相位印记直接铺入实际判定区，边缘由离散像素自然收束。
      for(let u=-p.size[0]+.3;u<p.size[0];u+=1.5)for(let w=-p.size[1]+.2;w<p.size[1];w+=1.35){
        const a=chartPoint(v,fx+u,cz+w);ctx.fillStyle=color;ctx.fillRect(Math.round(a[0]),Math.round(a[1]),2,1);
      }
    }
  }
  for(let i=0;i<8;i++){
    if(detail&&Math.abs(i-stage)>1)continue;
    const paths=provincePaths(i),seen=visited.includes(i);
    for(const route of paths)for(let j=1;j<route.length;j++){
      const a=chartPoint(v,route[j-1][0],route[j-1][2]),b=chartPoint(v,route[j][0],route[j][2]);
      inkLine(ctx,a,b,seen?'#414b43':'#4e5c59',detail?3:2);
      inkLine(ctx,a,b,seen?'#e0c991':'#a1afa1',detail?2:1);
    }
  }
  for(let i=0;i<8;i++){
    if(detail&&i!==stage)continue;
    const [x,,z]=groundPoint(i,PROVINCES[i].nodes.wonder),at=chartPoint(v,x,z);
    stamp(ctx,i,at[0],at[1],detail?2:1,visited.includes(i));
  }
  if(detail){
    // 局部印版顺着跨省步道渐疏，切边以逐像素缺墨收口。
    const ink=ctx.getImageData(0,0,v.w,v.h);
    for(let y=0;y<v.h;y++)for(let x=0;x<v.w;x++){
      const [,z]=chartWorld(v,x,y),margin=Math.min(x,v.w-1-x,y,v.h-1-y);
      const fringe=Math.min(margin/12,(56-Math.abs(z-v.z))/13);
      const index=(y*v.w+x)*4+3;
      if(fringe<1){
        ink.data[index]*=Math.max(0,Math.min(1,fringe*1.35-grain(x,y)*.35));
      }
      if(edge==='imprint')ink.data[index]*=imprintOpacity(x,y,v);
    }
    ctx.putImageData(ink,0,0);
  }
}
