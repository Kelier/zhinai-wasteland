// 输出原始像素美术。所有坐标都是源像素，九宫格框保留透明裁口。
import {mkdir,writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';

type Point = readonly [number,number];
const OUT = fileURLToPath(new URL('../src/ui/instruments/',import.meta.url));
const INK=0x141b24, SHADOW=0x26333a, GREEN=0x5f9387, MINT=0xa5cfb2, GOLD=0xefba6d, CREAM=0xfce3a5, RUST=0xb55f42;

/** 为 PNG 数据块计算校验值。 */
function crc(bytes:Buffer):number {
  let value=0xffffffff;
  for(const byte of bytes){value^=byte;for(let i=0;i<8;i++)value=(value>>>1)^((value&1)?0xedb88320:0);}
  return (value^0xffffffff)>>>0;
}
/** 写入一个自带长度与校验码的数据块。 */
function chunk(name:string,data:Buffer):Buffer {
  const body=Buffer.concat([Buffer.from(name),data]),out=Buffer.alloc(body.length+8);
  out.writeUInt32BE(data.length);body.copy(out,4);out.writeUInt32BE(crc(body),body.length+4);return out;
}
/** 在整数像素网格中绘制，没有抗锯齿或外部图片依赖。 */
class Raster {
  readonly bytes:Buffer;
  readonly width:number;
  readonly height:number;
  /** 新画布完全透明。 */
  constructor(width:number,height:number){this.width=width;this.height=height;this.bytes=Buffer.alloc(width*height*4);}
  /** 在有效范围内落一个不透明色点。 */
  dot(x:number,y:number,ink:number):void{
    if(x<0||y<0||x>=this.width||y>=this.height)return;
    const i=(y*this.width+x)*4;this.bytes[i]=ink>>16;this.bytes[i+1]=ink>>8;this.bytes[i+2]=ink;this.bytes[i+3]=255;
  }
  /** 填充矩形色块。 */
  rect(x:number,y:number,w:number,h:number,ink:number):void{
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)this.dot(i,j,ink);
  }
  /** 以像素中心衡量多边形内部，阶梯轮廓保持清晰。 */
  poly(points:readonly Point[],ink:number):void{
    for(let y=0;y<this.height;y++)for(let x=0;x<this.width;x++){
      let inside=false;
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const [a,b]=points[i],[c,d]=points[j];
        if((b>y+.5)!==(d>y+.5)&&x+.5<(c-a)*(y+.5-b)/(d-b)+a)inside=!inside;
      }
      if(inside)this.dot(x,y,ink);
    }
  }
  /** 输出无损 RGBA 图片，透明处不会污染邻近像素。 */
  async save(name:string):Promise<void>{
    const header=Buffer.alloc(13);header.writeUInt32BE(this.width);header.writeUInt32BE(this.height,4);header[8]=8;header[9]=6;
    const stride=this.width*4,scan=Buffer.alloc((stride+1)*this.height);
    for(let y=0;y<this.height;y++)this.bytes.copy(scan,y*(stride+1)+1,y*stride,(y+1)*stride);
    await writeFile(OUT+name+'.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]));
  }
}

