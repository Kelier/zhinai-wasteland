const TILE_SIZE=128;
const TILE_COUNT=22;
const BASE_COLORS=[
  [179,182,171],[168,174,165],[175,173,156],[161,175,172],[182,174,151],[168,162,145],
  [207,192,159],[184,167,139],[164,173,136],[164,177,173],[187,185,167],[160,150,144],
  [176,173,152],[204,215,216],[183,185,165],[182,195,153],[172,183,178],[191,175,150],[188,153,124],[146,173,151],[164,183,192],[182,183,190],
] as const;

/** 可周期重复的哈希，跨图块边界保留连续的凹凸及颜色。 */
function hash(x:number,y:number,seed:number):number{
  const xx=(x%TILE_SIZE+TILE_SIZE)%TILE_SIZE,yy=(y%TILE_SIZE+TILE_SIZE)%TILE_SIZE;
  let n=Math.imul(xx+19,2246822519)^Math.imul(yy+15,3266489917)^Math.imul(seed+1,668265263);
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
}

/** 采样平滑的可平铺噪声，间距必须整除图块宽度。 */
function noise(x:number,y:number,step:number,seed:number):number{
  const ix=Math.floor(x/step)*step,iy=Math.floor(y/step)*step;
  let u=(x-ix)/step,v=(y-iy)/step;u=u*u*(3-2*u);v=v*v*(3-2*v);
  const a=hash(ix,iy,seed),b=hash(ix+step,iy,seed),c=hash(ix,iy+step,seed),d=hash(ix+step,iy+step,seed);
  return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
}

/** 同一高度场决定盐纹、木纤维、石缝、剥漆和冰棱在受光面上的位置。 */
function heightAt(x:number,y:number,tile:number,fine:number,middle:number,broad:number):number{
  const grain=fine*.07,base=.55+middle*.21+grain;
  const dx=x%32,dy=y%32;
  switch(tile){
    case 0:case 10:return dx<1||dy<1?.26:base+(hash(x>>5,y>>5,9)-.5)*.12;
    case 1:case 14:{
      const seam=y%64===0||x%64===0;
      const rivet=Math.hypot(x%64-4,y%64-4);
      return seam?.36:rivet<1.9?.98:rivet<3.3?.50:base-(middle>.68&&broad>.44?.19:0);
    }
    case 2:case 9:return .41+Math.abs(Math.sin((x+y*2)*Math.PI/32+broad*2.4))*.13+middle*.30+grain;
    case 3:return dx<2||dy<2?.29:base;
    case 4:return base+(broad-.5)*.22;
    case 5:case 8:return .43+broad*.27+middle*.22+grain;
    case 6:return .51+.072*Math.sin(y*Math.PI/8+Math.sin(x*Math.PI/64)*2.3+broad*1.8)+middle*.16+grain*.54;
    case 7:{
      const offset=hash(0,y>>4,7)*7;
      const stripe=Math.sin(x*Math.PI/32+offset+middle*1.8+y*.81);
      return y%16===0?.24:.59+stripe*.063+middle*.13+grain;
    }
    case 11:return base-Math.max(0,.10-Math.abs(middle-.47))*2.6;
    case 12:return .36+noise(x,y,4,21)*.40+middle*.23+grain;
    case 13:return .60+Math.sin(y*Math.PI/16+Math.sin(x*Math.PI/32)*1.1)*.056+broad*.14+grain*.30;
    // 钢格栅的孔道、错缝砌石、铜板立缝和滤室网孔共用真实凹凸、粗糙度通道。
    case 16:return (x%16<4||y%32<3)?.85:(x%16<8||y%32<8)?.63:.28+middle*.12;
    case 17:{const joint=(x+((y>>4)&1)*16)%32;return y%16<2||joint<2?.27:.58+middle*.26+Math.floor(broad*4)*.036;}
    case 18:return x%32<3?.96:x%32<6?.38:Math.abs(y%32-8)<2&&x%32<12?.88:.58+middle*.18+broad*.12;
    case 19:{const u=(x+(y>>3)%2*4)%8,v=y%8;return u>1&&u<6&&v>1&&v<6?.28+middle*.13:.73+broad*.13;}
    case 20:{const u=x%32,v=y%64;return u<3||v<2?.31:u<6?.88:.58+.22*broad+.12*middle;}
    case 21:{const u=x%32,v=y%32;return u<2||v<2?.23:u===2||v===2?.92:.69+.16*broad+grain*.4;}
    default:return .64+Math.sin(x*.45+middle)*.065+grain;
  }
}

