/** 每层一台可从远处识别的机械，对应主招、图版观察点及弹头轮廓。 */
export interface MachineDesign{feature:string;shot:string;hint:string;iron:number;enamel:number;lamp:number;stamp:readonly string[]}
const RECORDS:readonly (readonly [string,string,string,number,number,number,string])[]=[
 ['双肘回流管','逆阀三冲','两侧管先泄压，第三拍冲向原锁点。越过第一道压力圈后向侧面移动。',0x426563,0xb47949,0xffc77a,'..x../.xxx./xxoxx/..x../..x..'],
 ['吊钟与潮尺','双钟错落','两枚钟先落在左右，随后中央泄卤。先穿中缝，再让出中央。',0x345767,0x70a99e,0xe7d79a,'..x../.xox./.xxx./xxxxx/..x..'],
 ['梯形料斗','漏斗筛齿','三条平行筛缝从外到内收口；贴一侧等那条落线熄灭。',0x655544,0xd19356,0xffde85,'xxxxx/.xox./.xxx./..x../..x..'],
 ['分叉育苗架','四瓣落种','种囊落在四个花瓣上，随后中心开花。先留中央，再退到瓣间。',0x425954,0x8dae72,0xf2df86,'.x.x./xxoxx/.xxx./..x../.xx..'],
 ['铜管换热盘','热衡摆针','两根热针由侧面交叉，末拍沿中线回摆。斜穿已经熄灭的一侧。',0x624948,0xcc865f,0xffc997,'x...x/.xox./..x../.x.x./x...x'],
 ['悬垂冰齿','冰芯逐格','冰齿沿锁点纵向逐格下落，横向离开齿列。',0x365371,0x78a6c8,0xb5edf4,'..x../.xxx./.xox./..x../..x..'],
 ['封带压辊','对辊封箱','两道封带压过外侧，下一拍轧向中间。先等外带松开。',0x4b5250,0xd1a456,0xffdc94,'xx.xx/xxoxx/xxxxx/xx.xx/x...x'],
 ['蜂巢滤芯','滤孔逆洗','六孔隔孔喷发，另一组三孔接上；中心滤轴可供短暂停步。',0x395958,0x80b69a,0xcceba3,'.xxx./xx.xx/x.oxx/xx.xx/.xxx.'],
 ['错层瓷塔','瓷片错刃','先发两束交错瓷刃，随后从另一侧补一排。横移找两排错开的缝。',0x463e5c,0x9689ac,0xebc7ff,'...xx/..xxx/.xox./xxx../xx...'],
 ['高低糖浆阀','糖线牵结','钩线在中央收紧，糖滴随后从近向远落下。侧移脱线。',0x604453,0xb46a69,0xffbb85,'..xx./.xox./xxx../.x.../.xxx.'],
 ['三扇冷凝窗','窗格凝珠','四角先凝珠，再落两道窗框线。留在两道框线之间。',0x405770,0x879fc4,0xdbeaff,'xxxxx/x...x/x.o.x/x...x/xxxxx'],
 ['吊轨与桥钩','换轨横闸','两条桥轨轮流扫过，横梁最后封住中线。沿熄灭的轨道撤离。',0x43575e,0xa18768,0xa8e2e7,'x...x/xx.xx/.xox./xx.xx/x...x'],
 ['双轴灰岩搅拌槽','灰浆涡口','碎石由两侧绕进中心，最后一步压在锁点。向外侧走。',0x535650,0xa78b6e,0xf4d4a4,'.xx../xxxxx/xxox./.xxxx/..xx.'],
 ['温室检光叉','偏振双扫','两次斜扫的倾角相反，最后一束回到中线。不要沿中线后退。',0x455847,0x94a86c,0xf4e1a2,'x...x/x...x/.xox./..x../..x..'],
 ['炉口与落印锤','三印套色','两枚小印对角落下，第三枚大印落在原锁点。绕过第三枚印面。',0x65434b,0xb26c56,0xffa87a,'..x../.xxx./.xox./xxxxx/xxxxx'],
 ['肋拱与压载舱门','压载回潮','三排压载孔从远向近泄水，回潮再打中间。穿过已喷过的一排。',0x34545f,0x669b9a,0x94e4d5,'.xxx./x...x/xxoxx/x...x/.xxx.'],
 ['剪票钳口','缺口验票','票齿交替截住左右，最后冲出一条剪切线。沿空白齿位移动。',0x514659,0xa57f92,0xffcfda,'xxxx./x..xx/x.o.x/x..xx/xxxx.'],
 ['心室的三瓣泵叶','三拍起泡','第一拍环射，第二拍错开弹隙，第三拍在锁点起泡。边绕行边离开锁点。',0x584855,0xb27e61,0xffc97a,'.x.x./xxoxx/xxxxx/.xxx./..x..'],
];
export const MACHINES:readonly MachineDesign[]=RECORDS.map(([feature,shot,hint,iron,enamel,lamp,glyph])=>({feature,shot,hint,iron,enamel,lamp,stamp:glyph.split('/')}));
type XYZ=[number,number,number];
export interface MachinePart{at:XYZ;size:XYZ;ink:number}
const METAL=0,PAINT=1,GLOW=2,DARK=3;
/** 以整格砌起各层地标。图鉴图章、房间道具与首领背部机构读取同一批零件。 */
function sculpt(i:number):MachinePart[]{
 const parts:MachinePart[]=[];
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,ink=METAL)=>parts.push({at:[x,y,z],size:[w,h,d],ink});
 const post=(x:number,z:number,h:number,w=2)=>box(x,h/2,z,w,h,w);
 const rim=(x:number,y:number,z:number,r:number,ink=PAINT)=>{
  for(let j=0;j<12;j++){const a=j*Math.PI/6;box(x+Math.round(Math.cos(a)*r),y+Math.round(Math.sin(a)*r),z,2,2,2,ink);}
 };
 const tank=(x:number,z:number,w:number,h:number)=>{
  box(x,h/2+1,z,w,h,w*.72,PAINT);box(x,h+1,z,w-2,2,w*.72-1);box(x,2,z,w+1,2,w*.72+1);
  box(x-w*.28,h*.65,z+w*.36,1,h*.48,1,GLOW);
 };
 const girder=(y:number,w:number)=>box(0,y,0,w,2,4,PAINT);
 const lamp=(x:number,y:number,z:number,w=2)=>box(x,y,z,w,1,1,GLOW);
 switch(i){
  case 0:for(const s of [-1,1]){post(s*5,0,8);box(s*4,9,0,4,3,3,PAINT);box(s*2,10,0,3,3,3);box(s*2,7,0,3,4,3,PAINT);}rim(0,7,2,3);break;
  case 1:post(-6,0,14);girder(14,14);box(2,11,0,1,5,1,GLOW);box(2,8,0,5,3,4);box(2,6,0,8,3,6,PAINT);box(2,4,0,10,2,7);lamp(2,6,3.2,5);break;
  case 2:for(const s of [-1,1])post(s*5,0,7);for(let k=0;k<4;k++)box(0,4+k*2,0,3+k*3,2,3+k*1.5,k===3?METAL:PAINT);box(0,2,0,3,2,3,GLOW);break;
  case 3:post(0,0,12);for(const s of [-1,1])for(let k=0;k<3;k++){box(s*(2+k),4+3*k,0,5+k,1.5,4,PAINT);box(s*(3+k),5+3*k,0,2,2.5,2,GLOW);}break;
  case 4:for(let k=0;k<5;k++){const x=k*3-6;box(x,7,0,1.6,9,4,PAINT);box(x+1.5,k%2?3:11,0,3,1.6,3);lamp(x,10,2);}break;
  case 5:for(let k=0;k<5;k++){const x=k*3-6,h=[5,9,6,11,7][k];box(x,12-h/2,0,2.8,h,3,PAINT);box(x,11-h,0,1,2,1,GLOW);}girder(13,16);post(-7,-1,12);break;
  case 6:for(const s of [-1,1])post(s*6,0,11);girder(11,14);box(0,6,0,14,2,6);for(const x of [-4,0,4]){box(x,5,0,2.5,3,6,PAINT);lamp(x,5,3.2);}box(0,8,0,4,2.5,4,PAINT);break;
  case 7:for(const [x,y] of [[-4,4],[0,4],[4,4],[-2,8],[2,8],[0,12]]){box(x,y,0,4,4,4,PAINT);box(x,y,2.2,2,2,1,DARK);lamp(x,y-1.4,2.3);}break;
  case 8:for(let k=0;k<4;k++){const x=k%2?1:-1;box(x,2.5+k*3,0,9-k,2.5,6-k*.6);box(x,3.5+k*3,0,13-k*1.6,1,8-k,PAINT);lamp(x,3+k*3,3-k*.3,3);}break;
  case 9:for(const [x,h] of [[-5,7],[0,12],[5,9]]){tank(x,0,3.4,h-3);box(x,h-1,0,1.6,4,2);rim(x,h,2,2);}break;
  case 10:for(let j=0;j<3;j++){const x=j*4-4,h=8+(j%2)*4;box(x,h/2+2,0,3.7,h,2);box(x,h/2+2,1.1,2.7,h-2,.6,PAINT);lamp(x,h*.68+2,1.5);}girder(1,14);break;
  case 11:for(const s of [-1,1]){post(s*7,-1,12);box(0,12,s*2,16,1.5,1.6,PAINT);}box(-2,11,0,5,3,6);box(-2,7,1,1,7,1,GLOW);box(0,4,1,4,2,2,PAINT);box(2,5,1,1.5,3,2,PAINT);break;
  case 12:tank(-3,0,7,5);tank(3,0,7,5);for(const s of [-1,1]){post(s*3,0,11);box(s*3,9,0,5,1.3,4,GLOW);}girder(12,11);break;
  case 13:for(const s of [-1,1]){post(s*5,0,10);box(s*4,11,0,4,2,3,PAINT);box(s*3,13,0,3,2.4,3);lamp(s*3,12,1.7);}box(0,4,0,8,2,6,PAINT);box(0,6,0,2,3,2,GLOW);break;
  case 14:post(-6,-1,14,3);girder(14,14);box(2,11,0,3,6,4);box(2,8,0,7,3,6,PAINT);box(2,6,0,8,1.5,7,GLOW);box(2,2,0,9,3,8);break;
  case 15:rim(0,8,0,6);rim(0,8,-3,6,METAL);box(0,8,-2,9,9,3);rim(0,8,2,3,METAL);box(0,8,3,7,1.3,1,GLOW);box(0,8,3,1.3,7,1,GLOW);break;
  case 16:for(const s of [-1,1]){post(s*5,0,12);box(s*4,10,0,4,4,4,PAINT);for(let k=0;k<3;k++)box(s*(2.4+k*1.1),7+k%2,0,1,2.5,2,GLOW);}girder(2,12);break;
  case 17:box(0,6,0,5,9,5);for(const [x,y] of [[-4,9],[4,9],[0,4]]){rim(x,y,1,3);box(x,y,1,3,3,3,GLOW);}box(0,13,-1,2,4,2,PAINT);break;
 }
 return parts;
}
export const MACHINE_PARTS=MACHINES.map((_,i)=>sculpt(i));
/** 一套限制色阶同时着色立体结构和档案照片。 */
export function machineInks(i:number):readonly number[]{const m=MACHINES[i];return [m.iron,m.enamel,m.lamp,0x24313c];}
