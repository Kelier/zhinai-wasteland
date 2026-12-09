import {Group,Mesh} from '../native';
import {DetailGeometry} from '../island/detailGeometry';
import type {Point} from '../rules';

const CACHE=new Map<string,Group>();
const BONE=0xc2bca8,IRON=0x373f42,BRASS=0xa6804f,VERDIGRIS=0x688e83;

/** 手工铺设外壳上的铆缝、管线、菌褶、翼脉和纸张边缘；每种物种共享一张静态网格。 */
export function surfaceDetails(parent:Group,stage:number,rank:number):void{
  const key=stage+'/'+rank,cached=CACHE.get(key);
  if(cached){for(const child of cached.children){if(child instanceof Mesh)parent.add(new Mesh(child.geometry,child.material));}return;}
  const geo=new DetailGeometry(),group=new Group();
  /** 连续折线用锥形小段形成柔和的接头。 */
  function seam(points:Point[],r:number,color:number):void{for(let i=1;i<points.length;i++)geo.rod(points[i-1],points[i],r,r*.94,color,6);}
  /** 沿椭圆的斜率缝铆，避免装饰穿过曲面。 */
  function hoop(center:Point,rx:number,ry:number,depth:number,hue:number,r=.016):void{
    const chain:Point[]=[];
    for(let j=0;j<=28;j++){const t=j*Math.PI/14;chain.push([center[0]+rx*Math.cos(t),center[1]+ry*Math.sin(t),center[2]+depth*Math.sin(t)]);}
    seam(chain,r,hue);
  }
  if(stage===0){
    for(const s of [-1,1])for(let i=0;i<8;i++){
      const z=-.49+i*.121,f=Math.sqrt(Math.max(.05,1-((z+.09)/.635)**2));
      seam([[s*.04,.80+f*.31,z],[s*.27*f,.80+f*.29,z+.024],[s*.49*f,.80+f*.18,z+.073],[s*.565*f,.80+f*.08,z+.063]],.014,i%3===0?BONE:0x805344);
      geo.rod([s*.49*f,.81+f*.17,z+.07],[s*.51*f,.835+f*.17,z+.07],.023,.017,BONE,6);
    }
  }else if(stage===1){
    hoop([0,1.06,.426],.267,.264,0,BRASS,.029);
    for(let i=0;i<10;i++){const t=i*Math.PI/5,x=.265*Math.cos(t),y=1.06+.26*Math.sin(t);geo.rod([x,y,.43],[x,y,.456],.023,.020,BONE,6);}
    for(const s of [-1,1]){
      const hose:Point[]=[];for(let i=0;i<=16;i++){const t=i/16;hose.push([s*(.20+.30*Math.sin(Math.PI*t)),1.24-.72*t,.25+.18*Math.sin(t*Math.PI*2)]);}
      seam(hose,.047,IRON);for(let i=1;i<hose.length;i+=2)geo.rod(hose[i-1],hose[i],.052,.052,VERDIGRIS,8);
      for(let j=0;j<4;j++)geo.rod([s*.37,.60+j*.066,.24],[s*.43,.60+j*.066,.10],.021,.019,BRASS);
    }
  }else if(stage===2){
    for(let i=0;i<28;i++){const t=i*Math.PI/14,r=rank===1?.69:.36;
      geo.rod([Math.cos(t)*.15,1.12,Math.sin(t)*.15],[Math.cos(t)*r,1.15,Math.sin(t)*r],.027,.007,i%3?0xb9a385:0x62465a,5);
      const x=Math.cos(t)*.44,z=Math.sin(t)*.44;seam([[x,.79,z],[x*1.13,.64,z*1.13],[x*1.10,.49,z*1.22]],.015,0x8d7657);
    }
  }else if(stage===3){
    for(const s of [-1,1]){
      for(let j=0;j<8;j++)geo.rod([s*(.27+j*.068),.994,-.05-j*.039],[s*(.39+j*.099),.981,-.48-j*.049],.027,.008,j%2?BONE:0x829c99);
      seam([[s*.06,1.10,.71],[s*.13,1.15,.69],[s*.18,1.20,.58]],.016,IRON);
      for(let j=0;j<5;j++)geo.rod([s*.12,1.05-j*.047,.36],[s*.18,.99-j*.047,.22],.021,.011,VERDIGRIS);
    }
  }else if(stage===4){
    const count=rank===3?4:rank===2?3:rank===1?1:2;
    for(let j=0;j<count;j++)for(let i=0;i<5;i++){
      const y=.418+.23*j+.025*i;
      geo.rod([-.42,y,.324],[.46-i*.027,y,.324],.008,.008,i%2?0x8e785c:0xb4a48b,4);
      geo.rod([.499,y,-.21],[.499,y,.265],.008,.008,0xad9877,4);
    }
    for(const s of [-1,1])for(let j=0;j<3;j++){const x=s*(.29+.053*j);geo.cable([x,.54,.30],[x,.32,.34],.051,.014,BRASS);}
  }else if(stage===5){
    for(let j=0;j<(rank===3?7:rank===2?5:4);j++){
      const u=j/(rank===3?6:rank===2?4:3),z=.48-u*1.21,y=.91-.4*u,w=.39-.145*u;
      for(const s of [-1,1]){
        seam([[s*w,y+.17,z+.12],[s*(w-.05),y+.31,z+.10],[s*.12,y+.39-u*.12,z+.11]],.022,0xb5835c);
        geo.rod([s*w,y-.15,z+.018],[s*w,y+.15,z+.018],.027,.019,0x403e47);
      }
    }
  }else if(stage===6){
    for(const s of [-1,1]){
      for(let j=0;j<7;j++){const z=-.43+j*.13;
        geo.rod([s*.435,.65,z],[s*.435,.82,z-.065],.024,.024,j%2?BRASS:IRON);
        geo.rod([s*.41,.45,z],[s*.46,.45,z],.019,.018,BONE,6);
      }
      geo.rod([s*.52,.25,-.42],[s*.52,.34,.41],.046,.046,VERDIGRIS,8);
    }
    for(let j=0;j<4;j++)geo.rod([-.30+j*.18,.825,.494],[-.37+j*.18,.58,.498],.035,.035,j%2?BONE:BRASS,5);
  }else{
    for(let j=0;j<3;j++){const t=j*.7;hoop([0,.55+j*.17,0],.42+j*.035,.10,.39*Math.cos(t),j%2?0x649bab:0x8a7f9f,.014);}
    for(let i=0;i<10;i++){const t=i*2.4;geo.rod([Math.cos(t)*.23,.62,Math.sin(t)*.23],[Math.cos(t+.3)*.39,1.02+(i%3)*.07,Math.sin(t+.3)*.39],.017,.006,BONE,5);}
  }
  geo.attach(group,-1,.66,.32);CACHE.set(key,group);
  for(const child of group.children)if(child instanceof Mesh)parent.add(new Mesh(child.geometry,child.material));
}
