import {Material,SurfaceMaterial} from '../native';
const IMPACTS=new WeakMap<Material,SurfaceMaterial>();

/** 受击时提升原色与余辉，保留各部位的材质、顶点色和法线，让强光中仍能辨认关节。 */
export function hitMaterial(base:Material):SurfaceMaterial{
  const cached=IMPACTS.get(base);if(cached)return cached;
  const lit=new SurfaceMaterial({roughness:base.roughness,metalness:base.metalness,tile:base.tile,vertexColors:base.vertexColors,side:base.side,map:base.map});
  const {r,g,b}=base.color;lit.color.setRGB(r*.84+.19,g*.84+.105,b*.84+.056);
  lit.emissive.setRGB(.066+r*.035,.025+g*.023,.010+b*.016);IMPACTS.set(base,lit);return lit;
}
