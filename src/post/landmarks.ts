import type { PixelRenderer,SplatAsset } from '../render';
import { splatMesh } from '../render';
import { Color } from '../native';
import { postalCloud,type PostalItem } from './models';

/** 把地标邮票的同一份表面高斯实例化到实景，使用原生深度与抖动着色器。 */
export function installLandmark(pixel:PixelRenderer,item:PostalItem,site:readonly [number,number,number],scale:number):SplatAsset{
  const points=postalCloud(item).grains,n=points.length;
  const positions=new Float32Array(n*3),scales=new Float32Array(n*3),rotations=new Float32Array(n*4),colors=new Float32Array(n*4);
  const col=new Color();
  points.forEach((g,i)=>{
    positions.set(g.p.map(p=>p*scale),i*3);
    // 原生样条将局部 Y 对齐法线，在切平面内保留平均笔触半径。
    const [nx,ny,nz]=g.n,orth=Math.sqrt(Math.max(0,(1+ny)*.5));
    const rotation=orth>.00001?[nz/(orth*2),0,-nx/(orth*2),orth]:[1,0,0,0];
    const radius=(Math.hypot(...g.u)+Math.hypot(...g.v))*.5*scale;
    scales.set([radius,radius*.27,radius],i*3);rotations.set(rotation,i*4);
    col.setRGB(g.rgb[0]/255,g.rgb[1]/255,g.rgb[2]/255).convertSRGBToLinear();
    colors.set([col.r,col.g,col.b,.97],i*4);
  });
  const asset=splatMesh(pixel,positions,scales,rotations,colors);asset.mesh.position.set(...site);return asset;
}