interface Housing {name:string;metal:number;shine:number;rim:number;floor:number;cuts:readonly number[]}
const HOUSINGS:Housing[]=[
  {name:'scope',metal:0x46746c,shine:0xa3b9a0,rim:0x344e51,floor:0x162c30,cuts:[14,4,11,7]},
  {name:'press',metal:0xa37751,shine:0xe8c28b,rim:0x60544b,floor:0x202c30,cuts:[5,16,8,3]},
  {name:'meter',metal:0x4c7973,shine:0x99b8a9,rim:0x31494e,floor:0x1a2a30,cuts:[9,2,11,4]},
  {name:'ammo',metal:0x966047,shine:0xe3a578,rim:0x514245,floor:0x312d31,cuts:[3,10,5,13]},
  {name:'paper',metal:0xb2956f,shine:0xffe8b5,rim:0xbda681,floor:0xe6cba1,cuts:[11,2,7,4]},
];
/** 数字外壳四角分别退刀，凹槽、压边与螺钉画在九宫格的固定区域。 */
function housing(spec:Housing):Raster{
  const n=48,r=new Raster(n,n);
  /** 四角以两像素为一阶，形成不同的咬口。 */
  function inside(x:number,y:number):boolean{
    if(x<0||y<0||x>=n||y>=n)return false;
    const coords=[[x,y],[n-1-x,y],[n-1-x,n-1-y],[x,n-1-y]];
    return coords.every(([a,b],i)=>(a&~1)+(b&~1)>=spec.cuts[i]);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(inside(x,y)){
    const top=(d:number)=>!inside(x-d,y)||!inside(x,y-d),base=(d:number)=>!inside(x+d,y)||!inside(x,y+d);
    let c=spec.floor;
    if(top(1)||base(2))c=INK;
    else if(top(3))c=spec.shine;
    else if(base(4))c=spec.rim;
    else if(top(5)||base(6))c=spec.metal;
    else if(top(6)||base(7))c=spec.rim;
    r.dot(x,y,c);
  }
  // 十字紧固件与检修刻痕均远离切片中线。
  for(const [x,y] of [[12,8],[n-11,n-11]]){
    r.rect(x,y,4,3,spec.rim);r.rect(x,y,3,1,spec.shine);r.rect(x+1,y+1,2,1,INK);
  }
  r.rect(6,29,1,4,spec.metal);r.rect(40,13,2,2,spec.shine);
  return r;
}
/** 绘制扫描台的黄铜便携测井仪。玻璃荧屏上印出逐层下降的扫描脉冲。 */
function receiver():Raster {
 const r=new Raster(86,46);
 r.poly([[4,13],[15,13],[15,8],[22,8],[22,5],[34,5],[34,9],[54,9],[54,5],[72,5],[72,8],[77,8],[77,12],[80,12],[80,27],[84,27],[84,35],[78,35],[78,40],[69,40],[69,44],[13,44],[13,41],[6,41],[6,34],[1,34],[1,18],[4,18]],INK);
 r.rect(9,14,65,24,0x485657);r.rect(13,11,57,26,0x87735c);r.rect(12,12,58,2,CREAM);r.rect(7,18,5,16,0xbe9166);r.rect(11,36,60,3,0xa97d56);r.rect(16,39,52,2,0x4d4143);
 r.rect(16,15,35,20,INK);r.rect(18,15,32,17,0x365657);r.rect(20,16,29,14,0x193438);
 for(let k=0;k<4;k++){const y=17+k*3;r.rect(21,y,26,1,0x284744);r.rect(23+k*4,y,5,1,0x7aac8d);r.dot(27+k*4,y+1,CREAM);}
 r.rect(21,15,15,1,0x94ae95);r.rect(20,32,28,1,GREEN);r.rect(52,14,3,21,0xd8aa76);
 for(const [x,y] of [[59,17],[68,17]]){r.rect(x,y,5,5,SHADOW);r.rect(x,y,4,3,GOLD);r.rect(x+1,y+1,2,1,CREAM);}
 for(let y=26;y<=32;y+=3){r.rect(59,y,12,1,INK);r.rect(60,y+1,11,1,0xab876a);}
 r.rect(2,19,3,12,GREEN);r.rect(4,16,3,16,MINT);r.rect(74,14,3,18,0xbc8555);
 r.rect(23,6,9,4,GOLD);r.rect(25,5,6,2,CREAM);r.rect(56,8,15,3,0x635754);
 r.rect(59,2,4,8,SHADOW);r.rect(61,1,2,8,MINT);r.rect(62,0,4,2,GOLD);
 r.rect(17,39,8,3,INK);r.rect(60,39,8,3,INK);
 return r;
}
const ICONS:Readonly<Record<string,readonly string[]>>={
  charter:['   oooooo   ','  oyyyyyyo  ','  oyoooooo  ','  oycycyyo  ','  oycyyyyo  ','  oyyyyyyo  ','  oycccyyo  ','  oyyyyyyo  ',' oyyyyyyyo  ','  oooooooo  '],
  lift:['    oo oo   ','  ooggoggoo ','  ogtttttgo ','  ogtowotgo ','  ogtowotgo ','  ogtowotgo ','   ogwtwgo  ','    ogwgo   ','     ogo    ','   ooooooo  '],
  sensor:['     oo     ','   ooggoo   ',' ooogttggo  ',' oggttttggo ','ogtttwttttgo',' oggttttggo ','  oogttggo  ','   ooggoo   ','     oo     '],
  rounds:['    o  o    ','   oyooyo   ','   oyooyo   ','   oyooyo   ','   oro oro  ','   oro oro  ','  orroorro  ','  oyyoyyyo  ','  oooooooo  '],
  sample:['    oooo    ','    oww o   ','    otto    ','   otttto   ','  otggttto  ','  ogggggto  ','  oggggggo  ','   otggto   ','    oooo    '],
  blade:['         oo ','        owo ','       otto ','      otto  ','     otto   ','  o otto    ','  oyo to    ','   oyyo     ','  or oyo    ',' oo    o    '],
  hook:['    oo      ','     oo     ','      oo    ','       oo   ','       ogo  ','  oo   otto ',' otto   oto ','  otto otto ','   ottttto  ','    ooooo   '],
  dash:['  y         ',' yy   oot   ','   rooottto ',' y ootttggo ','   otttooo  ','  ottoo     ','  oo  ooot  ','     ooo    '],
};
const PALETTE:Record<string,number>={o:INK,y:GOLD,w:CREAM,g:GREEN,t:MINT,r:RUST,c:0x775840};
/** 按每一行的调色板索引刻出掌机按钮和读数图标。 */
function glyph(rows:readonly string[]):Raster{
 const r=new Raster(12,12);
 rows.forEach((row,y)=>Array.from(row).forEach((c,x)=>{if(PALETTE[c]!==undefined)r.dot(x,y+1,PALETTE[c]);}));return r;
}
await mkdir(OUT,{recursive:true});
for(const spec of HOUSINGS)await housing(spec).save(spec.name);
await receiver().save('receiver');
for(const [name,rows] of Object.entries(ICONS))await glyph(rows).save(name);