export interface MaterialAtlas {color:WebGLTexture;normal:WebGLTexture;roughness:WebGLTexture;emissive:WebGLTexture;}

/** 图集放大时保存像素轮廓，远距离采用跨级混合减少细枝和板缝闪烁。 */
function upload(gl:WebGL2RenderingContext,data:Uint8Array,srgb:boolean):WebGLTexture{
  const texture=gl.createTexture();if(!texture)throw new Error('无法分配材质图集。');
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,TILE_SIZE,TILE_SIZE,TILE_COUNT,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);return texture;
}

/** 从统一空间样本烘焙四通道，磨损处会同时改变色相、反光和微表面法线。 */
export function createMaterialAtlas(gl:WebGL2RenderingContext):MaterialAtlas{
  const pixels=TILE_SIZE*TILE_SIZE,length=pixels*TILE_COUNT*4;
  const color=new Uint8Array(length),normal=new Uint8Array(length),roughness=new Uint8Array(length),emissive=new Uint8Array(length);
  const height=new Float32Array(pixels);
  for(let tile=0;tile<TILE_COUNT;tile++){
    const metal=tile===14||tile===1||tile===16||tile===18||tile===20;
    for(let y=0;y<TILE_SIZE;y++)for(let x=0;x<TILE_SIZE;x++){
      const pixel=y*TILE_SIZE+x,i=(tile*pixels+pixel)*4;
      const fine=hash(x,y,tile),middle=noise(x,y,8,tile+117),broad=noise(x,y,32,tile+361);
      const h=heightAt(x,y,tile,fine,middle,broad);height[pixel]=h;
      const chip=metal?Math.max(0,Math.min(1,(middle*.74+broad*.26-.57)*5.9)):0;
      // 大面保留可识别的格栅凹槽、瓷砖倒角和盐蚀斑，金属磨损随法线和粗糙度共位。
      const shade=tile>=16?.46+h*.62+broad*.074:.60+h*.39+broad*.060+fine*.047;
      const tones=BASE_COLORS[tile];
      color.set([Math.min(255,tones[0]*shade+chip*18),tones[1]*shade-chip*37,tones[2]*shade-chip*53,255],i);
      const r=metal?115+chip*94:tile===8?119+middle*83:tile===13?153+middle*54:174+middle*58;
      roughness.set([r,r,r,255],i);
      const glow=tile===3&&dyad(x,y)?32:0;emissive.set([glow*.35,glow,glow*.78,255],i);
    }
    for(let y=0;y<TILE_SIZE;y++)for(let x=0;x<TILE_SIZE;x++){
      const mask=TILE_SIZE-1,i=(tile*pixels+y*TILE_SIZE+x)*4;
      const dx=(height[y*TILE_SIZE+((x-1)&mask)]-height[y*TILE_SIZE+((x+1)&mask)])*1.8;
      const dy=(height[((y-1)&mask)*TILE_SIZE+x]-height[((y+1)&mask)*TILE_SIZE+x])*1.8,len=Math.hypot(dx,dy,1);
      normal.set([(dx/len*.5+.5)*255,(dy/len*.5+.5)*255,(1/len*.5+.5)*255,255],i);
    }
  }
  return {color:upload(gl,color,true),normal:upload(gl,normal,false),roughness:upload(gl,roughness,false),emissive:upload(gl,emissive,false)};
}

/** 绝缘设备上的成对发光切口。 */
function dyad(x:number,y:number):boolean{return y%32===3&&x%16>6&&x%16<12;}
